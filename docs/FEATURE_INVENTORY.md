# Inventario funcional de Alentó App

Última actualización: **2026-11-29**

Este documento es el índice canónico entre lo que existe en `main` y la documentación funcional del proyecto. Su objetivo es evitar dos fallas:

1. implementar una función sin documentarla;
2. mantener documentación de una función que ya no existe o cambió de ruta.

Ante una discrepancia, revisar primero el código vigente, corregir el documento canónico del módulo y actualizar este inventario en el mismo cambio.

## Superficie pública

| Ruta | Estado | Función | Documento canónico |
| --- | --- | --- | --- |
| `/` | Activa | Home 1: bienvenida negra, botón Pide ahora y acceso a cuenta | `README.md`, `docs/SEO.md` |
| `/menu` | Activa | Catálogo público | `docs/CURRENT_STATE.md`, `docs/SEO.md` |
| `/menu/[slug]` | Activa | Página indexable de producto | `docs/SEO.md` |
| `/menu/categoria/[slug]` | Activa | Página indexable de categoría | `docs/SEO.md` |
| `/cart` | Activa | Carrito, selección de entrega, cupones y checkout público | `docs/PUBLIC_CHECKOUT_MAPS.md`, `docs/COUPONS.md` |
| `/club` | Condicional | Club Alentó para invitado/cliente; se oculta/redirige si Club está desactivado | `docs/CLUB_POINTS.md` |
| `/login` | Activa | Login unificado cliente/colaborador | `docs/AUTH_ROLES_AND_PUBLIC_APP.md` |
| `/cuenta` | Activa | Perfil privado de cliente | `docs/AUTH_ROLES_AND_PUBLIC_APP.md` |
| `/seguimiento/[token]` | Activa | Seguimiento firmado del pedido | `docs/DRIVERS.md`, `docs/PUBLIC_CHECKOUT_MAPS.md` |
| `/ubicacion` | Activa | Landing SEO de ubicación/horarios | `docs/SEO.md` |
| `/domicilios` | Activa | Landing SEO de cobertura/domicilios | `docs/SEO.md` |

## Laboratorio visual experimental

| Ruta | Acceso | Función |
| --- | --- | --- |
| `/home2` y `/home2/{menu,cart,club,cuenta}` | Público por URL directa; noindex | Tema navideño; catálogo real, configuración y carrito de prueba, Club condicional y cuenta simulada. No realiza ventas. |

Home 1 es la experiencia pública oficial. Ver `docs/HOME_VARIANTS.md`.

## Superficie interna

| Ruta | Acceso | Función | Documento canónico |
| --- | --- | --- | --- |
| `/interno` | ADMIN / POS / CASHIER | Punto de venta con borrador local persistente | `docs/POS.md`, `docs/POS_DRAFT_AND_WHATSAPP.md` |
| `/pedidos` | ADMIN / POS / CASHIER | Operación y edición de pedidos | `docs/ORDERS.md` |
| `/cocina` | ADMIN / KITCHEN | Producción | `docs/KITCHEN.md` |
| `/clientes` | ADMIN / POS | CRM operativo | `docs/CUSTOMERS.md` |
| `/interno/menu` | ADMIN | Administración del catálogo | `docs/MENU.md` |
| `/cupones` | ADMIN | Cupones, estadísticas y visibilidad por canal POS/Carrito | `docs/COUPONS.md` |
| `/caja` | ADMIN / CASHIER | Caja, ingresos, salidas, préstamos, nómina; reapertura de caja del día solo ADMIN | `docs/PAYMENTS_AND_CASH.md` |
| `/inventario` | ADMIN / CASHIER | Referencias, compras rápidas vinculadas a Caja, conteos y salidas guiados, piloto de descuento automático de bebidas y ficha individual paginada y valoración de existencias; registro de costo inicial solo ADMIN (GET/POST /api/inventario/[id]/trace); Recetas y costos, preparaciones internas y lotes (GET/POST /api/produccion-inventario) | `docs/INVENTORY.md` |
| `/turnos` | ADMIN | Calendario y costo de turnos | `docs/SHIFTS.md` |
| `/club-alento` | ADMIN | Configuración/administración de Club | `docs/CLUB_POINTS.md` |
| `/notificaciones` | ADMIN | Push manual + automatizaciones WhatsApp | `docs/PUSH_NOTIFICATIONS.md` |
| `/metricas` | ADMIN | Analítica propia e integraciones de medición | `docs/METRICS_AND_TRACKING.md` |
| `/auditoria` | ADMIN | Historial inmutable de acciones sensibles | `docs/AUDIT_LOG.md` |
| `/salud-sistema` | ADMIN | Salud técnica, alertas, jobs e integraciones | `docs/OBSERVABILITY.md` |
| `/configuracion` | ADMIN | Sede, horarios, domicilios, repartidores, clientes y pagos | `docs/CONFIGURATION.md` |
| `/personalizacion` | ADMIN | Imágenes de Home y hero público | `README.md`, `docs/CURRENT_STATE.md` |
| `/usuarios` | ADMIN | Usuarios, roles y permisos sensibles | `docs/AUTH_ROLES_AND_PUBLIC_APP.md` |
| `/masa` | ADMIN / KITCHEN | Preparación de masa exclusiva de Alentó, planificación por harina/bolas, borradores editables/eliminables con auditoría, registro de lotes ADN/salsa/masa y consulta de lote por ID | `docs/ALENTO_EXCLUSIVE_MODULES.md` |

