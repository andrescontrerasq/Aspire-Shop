# Contrato con el ERP

Copia de los esquemas Zod de `Aspire-ERP/packages/contratos` (CLAUDE.md, regla 3). **No se editan a mano.**

- `esquemas/`: los archivos copiados, tal cual.
- `origen.json`: de dónde y cuándo se copiaron, y el sha256 de cada archivo.
- `contratos.test.ts`: falla si un archivo de `esquemas/` no está en `origen.json`, si falta uno listado o si su hash no coincide. Así se detecta cualquier edición manual.

**Estado:** vacío. `packages/contratos` aún no existe en el ERP; llega con la W1, después de aprobar la spec `docs/modulos/tienda.md` y la ADR 0019. Ver `docs/guias/contrato-con-el-erp.md`.

## Actualizar

1. Copiar los archivos de `Aspire-ERP/packages/contratos/src/` a `esquemas/` (sin cambiarlos).
2. Registrar en `origen.json` la fecha, el commit del ERP y el sha256 de cada archivo.
3. Correr `pnpm test`.
