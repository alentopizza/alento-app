# Push y campañas de notificación

## Objetivo

Alentó usa un solo motor Web Push para clientes y equipo interno.

No crear motores Push paralelos por módulo. Repartidor, Cocina, Administración y clientes reutilizan la misma infraestructura, las mismas claves VAPID, el mismo service worker y el mismo endpoint base.

El centro administrativo está en:

- UI: `/notificaciones`
- componente: `src/components/PushCampaignManager.tsx`

## Arquitectura activa

### Cliente Web Push

- `src/lib/webPushClient.ts`

Responsabilidades:

- comprobar soporte del navegador;
- solicitar permiso;
- crear o reutilizar la `PushSubscription` del navegador;
- sincronizarla con el servidor;
- desactivar la suscripción cuando el usuario lo solicite.

### Endpoint único

- `src/app/api/push/route.ts`

Scopes:

- `/api/push?scope=customer`
- `/api/push?scope=staff`

El endpoint es único. El scope solo indica a qué audiencia pertenece la activación.

Nunca deducir la audiencia únicamente por la presencia de una sesión interna: un mismo dispositivo puede pertenecer simultáneamente a Staff y Clientes.

### Persistencia

La fuente activa de suscripciones es:

- `DriverPushSubscription`

Aunque el nombre del modelo es histórico, almacena tanto suscripciones internas como de clientes.

Campos relevantes:

- `endpoint`: identifica de forma única la PushSubscription del navegador.
- `userId`: usuario interno asociado, cuando aplica.
- `customerId`: cliente asociado, cuando aplica.
- `staffOptIn`: el dispositivo participa en audiencias internas.
- `customerOptIn`: el dispositivo participa en audiencias de clientes.
- `lastSuccessAt`: última entrega aceptada por Web Push.

Una sola suscripción puede tener ambos opt-in activos mientras exista una asociación Staff válida. No duplicar filas para el mismo `endpoint`.

Regla de aislamiento:

- una suscripción sin `userId` nunca puede tener `staffOptIn = true`;
- al sincronizar el scope Cliente sin una sesión Staff vigente, cualquier asociación Staff heredada del mismo endpoint se elimina;
- al cerrar sesión interna se retira el scope Staff del navegador sin destruir una posible suscripción de Cliente.

### Servicio de envío

- `src/lib/driverPush.ts`

Funciones relevantes:

- `sendDriverPush()`
- `sendStaffPushToRoles()`
- `sendCustomerPush()`
- `sendCustomerPushToCustomer()`

`sendCustomerPush()` sirve para campañas generales de clientes.

`sendCustomerPushToCustomer(customerId, ...)` es el único flujo permitido para notificaciones transaccionales dirigidas a un cliente específico.

## Audiencias

Las campañas manuales usan:

- Clientes
- Repartidores
- Cocina
- POS / Caja
- Administración
- Todo el equipo

Reglas:

- Clientes se determina por `customerOptIn = true`.
- Staff se determina por `staffOptIn = true` y el rol del usuario.
- El contador mostrado en Notificaciones representa suscripciones Push disponibles para la audiencia seleccionada.
- No confundir este número con instalaciones PWA.

La antigua medición de “clientes con app instalada” fue retirada del flujo activo. El público útil para campañas se mide por suscripciones Push reales.

## Campañas manuales

Reglas y destinos:

- `src/lib/pushCampaigns.ts`

API:

- `src/app/api/push-campaigns/route.ts`
- `src/app/api/push-campaigns/image/route.ts`
- `src/app/api/push-campaigns/[id]/open/route.ts`

UI:

- `src/components/PushCampaignManager.tsx`

Persistencia:

- `PushCampaign`
- `PushCampaignOpen`

### Imágenes

La imagen opcional:

1. se optimiza en el navegador;
2. se convierte a WebP cuando es posible;
3. se almacena en `NotificationImage`;
4. se entrega en el payload Push como `image`.

