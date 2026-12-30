# Imágenes de producción de la tienda. Se construyen desde la raíz del repo:
#   docker build -f infra/Dockerfile --target tienda .        (también herramientas)
# Ninguna lleva secretos: todo llega por variables de entorno al arrancar (.dockerignore deja fuera
# los .env). Corren con el usuario `node`, sin privilegios. Mismo esquema que el ERP (su ADR 0022).

FROM node:26-bookworm-slim AS base
# La misma versión que `packageManager` en package.json (Node 26 ya no trae corepack).
RUN npm install --global pnpm@12.18.0 && npm cache clean --force
ENV CI=1 NEXT_TELEMETRY_DISABLED=1
WORKDIR /repo

# Las dependencias se descargan solo con el lockfile: esta capa se reutiliza si no cambia.
FROM base AS fuente
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile

FROM fuente AS compilada
# Valores de relleno: el arranque los valida, pero ninguno queda en lo compilado. Next baja aquí las
# fuentes de marca, así que construir necesita internet.
RUN TIENDA_STANDALONE=1 SITE_URL=https://compilacion.invalid \
    DATABASE_URL=postgres://compilacion@compilacion.invalid/compilacion \
    NODE_OPTIONS=--max-old-space-size=3072 pnpm build

FROM node:26-bookworm-slim AS tienda
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3010
WORKDIR /app
COPY --from=compilada --chown=node:node /repo/.next/standalone ./
COPY --from=compilada --chown=node:node /repo/.next/static ./.next/static
COPY --from=compilada --chown=node:node /repo/public ./public
# Carpetas con volumen: nacen del usuario `node` para que pueda escribir en ellas.
RUN mkdir -p /datos/fotos .next/cache && chown -R node:node /datos .next/cache
USER node
EXPOSE 3010
CMD ["node", "server.js"]

# Tareas a mano y programadas: migraciones, reconciliación y fotos. No recibe visitas.
FROM fuente AS herramientas
RUN mkdir -p /datos/fotos && chown -R node:node /datos
USER node
CMD ["node", "--version"]
