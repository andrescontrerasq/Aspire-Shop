# Contrato con el ERP

Copia de los esquemas Zod de `Aspire-ERP/packages/contratos` (CLAUDE.md, regla 3). **No se editan a mano.**

- `esquemas/`: los archivos copiados, tal cual.
- `origen.json`: de dónde y cuándo se copiaron, y el sha256 de cada archivo.
- `contratos.test.ts`: falla si un archivo de `esquemas/` no está en `origen.json`, si falta uno listado o si su hash no coincide. Así se detecta cualquier edición manual.

**Estado:** vacío. `packages/contratos` aún no existe en el ERP; llega con la W1, después de aprobar la spec `docs/modulos/tienda.md` y la ADR 0019. Ver `docs/guias/contrato-con-el-erp.md`.

## Actualizar

```powershell
pnpm contrato:sincronizar   # copia el contrato del ERP (origin/main) y registra origen.json
pnpm contrato:verificar     # falla si lo copiado difiere de lo que hoy tiene el ERP
pnpm test
```

- Lee el ERP con `git` (solo lectura, desde un commit, no desde su carpeta de trabajo). No hace `fetch`: si `origin/main` del ERP está viejo, se actualiza desde una sesión del ERP.
- Busca `Aspire-ERP` como carpeta hermana; se cambia con `--erp <carpeta>` y `--ref <referencia>`.
- Mientras `packages/contratos` no exista en el ERP (W1a), falla con un mensaje claro.