El endpoint de carga siempre debe responder JSON, incluso en errores.

### Destino al tocar

Las campañas soportan:

- Aplicación
- Sección
- Web
- Nada

El service worker usa `payload.url` para navegar al destino:

- `public/sw.js`

## Notificaciones transaccionales de pedidos

Archivo principal:

- `src/lib/customerOrderPush.ts`

### Regla de seguridad funcional

Una notificación de pedido nunca se envía a “todos los clientes”.

Siempre se resuelve así:

```
Order.customerId
  -> DriverPushSubscription.customerId
  -> customerOptIn = true
  -> envío únicamente a ese cliente
```

La búsqueda exacta se realiza mediante:

- `sendCustomerPushToCustomer(customerId, ...)`

Esto garantiza que el estado de un pedido no se publique a otra cuenta.

### Creación del pedido

- `src/app/api/orders/route.ts`

Al crear un pedido con cliente asociado se envía un Push específico al propietario.

El título incluye el número del pedido.

### Cambios operativos

- `src/app/api/orders/[id]/status/route.ts`

Los cambios desde POS, Administración y Cocina llaman a:

- `sendCustomerOrderStatusPush()`

### Cambios desde Reparto

- `src/app/api/repartidor/pedido/[token]/status/route.ts`

Se notifican:

- En camino
- Llegó
- Entregado

Siempre usando el `customerId` del pedido.

### Cancelaciones y regresos automáticos

- `src/app/api/orders/[id]/route.ts`

También se envía Push cuando:

- el pedido se cancela;
- una edición obliga al pedido a volver a preparación.

### Seguimiento

Cada Push transaccional genera el enlace seguro con:

- `src/lib/orderTracking.ts`

Destino:

```
/seguimiento/<token>
```

Al tocar la notificación, el service worker abre el seguimiento de ese pedido específico.

## Estados y mensajes

Los mensajes se centralizan en:

- `src/lib/customerOrderPush.ts`

Estados cubiertos:

- CONFIRMED
- PREPARING
- PREPARED
- READY
- OUT_FOR_DELIVERY
- ARRIVED
- DELIVERED
- COMPLETED
- CANCELED

No dispersar copias de los textos por distintas rutas.

## Controles de usuario

### Clientes

- prompt público: `src/components/CustomerPushPrompt.tsx`
- ajuste en perfil: `src/components/CustomerPushControl.tsx`

Ambos usan:

`/api/push?scope=customer`

### Repartidor

- `src/components/DriverPushControl.tsx`

Usa:

`/api/push?scope=staff`

### Cocina

- `src/components/KitchenOrderAlerts.tsx`

Combina sonido local y el mismo flujo Push Staff.

### Administración / Staff

- `src/components/StaffPushDeviceControl.tsx`

Permite activar el dispositivo y enviar una prueba Push.

## Métricas

En campañas:

- **Objetivo**: suscripciones encontradas antes del envío.
- **Entregas**: mensajes aceptados correctamente por Web Push.
- **Fallos**: intentos rechazados.
- **Vistas**: aperturas únicas registradas al tocar la notificación.

“Entrega” no significa que una persona leyó el mensaje. Significa que Web Push aceptó la entrega.

## Configuración

Variables requeridas:

```
WEB_PUSH_VAPID_SUBJECT
WEB_PUSH_VAPID_PUBLIC_KEY
WEB_PUSH_VAPID_PRIVATE_KEY
```

La clave privada nunca se envía al navegador.

## PWA e instalaciones

El sistema ya no mantiene un tracker activo de instalaciones PWA de clientes.

Se retiraron:

- `PwaCustomerInstallTracker`
- `/api/customer-app/install`

La audiencia útil se calcula con suscripciones Push reales, no con señales de instalación.

