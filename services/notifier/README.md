# Alentó Notifier

Microservicio de notificaciones de Alentó. Recibe eventos de la app principal, resuelve/crea el contacto y la conversación de WhatsApp en Chatwoot, y envía la plantilla aprobada configurada desde el módulo **Notificaciones**.

También consulta periódicamente la cola persistente de la app para enviar notificaciones programadas, como la solicitud de reseña 60 minutos después de finalizar el pedido.

## Endpoints

- `GET /health`
- `POST /events`

## Variables

```
PORT=3000
NOTIFIER_SHARED_SECRET=
CHATWOOT_BASE_URL=https://chat.operadoranordecolombia.com
CHATWOOT_ACCOUNT_ID=1
CHATWOOT_WHATSAPP_INBOX_ID=13
CHATWOOT_API_ACCESS_TOKEN=
ALENTO_APP_BASE_URL=https://alentopizza.com
```

Configuración oficial desde 2026-11-29: en alento-app, `NOTIFIER_WEBHOOK_URL=http://app_alento_alento-notifier:3000/events`; ambos servicios deben compartir el mismo `NOTIFIER_SHARED_SECRET`. Hostname validado dentro del proyecto `app_alento`; confirmar si cambia el nombre de proyecto. Las plantillas, imágenes, variables y reglas ya no se configuran como variables de entorno del notifier. Se administran desde Alentó App.

Nota de inventario: en el entorno EasyPanel productivo se observaron también `CHATWOOT_ORDER_CREATED_TEMPLATE_NAME`, `CHATWOOT_ORDER_CREATED_TEMPLATE_LANGUAGE`, `CHATWOOT_ORDER_CREATED_TEMPLATE_CATEGORY` y `CHATWOOT_ORDER_CREATED_TEMPLATE_HEADER_IMAGE_URL`. La versión actual de `server.mjs` no lee esas cuatro variables; la plantilla activa y sus parámetros llegan en el payload desde Alentó App. Se conservan documentadas como variables heredadas observadas, no como requisitos funcionales del servicio.

`ALENTO_APP_BASE_URL` debe apuntar al dominio oficial de producción: `https://alentopizza.com`. Se usa para consultar trabajos programados y convertir las imágenes administradas por Alentó en URLs públicas para WhatsApp.

No usa JSON ni placeholders en variables de entorno.

## Despliegue y diagnóstico

Fuente: mismo repo, rama main, ruta `/services/notifier`, Nixpacks, inicio `npm start`, puerto 3000. Sin DB ni volumen propio. Chatwoot continúa en su infraestructura existente. La raíz GET / devuelve 404 JSON por diseño; no es señal de caída. Probar desde la consola de alento-app:

```bash
node -e "fetch('http://app_alento_alento-notifier:3000/health').then(async r=>{console.log(r.status,await r.text());if(!r.ok)process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1})"
```

`ok: true` confirma el endpoint disponible; `scheduledJobs: true` solo confirma que ALENTO_APP_BASE_URL está configurada, no la ejecución efectiva de los jobs. Confirmar en logs y Salud del sistema y mediante evento controlado. WhatsApp real vía Chatwoot fue confirmado por el responsable el 2026-11-29. El hostname público del notifier no es necesario para el envío interno; conservarlo solo si hay consumidores externos confirmados. Antes de retirarlo, inventariar dependencias. Mantener `ALENTO_APP_BASE_URL=https://alentopizza.com` para trabajos programados e imágenes públicas; durante pruebas aisladas desactivar el polling dejándola vacía y evitar efectos externos. No mantener dos notifiers activos contra la misma cola.
