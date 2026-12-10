#!/usr/bin/env node
// PreToolUse hook for Bash (local to this checkout, not committed). Blocks four git/gh mistakes before they happen:
//   1. attribution to an assistant or model in a commit message, PR description or squash-merge message;
//   2. a push to main (protected: changes go through a pull request);
//   3. creating or editing a PR or issue body from an empty or missing file (#78's body was wiped that way);
//   4. merging a PR without --match-head-commit, so only the reviewed commit can be merged.
// Claude Code passes the tool call as JSON on stdin. Exit 2 blocks the command and shows stderr to Claude.
// Anything this script cannot parse is allowed (exit 0): a broken guard must not block all work.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const attribution = [/co-authored-by:/i, /generated (with|by) \[?claude/i, /🤖/u];

/** Replaces each heredoc body with nothing, keeping the line that opens it. Returns [command without bodies, bodies]. */
export function splitHeredocs(command) {
  const bodies = [];
  const stripped = command.replace(/<<-?\s*(['"]?)([A-Za-z_][\w-]*)\1([^\n]*)\n([\s\S]*?)\n[ \t]*\2[ \t]*(?=\n|$)/g, (_, quote, tag, rest, body) => {
    bodies.push(body);
    return `<<${tag}${rest}`;
  });
  return [stripped, bodies];
}

/**
 * Splits a shell command into simple commands (by &&, ||, ;, | and newlines outside quotes), each a list of words with
 * quotes removed. Redirections become their own words ('>', '>>'). Good enough for spotting git and gh invocations.
 */
export function simpleCommands(command) {
  const commands = []; let words = []; let word = ''; let inWord = false;
  const endWord = () => { if (inWord) words.push(word); word = ''; inWord = false; };
  const endCommand = () => { endWord(); if (words.length) commands.push(words); words = []; };
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (c === "'") { const end = command.indexOf("'", i + 1); word += command.slice(i + 1, end === -1 ? undefined : end); inWord = true; i = end === -1 ? command.length : end; continue; }
    if (c === '"') {
      let j = i + 1;
      for (; j < command.length && command[j] !== '"'; j++) { if (command[j] === '\\' && j + 1 < command.length) j++; word += command[j]; }
      inWord = true; i = j; continue;
    }
    if (c === '\\' && i + 1 < command.length) { word += command[++i]; inWord = true; continue; }
    if (c === '\n' || c === ';' || c === '&' || c === '|' || c === '(' || c === ')') { endCommand(); continue; }
    if (c === '>') { endWord(); words.push(command[i + 1] === '>' ? (i++, '>>') : '>'); continue; }
    if (c === ' ' || c === '\t') { endWord(); continue; }
    word += c; inWord = true;
  }
  endCommand();
  // Drop leading environment assignments and wrappers so `FOO=1 git push` is still seen as git.
  return commands.map((ws) => { let k = 0; while (k < ws.length && (/^\w+=/.test(ws[k]) || ws[k] === 'command' || ws[k] === 'env')) k++; return ws.slice(k); }).filter((ws) => ws.length);
}

const isGit = (ws, sub) => ws[0] === 'git' && gitSubcommand(ws) === sub;
/** The git subcommand after global options such as -C <dir> or -c key=value. */
function gitSubcommand(ws) {
  for (let k = 1; k < ws.length; k++) {
    if (ws[k] === '-C' || ws[k] === '-c' || ws[k] === '--git-dir' || ws[k] === '--work-tree') { k++; continue; }
    if (!ws[k].startsWith('-')) return ws[k];
  }
  return undefined;
}
const isGh = (ws, group, actions) => ws[0] === 'gh' && ws[1] === group && actions.includes(ws[2]);

/** Values of an option given as `--name value`, `--name=value` or a short alias. */
function optionValues(ws, names) {
  const values = [];
  for (let k = 0; k < ws.length; k++) {
    for (const name of names) {
      if (ws[k] === name && k + 1 < ws.length) values.push(ws[k + 1]);
      else if (name.startsWith('--') && ws[k].startsWith(`${name}=`)) values.push(ws[k].slice(name.length + 1));
    }
  }
  return values;
}

