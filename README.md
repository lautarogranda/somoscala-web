# somoscala.lat

Web de Cala: una sola página en `public/index.html`.

Cloudflare (Worker `misty-brook-7109`) publica automáticamente cada cambio que se sube a la rama `main`.

## Coordinar la charla (`/charla/`)

Objetivo: que la persona llegue a una llamada con la menor cantidad de pasos posible, sin crear cuenta.

- `/charla/`: muestra los horarios libres del calendario de Lautaro (agenda de turnos de Google, constante `AGENDA`) y la persona reserva ahí mismo. Si `AGENDA` queda vacía, vuelve el modo de respaldo: elige día y momento y se abre WhatsApp.
- `/ig`: link corto para la biografía de Instagram. Lleva a `/charla/?de=ig` y, si la persona escribe por WhatsApp, el mensaje dice "Los conocí por Instagram". Las reservas hechas en la agenda no llevan esa marca.
- En la portada, los botones de "charla gratuita" van a `/charla/`. "Charlemos" (arriba) y "WhatsApp" (pie) abren WhatsApp directo.