## Repartidor

| Ruta | Acceso | Función | Documento canónico |
| --- | --- | --- | --- |
| `/repartidor` | DRIVER / DISPATCH | Home, solicitudes, mapa, desempeño y cartera | `docs/DRIVERS.md` |
| `/repartidor/pedido/[token]` | enlace firmado + flujo autorizado | Checklist, navegación y estados de entrega | `docs/DRIVERS.md` |

## Rutas auxiliares activas

- `/pedidos/[id]/imprimir`: impresión térmica de pedido.
- `GET /api/orders/[id]/receipt-image`: comprobante PNG generado en servidor.
- `/caja/nomina/[id]/imprimir`: comprobante de pago de nómina.
- `/setup/admin`: bootstrap del primer ADMIN; deja de permitir creación después del primer usuario.
- `/sin-acceso`: salida controlada por permisos.
- `/integraciones/chatwoot`: Dashboard App exclusivo de la instalación de Alentó; ver `docs/ALENTO_EXCLUSIVE_MODULES.md`.

## Capacidades transversales implementadas

### Pedidos programados

Implementados en POS, Pedidos, Cocina, impresión, despacho y Repartidor.

- `Order.scheduledFor`;
- validación contra horario de servicio;
- fecha comercial de venta: `scheduledFor` cuando existe, `createdAt` en pedidos inmediatos;
- Caja excluye del día actual ventas programadas para otra fecha;
- cobro real bloqueado antes de la fecha programada;
- ingreso a Cocina 30 minutos antes;
- estados y despacho/repartidor bloqueados antes de la ventana;
- el pedido continúa visible y editable/reprogramable/cancelable antes de iniciar preparación.

Documentos: `docs/POS.md`, `docs/ORDERS.md`, `docs/KITCHEN.md`, `docs/PAYMENTS_AND_CASH.md`.

### Devoluciones auditables

Pedidos y Caja soportan devoluciones parciales y totales sin borrar el cobro original.

- `PaymentRefund` conserva valor, medio, motivo, referencia, fecha y responsable;
- refund idempotente para evitar duplicados;
- `PAYMENT_REFUNDED` queda visible en Auditoría;
- Caja conserva la entrada original por `paidAt` y muestra la devolución por `refundedAt`;
- el cierre esperado descuenta devoluciones;
- saldo, edición y cancelación usan dinero neto recibido;
- un pago con devoluciones queda protegido contra borrado físico;
- la cancelación de un pedido cobrado requiere devolver primero el saldo neto recibido.

Documento: `docs/PAYMENTS_AND_CASH.md`.

### Edición estructurada de pedidos

Pedidos puede modificar cantidades, notas, agregar productos configurables y reabrir pizzas existentes, incluidas pizzas de dos sabores. La configuración se normaliza server-side y las líneas históricas sin `productId` mantienen compatibilidad.

