# Decisiones de arquitectura (ADR) de la tienda

Una ADR por decisión técnica que no se deduce del código y que costaría rehacer. Formato corto: contexto, decisión, alternativas descartadas y consecuencias. Usa [`plantilla.md`](plantilla.md).

- **Numeración propia** (0001…), independiente de la del ERP. Las del ERP se citan como `ERP-NNNN`.
- **Nueva decisión:** archivo `NNNN-titulo-corto.md` con estado **Propuesta**; pasa a **Aceptada** cuando Andrés la aprueba.
- **Cambiar una decisión:** no se edita la ADR aceptada; se escribe una nueva que la **reemplaza** y se marca la anterior como **Reemplazada por NNNN**.
- Las decisiones de negocio viven en la spec (`../Aspire-ERP/docs/modulos/tienda.md`, sección «Revisión»), no aquí.

| N.°                                              | Decisión                                                                            | Estado   |
| ------------------------------------------------ | ----------------------------------------------------------------------------------- | -------- |
| [0001](0001-tdd-como-metodologia.md)             | TDD como metodología obligatoria                                                    | Aceptada |
| [0002](0002-stack-base.md)                       | Stack base de la tienda                                                             | Aceptada |
| [0003](0003-frontera-con-el-erp.md)              | Frontera con el ERP: eventos firmados, API y paridad del contrato                   | Aceptada |
| [0004](0004-seguridad-base.md)                   | Seguridad base: CSP, cookies, límites, secretos y logs                              | Aceptada |
| [0005](0005-dinero-y-validacion.md)              | Dinero decimal y validación con Zod en toda entrada externa                         | Aceptada |
| [0006](0006-csp-con-nonce-y-html-dinamico.md)    | CSP con nonce y HTML dinámico con caché de datos                                    | Aceptada |
| [0007](0007-sesion-y-cuentas-de-clientes.md)     | Sesión y cuentas de clientes (W4): Better Auth, datos mínimos y correo con interfaz | Aceptada |
| [0008](0008-fotos-de-producto-almacenamiento.md) | Fotos de producto: descarga del ERP y almacenamiento detrás de una interfaz         | Aceptada |
| [0009](0009-catalogo-en-memoria.md)              | Catálogo en la memoria del servidor, con la última copia si la base falla           | Aceptada |
| [0010](0010-despliegue-y-respaldos.md)           | Despliegue en el VPS del ERP y respaldos cada 6 horas, por 35 días                  | Aceptada |

Referencias del ERP (la 0019 está **Aceptada**; ver `0003`): `../Aspire-ERP/docs/adr/0019-tienda-virtual-independiente.md`.
