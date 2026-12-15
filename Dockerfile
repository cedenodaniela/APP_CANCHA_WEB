# Imagen del panel de CanchApp para los ambientes desplegados (DERCAS §6.4).
# Compila el panel y lo sirve con Caddy, que además reenvía /api y /ws al backend (ver Caddyfile).

FROM node:22-slim AS compilacion
WORKDIR /fuente
# package-lock.json no se versiona (igual que en el CI): se instala con npm install.
COPY package.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=compilacion /fuente/dist/canchapp-web/browser /srv
EXPOSE 8080