Documentos: `docs/ORDERS.md`, `docs/ORDER_DATA_INTEGRITY.md`.

### Reparto y GPS

Incluye disponibilidad, autoasignación atómica, capacidad simultánea, geocerca, GPS, checklist persistente, navegación, rutas múltiples, seguimiento del cliente, desempeño y cartera.

Documento: `docs/DRIVERS.md`.

### Push y WhatsApp

`/notificaciones` contiene dos áreas:

- campañas Web Push manuales con audiencia, imagen, acción y métricas;
- automatizaciones WhatsApp transaccionales.

Documento: `docs/PUSH_NOTIFICATIONS.md`.

### Turnos y nómina

`WorkShift` alimenta el pago desde Caja. Un pago de nómina crea salida, `PayrollPayment`, relación con turnos y descuentos de préstamos cuando aplican. La eliminación del movimiento, mientras la sesión siga abierta, revierte de forma transaccional sus efectos.

Documentos: `docs/SHIFTS.md`, `docs/PAYMENTS_AND_CASH.md`.

### Cupones por canal

Cupones soporta un interruptor maestro y visibilidad independiente en POS/Carrito. POS y WEB comparten elegibilidad canónica con `normalizeOrderLine`; el checkout público usa `/api/public-checkout/eligibility` y nunca descuenta domicilio.

Documento: `docs/COUPONS.md`.

### Club Puntos activable

`club_alento_settings.enabled` controla si Club aparece en la navegación pública y si se acreditan puntos nuevos. Desactivarlo no borra saldos existentes ni bloquea otros efectos del cierre de pedidos.

Documento: `docs/CLUB_POINTS.md`.

### Auditoría administrativa

`/auditoria` permite al ADMIN consultar el historial inmutable de acciones sensibles sobre pedidos, estados, pagos, Caja, usuarios/roles, cupones y configuración.

La presentación visible usa español Colombia mientras los códigos técnicos persistidos conservan compatibilidad.

Documento: `docs/AUDIT_LOG.md`.

### Observabilidad de producción

`/salud-sistema` concentra salud técnica, request IDs, alertas agregadas, estado de PostgreSQL, Notifier, Web Push, Google Maps y trabajos programados.

Endpoints principales:

- `GET /api/health`;
- `GET /api/observability/summary`;
- `POST /api/observability/test`;
- `PATCH /api/observability/incidents/[id]`;
- `POST /api/observability/client-error` (público con rate limit).

Documento: `docs/OBSERVABILITY.md`.

### Rendimiento de navegación pública

- la navegación inferior cambia visualmente desde el primer toque y mantiene prefetch;
- `/cart` y `/club` disponen de `loading.tsx`;
- `/cart` carga diferidamente `PublicCheckoutDelivery` y `PublicCheckoutCustomer`;
- Club invitado no realiza `router.refresh()` periódico.

### SEO público

Existen metadata, sitemap, robots, datos estructurados, páginas de producto/categoría y landings locales `/ubicacion` y `/domicilios`.

Documento: `docs/SEO.md`.

## APIs y servicios de soporte sin página propia

Estas rutas forman parte de capacidades ya documentadas y no representan módulos independientes:

