# Plan de ejecución de issues abiertos

**Estado:** propuesta para ejecutar más adelante con Claude mediante Orca  
**Corte del backlog:** 2026-10-16; 45 issues abiertos según la revisión actual  
**Alcance:** análisis y secuenciación; no autoriza cambios en GitHub, releases ni envíos a empresas.

## Objetivo

Reducir primero los problemas que afectan el uso actual de Career Stack y luego avanzar por bloques pequeños de producto. Cada tarea delegada debe terminar con cambios acotados, comprobaciones reproducibles y un informe de lo realizado. Orca coordinará las tareas y sus dependencias; Claude no debe recibir el backlog entero como una sola instrucción.

## Antes de delegar

1. Actualizar la lista de issues abiertos y revisar si cambiaron etiquetas, criterios o prioridades desde este corte. Los issues de UX pueden haber quedado resueltos en parte por el rediseño reciente.
2. Revisar `git status` y preservar los cambios locales existentes. Ahora hay cambios sin commit en el árbol de trabajo relacionados con UX y calendario. No iniciar workers sobre `current` ni sobrescribirlos: primero acordar cómo integrarlos o crear worktrees que partan de un commit limpio que los incluya.
3. Para cada issue, confirmar comportamiento actual, archivos responsables y pruebas existentes. Cerrar o actualizar issues solo después de evidencia verificable; esta propuesta no los cierra.
4. Mantener datos sintéticos y bases aisladas en pruebas. No usar el workspace real como fixture.

## Orden recomendado

### Fase 1 — Revalidar y cerrar la deuda de UX/accesibilidad

