/*
 * Service worker de las notificaciones del navegador del panel (RF-16, DERCAS 0.9).
 *
 * Recibe los avisos de Firebase Cloud Messaging cuando el panel está en segundo plano o cerrado y los
 * muestra como notificaciones del sistema. La configuración web de Firebase llega en la dirección con
 * que el panel lo registra (src/app/avisos/push-web.ts): no queda escrita aquí.
 *
 * La versión del SDK debe coincidir con la de `firebase` en package.json.
 */

const configuracion = Object.fromEntries(new URL(self.location.href).searchParams);

// Si el backend no mandó el enlace (panel sin HTTPS), tocar la notificación abre la bandeja de avisos.
// Con enlace, lo abre el SDK de Firebase.
self.addEventListener('notificationclick', (evento) => {
  const mensaje = evento.notification.data && evento.notification.data.FCM_MSG;
  if (mensaje && mensaje.fcmOptions && mensaje.fcmOptions.link) {
    return;
  }
  evento.notification.close();
  evento.waitUntil(self.clients.openWindow('/avisos'));
});

importScripts(
  'https://www.gstatic.com/firebasejs/12.19.0/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging-compat.js',
);

firebase.initializeApp(configuracion);
firebase.messaging();
