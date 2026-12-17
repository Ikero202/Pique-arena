# Pique Arena — paquete mejorado (v123)

Se conserva el juego original, sus personajes, logo, pantallas y modos.

## Cambios incluidos
- Servidor de partidas: valida el JSON entrante antes de retransmitirlo.
- Evita concatenar directamente mensajes recibidos dentro de JSON.
- Límite de 40 mensajes por segundo y conexión para reducir saturaciones.
- Incremento coordinado de versión de la app y caché PWA (`123`) para que los clientes reciban la actualización.

## Archivos modificados
- `server/worker.js`
- `index.html`
- `sw.js`

## Publicación
Sube estos tres archivos a la rama `main` conservando el resto del repositorio. Si usas Cloudflare Worker, despliega también `server/worker.js` con Wrangler. Después abre la web y recarga para que se instale la caché nueva.

Esta entrega es una primera mejora segura sobre el proyecto existente; no sustituye todavía la siguiente fase de rediseño y balance de combate.
