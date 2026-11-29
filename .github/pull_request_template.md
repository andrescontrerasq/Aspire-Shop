## Resumen

<!-- Qué cambia y por qué -->

## Decisiones

<!-- ADR o spec que aplican; alternativas descartadas; dependencias nuevas y su justificación -->

## Revisión manual

<!-- Marca lo que toque y explica. Si nada: "Ninguna". -->

- [ ] Pagos o webhooks
- [ ] Cuentas de clientes, sesiones o autenticación
- [ ] Datos personales (Ley 29733)
- [ ] Comunicación con el ERP (API, firma, token)

## Seguridad

- [ ] Entradas externas validadas con Zod
- [ ] Sin secretos ni datos personales en logs
- [ ] Sin costos ni márgenes en datos recibidos o enviados
- [ ] Importes sin `float`

## Pruebas

<!-- Qué se corrió (lint, typecheck, unitarias, integración, e2e) y qué NO se corrió, con el motivo -->

- [ ] Hubo prueba en rojo antes del código
