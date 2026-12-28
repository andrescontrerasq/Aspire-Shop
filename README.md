# Aspire Shop

Tienda virtual independiente de Aspire. Repo y base de datos propios; se comunica con el ERP (`../Aspire-ERP`) por una API y eventos firmados.

- Plan y etapas: `../Aspire-ERP/docs/roadmap-tienda.md`
- Arquitectura: `../Aspire-ERP/docs/adr/0019-tienda-virtual-independiente.md`
- Decisiones y guías de la tienda: [`docs/`](docs/README.md)
- Reglas para trabajar aquí: `CLAUDE.md`

## Requisitos

Node 26, pnpm 12 y Docker.

## Arrancar en local

```sh
pnpm install
cp .env.example .env      # y cambia POSTGRES_PASSWORD y DATABASE_URL
pnpm db:up                # PostgreSQL propio en 127.0.0.1:5433
pnpm db:migrate
pnpm dev                  # http://localhost:3010
```

Puertos propios para no chocar con el ERP: 3010 (desarrollo), 3110 (e2e) y 5433 (base).

## Antes de un PR

```sh
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test
pnpm test:integracion     # con la base encendida
pnpm test:cobertura       # unitarias + integración con los topes de cobertura (lo que corre la CI)
pnpm test:e2e             # build de producción en el puerto 3110
pnpm test:e2e:rendimiento # solo el presupuesto de rendimiento (test:e2e ya lo incluye)
pnpm test:e2e:pago        # pago, «Mis compras» y puntos: next dev (3210) y un ERP falso (3211)
```