La tabla histórica `CustomerAppInstallation` puede permanecer temporalmente en Prisma únicamente para evitar que `prisma db push` provoque una eliminación destructiva durante un despliegue. Ningún flujo activo debe leerla ni escribirla.

## Compatibilidad histórica

También puede existir temporalmente `CustomerPushSubscription` por compatibilidad de base de datos. El flujo activo escribe en `DriverPushSubscription` y migra registros históricos cuando corresponde.

No crear código nuevo contra modelos históricos.

## Validación tras migración — 2026-11-29

Se conservó el dominio oficial y la configuración VAPID. El responsable confirmó notificaciones Push efectivas en la nueva instalación. No regenerar claves por rutina: preservar las suscripciones existentes exige conservar origen y claves compatibles. Esta prueba no acredita todos los tipos de Push ni todas las suscripciones históricas. No enviar pruebas a clientes reales sin autorización.

## Centro de notificaciones — renovación 2026-11-29 (etapas 1 a 3)

- Resumen, Crear campaña, Audiencias e Historial son vistas separadas en Push PWA. Automatizaciones WhatsApp no cambian. Formulario de cuatro pasos: audiencia (sin preselección), contenido, vista previa y confirmación explícita. No se envía si faltan datos, configuración o destinatarios.
- GET /api/push-campaigns?view=center (ADMIN) devuelve conteos completos por audiencia, total de suscripciones únicas (unión de scopes), historial reciente y paginado, filtros por audiencia, búsqueda de identidad/teléfono, plataforma y agente de navegador; historial por audiencia y periodo. Mantiene GET anterior por compatibilidad. Los conteos corresponden a registros elegibles, no a instalaciones ni a personas. El filtro de navegador busca texto en el user agent, que puede incluir identificadores de compatibilidad.
- Nuevas audiencias CUSTOMERS_LINKED y CUSTOMERS_UNLINKED (customerId presente/ausente). La regla de elegibilidad compartida vive en pushAudienceWhere y se aplica tanto al conteo como al envío manual. No cambia el motor transaccional. Una fila con ambos scopes no se duplica en el total; los segmentos pueden solaparse. La API revalida el conteo confirmado frente a la selección real antes del envío; si cambió devuelve 409 y pide revisión. Los registros legacy se integran mediante el mecanismo existente antes del envío de clientes, con advertencia en la interfaz.
- La prueba del control de dispositivo usa action=test-device y el endpoint del navegador actual, verificado contra la sesión staff y opt-in en servidor. Se conserva action=test anterior por compatibilidad. No se crea campaña de prueba ni se envía a clientes. En el paso de vista previa puede probar título, subtítulo, mensaje e imagen cargada (solo ADMIN); el destino de prueba siempre vuelve al centro Push y no registra aperturas comerciales. La vista previa visual es aproximada.
- El historial muestra estados derivados incluidos envío parcial, sin destinatarios, borrador y enviando, sin reescribir registros anteriores. La tasa de apertura es por suscripción; la aceptación Web Push no demuestra recepción visual o lectura. Se conservan VAPID y suscripciones.
- Pendientes de etapas 4/5: firma de aperturas, control de concurrencia/reintentos e idempotencia, mejora de diagnóstico individual, borradores persistentes, programación y segmentos por compra. No se añade migración de esquema. Validación de CI y navegador pendiente.

### Alcance comercial de nuevas campañas y encabezado compacto

Por decisión aprobada del responsable, las nuevas campañas manuales se limitan a Todos los clientes, Clientes vinculados, Clientes sin vincular y Domiciliarios. La lista permitida se define en `PUSH_CAMPAIGN_AUDIENCES` / `isPushCampaignAudience` y se valida también en POST /api/push-campaigns antes de seleccionar o enviar destinatarios. Se conserva la definición vigente de Domiciliarios (roles DRIVER/DISPATCH con opt-in activo). Cocina, POS/Caja, Administración y Todo el equipo dejan de ser opciones de creación y de resumen comercial, pero permanecen en filtros de suscripciones e historial para diagnóstico y compatibilidad histórica. No se borran registros ni se cambian suscripciones, roles, avisos transaccionales ni WhatsApp.