/** Whether the command itself writes this file before using it (`cat > file <<EOF`, `tee file`). */
function writtenInCommand(commands, file) {
  return commands.some((ws) => ws.some((w, k) => ((w === '>' || w === '>>') && ws[k + 1] === file) || (ws[0] === 'tee' && k > 0 && w === file)));
}

function readText(file, cwd) {
  try { return readFileSync(isAbsolute(file) ? file : resolve(cwd, file), 'utf8'); } catch { return null; }
}

function currentBranch(cwd) {
  try { return execFileSync('git', ['-C', cwd, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; }
}

/** Returns the reason to block the command, or null to allow it. */
export function check(command, { cwd = process.cwd(), branch = () => currentBranch(cwd) } = {}) {
  const [stripped, heredocs] = splitHeredocs(command);
  const commands = simpleCommands(stripped);

  // 1. Attribution in commit messages, PR bodies and squash-merge messages: inline text, heredocs and message files.
  const messageCommands = commands.filter((ws) => isGit(ws, 'commit') || isGh(ws, 'pr', ['create', 'edit', 'merge']));
  if (messageCommands.length) {
    const texts = [...messageCommands.flat(), ...heredocs];
    for (const ws of messageCommands) {
      for (const file of optionValues(ws, ['-F', '--file', '--body-file'])) {
        if (file !== '-' && !file.includes('$') && !writtenInCommand(commands, file)) texts.push(readText(file, cwd) ?? '');
      }
    }
    const found = attribution.find((pattern) => texts.some((text) => pattern.test(text)));
    if (found) return 'Commit messages, PR descriptions and merge messages in this repository must not credit an assistant or model (no Co-Authored-By for tools, no "Generated with Claude Code", no 🤖). Remove the attribution and try again.';
  }

  for (const ws of commands) {
    // 2. Pushing to main.
    if (isGit(ws, 'push')) {
      const args = ws.slice(ws.indexOf('push') + 1);
      if (args.some((a) => a === '--all' || a === '--mirror')) return 'git push --all/--mirror would update main, which is protected. Push a branch and open a pull request.';
      const positional = args.filter((a) => !a.startsWith('-'));
      const refspecs = positional.slice(1);
      if (refspecs.some((r) => /(^|:)\+?(refs\/heads\/)?main$/.test(r))) return 'main is protected: push a branch and open a pull request instead.';
      if (!refspecs.length && branch() === 'main') return 'You are on main, and main is protected: create a branch, push it and open a pull request.';
    }
    // 3. PR or issue body from an empty or missing file.
    if (isGh(ws, 'pr', ['create', 'edit']) || isGh(ws, 'issue', ['create', 'edit'])) {
      for (const body of optionValues(ws, ['--body', '-b'])) if (!body.trim()) return 'The --body text is empty: it would wipe the description. Write the body first.';
      for (const file of optionValues(ws, ['--body-file', '-F'])) {
        if (file === '-' || file.includes('$') || writtenInCommand(commands, file)) continue;
        const text = readText(file, cwd);
        if (text === null || !text.trim()) return `The body file ${file} is ${text === null ? 'missing' : 'empty'}: it would wipe the description. Check the file before editing.`;
      }
    }
    // 4. Merging without pinning the reviewed commit.
    if (isGh(ws, 'pr', ['merge']) && !ws.some((w) => w === '--match-head-commit' || w.startsWith('--match-head-commit='))) {
      return 'Merge only the reviewed commit: add --match-head-commit <full SHA of the PR head>.';
    }
  }
  return null;
}

async function main() {
  let input;
  try {
    let raw = ''; for await (const chunk of process.stdin) raw += chunk;
    input = JSON.parse(raw);
  } catch { return; }
  const command = input?.tool_input?.command;
  if (input?.tool_name !== 'Bash' || typeof command !== 'string') return;
  const reason = check(command, { cwd: typeof input.cwd === 'string' ? input.cwd : process.cwd() });
  if (reason) { process.stderr.write(`guard-git: ${reason}\n`); process.exitCode = 2; }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();

