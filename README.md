# CanchApp · Panel web

Panel de administración del sistema de reservas del **Complejo Deportivo Calceta** (Calceta, Manabí, Ecuador).

Angular standalone · Angular Material (Material 3) · TypeScript · Vitest.

Este repositorio contiene **solo el panel web** del administrador. La API vive en [`APP_CANCHA_BACKEND`](https://github.com/cedenodaniela/APP_CANCHA_BACKEND) y la app Android en [`APP_CANCHA_MOVIL`](https://github.com/cedenodaniela/APP_CANCHA_MOVIL).

## Documentación

La documentación general del proyecto **no vive aquí**: está en la carpeta de trabajo `app_cancha/`, un nivel arriba.

| Documento | Ruta |
|---|---|
| Guía para agentes y convenciones | `../AGENTS.md` |
| DERCAS (fuente de verdad) | `../DERCAS_CanchApp.pdf` |
| Planificación de las 5 iteraciones | `../docs/PLANIFICACION.md` |

## Requisitos

- Node.js 22 o superior y npm.
- El backend corriendo en `http://localhost:8080` (ver el README de `APP_CANCHA_BACKEND`).

## Puesta en marcha

```bash
npm install
npm start          # http://localhost:4200
```

Solo entran cuentas con rol `ADMINISTRADOR`. La primera la crea el backend al arrancar, con las variables `CANCHAPP_ADMIN_*` de su `.env`.

## Avisos y notificaciones del navegador (RF-16)

- La campana de la barra superior lleva a la bandeja de avisos (`/avisos`) y muestra cuántos faltan por leer.
- Con el panel abierto, cada aviso nuevo llega por WebSocket (`/user/queue/avisos`) y aparece flotando con un botón «Ver».
- Con el panel en segundo plano o cerrado, llega como notificación del navegador con FCM web push, si el administrador la activó en la bandeja. Necesita HTTPS (o `localhost`).
- La configuración web de Firebase no está en el código: el backend la entrega en `GET /api/v1/avisos/push-web` a partir de sus variables `CANCHAPP_FIREBASE_WEB_*`. Sin ellas, la bandeja dice que las notificaciones no están disponibles.
- `public/firebase-messaging-sw.js` es el service worker de FCM. Usa el SDK de Firebase desde gstatic, con la misma versión que `firebase` en `package.json`: si se actualiza el paquete, se actualiza también esa versión.

## Pruebas y calidad

```bash
npm test
npm run lint
npm run build
```

## Despliegue

El [`Dockerfile`](Dockerfile) compila el panel y lo sirve con Caddy ([`Caddyfile`](Caddyfile)), que reenvía `/api` y `/ws` al backend indicado en `CANCHAPP_API_ORIGEN`: así el panel y la API se ven en el mismo dominio (RNF-12) y el panel no tiene direcciones escritas en el código. Caddy escucha en el puerto `PORT` de la plataforma, que pone el HTTPS delante. Paso a paso en `DESPLIEGUE.md` de `APP_CANCHA_BACKEND`.

## Flujo de trabajo

Ramas fijas `main`, `calidad` y `desarrollo`. Cada RF va en su rama `feature/RF-XX_nombre-breve`, creada desde `desarrollo`, y vuelve por Pull Request. Los issues se gestionan en `APP_CANCHA_BACKEND`. Ver `../AGENTS.md` §12 y `../docs/PLANIFICACION.md` §12.