- `GET /api/health`: health check de despliegue; ver `docs/DEPLOYMENT.md`.
- `/api/catalog` y `/api/menu-admin`: proyección pública/operativa y administración del catálogo; ver `docs/MENU.md`.
- `/api/coupons` y `/api/coupons/[id]`: administración/consulta de cupones por canal; ver `docs/COUPONS.md`.
- `/api/discount/eligibility`: elegibilidad interna de descuentos POS; protegida para operación.
- `/api/public-checkout/eligibility`: elegibilidad pública segura del carrito WEB; ver `docs/COUPONS.md`.
- `/api/club-settings`: GET de configuración Club y PUT protegido para ADMIN; ver `docs/CLUB_POINTS.md`.
- `IngredientGroup`: subcategorías administrables para ingredientes, consumidas dinámicamente por Arma Tu Pizza en cliente y POS; ver `docs/MENU.md`.
- `/api/product-images` y `/api/product-images/[id]`: carga persistente y entrega pública de imágenes oficiales de producto; ver `docs/MENU.md`.
- `/api/public-home` y `/api/public-home-admin`: Home/personalización pública.
- `/api/public-store-status`: estado público de apertura/cierre.
- `/api/notification-templates`, `/api/notification-images`, `/api/push-campaigns` y `/api/push`: infraestructura de notificaciones; ver `docs/PUSH_NOTIFICATIONS.md`.
- `/api/internal/notification-jobs/run`: ejecución interna de trabajos de notificación programados.
- `/api/receipt-logo` y `/api/orders/[id]/receipt-image`: soporte de impresión/PNG; ver `docs/ORDERS.md`.
- `/api/analytics/delivery-zones`: analítica de zonas; ver `docs/DELIVERY_ZONE_ANALYTICS.md`.
- `/api/dough-preparations`: persistencia del módulo exclusivo de masa; ver `docs/ALENTO_EXCLUSIVE_MODULES.md`.

## Integraciones externas

No existe una integración operativa activa con marketplaces externos.

Las extensiones propias vigentes de Alentó —Chatwoot, notifier/WhatsApp y módulo de masa— están delimitadas en `docs/ALENTO_EXCLUSIVE_MODULES.md`.

### Compatibilidad histórica de OrderSource

`OrderSource` conserva un valor legacy de marketplace en Prisma únicamente por compatibilidad con PostgreSQL/datos históricos. No existe ruta, UI, credencial ni flujo operativo que lo utilice. No retirar valores de enum sin migración versionada y tratamiento controlado de filas históricas.

## Regla documental obligatoria

Todo cambio funcional debe incluir, en el mismo trabajo:

1. código;
2. documento canónico del módulo;
3. este inventario si cambia una ruta, módulo, acceso o capacidad transversal;
4. `docs/CURRENT_STATE.md` si cambia el estado general del producto;
5. `docs/DEPLOYMENT.md` si cambia infraestructura, variables o schema.

No considerar una función terminada si falta su actualización documental.

Nota histórica: el visor web integrado del POS fue retirado mediante PR #20 (2026-11-14). No es una capacidad vigente; ver `docs/POS_WEB_VIEWER.md` como registro histórico.

## Home 2 navideña — 2026-11-29

Primera iteración visual experimental, accesible por URL directa sin autenticación: portada con botón Pide ahora e inicio de sesión de prueba, imágenes vigentes de Personalización, menú real con búsqueda, categorías y detalle, configuradores compartidos y carrito temporal aislado en memoria; Club respeta habilitación real. No se crean pedidos, pagos, OTP ni cambios en Home 1. Pendientes: validar en navegador y aprobar ajustes, checkout simulado y selector de versión. Ver `docs/HOME_VARIANTS.md`.

Acceso de prueba Home 2: público por URL directa desde 2026-11-29 por autorización del responsable. Se conserva noindex, aislamiento de carrito y simulación de cuenta; no se habilita checkout real. Home 1 y permisos internos permanecen intactos.

## Bienvenida oficial Home 1 — 2026-11-29

Por aprobación del responsable tras la prueba móvil de Home 2, se actualiza únicamente la portada `/`: tema negro, logo original, eslogan, botón Pide ahora (sin deslizar) hacia `/menu` y acceso Inicia sesión hacia `/cuenta` (login real para invitados). Conserva imágenes configuradas, horario/cierre, contacto, SEO, PWA y redirección de colaboradores. Home 2 permanece experimental sin cambios. Validación en navegador pendiente de despliegue. Ver `docs/HOME_VARIANTS.md`.

## Centro de notificaciones PWA — 2026-11-29

Etapas 1–3: interfaz por cuatro vistas, conteos completos de suscripciones, audiencias vinculadas/anónimas, paginación server-side, filtros, revisión antes del envío y prueba genérica de un único dispositivo. Historial con estado parcial derivado. Sin cambios en esquema, VAPID, WhatsApp ni flujos transaccionales. Pendientes fiabilidad avanzada y programación; ver `docs/PUSH_NOTIFICATIONS.md`.

