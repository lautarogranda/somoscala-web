# somoscala.lat

Web de Cala: una sola página en `public/index.html`.

Cloudflare (Worker `misty-brook-7109`) publica automáticamente cada cambio que se sube a la rama `main`.

## Coordinar la charla (`/charla/`)

Objetivo: que la persona llegue a una llamada con la menor cantidad de pasos posible, sin crear cuenta.

- `/charla/`: elige día y momento, y se abre WhatsApp con el mensaje armado. No guarda datos.
- `/ig`: link corto para la biografía de Instagram. Lleva a `/charla/?de=ig` y el mensaje dice "Los conocí por Instagram" (así se mide qué trae la red).
- En la portada, los botones de "charla gratuita" van a `/charla/`. "Charlemos" (arriba) y "WhatsApp" (pie) abren WhatsApp directo.
- Pendiente: cargar en la constante `AGENDA` de `public/charla/index.html` el link de la agenda de turnos de Google Calendar de Lautaro. Con eso la página muestra sus horarios libres reales.