Issues: [#18](https://github.com/AldereteRuben/career-agent-stack/issues/18), [#27](https://github.com/AldereteRuben/career-agent-stack/issues/27), [#29](https://github.com/AldereteRuben/career-agent-stack/issues/29), [#30](https://github.com/AldereteRuben/career-agent-stack/issues/30), [#31](https://github.com/AldereteRuben/career-agent-stack/issues/31), [#32](https://github.com/AldereteRuben/career-agent-stack/issues/32), [#69](https://github.com/AldereteRuben/career-agent-stack/issues/69), [#71](https://github.com/AldereteRuben/career-agent-stack/issues/71), [#72](https://github.com/AldereteRuben/career-agent-stack/issues/72), [#73](https://github.com/AldereteRuben/career-agent-stack/issues/73), [#74](https://github.com/AldereteRuben/career-agent-stack/issues/74).

**Primera tarea, solo lectura:** comprobar cada criterio contra la rama del rediseño y clasificarlo como vigente, parcialmente resuelto, duplicado o resuelto con evidencia. El componente `Empty` todavía usa un `<h3>` fijo (#73); la lista de ofertas ya muestra estado de carga (#29), y los estilos de métricas parecen haber cambiado desde la descripción de #74. Estos tres son candidatos para verificar de inmediato, no para asumir que siguen igual.

**Implementación:** tomar los issues vigentes como tareas pequeñas por pantalla/componente. #69, #71, #72 y #73 parecen separables por área; #29, #30, #31, #32 y #74 necesitan comprobar primero si el rediseño ya alteró su flujo. Resolver #18 como trabajo transversal de validación, no como sustituto de arreglar los defectos concretos.

**Aceptación:** criterio reproducido antes del cambio; navegación ES/EN; teclado y viewport móvil cuando aplique; prueba automatizada específica o evidencia manual documentada; sin regresiones en rutas, filtros, selección y conteos. Registrar en cada issue cualquier parte que quede fuera.

### Fase 2 — Fiabilidad y privacidad en Windows

Issues: [#98](https://github.com/AldereteRuben/career-agent-stack/issues/98), [#19](https://github.com/AldereteRuben/career-agent-stack/issues/19), [#108](https://github.com/AldereteRuben/career-agent-stack/issues/108), [#20](https://github.com/AldereteRuben/career-agent-stack/issues/20).

Prioridad: #98 (ACLs y privacidad de archivos), luego #19 (inicio/parada del launcher), #108 (cierre ordenado de API) y #20 (matriz de instalación Linux/WSL). Antes de implementar, inspeccionar dependencias entre launcher, permisos y ciclo de vida del servidor para evitar cambios concurrentes en esos límites.

**Aceptación:** probar en Windows real o CI Windows, sin asumir que `chmod`, señales POSIX o herramientas Unix están disponibles; verificar permisos efectivos y comportamiento de inicio, parada, reinicio y cierre; añadir pruebas aisladas. #98 requiere revisión independiente de seguridad antes de darlo por terminado.

### Fase 3 — Fundamentos de datos y búsqueda

1. **Métricas:** [#16](https://github.com/AldereteRuben/career-agent-stack/issues/16) → [#111](https://github.com/AldereteRuben/career-agent-stack/issues/111). [#15](https://github.com/AldereteRuben/career-agent-stack/issues/15) puede ir después de precisar cómo se distinguen datos ausentes y desconocidos.
2. **Filtros explícitos:** [#116](https://github.com/AldereteRuben/career-agent-stack/issues/116) → [#117](https://github.com/AldereteRuben/career-agent-stack/issues/117). Mantener las sugerencias de filtros bajo control de la persona; no inferir preferencias a partir de clics ni modificar el perfil.
3. **Evaluación por evidencia:** [#109](https://github.com/AldereteRuben/career-agent-stack/issues/109) → [#110](https://github.com/AldereteRuben/career-agent-stack/issues/110). El procesamiento por lotes depende del reporte individual y debe respetar límites de uso.
4. **Fuentes y exportación:** [#21](https://github.com/AldereteRuben/career-agent-stack/issues/21), [#36](https://github.com/AldereteRuben/career-agent-stack/issues/36), [#47](https://github.com/AldereteRuben/career-agent-stack/issues/47), [#48](https://github.com/AldereteRuben/career-agent-stack/issues/48). Confirmar cobertura y restricciones de cada fuente antes de añadir lectores.

**Aceptación compartida:** conteos con denominador y periodo visibles; muestras pequeñas identificadas; explicaciones basadas en datos disponibles; filtros recuperables y editables; ninguna afirmación causal o dato de salario inventado.

### Fase 4 — Flujo de candidatura y materiales

Issues: [#23](https://github.com/AldereteRuben/career-agent-stack/issues/23), [#26](https://github.com/AldereteRuben/career-agent-stack/issues/26), [#44](https://github.com/AldereteRuben/career-agent-stack/issues/44), [#45](https://github.com/AldereteRuben/career-agent-stack/issues/45), [#46](https://github.com/AldereteRuben/career-agent-stack/issues/46), [#49](https://github.com/AldereteRuben/career-agent-stack/issues/49), [#114](https://github.com/AldereteRuben/career-agent-stack/issues/114), [#115](https://github.com/AldereteRuben/career-agent-stack/issues/115), [#118](https://github.com/AldereteRuben/career-agent-stack/issues/118).

Usar #44 como base para fechas y próximos pasos. #115 (borrador de seguimiento), #118 (contactos por candidatura) y #114 (paquete descargable) son extensiones distintas. #49 debe definir cartas revisables antes de incluirlas en el ZIP de #114. #23 es un issue de seguimiento: los datos importados deben quedar como sugerencias sin aprobación automática. #26, #45 y #46 son mejoras acotadas del perfil y del CV que pueden priorizarse antes si no bloquean este trabajo.

**Aceptación:** artefactos editables y revisables, ligados a la candidatura correcta; no se envían correos ni solicitudes automáticamente; mantener procedencia y aprobaciones; exportación local y reproducible.

### Fase 5 — Capacidades complementarias y documentación

Issues: [#14](https://github.com/AldereteRuben/career-agent-stack/issues/14), [#33](https://github.com/AldereteRuben/career-agent-stack/issues/33), [#37](https://github.com/AldereteRuben/career-agent-stack/issues/37), [#38](https://github.com/AldereteRuben/career-agent-stack/issues/38), [#41](https://github.com/AldereteRuben/career-agent-stack/issues/41), [#42](https://github.com/AldereteRuben/career-agent-stack/issues/42), [#43](https://github.com/AldereteRuben/career-agent-stack/issues/43), [#50](https://github.com/AldereteRuben/career-agent-stack/issues/50), [#51](https://github.com/AldereteRuben/career-agent-stack/issues/51), [#112](https://github.com/AldereteRuben/career-agent-stack/issues/112).

Empezar por entregas de bajo acoplamiento (#41, #46, #48, #112) cuando haya capacidad. Dejar restauración (#33), avisos (#38), autoarranque (#37), proveedor local (#50) y envío asistido (#43) para tareas con diseño y criterios de seguridad/privacidad definidos. #42 es preparación de entrevistas; no depende del envío asistido de #43. #14 importa mensajes entrantes y no debe mezclarse con el borrador saliente de #115.

## Descomposición para Orca/Claude

- Una tarea de inspección inicial para refrescar los 45 issues y validar cuáles siguen vigentes. No editar.
- Después, un worker por cambio independiente y con propiedad clara de archivos. No poner dos workers en paralelo si comparten componentes, migraciones o rutas.
- Paralelizar solo tareas realmente independientes; declarar dependencias del DAG para #16→#111, #116→#117, #109→#110 y #49→#114.
- Cada especificación de worker debe incluir **target**, **cambio**, **restricciones**, **propiedad/archivos permitidos** y **aceptación observable**. Pedir que el worker deje un resumen, archivos tocados y comandos ejecutados.
- Integrar y revisar cada entrega antes de despachar tareas que dependan de ella. No pedir a workers que cierren issues, hagan merge, publiquen o cambien versiones.
- Para cada lote, ejecutar las comprobaciones del repo en integración; las pruebas E2E usarán datos sintéticos y base desechable.

### Plantilla de tarea delegable

```text
Issue: #NN — <título>
Target: <rutas/componentes concretos>
Cambio: <resultado verificable>
Restricciones: preserva ES/EN, teclado, móvil, privacidad y comportamiento existente;
usa datos sintéticos; no cierres issues ni hagas merge/publicación.
Propiedad: modifica solo <archivos/área>; informa cualquier solapamiento antes de ampliar alcance.
Aceptación: <escenarios y comandos concretos>; resume resultado, evidencia y archivos tocados.
```

## Criterio de avance

Medir avance por issues con criterio cumplido y evidencia revisada, no por número de workers iniciados. Cada fase termina con issues actualizados según evidencia, deuda residual anotada y una lista corta de siguientes tareas listas para despachar.