Ajuste comercial del Centro Push (2026-11-29): creación manual limitada a clientes (todos, vinculados, sin vincular) y domiciliarios, validada en servidor; historial y diagnóstico de otros roles conservados. Estado Web Push y Actualizar integrados en el encabezado de marca. No altera avisos operativos automáticos ni base de datos. Ver `docs/PUSH_NOTIFICATIONS.md`.

## Autorización contextual Push — 2026-11-29

Consentimiento comercial separado de avisos operativos; autorización desde seguimiento firmado y confirmación, control en perfil, exclusión de dispositivos staff en campañas, origen y métricas por dispositivo, deduplicación de hitos de pedido. Migración aditiva `20261129230000_order_push_consent`; realizar backup previo, verificar CI y `prisma migrate deploy` durante el arranque. Se conservan suscripciones y claves VAPID; no se presumen permisos comerciales antiguos. Ver `docs/PUSH_NOTIFICATIONS.md`. Validación productiva pendiente.

Archivo reversible de campañas Push: acciones `PUSH_CAMPAIGN_ARCHIVED` y `PUSH_CAMPAIGN_RESTORED` auditadas; campañas archivadas fuera de métricas comerciales y resumen, recuperables desde Historial. Migración aditiva `20261130010000_push_campaign_archive`. Conserva historial, aperturas, suscripciones y avisos operativos. Ver `docs/PUSH_NOTIFICATIONS.md`.

- Inventario: editor ADMIN de referencias y equivalencias G/ML (POST /api/inventario, EDIT); selectores de referencias con búsqueda en recetas y movimientos. Ver docs/INVENTORY.md.

## Recetas comerciales de pizza (2026-12-02)
Configuración ADMIN en Inventario > Recetas y costos > Especialidades: bases por tamaño, especialidades, adicionales y bordes, avance por tamaño, selector de insumos, cantidades en unidad base, condición por canal y etapa producción/empaque. Usa IDs del catálogo. Las masas se vinculan por diámetros oficiales 20/27/36/41 CM a las salidas de DOUGH; se requiere 1 masa correcta para confirmar la base. No se inventan cantidades. Queso, salsa y empaques se seleccionan manualmente. Especialidad hereda base y agrega ingredientes o sustituye cantidades heredadas (0 excluye), sin sustituir masa. Adicional y borde registran consumos incrementales, incluso cero con confirmación explícita. Cambiar base vuelve a borrador las especialidades confirmadas. Guardar y confirmar son exclusivamente administrativos.
GET/POST /api/inventario/recetas-pizza: SAVE y ESTIMATE. Control de revisión y bloqueos, unidad/categoría protegidas por vínculo, auditoría, costo promedio vigente por canal calculado en servidor. Costo pendiente si faltan datos. No modifica saldos, movimientos, pedidos, precios ni Caja. No activa descuentos ni reservas. Bebidas conservan comportamiento vigente. Mitades, combos, Arma Tu Pizza, consumo real por estado, mermas y costos históricos requieren fase posterior aprobada. Migración aditiva 20261202040000_inventory_pizza_recipes, sin backfill ni variables nuevas. Validar lint, typecheck, test, build, migración, permisos, concurrencia, condiciones, costos y responsive antes de desplegar. Ver docs/INVENTORY.md.

### Anulación auditada de movimientos manuales
ADMIN puede anular desde la ficha el último PURCHASE, OUT o COUNT manual del día Colombia, dentro de la sesión abierta, sin saldo negativo resultante, sin valoración posterior ni dependencias. Excluye ventas, reintegros, activación y lotes. POST trace action VOID requiere confirmación y motivo. Transacción bloquea referencia, compra y sesión de Caja; conserva original con voidedAt y crea MANUAL_REVERSAL enlazada por reversalOfId, restaura saldo y costo anterior usando el mismo motor (productionRestoreCost es el campo de restauración exacta también para anulación manual). Compra original permanece para historial; se excluye de totales activos y pendientes, se bloquea PAY. Si la salida vinculada es INVENTORY_PURCHASE y del día/sesión vigente, se desvincula y elimina únicamente ese gasto con auditoría before; si es MANUAL histórico, solo se desvincula y conserva el gasto. No constituye devolución física. Se conserva información de pago anterior y auditoría de original/reversión/valoración. Migración aditiva 20261203010000_inventory_movement_void; verificar CI, cierre concurrente, reintentos, permisos, compras crédito/contado/históricas y costo antes de desplegar. No se ejecutan anulaciones en producción por el despliegue.

