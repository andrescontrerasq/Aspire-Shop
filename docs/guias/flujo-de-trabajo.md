# Flujo de trabajo

## Antes de empezar

1. Lee `../Aspire-ERP/docs/roadmap-tienda.md` y la ADR o spec que aplique.
2. Si la tarea no es trivial: escribe un plan corto y espera aprobación.
3. Si una instrucción contradice `CLAUDE.md` o la spec, avisa antes de proceder.

## Ramas y commits

- Una funcionalidad por rama: `feat/<tema>-<descripcion>`; también `fix/`, `docs/`, `chore/`.
- Commits pequeños, **Conventional Commits en español**: `feat(carrito): suma importes con decimales`, `test(eventos): rechaza firma inválida`, `docs: agrega ADR de seguridad`.
- Nunca se edita una migración ya aplicada: siempre una nueva.
- Nada de `.env` reales en git.

## Cómo se construye cada funcionalidad

1. Prueba en rojo ([TDD](tdd.md)).
2. Código mínimo en verde.
3. Refactor.
4. Revisión contra la [checklist de seguridad](seguridad.md).
5. `pnpm lint && pnpm typecheck && pnpm test` en verde.
6. PR con la plantilla (`.github/pull_request_template.md`).

## Cuándo escribir una ADR

Cuando la decisión no se deduce del código y costaría rehacer: elegir una pieza del stack, un proveedor, un formato de contrato, un patrón de seguridad. Usa [`../adr/plantilla.md`](../adr/plantilla.md), estado **Propuesta**, y espera aprobación.

## Dependencias

No se agrega ninguna sin justificar en el PR por qué y qué alternativa se descartó.

## Publicar y cobrar

No se publica ni se cobra dinero real hasta la puerta «E3 → publicar» del roadmap: ERP estable en el VPS, con comprobantes reales y una semana de ventas sin incidentes.

## Trabajo entre repos

Una sesión por repositorio. Si una tarea toca el ERP (spec, contrato, API), se hace en una sesión del ERP; aquí solo se copian los esquemas del contrato.