El centro conserva Resumen, Crear campaña, Audiencias e Historial, el asistente de cuatro pasos, la vista previa/prueba individual y la confirmación real de envío. Web Push configurado y Actualizar se ubican en el encabezado negro con degradado rojo junto a Nueva campaña; no hay una fila exclusiva de estado. En pantallas estrechas se permite ajuste de línea para accesibilidad. Se conservan colores corporativos, icono existente y conteos reales. El indicador verde señala configuración disponible, no recepción confirmada.

## Autorización contextual y seguimiento por pedido

Migración aditiva `20261129230000_order_push_consent`: añade marketingOptIn, marketingConsentAt, customerIdentitySource, staffDevice a DriverPushSubscription; OrderPushSubscription vincula el consentimiento a un pedido y cliente concreto; OrderPushEvent reserva una sola notificación por hito mediante clave compuesta. No elimina suscripciones ni registros históricos. Los registros antiguos mantienen el scope operativo, pero los dispositivos internos históricos no reciben avisos de cuenta por una vinculación legacy; no se presume consentimiento comercial; marketingOptIn comienza en false. Los dispositivos staff conocidos quedan marcados incluso tras salir de sesión. No es posible identificar retrospectivamente todos los dispositivos internos que ya habían sido desvinculados.

- El motor Web Push, VAPID y WhatsApp siguen siendo los existentes. El control CustomerPushControl se reutiliza en seguimiento, confirmación de checkout y perfil. La invitación comercial del menú requiere gesto explícito y no aparece en staff autenticado. La sincronización de cliente ya no registra scopes silenciosamente; el permiso del navegador por sí solo no constituye consentimiento comercial.
- POST /api/push?scope=customer valida el token firmado con readOrderTrackingToken, resuelve el customerId en servidor y limita la vinculación al pedido no finalizado. No inicia sesión ni autoriza acceso a otras compras. Rechaza conflictos con otro cliente o claves de suscripción. Los enlaces compartidos no prueban identidad: origen TRACKING distinto de ACCOUNT/LEGACY. El seguimiento activo y el perfil permiten optar o retirar promociones sin perder avisos. Un navegador sin sesión puede revocar su permiso general en los ajustes del navegador. La desactivación del scope cliente no destruye el scope staff.
- Campañas: pushAudienceWhere exige customerOptIn y marketingOptIn, excluye staffOptIn, staffDevice y userId asociado. Los conteos y selección usan esa misma regla. Los anónimos solo cuentan si autorizan promociones expresamente. PC puede ser legítimo; se separa del móvil según agente de usuario (estimado), no se presenta como cliente único. Los clientes vinculados únicos son customerId distintos en audiencia comercial; no equivalen necesariamente a personas verificadas. La vista Audiencias conserva registros sin consentimiento comercial y diagnóstico colapsable; el resumen no muestra controles de dispositivo.
- Avisos: confirmado, preparación, listo para recoger/local, en camino, llegada, entregado a domicilio y cancelación. No horno, listo para domicilio ni cierre administrativo. Se usa el emisor existente customerOrderPush tanto para POS como checkout web y cambios de estado. Envío por pedido a suscripciones de cuenta previamente habilitadas o al permiso específico de ese pedido; nunca se usa un token para habilitar avisos de otros pedidos. Se verifica el cliente/estado actual y se reserva el hito antes de enviar, sin reenvíos retroactivos ni reintentos automáticos ambiguos. Una caída posterior a la reserva puede perder el aviso: la cola duradera/reintentos quedan pendientes de diseño. Los estados ya notificados antes de la migración no tienen reserva histórica; no se reenvían al activar permisos.
- No se cambia WhatsApp ni la lógica de los estados operativos. Pruebas reales requieren un pedido controlado, permiso nativo del navegador y verificación de cada hito; iOS requiere app agregada a inicio en versiones compatibles. No confundir recepción con aceptación del proveedor.