### Inventario — saldo inicial desde Ingreso (2026-12-03)
ADMIN puede seleccionar Compra, Saldo inicial o Ajuste desde Ingreso. Saldo inicial añade exclusivamente cantidad anterior no contabilizada y costo unitario acreditado; no crea compra, pago, gasto ni cuenta por pagar. Ajuste reutiliza COUNT. INITIAL es un movimiento propio, auditado, idempotente y bloqueado por referencia, verifica saldo/unidad esperados; costo de entrada con ocho decimales y promedio ponderado en el motor existente. Si el saldo anterior tiene costo desconocido, la valoración permanece pendiente. Preparaciones conservan ingreso por lote. Historial y ficha distinguen INITIAL; anulación sujeta a restricciones manuales existentes. Migración aditiva 20261203020000_inventory_initial_stock; validar Quality CI, migración, permisos, reintentos, Caja cerrada, compras previas y responsive antes de desplegar manualmente. Carga masiva queda para etapa posterior.

### Inventario — piloto comercial de bases y acompañantes (2026-12-03)
ADMIN configura referencias individuales desde Existencias > Descuento automático por ventas. Seleccionar solo masas, cajas, láminas, queso, salsa, Muu, arequipe y Porta Pizza aprobados; no hay selección automática por nombre. Solo recetas BASE/SIDE confirmadas, vigentes, condiciones ALL y unidades válidas; variantes SIDE activas excluidas. Especialidades, bordes y adicionales no participan; bebidas conservan lógica. Indicador por referencia activo si pertenece a una receta elegible seleccionada o bebida activa; si receta deja de ser elegible se muestra por revisar. Configuración sin cambios de saldo; nuevas referencias inician desactivadas. Nuevos pedidos POS/WEB capturan mapa por ID de tamaño/producto y cantidades en milésimas, con líneas de combos y mitades/personalizadas sin duplicar sabores. InventoryOrderTracking conserva mapping/applied de bebidas y añade commercialMapping/commercialApplied opcionales; pedidos históricos sin mapa comercial no se importan. Comparte motor, bloqueo de pedido/referencias, transacción, auditoría SALE/SALE_RETURN y permite saldo negativo sin bloquear ventas. Ediciones antes de preparar ajustan diferencia; desde PREPARING preservan consumos previos y descuentan aumentos, cancelaciones comerciales no reintegran automáticamente desde PREPARING por incertidumbre física (conciliar con conteo si se confirma devolución); bebidas conservan reglas previas. Pausa/configuración afecta pedidos nuevos, anteriores mantienen snapshot. Migración aditiva 20261203030000_inventory_commercial_pilot, sin activación en migración. Validar Quality CI, pruebas PostgreSQL reales, POS/WEB/combos, cantidades decimales, cancelaciones, ediciones, concurrencia, permisos, Caja sin cambios y visual; conciliar existencias disponibles antes de activar en producción.

### Producción con existencias negativas (2026-12-03)
PREVIEW y POST de producción (DOUGH, ADN, SAUCE) permiten consumir insumos desde cualquier saldo y registrar resultados sobre saldos negativos, sin quitar validaciones de receta, unidades, rendimiento, permisos, revisión de huella, bloqueo transaccional ni idempotencia. El faltante se advierte en la revisión con saldo final por referencia, no bloquea el lote físicamente elaborado. Si un insumo no cubre el consumo, su costo de lote queda desconocido aun si parte del saldo tenía promedio; se conserva aceptación explícita de valoración pendiente. No se inventan costos ni compras ni gastos de Caja. Los ingresos de producción compensan saldos negativos según motor existente; los movimientos históricos no se reescriben. Se conserva la reversión restringida. Sin migraciones. Validar Quality CI y pruebas de lotes con saldo cero/negativo, recuperación parcial/total, costos pendientes, reintentos, permisos y concurrencia antes de EasyPanel.
