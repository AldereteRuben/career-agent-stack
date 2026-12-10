// node --test .claude/hooks/guard-git.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { check, simpleCommands, splitHeredocs } from './guard-git.mjs';

const onBranch = (name) => ({ branch: () => name });
const feature = onBranch('feat/x');
const blocked = (command, options = feature) => assert.ok(check(command, options), `should block: ${command}`);
const allowed = (command, options = feature) => assert.equal(check(command, options), null, `should allow: ${command}`);

test('the command is split into simple commands, respecting quotes and dropping heredoc bodies', () => {
  assert.deepEqual(simpleCommands(`cd x && FOO=1 git commit -m "a; b && c" | cat`), [['cd', 'x'], ['git', 'commit', '-m', 'a; b && c'], ['cat']]);
  const [stripped, bodies] = splitHeredocs(`cat > f.md <<'EOF'\ngit push origin main\nEOF\ngh pr edit 1 --body-file f.md`);
  assert.equal(stripped, `cat > f.md <<EOF\ngh pr edit 1 --body-file f.md`);
  assert.deepEqual(bodies, ['git push origin main']);
});

test('1. attribution to an assistant is blocked in commits, PR bodies and merge messages', () => {
  blocked(`git commit -m "fix: thing\n\nCo-Authored-By: Claude <noreply@anthropic.com>"`);
  blocked(`git commit -q -F- <<'EOF'\nfix: thing\n\nco-authored-by: Claude Opus <noreply@anthropic.com>\nEOF`);
  blocked(`gh pr create --title t --body "Done.\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)"`);
  blocked(`cat > b.md <<'EOF'\nSummary\n\nGenerated with Claude Code\nEOF\ngh pr edit 5 --body-file b.md`);
  blocked(`gh pr merge 5 --squash --match-head-commit abc --body "Co-Authored-By: Claude"`);
  allowed(`git commit -q -m "fix: remove explicit SYSTEM entries\n\nCo-written by the contributor in #97."`);
  allowed(`gh issue comment 98 --body "Do not add Co-Authored-By here"`, feature);
});

test('1. attribution inside a message file that already exists is found', () => {
  const dir = mkdtempSync(join(tmpdir(), 'guard-git-'));
  try {
    writeFileSync(join(dir, 'msg.txt'), 'feat: x\n\nCo-Authored-By: Claude <noreply@anthropic.com>\n');
    writeFileSync(join(dir, 'clean.txt'), 'feat: x\n');
    blocked('git commit -F msg.txt', { cwd: dir, ...feature });
    allowed('git commit -F clean.txt', { cwd: dir, ...feature });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('2. pushing to main is blocked; pushing a branch is allowed', () => {
  blocked('git push origin main');
  blocked('git push origin HEAD:main');
  blocked('git push -f origin +main');
  blocked('git push origin refs/heads/main');
  blocked('git push --all origin');
  blocked('git push', onBranch('main'));
  blocked('git -C /repo push -q', onBranch('main'));
  allowed('git push -q');
  allowed('git push -u origin feat/encrypted-backups');
  allowed('git push origin feat/main-menu');
  allowed('git pull -q && git checkout -q main', onBranch('main'));
});

test('3. a PR or issue body from an empty or missing file is blocked', () => {
  const dir = mkdtempSync(join(tmpdir(), 'guard-git-'));
  try {
    writeFileSync(join(dir, 'empty.md'), '  \n');
    writeFileSync(join(dir, 'body.md'), 'Summary of the change.\n');
    const at = { cwd: dir, ...feature };
    blocked('gh pr edit 78 --body-file empty.md', at);
    blocked('gh pr edit 78 --body-file missing.md', at);
    blocked('gh issue edit 98 -F empty.md', at);
    blocked('gh pr edit 78 --body ""', at);
    allowed('gh pr edit 78 --body-file body.md', at);
    allowed(`cat > new.md <<'EOF'\nText\nEOF\ngh pr edit 78 --body-file new.md`, at);
    allowed('gh pr edit 78 --add-label bug', at);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('4. merging without --match-head-commit is blocked', () => {
  blocked('gh pr merge 96 --squash --admin');
  allowed('gh pr merge 96 --squash --admin --match-head-commit a36d6a7b0000000000000000000000000000000');
  allowed('gh pr view 96 --json state');
});

test('commands from this session that must keep working', () => {
  allowed(`d=$CLAUDE_JOB_DIR/tmp && cat > $d/r97.md <<'EOF'\nThanks. Rebase on \`main\`; the "git push origin main" rule.\nEOF\ngh pr comment 97 --body-file $d/r97.md`);
  allowed(`gh issue close 94 --reason "not planned" --comment "Duplicate of #98."`);
  allowed(`until gh pr view 96 --json headRefOid --jq '.headRefOid' | grep -q x; do sleep 30; done; gh pr checks 96`);
});

test('as a hook: exit 2 with a reason on stderr, exit 0 otherwise or on unreadable input', () => {
  const script = fileURLToPath(new URL('./guard-git.mjs', import.meta.url));
  const run = (input) => spawnSync(process.execPath, [script], { input, encoding: 'utf8' });
  const bad = run(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git push origin main' }, cwd: process.cwd() }));
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /guard-git: main is protected/);
  assert.equal(run(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git status' } })).status, 0);
  assert.equal(run(JSON.stringify({ tool_name: 'Read', tool_input: { file_path: 'x' } })).status, 0);
  assert.equal(run('not json').status, 0);
});