## Depuración selectiva de suscripciones antiguas (aprobada)

Herramienta manual `npm run push:cleanup-legacy`, desde el contenedor de alento-app actualizado con migración de consentimiento aplicada. Por defecto solo consulta y devuelve conteos, destino sin credenciales y huella SHA-256 de los candidatos. La fecha de corte es la aplicación real de la migración, no una fecha de calendario asumida. Candidatos: anónimos históricos sin consentimiento comercial, o clientes LEGACY sin entrega aceptada y sin pedido activo. En ambos casos se excluyen dispositivos internos, consentimientos comerciales y cualquier vínculo por pedido. Se conserva el registro técnico y se retira únicamente el scope cliente/identidad; no se borra la cuenta, pedido, historial, claves VAPID ni registros de campañas. El cliente deberá autorizar otra vez. No clasificar ausencia de aperturas como suscripción falsa. Los errores definitivos 404/410 siguen atendidos por el motor vigente.

Antes de aplicar: revisar conteos y destino, crear backup manual y verificar éxito, ejecutar en ventana tranquila evitando nuevas compras y cambios de suscripciones. Si la tabla CustomerPushSubscription tiene pendientes, la herramienta bloquea cualquier escritura hasta revisar su integración. Con la huella exacta del diagnóstico: `npm run push:cleanup-legacy -- --apply --backup-confirmed --confirm=HUELLA`. Si cambia la selección, exige un nuevo diagnóstico; transacción serializable y verificación de cantidad. No se ejecuta durante despliegue ni CI. No envía mensajes. El responsable realiza la operación en EasyPanel; confirmar antes de aplicar. No hay borrado irreversible de registros en este procedimiento.

## Archivo reversible de campañas

Migración aditiva `20261130010000_push_campaign_archive`: archivedAt, archivedById y archivedByName; las campañas existentes siguen activas. Historial permite Activas, Archivadas y Todas, con acción Retirar/Restaurar y confirmación usando ActionConfirmModal. PATCH /api/push-campaigns/[id]/archive requiere ADMIN, booleano archived, estado modificable y comparación atómica del estado previo. Auditoría central en la misma transacción (PUSH_CAMPAIGN_ARCHIVED / PUSH_CAMPAIGN_RESTORED); una repetición idempotente no duplica auditoría. No borra campañas, imágenes, aperturas, destinatarios ni suscripciones. No reenvía ni retira notificaciones ya entregadas.

Resumen comercial y campañas recientes, así como GET anterior, excluyen archivedAt no nulo; se filtran todos los agregados, incluso aperturas WEB registradas después del archivo. El filtro de archivo, audiencia y periodo del historial no modifica las métricas del resumen. Las aperturas históricas siguen registrándose para una eventual restauración. Salud del sistema conserva los fallos operativos reales y la auditoría conserva toda la trazabilidad; archivar no resuelve incidentes técnicos. No se archiva automáticamente ninguna campaña. Pruebas y validación productiva pendientes.

### Claridad del panel de audiencias

Diseño aprobado del resumen Push: separación de audiencias disponibles y composición, iconos de interfaz, conteos explícitos de dispositivos, clientes identificados únicos, explicación de permisos y estado vacío de audiencia comercial. El total incluye vinculados y sin vincular; no debe sumarse otra vez. Los equipos no clasificables pueden quedar fuera del desglose móvil/PC. El acceso desde el resumen restablece filtros anteriores para mostrar la audiencia seleccionada. Se reutilizan datos de la API y las mismas descripciones en creación de campaña. No se cambia la elegibilidad, los permisos, las métricas de archivo, el motor Push ni el esquema de base de datos. Sin logos generados. Validación visual pendiente de despliegue.
