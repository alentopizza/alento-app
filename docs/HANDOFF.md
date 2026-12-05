# Handoff y continuidad del proyecto

Producción desde 2026-11-29: nueva VPS, mismo repositorio oficial `alentopizza/alento-app` y rama `main`. EasyPanel `app_alento`, PostgreSQL 18, app y notifier en red privada. Chatwoot y Make permanecen externos. Ver `docs/MASTER_MIGRATION_GUIDE.md` (registro de ejecución), `docs/INSTALLATION_AND_RECOVERY.md` y `docs/BACKUPS_AND_RECOVERY.md`. WhatsApp y Push reales confirmados por el responsable; backups horario y diario manuales exitosos. Pendientes: verificar ejecuciones automáticas, restore aislado, Make, y ausencia de escrituras/polling del origen.

Última actualización: **2026-11-29**

Este documento permite que una nueva persona, desarrollador o IA retome Alentó App sin depender del historial de conversaciones.

## Lectura obligatoria

Leer en este orden:

1. `AGENTS.md`
2. `README.md`
3. `docs/MASTER_MIGRATION_GUIDE.md` cuando el objetivo sea trasladar la infraestructura a otra VPS; define alcance, dependencias y orden obligatorio.
4. `docs/INSTALLATION_AND_RECOVERY.md` — inventario de infraestructura, variables, instalación y recuperación en otra VPS.
5. `docs/HARDENING_CHECKLIST.md`
6. `docs/CURRENT_STATE.md`
7. `docs/FEATURE_INVENTORY.md`
8. `docs/PRODUCTION_READINESS.md` como baseline histórico
9. `docs/ALENTO_EXCLUSIVE_MODULES.md`
10. `docs/ROADMAP.md`
11. documento canónico del módulo a modificar
12. `docs/ARCHITECTURE.md`
13. `docs/ORDER_DATA_INTEGRITY.md`
14. `docs/AUTH_ROLES_AND_PUBLIC_APP.md`
15. `docs/CONFIGURATION.md`
16. `docs/DRIVERS.md`
17. `docs/PAYMENTS_AND_CASH.md`
18. `docs/METRICS_AND_TRACKING.md`
19. `docs/PUSH_NOTIFICATIONS.md`
20. `docs/MAPS_VISUAL_SYSTEM.md`
21. `docs/COUPONS.md`
22. `docs/CLUB_POINTS.md`
23. `docs/DEPLOYMENT.md`
24. `prisma/schema.prisma`
25. archivos del módulo que se vaya a modificar.

Después revisar commits recientes de `main`.

## Ciclo de hardening en curso

El checklist canónico vive en `docs/HARDENING_CHECKLIST.md`.

Regla obligatoria durante este ciclo: trabajar **un punto a la vez** y no iniciar el siguiente hasta que el punto actual esté implementado, validado, documentado y el usuario autorice continuar.

Estado al 2026-10-26:

- #1 Builds reproducibles: completado;
- #2 CI automatizada: completado;
- #3 Pruebas automatizadas críticas: completado (31 tests / 5 archivos);
- #4 Baseline Prisma + migraciones seguras: completado y redeploy final confirmado;
- #5 Backups y restauración verificada: completado; Google Drive remoto, backup horario/diario y restore real validados.
- #6 Seguridad de sesiones y rate limiting: completado y validado en producción;
- #7 Idempotencia de operaciones críticas: completado y validado en producción.
- #8 Audit Log: completado y validado en producción.
- #9 Observabilidad: completado y validado en producción.
- ajuste previo a #10 — pedidos programados/fecha efectiva de venta: validado en producción;
- #10 Refund / devoluciones auditables: implementación base desplegada; revisión integral previa a pruebas detectó correcciones de consistencia agrupadas en PR #7, integradas en main mediante PR #7 el 2026-10-29; validación productiva final pendiente de evidencia.

Si se retoma el proyecto en una nueva conversación, continuar desde el primer punto no completado del checklist.

## Backups verificados

Documento canónico: `docs/BACKUPS_AND_RECOVERY.md`.

Estado operativo:

- RPO objetivo 1 hora;
- RTO objetivo 2 horas;
- backup horario remoto con retención 48;
- backup diario remoto con retención 30;
- proveedor Google Drive `Alentó Pizza Backups`;
- restore real validado en PostgreSQL temporal;
- `npm run db:verify-restore` confirmó lectura correcta de datos;
- servicio temporal eliminado al terminar.

Nunca probar Restore sobre `alento-db`.

## Seguridad #6 completada

Documento canónico: `docs/SECURITY_HARDENING.md`.

Estado:

- `User.sessionVersion` implementado;
- middleware interno valida usuario/roles/versión contra DB;
- sesiones legacy se migran silenciosamente;
- rate limiting persistente implementado;
- migración Prisma aplicada;
- CI completo verde con 35 tests;
- revocación inmediata validada en producción con colaborador no ADMIN.

El siguiente punto es #7 Idempotencia de operaciones críticas y no debe iniciarse sin autorización explícita del usuario.

## Idempotencia #7 completada

Documento canónico: `docs/IDEMPOTENCY.md`.

Estado:

- `Idempotency-Key` implementado para pedidos POS, pedidos WEB y pagos;
- claves/hash persistidos con índices únicos;
- advisory lock para creación de pedidos;
- row lock + recálculo de saldo para pagos;
- replays no repiten efectos secundarios;
- hotfix Prisma para retorno `void` del advisory lock aplicado;
- **44 tests / 8 archivos**;
- CI completo verde;
- pedido POS, pedido WEB, registro de pagos y eliminación de pagos validados en producción.

El siguiente punto es #8 Audit Log y no debe iniciarse sin autorización explícita del usuario.

## Audit Log #8 completado

Documento canónico: `docs/AUDIT_LOG.md`.

Estado:

- modelo `AuditLog` y migración aplicados;
- append-only reforzado mediante trigger PostgreSQL;
- sanitizador de secretos central;
- auditoría transaccional para pedidos, descuentos, pagos, Caja, usuarios/roles, cupones y configuración;
- Cocina y Repartidor cubiertos en sus transiciones directas de estado;
- pantalla ADMIN `/auditoria`;
- API ADMIN de solo lectura;
- AuditLog incluido en verificación de restore;
- presentación visible en español Colombia mediante `src/lib/auditPresentation.ts`;
- validación productiva real confirmada:
  - pedido #801: Horneando → Listo;
  - pago real de $14.900 en Efectivo;
  - actor, fecha, entidad y origen correctos;
- CI final del #8: `40605413080`, 10 archivos / 51 tests, build verde.

El #9 Observabilidad ya está implementado; falta validarlo en producción antes de iniciar #10.

## Observabilidad #9 completada

Documento canónico: `docs/OBSERVABILITY.md`.

Estado:

- request IDs por solicitud;
- logs estructurados JSON;
- modelo `OperationalIncident`;
- agregación por fingerprint;
- resolución y reapertura automática;
- captura frontend y backend;
- `GET /api/health` ampliado;
- pantalla ADMIN `/salud-sistema`;
- monitoreo de PostgreSQL, Notifier, Web Push, Google Maps, jobs, Push y webhooks;
- incidentes incluidos en `db:verify-restore`;
- migración `20261028001500_observability_operational_incidents`;
- CI final `40610330977`: 11 archivos / 54 tests, cero drift y build verde;
- validación productiva:
  - Sistema operativo con 0 alertas activas;
  - alerta segura generada correctamente;
  - estado cambió a Operativo con alertas;
  - alerta visible con diagnóstico;
  - alerta marcada como resuelta;
  - sistema volvió a 0 advertencias;
  - alerta visible en resueltas recientemente.

El usuario autorizó iniciar #10 el 2026-10-27. El PR #6 fue mergeado a `main` con Quality CI `40615841655` en verde y el redeploy en EasyPanel fue confirmado por el usuario. No debe considerarse cerrado hasta validar el flujo productivo de devoluciones.

## Pedidos programados — ajuste previo a #10

Estado: implementado, CI verde y validado en producción por el usuario.

Quality CI: `40614116593` — 11 archivos / 56 tests, cero drift y build verde.

Regla comercial:

```text
pedido inmediato  → fecha de venta = createdAt
pedido programado → fecha de venta = scheduledFor
```

Consecuencias:

- Caja ya no atribuye una venta futura al día en que se creó;
- la venta aparece en el día programado;
- el dinero real continúa entrando por `Payment.paidAt`;
- pagos reales se bloquean si el pedido está programado para otro día;
- estados/Cocina/reparto se bloquean hasta 30 minutos antes;
- el pedido permanece visible y puede editarse, reprogramarse, imprimirse o cancelarse.

Pedido de validación sugerido:

- usar el pedido programado real existente;
- comprobar Caja Hoy;
- comprobar Caja para su fecha programada;
- comprobar tarjeta PROGRAMADO y bloqueos de cobro/estado.

No iniciar #10 hasta cerrar esta validación.

## Fuente de verdad

Orden de prioridad:

```text
1. comportamiento actual del código
2. prisma/schema.prisma
3. documento canónico del módulo
4. CURRENT_STATE / ROADMAP
5. historial de commits
6. historial de chats
```

Si documentación y código discrepan, verificar el comportamiento real y actualizar la documentación en el mismo bloque.

## Protocolo de cambio seguro

Alentó App está en producción. Antes de modificar cualquier módulo:

1. leer `AGENTS.md` y el documento canónico del módulo;
2. buscar primero si la acción, regla, componente, endpoint, parser, validador o helper ya existe;
3. identificar y reutilizar la fuente de verdad existente antes de crear un flujo nuevo;
4. revisar los archivos de UI, API, tipos y helpers directamente relacionados;
5. revisar `prisma/schema.prisma` si el cambio toca persistencia;
6. buscar referencias del tipo, campo, estado o función que se va a cambiar;
7. revisar los commits recientes del área para detectar decisiones todavía en transición;
8. definir explícitamente qué comportamiento actual debe permanecer intacto.

Durante la implementación:

- preferir una solución de sistema sobre parches aislados, pero aplicar cambios incrementales que no arriesguen la operación actual;
- si existe una forma más simple, mantenible o coherente con la arquitectura, explicarla y usarla salvo que contradiga una decisión explícita;
- mantener una única fuente de verdad para tipos y reglas compartidas; si existe una implementación reutilizable, extenderla en vez de crear un flujo paralelo;
- no duplicar helpers, tipos globales o lógica de Google Maps/autenticación si ya existe un módulo compartido;
- si una decisión afecta varias superficies, actualizar todas en el mismo bloque: UI, API, persistencia, documentación y estados derivados.

Antes de considerar terminado un cambio:

- actualizar `docs/FEATURE_INVENTORY.md` si cambió una ruta, módulo, acceso o capacidad transversal;

- buscar referencias antiguas que hayan quedado obsoletas;
- revisar inicializadores, ramas alternativas y estados vacíos;
- comprobar implicaciones para POS, WEB, Clientes, Club, Caja, Cocina o Pedidos cuando compartan datos;
- verificar si el cambio de schema requiere sincronización de Prisma y revisar `package.json`/`docs/DEPLOYMENT.md` antes de indicar pasos manuales;
- revisar TypeScript de los componentes relacionados para evitar cadenas de errores de build;
- actualizar documentación canónica y `HANDOFF.md` si cambia una regla de negocio.

En el despliegue actual, `npm run start` ejecuta `prisma migrate deploy && next start -p 3000`. Por tanto, todo cambio de `prisma/schema.prisma` debe incluir una migración nueva en `prisma/migrations`. No usar `db push` como mecanismo normal de producción.

Este protocolo existe para evitar iteraciones donde un cambio funcional correcto genere regresiones por tipos, imports, estados derivados o contratos desalineados entre módulos.
## Cambios recientes que no deben perderse — 2026-10-26

### Cupones

- `Coupon.active` es el interruptor maestro.
- `Coupon.visibleInPos` controla POS.
- `Coupon.visibleInCart` controla checkout público.
- cupones existentes: POS visible por defecto, carrito oculto por defecto.
- POS y WEB calculan elegibilidad con `normalizeOrderLine`.
- `/api/discount/eligibility` es interno; el cliente usa `/api/public-checkout/eligibility`.
- el domicilio nunca recibe descuento de cupón.
- si todo el carrito está en promoción/no elegible, la app no muestra cupones y explica que la compra no aplica.
- la selección pública de cupón vive en Entrega/Totales, no en Tus datos.

Documento canónico: `docs/COUPONS.md`.

### Rendimiento de la app pública

- `PublicMobileNav` responde visualmente desde el primer toque y precarga destinos.
- `/cart` y `/club` tienen estados `loading.tsx`.
- `/cart` carga de forma dinámica `PublicCheckoutDelivery` y `PublicCheckoutCustomer`; no volver a hacer imports estáticos sin medir el impacto.
- Club invitado no usa refresco completo periódico; autenticado usa una frecuencia más conservadora.

### Club Puntos

- `club_alento_settings.enabled` es el interruptor maestro.
- al desactivar Club: se oculta de navegación, `/club` redirige a `/menu` y se pausan nuevas acreditaciones.
- no borrar saldos/movimientos históricos al desactivar.
- desactivar Club no debe cortar otros efectos de cerrar un pedido `COMPLETED`.

### Arranque

Comando vigente:

```bash
prisma migrate deploy && next start -p 3000
```

Baseline activa:

`20261026190500_baseline`

Los backfills de ganancias de repartidor e IngredientGroup son históricos/manuales y no deben reintroducirse en cada arranque.

## Módulos cerrados

Están cerrados para la etapa operativa actual:

- Punto de venta;
- Pedidos;
- Cocina;
- Clientes;
- Menú.

Documentos canónicos:

- `docs/POS.md`
- `docs/ORDERS.md`
- `docs/KITCHEN.md`
- `docs/CUSTOMERS.md`
- `docs/MENU.md`

"Cerrado" no significa congelado para siempre. Significa que:

- el flujo aprobado ya existe;
- no se debe rediseñar por iniciativa propia;
- bugs sí se corrigen;
- pequeñas mejoras visuales sí pueden hacerse;
- cambios estructurales requieren solicitud explícita;
- toda modificación debe respetar reglas de no regresión.

## Mapa para reconstrucción

### Punto de venta

Ruta: `/interno`

La raíz `/` corresponde a la experiencia pública del cliente.

Entrada principal:

- `src/components/StructuredPosPageV2.tsx`

Dependencias críticas:

- `GET /api/catalog`
- `POST /api/orders`
- `src/lib/orderLineNormalizer.ts`
- `src/lib/orderConfiguration.ts`
- `src/lib/orderCode.ts`

Responsabilidad: construir una orden válida y estructurada.

### Pedidos

Ruta: `/pedidos`

Archivos principales:

- `src/app/pedidos/page.tsx`
- `src/components/OrdersCardsDashboardV3.tsx`
- `src/components/OrderEditStructuredAdder.tsx`
- `src/components/ActionConfirmModal.tsx`

Responsabilidad: administrar una orden ya creada, pagos, cliente, impresión, cancelación, eliminación y estados posteriores a Cocina.

### Cocina

Ruta: `/cocina`

Archivos principales:

- `src/app/cocina/page.tsx`
- endpoints de prepared/status en `src/app/api/orders/[id]/...`
- `src/lib/orderPresentation.ts`
- `src/lib/orderWorkflow.ts`

Responsabilidad: preparación, no finanzas.

### Clientes

Ruta: `/clientes`

Archivos principales:

- `src/app/clientes/page.tsx`
- `src/app/api/customers/**`
- `src/lib/customerCsv.ts`

Responsabilidad: CRM operativo, historial y administración de datos.

### Menú

Ruta: `/interno/menu`

Archivos principales:

- `src/app/interno/menu/page.tsx`
- `src/app/api/menu-admin/route.ts`
- `src/app/api/catalog/route.ts`

Responsabilidad: administrar el catálogo que consume POS.

Regla crítica:

```text
Category.name = nombre visible
Category.slug = identificador interno estable
Product.categoryId = relación real
Product.type = comportamiento estructural
```

No confundir estos conceptos.

## Dependencias entre módulos

```text
Menú
  ↓
/api/catalog
  ↓
POS
  ↓
Order + OrderItem.configuration
  ↓
Pedidos
  ↓
Cocina
  ↓
Estados posteriores / Caja
```

Clientes se relaciona con Order mediante `customerId`, pero no debe ser utilizado como usuario interno.

## Integridad estructurada

Cada orden debe guardar de forma estructurada qué se vendió.

No reemplazar configuración por texto de ticket.

Pizzas y combos deben conservar IDs reales y snapshots de tamaño, sabores, porciones, bordes, modificadores, grupos, opciones y cantidades.

Esta estructura alimenta:

- Cocina;
- impresión;
- edición;
- inventario futuro;
- recetas;
- costos;
- rentabilidad.

## Menú: reglas que una IA no debe inferir

- renombrar categoría no cambia slug;
- categorías base pueden moverse/renombrarse pero no eliminarse;
- categoría personalizada solo se elimina vacía;
- el orden de categorías viene de `Category.sortOrder`;
- el orden normal de productos viene de `Product.sortOrder`;
- Destacados usa `Product.featured` y orden propio en `AppSetting`;
- una categoría personalizada crea actualmente productos `STANDARD`;
- `ProductType` todavía es enum fijo;
- modificadores avanzados son backlog, no comportamiento implementado;
- extras están deshabilitados para pizzas de dos sabores hasta definir alcance por mitad.

## Pagos y Caja

Medio previsto no significa ingreso.

- `PENDING`: intención.
- `PAID`: dinero recibido.

Caja solo debe contar `PAID`.

## Consecutivo

`Order.id` es técnico.

Usar `Order.sequenceNumber` + `Order.source`.

No reutilizar números eliminados.

## Estados

Domicilio:

```text
PREPARING → PREPARED → READY → OUT_FOR_DELIVERY → ARRIVED → DELIVERED → COMPLETED
```

Recoger/Local:

```text
PREPARING → PREPARED → READY → COMPLETED
```

Cocina controla únicamente la preparación hasta `PREPARED`.

Convención operativa:

- `PREPARING` = Preparando en Cocina;
- `PREPARED` = Horneando y ya fuera del tablero de Cocina;
- `READY` = salió del horno / listo.

El hornero/operación realiza `PREPARED → READY`. No devolver esa acción a Cocina.

## Eliminaciones

### Pedido

```text
Activo → Cancelar → Eliminar
```

### Producto

No eliminar si tiene historial o dependencias de combo.

### Categoría

No eliminar categoría base.

No eliminar categoría personalizada con productos.

### Cliente

La semántica está documentada en `CUSTOMERS.md`; no extrapolar reglas de otros modelos.

## Autenticación

La primera versión ya existe.

Colaboradores:

- `User` separado de `Customer`;
- correo + contraseña;
- roles múltiples;
- cookie `alento_staff_session`;
- `/login`;
- `/usuarios`;
- middleware para páginas y APIs internas principales.

Clientes:

- navegación pública y checkout WEB disponibles sin login obligatorio;
- teléfono + OTP opcional mediante proveedor externo de Alentó;
- `CustomerAccount`;
- cookie `alento_customer_session`;
- login unificado en `/login`;
- `/cuenta`.

Variables y activación están documentadas en `docs/AUTH_ROLES_AND_PUBLIC_APP.md` y `docs/DEPLOYMENT.md`.

No confundir autorización visual con autorización server-side.

## Sistema visual de mapas

Documento canónico: `docs/MAPS_VISUAL_SYSTEM.md`.

Regla obligatoria:

- tienda/origen usa `createAlentoMapPinElement()`;
- repartidor usa `createDriverMapPinElement()`;
- domicilio usa `createDeliveryMapPinElement(orderCode)`;
- cuando el pedido ya existe, el pin del domicilio muestra su consecutivo;
- checkout o selección de dirección sin pedido usan el mismo pin rojo sin número;
- no duplicar marcadores en componentes ni volver a pines predeterminados de Google para estas entidades;
- mapas nuevos deben consumir `src/lib/alentoMapMarker.ts`.

## Métricas e integraciones

Documento canónico: `docs/METRICS_AND_TRACKING.md`.

`/metricas` ya está implementado y separa:

- métricas internas propias de Alentó;
- integraciones externas de medición/publicidad.

Archivos críticos:

- `src/app/metricas/page.tsx`;
- `src/lib/publicAnalytics.ts`;
- `src/components/PublicTracking.tsx`;
- `src/lib/trackingSettings.ts`;
- `src/app/api/metrics/**`.

Reglas de no regresión:

- la analítica interna no depende de Meta/Google/TikTok/Clarity;
- una plataforma no debe conectarse a la vez de forma directa y mediante GTM;
- los eventos de checkout/compra conservan líneas reales del carrito;
- UTM tiene prioridad sobre referrer;
- el consentimiento externo no bloquea la compra;
- “Guardar y probar” valida configuración técnica, pero la recepción final se confirma en el panel del proveedor.

Las integraciones con marketplaces externos siguen fuera del alcance actual. No reintroducirlas experimentalmente sin acceso oficial y diseño aprobado.

## Configuración de autenticación en una instalación nueva

La autenticación ya está implementada y activa en la instalación operativa. Para una instalación nueva:

1. configurar `AUTH_SESSION_SECRET`;
2. configurar `AUTH_BOOTSTRAP_KEY`;
3. revisar el diff de Prisma y desplegar; `npm run start` ejecuta `prisma migrate deploy` automáticamente;
4. crear el primer ADMIN desde `/setup/admin`;
5. crear colaboradores desde `/usuarios`;
6. configurar `MAKE_WHATSAPP_OTP_WEBHOOK_URL` únicamente cuando se vaya a habilitar el login OTP de clientes.

## Prisma en producción

Baseline formal `20261026190500_baseline` implementada. El arranque normal ejecuta `prisma migrate deploy && next start -p 3000`. Toda evolución del schema requiere una migración versionada y validación CI; nunca usar `db push` ni `migrate reset` en producción. Ver `docs/DEPLOYMENT.md`.

## Regla obligatoria de documentación

Todo cambio funcional relevante debe actualizar:

- documento canónico del módulo;
- `CURRENT_STATE.md` si cambia estado/comportamiento;
- `ROADMAP.md` si cambia fase;
- `README.md` si cambia arquitectura/objetivo global;
- `DEPLOYMENT.md` si cambia infraestructura/Prisma.

## Al cerrar un bloque

Registrar:

- commit;
- comportamiento añadido/cambiado;
- archivos principales;
- endpoints;
- datos/modelos involucrados;
- reglas de no regresión;
- impacto de schema y migraciones versionadas aplicadas al arranque;
- prueba mínima después de redeploy.

La documentación del repositorio tiene prioridad sobre el historial de chats.

## Experiencia pública actual

Estado funcional auditado al 2026-10-24.

### Home pública

- `/` es la Home principal aprobada.
- Bienvenida de Home 1 con tema negro, icono original, eslogan, botón amarillo con borde rojo Pide ahora hacia `/menu` y acceso secundario Inicia sesión hacia `/cuenta` (login real para invitados). Diseño compacto responsive con safe-area inferior y scroll si el espacio no alcanza; ver `docs/HOME_VARIANTS.md`.
- Imagen móvil administrable `1080 × 2160 px`.
- Imagen de escritorio administrable `1920 × 1080 px`.
- Configuración en `AppSetting(public.home)`.
- La PWA inicia en `/`.

Regla de no regresión: no rediseñar la Home principal sin solicitud explícita.

### Menú, configurador y carrito

- `/menu` es el catálogo público oficial.
- `/interno/menu` es la administración interna.
- `/menu` consume `GET /api/catalog`.
- pizzas, dos sabores y combos conservan configuración estructurada;
- `/cart` conserva el carrito público persistente;
- navegación pública compartida: Menú, Carrito, Club y Perfil en la parte inferior para móvil, tablet y escritorio.

### Checkout y Google Maps

Documento canónico: `docs/PUBLIC_CHECKOUT_MAPS.md`.

Estado actual:

- Recoger en tienda es la modalidad inicial;
- Domicilio habilita Google Places y GPS solo por acción del usuario;
- dirección guardada solo para cliente autenticado y de forma no bloqueante;
- no se muestra mapa sin destino validado;
- la ruta se calcula en servidor con Google Routes;
- mapa `3:4` con ruta Alentó → cliente;
- Ruta, Domicilio y Tiempo integrados en la parte superior;
- cobertura y tarifa provienen de bandas activas del sistema.

La creación pública ya existe mediante `/api/public-checkout` y genera pedidos `source=WEB`. El endpoint recalcula productos y domicilio en servidor, crea cliente invitado cuando corresponde, reutiliza clientes existentes por teléfono sin exponer datos privados y devuelve seguimiento firmado.

`POST /api/orders` sigue siendo el flujo interno protegido y crea `source=POS`.

### Eliminación definitiva de pedidos

El módulo Pedidos permite eliminar definitivamente órdenes `CANCELED` y `COMPLETED` cuando el usuario tiene permiso `DELETE_ORDERS`.

Reglas de no regresión:

- no habilitar borrado para estados activos;
- eliminar explícitamente `ClubPointTransaction` antes de borrar un pedido finalizado;
- pagos e items se eliminan junto con la orden;
- notificaciones relacionadas usan cascada;
- un pedido finalizado borrado desaparece también de historial, métricas y puntos del cliente;
- esta acción es de mantenimiento y no sustituye Cancelar.

### Checkout público en página completa

El cierre del pedido dentro de `/cart` usa pasos de página:

- `cart`;
- `delivery`;
- `customer`.

`PublicCheckoutDelivery` y `PublicCheckoutCustomer` aceptan `fullPage`.

No volver a convertir estos pasos en modales centrados, porque Google Maps, ruta y pago requieren más espacio.

### Dirección única de clientes

Regla operativa definitiva:

- cada cliente usa una sola dirección;
- la dirección válida debe tener `formattedAddress`, `placeId`, `latitude` y `longitude`;
- POS, `/clientes` y checkout público usan Google Maps para validarla;
- si solo existe texto heredado, debe mostrarse como **Requiere actualización**;
- no mostrar selectores de Casa/Trabajo/múltiples direcciones;
- guardar o usar una dirección válida reemplaza la anterior y elimina duplicados heredados;
- `CustomerAddress` sigue siendo una relación técnica separada para conservar compatibilidad con pedidos históricos, pero operacionalmente solo se usa un registro activo por cliente.

### Regla de pedidos cancelados

- un pedido cancelado sigue visible tanto para el cliente como en su ficha interna;
- en `/clientes`, conservar siempre el histórico completo para análisis conductual;
- mostrar cantidad y porcentaje de cancelaciones como métrica separada;
- nunca mezclar cancelaciones con compras válidas, ticket promedio, frecuencia o total comprado;
- un pedido cancelado sigue visible en el historial del cliente con etiqueta `CANCELADO`;
- no cuenta dentro de las métricas de pedidos/compras válidas;
- nunca debe sumar puntos Club;
- al cancelar, eliminar cualquier `ClubPointTransaction` ligado al pedido;
- al calcular saldo Club, ignorar movimientos cuyo pedido esté `CANCELED`;
- esta doble protección cubre tanto flujo nuevo como datos históricos inconsistentes.

### Club Alentó

- `/club` funciona como invitado y autenticado;
- tasa predeterminada: 5% del subtotal elegible;
- domicilio no suma;
- 1 punto = $1 COP;
- compra mínima predeterminada de canje: $14.900;
- acreditación al quedar pagado y COMPLETED;
- el canje transaccional completo sigue pendiente.

### Pedido activo del cliente

Convención de estados visible desde 2026-09-22:

- `PREPARING` = Preparando;
- `PREPARED` = Horneando;
- al entrar en `PREPARED`, el pedido desaparece de Cocina;
- `READY` = Listo / Listo para recoger;
- la transición `PREPARED → READY` la realiza el hornero/operación;
- no crear un nuevo enum HORNEANDO salvo que una necesidad futura requiera distinguir técnicamente cocción de PREPARED.

Clientes autenticados:

- `GET /api/auth/customer/active-order` devuelve hasta 5 pedidos activos de la sesión, ordenados del más antiguo al más nuevo;
- `PublicActiveOrderBanner` se reutiliza en `/menu` y `/cart`;
- usa 4 etapas según modalidad;
- nunca debe buscar pedidos por un teléfono arbitrario cuando existe sesión;
- el teléfono verificado queda bloqueado en checkout mientras la sesión esté activa.

Invitados:

- no reciben el banner interno;
- el popup final explica que el seguimiento llegará por mensaje;
- pueden abrir el enlace firmado inmediatamente;
- se ofrece iniciar sesión para incorporar el seguimiento a la experiencia de la app.

Efectivo:

- `cashReceived` es opcional;
- solo validar monto mínimo si el cliente decidió escribirlo;
- no bloquear Confirmar compra por dejar ese campo vacío.

### Repartidor y seguimiento

- `Order.driverId` y `driverAssignedAt` ya existen;
- asignación a DRIVER o legacy DISPATCH;
- enlace firmado para el repartidor;
- `/repartidor/pedido/[token]`;
- checklist obligatorio antes de salir;
- el checklist de productos del repartidor se persiste en `OrderItem` y queda asociado al `driverId` que lo verificó;
- el checklist ya no usa `localStorage`: dos dispositivos abiertos con la misma orden ven el mismo avance mediante la base de datos y el refresco automático;
- una reasignación de repartidor no reutiliza como válidos los checks hechos por el driver anterior;
- **Compartir ubicación en tiempo real** es obligatorio antes de `READY → OUT_FOR_DELIVERY`;
- el cliente usa `navigator.geolocation.watchPosition()` y mantiene una lectura GPS activa;
- el endpoint de estado exige checklist completo + lectura GPS válida de máximo 60 segundos para aceptar `OUT_FOR_DELIVERY`;
- la ubicación del repartidor se persiste en `Order.driverLatitude / driverLongitude / driverLocationAccuracy / driverLocationUpdatedAt`;
- flujo del pedido para driver: `READY → OUT_FOR_DELIVERY → ARRIVED → DELIVERED`;
- al confirmar `DELIVERED`, la ficha se cierra y el repartidor vuelve a `/repartidor`; cualquier segundo dispositivo abierto en esa orden también termina redirigido al refrescar;
- `/repartidor` es la home exclusiva del DRIVER/DISPATCH autenticado;
- disponibilidad del repartidor: `User.driverAvailable` + última ubicación general en `User.driverLatitude / driverLongitude / driverLocationAccuracy / driverLocationUpdatedAt`;
- **Activo** habilita GPS general y autoasignación; **Inactivo** apaga el watch local y limpia la ubicación general del servidor;
- la home muestra todos los domicilios en proceso; los no asignados en estados `CONFIRMED / PREPARING / PREPARED / READY` se pueden autoasignar;
- Solicitudes consulta cambios cada 2.5 s; cuando aparece un domicilio nuevo el mapa se reencuadra una sola vez para incluir el nuevo pin sin volver a bloquear la navegación libre del repartidor;
- el mapa muestra también el origen oficial **🏠 Alentó Pizza** usando las coordenadas guardadas en `pos_settings.store`;
- las tarjetas del carrusel son solo de acceso: al tocar tarjeta o pin se abre el detalle completo (cliente, dirección, productos, pago y totales);
- **Autoasignarme** vive únicamente dentro del detalle de la solicitud; no reintroducir la acción directa en la tarjeta;
- la autoasignación usa una actualización atómica con `driverId: null` para evitar que dos repartidores tomen el mismo pedido;
- pedidos ya asignados a otro repartidor siguen visibles pero no se pueden reclamar; los propios permiten abrir directamente su ficha;
- navegación inferior exclusiva del repartidor: **Solicitudes / Desempeño / Cartera**; Desempeño y Cartera ya consumen `/api/repartidor/finances` y muestran entregas, ganancias, pagos y saldo;
- `/seguimiento/[token]` se refresca automáticamente;
- durante `OUT_FOR_DELIVERY`, el seguimiento del cliente muestra nombre del repartidor, distancia restante, ETA y mapa en vivo con la moto;
- el endpoint firmado `/api/seguimiento/[token]/delivery-live` expone únicamente la ubicación de esa orden y puede recalcular ruta con Routes API;
- el cliente consulta ubicación con mayor frecuencia y recalcula ruta/ETA con menor frecuencia para no sobrerrequerir Google Routes;
- cuando el repartidor marca `ARRIVED`, el módulo de mapa del cliente desaparece al refrescar el estado.

El siguiente paso del rastreo puede ser mejorar animación/heading de la moto y decidir cuánto tiempo conservar o anonimizar la ubicación histórica.

### Datos del cliente en checkout

- comprar como invitado no exige login;
- nombre y teléfono son obligatorios para finalizar;
- si existe sesión de cliente, nombre/teléfono/correo se autocompletan;
- si el cliente escribe un teléfono y quiere recuperar datos previos, debe verificarlo por WhatsApp antes de mostrar información guardada;
- la verificación crea/usa `CustomerAccount` y deja la sesión iniciada;
- un invitado sin verificación puede completar la compra y queda asociado al `Customer` operativo por teléfono;
- nunca exponer nombre, correo o direcciones solo por consultar un teléfono públicamente.

### Regla al continuar

No crear una segunda lógica pública para precios, combos, rutas o pedidos. El flujo WEB reutiliza `normalizeOrderLine`, configuración estructurada, bandas de domicilio, consecutivo global y estados existentes.


## Límite entre núcleo y módulos exclusivos

Antes de preparar una versión para terceros, leer `docs/ALENTO_EXCLUSIVE_MODULES.md`.

No considerar parte del núcleo genérico:

- receta/preparación de masa de Alentó;
- plantillas e infraestructura Meta/WhatsApp/notifier de Alentó;
- integración Chatwoot de la instalación actual.

Estas capacidades pueden existir en el repositorio operativo de Alentó sin convertirse por ello en requisitos de una distribución comercial genérica.


## Refund / devoluciones auditables #10

Estado: implementado en `main` mediante PR #6. Quality CI `40615841655`: ✅ success. Merge commit: `bf542cf622218e0dad9acf3c82ec227abb14678e`. Pendiente redeploy y validación productiva.

Reglas clave:

- el cobro original se conserva;
- `PaymentRefund` registra la salida real por separado;
- refund parcial y total;
- idempotencia obligatoria;
- Caja conserva la entrada en `paidAt` y descuenta la devolución en `refundedAt`;
- cierre de Caja usa el neto con devoluciones;
- saldo del pedido usa dinero neto recibido;
- cancelar un pedido cobrado solo es posible cuando el neto recibido llega a cero;
- no se permite eliminar físicamente un pago que ya tenga devoluciones;
- Auditoría registra `PAYMENT_REFUNDED`.

Documento canónico: `docs/PAYMENTS_AND_CASH.md`.

## Revisión integral #10 antes de pruebas productivas

Antes de ejecutar pruebas reales se auditó la propagación de refunds por Pedidos, estados, Caja, cierre, middleware, analítica de medios, eliminación y restore.

PR #7 (`hotfix-10-refund-canceled-cash-history`) corrige:

- conservación del cobro histórico después de refund total + cancelación;
- alcance de Caja y cierre con fuente compartida;
- acceso CASHIER al endpoint refund;
- validación de COMPLETED por dinero neto recibido;
- replays y recálculos de saldo conscientes de refunds;
- bloqueo explícito de eliminación definitiva si existen devoluciones;
- preservación del historial en estadísticas de medios;
- verificación de `PaymentRefund` en restore;
- documentación canónica desactualizada.

PR #7 integrado el 2026-10-29; CI verde en main. Confirmar despliegue y validación productiva final del #10, sin confundir merge con prueba funcional.

## Home 1 / Home 2 — 2026-11-29

Home 1 conserva las rutas públicas oficiales. Se incorpora Home 2 como laboratorio experimental en `/home2`, inicialmente ADMIN y posteriormente abierto por URL directa, con navegación y estilos propios, menú de referencia de solo lectura y secciones reservadas. Diseño final, configuradores, carrito aislado y selector de versión en Ajustes pendientes de propuesta y aprobación. Ver `docs/HOME_VARIANTS.md`. No se modifica checkout, catálogo ni schema.

## Home 2 navideña — 2026-11-29

Primera iteración visual experimental, accesible por URL directa sin autenticación: portada con botón Pide ahora e inicio de sesión de prueba, imágenes vigentes de Personalización, menú real con búsqueda, categorías y detalle, configuradores compartidos y carrito temporal aislado en memoria; Club respeta habilitación real. No se crean pedidos, pagos, OTP ni cambios en Home 1. Pendientes: validar en navegador y aprobar ajustes, checkout simulado y selector de versión. Ver `docs/HOME_VARIANTS.md`.

Acceso de prueba Home 2: público por URL directa desde 2026-11-29 por autorización del responsable. Se conserva noindex, aislamiento de carrito y simulación de cuenta; no se habilita checkout real. Home 1 y permisos internos permanecen intactos.

## Acceso de clientes por WhatsApp — 2026-11-29

Actualización visual aprobada de `/login`: ingreso sin contraseña mediante WhatsApp, CTA amarillo y beneficios claros; botón Iniciar como colaborador conservado, fondo administrable e icono original. Ver `docs/AUTH_ROLES_AND_PUBLIC_APP.md`. Sin cambios en contratos de autenticación. Validación productiva pendiente.

Ajuste visual aprobado del acceso de colaboradores: campos con iconos y control mostrar/ocultar contraseña, botón amarillo con borde rojo, retorno a acceso de clientes. Se elimina Volver al menú de ambos modos de `/login` y se conserva navegación inferior. Sin cambios de autenticación. Ver `docs/AUTH_ROLES_AND_PUBLIC_APP.md`.

## Centro de notificaciones PWA — 2026-11-29

Etapas 1–3: interfaz por cuatro vistas, conteos completos de suscripciones, audiencias vinculadas/anónimas, paginación server-side, filtros, revisión antes del envío y prueba genérica de un único dispositivo. Historial con estado parcial derivado. Sin cambios en esquema, VAPID, WhatsApp ni flujos transaccionales. Pendientes fiabilidad avanzada y programación; ver `docs/PUSH_NOTIFICATIONS.md`.

Ajuste comercial del Centro Push (2026-11-29): creación manual limitada a clientes (todos, vinculados, sin vincular) y domiciliarios, validada en servidor; historial y diagnóstico de otros roles conservados. Estado Web Push y Actualizar integrados en el encabezado de marca. No altera avisos operativos automáticos ni base de datos. Ver `docs/PUSH_NOTIFICATIONS.md`.

## Autorización contextual Push — 2026-11-29

Consentimiento comercial separado de avisos operativos; autorización desde seguimiento firmado y confirmación, control en perfil, exclusión de dispositivos staff en campañas, origen y métricas por dispositivo, deduplicación de hitos de pedido. Migración aditiva `20261129230000_order_push_consent`; realizar backup previo, verificar CI y `prisma migrate deploy` durante el arranque. Se conservan suscripciones y claves VAPID; no se presumen permisos comerciales antiguos. Ver `docs/PUSH_NOTIFICATIONS.md`. Validación productiva pendiente.


Depuración selectiva Push disponible mediante `npm run push:cleanup-legacy` (diagnóstico sin escritura). Aplicación manual con backup y huella de confirmación, después de migración de consentimiento. Conserva permisos internos, clientes con entrega aceptada, pedidos activos/vinculados e historial. No ejecutada en producción. Ver `docs/PUSH_NOTIFICATIONS.md`.

Archivo reversible de campañas Push: acciones `PUSH_CAMPAIGN_ARCHIVED` y `PUSH_CAMPAIGN_RESTORED` auditadas; campañas archivadas fuera de métricas comerciales y resumen, recuperables desde Historial. Migración aditiva `20261130010000_push_campaign_archive`. Conserva historial, aperturas, suscripciones y avisos operativos. Ver `docs/PUSH_NOTIFICATIONS.md`.

### Claridad del panel de audiencias

Diseño aprobado del resumen Push: separación de audiencias disponibles y composición, iconos de interfaz, conteos explícitos de dispositivos, clientes identificados únicos, explicación de permisos y estado vacío de audiencia comercial. El total incluye vinculados y sin vincular; no debe sumarse otra vez. Los equipos no clasificables pueden quedar fuera del desglose móvil/PC. El acceso desde el resumen restablece filtros anteriores para mostrar la audiencia seleccionada. Se reutilizan datos de la API y las mismas descripciones en creación de campaña. No se cambia la elegibilidad, los permisos, las métricas de archivo, el motor Push ni el esquema de base de datos. Sin logos generados. Validación visual pendiente de despliegue.

## Centro de marketing WhatsApp — primera entrega

Navegación Marketing y comunicaciones con Push, Campañas WhatsApp y Automatizaciones. `customerCommercialSegment.ts` comparte la señal de Clientes y el resumen server-side de audiencias; se mantiene la regla histórica, incluidos pedidos no cancelados. Clientes lista hasta 1000 registros; el resumen comercial consulta todos, por lo que puede diferir por alcance. Teléfono presente no implica válido ni autorizado. Borradores persistentes y auditados con `WhatsAppMarketingTemplate` (migración aditiva `20261130020000_whatsapp_marketing_drafts`), categoría Marketing implícita, variable de nombre, encabezado planeado, pie y URL fija. No se envían mensajes; Meta sigue siendo fuente de aprobación. Pendientes: consentimiento WhatsApp independiente y revocación, catálogo aprobado sincronizado, imágenes y envío de prueba, cola comercial, límites, métricas e historial real. No altera Notifier ni automatizaciones vigentes. Backup previo y CI antes de desplegar.

## Indicador de desarrollo — 2026-12-01

Campañas WhatsApp muestra una etiqueta «Módulo en desarrollo» junto al título y un aviso de funciones en construcción, en todas sus pestañas. Se conserva el aviso de preparación comercial y el bloqueo de envíos; no se modifican APIs, permisos, datos ni otros canales. Cambio visual reversible, sin migración. Validación visual en producción pendiente.

### Inventario — piloto de bebidas (2026-12-01)
Revisar docs/INVENTORY.md. Primero validar migración y Quality CI, luego activar una bebida con conteo inicial y sin pedidos abiertos. Validar POS, WEB, combo, edición, cancelación y pausa. Desplegar manualmente alento-app con backup previo; no activar otras referencias antes de verificar. No se modifican pagos ni recetas.

### Inventario — simplificación operativa (2026-12-01)
Validar compra rápida de una bebida, registro por pagar, Caja cerrada, conteo y salida manual; ver docs/INVENTORY.md. No requiere migración nueva. Facturas multirreferencia quedan pendientes.

### Inventario — tarjetas de existencias (2026-12-01)
Tarjetas amplias, estados explícitos y accesos directos a Compra y Salida manual/Conteo existente. Cambio de presentación y preselección de formulario, sin nueva migración ni modificación de reglas. Validación visual y navegación pendientes en producción. Ver docs/INVENTORY.md.

### Inventario — tarjetas compactas y modales (2026-12-01)
Reemplaza la presentación amplia previa por cuadrícula de 1 a 4 columnas según ancho útil, indicadores compactos y Nuevo insumo junto a las pestañas. Nuevo insumo, ingreso, salida y conteo usan modales que reutilizan el flujo de guardado y las validaciones existentes. No cambia esquema, API, permisos, descuentos de bebidas ni Caja. Validar Quality CI antes de desplegar manualmente alento-app, y comprobar escritorio/móvil, errores de guardado, cierre, compra de 12 unidades y piloto POS/WEB. Ver docs/INVENTORY.md. Validación productiva pendiente.

### Inventario — notificaciones flotantes (2026-12-01)
Se elimina el banner permanente del piloto; las confirmaciones aparecen superpuestas y se cierran automáticamente tras 3 segundos o con X. Errores de formularios permanecen dentro del modal y errores externos se muestran flotantes con cierre manual. Sin cambios operativos ni migración nueva. Validar Quality CI y comportamiento visual antes de cerrar la mejora. Ver docs/INVENTORY.md.

### Inventario — legibilidad de tarjetas (2026-12-01)
Etiquetas e iconos de categoría con color fijo, estados independientes del tipo, STOCK MÍNIMO con cantidad y unidad en la misma línea cuando hay espacio, acciones INGRESO / SALIDA y NUEVO INSUMO en mayúsculas. Se conservan modales, cuadrícula, notificaciones flotantes y reglas de negocio. Ver docs/INVENTORY.md; validación visual y Quality CI pendientes. Sin migración nueva.

### Inventario — historial y compras pendientes (2026-12-01)
Historial de tres paneles adaptables, tarjetas compartidas con Compras, etiquetas de categoría coherentes con Existencias, cantidad con signo y saldo posterior histórico claramente diferenciados. Se conservan datos y flujo de pago existente; no se modifica API ni esquema. Ver docs/INVENTORY.md y checklist visual en docs/UI_VISUAL_SYSTEM.md. Quality CI y validación productiva pendientes.

### Inventario — ficha individual de trazabilidad (2026-12-01)
Etapa 1 aprobada: modal amplio desde tarjeta, Movimientos/Compras/Ventas y costos con fechas y 25 registros por página; API de lectura protegida por ADMIN/CASHIER. Totales de rango y saldo histórico separados; precios directos de líneas de pedidos actuales con mapa capturado, no cobros, ni atribución de combos, ni costo histórico de salidas. No cambia el descuento automático ni Caja; sin migración. Pruebas agregadas de filtros; Quality CI, integración PostgreSQL y validación productiva pendientes. Etapa 2 (costos y utilidad) necesita propuesta y aprobación. Ver docs/INVENTORY.md.

### Inventario — costo de existencias y ficha simplificada
Movimientos y Compras sin importes comerciales. Valoración a costo promedio reconstruido desde movimientos y bases administrativas auditadas; no modifica ventas, Caja ni stock. Migración aditiva 20261202010000_inventory_cost_basis; backup previo y Quality CI. Pruebas de integración y validación productiva pendientes. Ver docs/INVENTORY.md.

### Inventario — preparaciones internas
Recetas y costos, ADN, salsa configurable, integración de DoughPreparation con lotes, planificación por harina o bolas, registro atómico y valoración por costo promedio, corrección auditada restringida. ADMIN configura/revierte; Cocina contabiliza sin costos visibles. Migración aditiva 20261202020000_inventory_production; conservar backup y validar Quality CI/integración antes de desplegar. No se activa descuento de ingredientes por venta. Ver docs/INVENTORY.md; configurar referencias y cantidades reales de salsa primero.

### Inventario — edición y equivalencias
Lápiz ADMIN en tarjetas, editor compartido y unidades protegidas por historial/vínculos. Recetas y movimientos usan selector con búsqueda; conversiones G/ML por peso medido, aplicadas antes de consumir y valorar. Migración aditiva 20261202030000_inventory_unit_equivalence; ver docs/INVENTORY.md. Validación CI e integración pendientes.

### Correctivo de compilación y agua de masa
Proyección común de insumos/resultados en API de producción; agua de masa en ML con compatibilidad G histórica (aproximación exclusiva para agua). Sin migración adicional; verificar Quality CI y despliegue antes de continuar. Ver docs/INVENTORY.md.

### Cocina — preparación y borradores
Rediseño de /masa conforme propuesta aprobada: tres tarjetas, tamaños, tabla de borradores/lotes, formulario compartido y registro directo con confirmación. DELETE de borradores sin lote auditado y protegido por bloqueo; lote registrado/revertido no editable ni eliminable. VER LOTE reutiliza consulta por ID. Sin migración adicional. CI, integración PostgreSQL y validación visual pendientes. Ver docs/INVENTORY.md.

### Correctivo de consulta de lotes
El build de 75ace0e falló en la inferencia de argumentos de Prisma. Se uniforma la consulta sin cambiar el contrato de GET y se agregan pruebas de regresión; se limpia el mock de DELETE entre casos. Sin migraciones. Confirmar build completo del nuevo commit antes de desplegar en EasyPanel. Ver docs/INVENTORY.md.

### Cocina — presentación de gramajes
Modal de masa según propuesta aprobada: tarjetas de tamaños, resumen G/KG, ingredientes con cantidades redondeadas para pesaje, precisión exacta en revisión/detalle cuando difiere y excepción para dosis inferiores a 1. Solo UI y pruebas; fórmula, API y valoración intactas. Ver docs/INVENTORY.md. Validar build y responsive antes del despliegue.

## Recetas comerciales de pizza (2026-12-02)
Configuración ADMIN en Inventario > Recetas y costos > Especialidades: bases por tamaño, especialidades, adicionales y bordes, avance por tamaño, selector de insumos, cantidades en unidad base, condición por canal y etapa producción/empaque. Usa IDs del catálogo. Las masas se vinculan por diámetros oficiales 20/27/36/41 CM a las salidas de DOUGH; se requiere 1 masa correcta para confirmar la base. No se inventan cantidades. Queso, salsa y empaques se seleccionan manualmente. Especialidad hereda base y agrega ingredientes o sustituye cantidades heredadas (0 excluye), sin sustituir masa. Adicional y borde registran consumos incrementales, incluso cero con confirmación explícita. Cambiar base vuelve a borrador las especialidades confirmadas. Guardar y confirmar son exclusivamente administrativos.
GET/POST /api/inventario/recetas-pizza: SAVE y ESTIMATE. Control de revisión y bloqueos, unidad/categoría protegidas por vínculo, auditoría, costo promedio vigente por canal calculado en servidor. Costo pendiente si faltan datos. No modifica saldos, movimientos, pedidos, precios ni Caja. No activa descuentos ni reservas. Bebidas conservan comportamiento vigente. Mitades, combos, Arma Tu Pizza, consumo real por estado, mermas y costos históricos requieren fase posterior aprobada. Migración aditiva 20261202040000_inventory_pizza_recipes, sin backfill ni variables nuevas. Validar lint, typecheck, test, build, migración, permisos, concurrencia, condiciones, costos y responsive antes de desplegar. Ver docs/INVENTORY.md.

### Correctivo del configurador de recetas (2026-12-02)
El build de 6f73fa0 falló antes de TypeScript por cuatro expresiones JSX inválidas en InventoryPizzaRecipes.tsx (className de etiquetas responsivas). Quality CI 46988644442 confirmó el error de análisis en ESLint; instalación, validación Prisma, migraciones en PostgreSQL temporal y comparación de esquema habían pasado. Se corrigen las cuatro expresiones sin cambios de comportamiento, datos ni migraciones. Verificar Quality CI del commit exacto con lint, TypeScript, tests y build exitosos antes de desplegar; no sustituir esta comprobación por pruebas aisladas. No activar consumo automático de pizzas.

## Recetas comerciales unificadas y acompañantes
- Recetas comerciales reemplaza el nombre Especialidades; editor de insumos/cantidad/unidad y costo único, sin selector de canal ni etapa. Todas las líneas nuevas tienen condición ALL y etapa derivada en servidor por categoría Empaques/Producción. Las unidades provienen de inventario. No cambia el consumo de bebidas.
- SIDE identifica una porción de producto STANDARD activo de Antojos mediante productId, sizeId=0; sin herencia de base de pizza. Admite masas elaboradas en su unidad entera o insumos de preparación ya existentes; no presupone cantidades ni fracciona bolas. Palitos con queso y Canelones se obtienen del catálogo, sin duplicarlos. Si existen variantes activas se bloquea su guardado hasta definir recetas por variante. Una receta SIDE confirmada requiere al menos un insumo. No crea referencias ni modifica catálogo.
- Las condiciones antiguas se conservan almacenadas hasta aceptar explícitamente la unificación en el editor. Se muestra qué líneas requieren revisión, no se presentan como confirmadas, y se bloquea la confirmación de especialidades cuya base requiera revisión. Al guardar una base se invalidan sus especialidades como antes. El estimado unifica cantidades para todos los canales pero no ofrece total definitivo si quedan condiciones antiguas por revisar. Sin backfill de recetas. Migración 20261202050000_inventory_side_recipes solo amplía restricciones CHECK de identidad/tipo; no reescribe registros.
- Configuración administrativa sin reservas, descuentos de stock, cambios de pedidos, precios o Caja. Verificar Quality CI del commit exacto, incluyendo migración, lint, TypeScript, tests y build, antes de EasyPanel. Pruebas de identidad SIDE, unidades, masas y condiciones históricas añadidas.

### Separación de Inventario y Cocina (2026-12-02)
ProductionWorkspace conserva una sola implementación. Inventario > Recetas y costos > Preparaciones muestra únicamente CONFIGURAR para ADMIN, con botones de ancho completo e historial de lotes en filas; no muestra REGISTRAR LOTE ni IR A COCINA. Cocina > Preparación muestra únicamente REGISTRAR LOTE (ADN/salsa) o NUEVA PREPARACIÓN (masa), incluso para ADMIN. Los diálogos también se condicionan al contexto. Historial, consulta de costos por permiso y reversión administrativa existente permanecen en Inventario; Cocina conserva borradores, pesos oficiales y registro de producción. Cambio de interfaz, no de permisos de API: CONFIGURE/REVERSE siguen reservados a ADMIN, PREVIEW/POST a ADMIN/KITCHEN. Sin migración ni cambios de fórmula, costos, movimientos o descuento automático. Validar ambos módulos con ADMIN y Cocina y Quality CI antes de desplegar.

### Navegación unificada de Recetas y costos
Una barra en ProductionWorkspace: PREPARACIONES, BASES POR TAMAÑO, ESPECIALIDADES, BORDES, ACOMPAÑANTES, ADICIONALES, BEBIDAS, en ese orden. InventoryPizzaRecipes recibe el tipo desde el contenedor; elimina el segundo menú y encabezado redundante, conserva el editor compartido, selección de tamaño/producto, costos, estados y selector de inventario. El avance de la sección y número de referencias propias seleccionadas se muestran junto al título de la receta, con actualización accesible; acciones de guardado y revisión en una franja compacta. Las unidades son de solo lectura. Cambiar de pestaña de recetas exige confirmar descarte si hay cambios sin guardar; se bloquea durante guardado/cálculo. Al cambiar de sección se reinicia la selección de tamaño/producto, no los datos persistidos. Bebidas reutiliza la vinculación existente; Cocina no muestra esta navegación. Sin cambios de API, base de datos, fórmulas, costos ni activación de descuentos. Validar navegación, descarte/cancelación, estados, responsive y Quality CI antes de EasyPanel.

### Correctivo de tipado de navegación de recetas
El build de a801804 falló en InventoryProduction.tsx:206 porque el segundo condicional JSX no excluía explícitamente DIRECT del tipo de pestaña, al evaluar también kitchen. Se añade la exclusión de DIRECT junto a PREP antes de pasar kind a InventoryPizzaRecipes. Sin aserciones de tipo, sin alterar el orden, estilos, navegación, guardado, permisos o persistencia. Verificar Quality CI completo del nuevo commit antes de EasyPanel; no requiere migración.

### Tarjetas de especialidades por tamaño
En Recetas y costos > Especialidades, el selector se reemplaza por tarjetas compactas (hasta cuatro por fila), con imágenes vigentes del catálogo e icono de pizza como alternativa, selección roja y estados por tamaño: Pendiente, Borrador, Por revisar o Configurada. Se conserva el selector de tamaño, el editor de ingredientes y el costo estimado. Se usa el orden persistente Product.sortOrder del menú (nombre e ID como desempate), sin lista fija; los nombres e IDs comerciales no se modifican. El orden original del catálogo coincide con Chicharrona, Hawaiana Clásica, Napolitana, Pollo & Champiñón, Fiesta Pepperoni, Tropical, Carnes Tradicional, Criolla Tradicional, Hawaiana Chick, La Paisa, Vegetariana y Mexicana Especial. El progreso excluye recetas que necesitan revisión de su base o condiciones. Las tarjetas reutilizan la protección de cambios sin guardar y el bloqueo durante operaciones. GET de recetas añade imageUrl y orden de catálogo; no cambia guardado, valoración, base de datos, permisos ni consumo. Pruebas de estados añadidas. Verificar Quality CI, orden real del menú y responsive antes de desplegar.

### Base protegida y editor de sabor (2026-12-02)
Las cantidades comunes solo se editan en Bases por tamaño. Las especialidades muestran base heredada compacta de solo lectura y solo admiten líneas ADD de Ingredientes o Preparaciones culinarias no heredadas, excluyendo masas, empaques, suministros y demás categorías. Se comparte el filtro entre editor y readPizzaRecipeLines; SAVE y ESTIMATE rechazan sustituciones y duplicaciones de la base aun desde clientes antiguos. Los lectores conservan soporte REPLACE histórico, pero no se permite guardarlo de nuevo. Recetas anteriores incompatibles aparecen Por revisar, con filas originales visibles y retirada explícita antes de guardar (auditoría before/after existente); no se reescriben registros automáticamente. Cambiar base sigue invalidando confirmación de especialidades. Editor más compacto, masa correcta fija, unidad de solo lectura, panel de costo con subtotales base/sabor calculados en servidor y detalle desplegable. Costos sin valoración o base sin confirmar quedan pendientes según corresponda. No se modifican cantidades guardadas, permisos, catálogo, stock, precios, Caja, ni fórmulas; sin migraciones ni descuentos nuevos. Validar Quality CI, conflicto histórico, cantidades heredadas protegidas, selector, costos y responsive antes del despliegue.

### Valoración financiera en Existencias
El resumen global solo aparece en EXISTENCIAS, debajo de navegación. Capital conocido al costo promedio, desglose por categorías reales (Aseo y Otros insumos independientes para filtrar), cobertura sobre referencias de saldo positivo, pendientes de valoración, agotados/negativos, y costo estimado para llegar al mínimo. La reposición usa exclusivamente costo promedio disponible, incluye preparaciones como costo de producción y no inventa precio de compra para agotados/negativos; es parcial o pendiente si faltan costos. Categorías y tarjeta total filtran existencias, no alteran el universo del resumen. Cada tarjeta muestra costo por unidad base y valor de saldo. Se conservan iconos, categorías, unidades, botones y trazabilidad; Compras conserva su propio saldo por pagar. GET /api/inventario?valuation=1 incorpora valoración y resumen opcionales; lectura de saldos y costos en snapshot RepeatableRead, por lotes de hasta 100 referencias positivas, reutiliza el mismo motor y selección de movimientos que la ficha individual; si falla, conserva operación de inventario y reporta incidente, sin mostrar ceros ficticios. Actualiza al volver a Existencias, al guardar movimientos/costos y con Actualizar; no es un stream en tiempo real. Sin escrituras nuevas, migración, cambios de permisos ni consumo de pizzas. Pruebas del resumen y validación CI obligatoria antes de EasyPanel.

### Anulación auditada de movimientos manuales
ADMIN puede anular desde la ficha el último PURCHASE, OUT o COUNT manual del día Colombia, dentro de la sesión abierta, sin saldo negativo resultante, sin valoración posterior ni dependencias. Excluye ventas, reintegros, activación y lotes. POST trace action VOID requiere confirmación y motivo. Transacción bloquea referencia, compra y sesión de Caja; conserva original con voidedAt y crea MANUAL_REVERSAL enlazada por reversalOfId, restaura saldo y costo anterior usando el mismo motor (productionRestoreCost es el campo de restauración exacta también para anulación manual). Compra original permanece para historial; se excluye de totales activos y pendientes, se bloquea PAY. Si la salida vinculada es INVENTORY_PURCHASE y del día/sesión vigente, se desvincula y elimina únicamente ese gasto con auditoría before; si es MANUAL histórico, solo se desvincula y conserva el gasto. No constituye devolución física. Se conserva información de pago anterior y auditoría de original/reversión/valoración. Migración aditiva 20261203010000_inventory_movement_void; verificar CI, cierre concurrente, reintentos, permisos, compras crédito/contado/históricas y costo antes de desplegar. No se ejecutan anulaciones en producción por el despliegue.

### Ajuste visual del panel financiero de Existencias
Se mantiene InventoryFinancialSummary como componente único y solo visible en Existencias. Capital en inventario en tarjeta oscura con cifra protagonista, estado corto (Valor parcial/Valor conocido/Sin valoración), categorías con iconos, importes y participación porcentual del capital conocido; se conservan avisos de costos pendientes y saldos negativos. Los cuatro indicadores inferiores usan tarjetas compactas: Cobertura, Sin valorar, Reposición mínima y Agotados. Reposición parcial sigue identificada; las explicaciones extensas pasan a ayudas contextuales. Se reutilizan roles alento-ui-hero-title, alento-ui-metric y tipografía operativa. Se conservan filtros, actualización, estados de carga/error, formato COP, cálculos y API. No se cambian datos, movimientos, permisos, inventario ni Caja; sin migraciones nuevas. Verificar Quality CI y responsive antes de desplegar.

### Reclasificación de insumos con historial
EDIT separa categoría y unidad. GET devuelve categoryOptions calculadas con la misma política usada por el servidor bajo los bloqueos existentes de recetas, bebidas e insumo. Una referencia ordinaria con historial puede reclasificarse entre categorías compatibles; referencias vinculadas a bebidas o resultados de producción quedan protegidas. Entrar/salir de Bebidas o Preparaciones requiere referencia sin saldo, historial ni vínculo; insumos de producción solo admiten categorías de materia prima compatibles y especialidades solo ingredientes culinarios. Las recetas comerciales vinculadas conservan ID, cantidades, unidad, condición, modo y confirmación: se actualiza únicamente la etapa derivada de la categoría para esa referencia y se incrementa la revisión para proteger ediciones concurrentes. Cada ajuste de receta y categoría tiene auditoría antes/después dentro de la misma transacción. No se cambian compras, saldos, costos, Caja ni movimientos históricos. El editor habilita las categorías compatibles de forma independiente, muestra origen/destino y mantiene el aviso breve de unidad protegida. La recarga existente actualiza el resumen financiero. Sin migraciones ni cambios en descuentos. Validar CI, reclasificación Suministros→Empaques, restricciones y estados de recetas antes de desplegar.

### Tarjetas de Bordes por tamaño
Recetas y costos > Bordes reutiliza la grilla de Especialidades, con hasta cinco tarjetas por fila en escritorio y adaptación responsive. Conserva el orden sortOrder del catálogo y el filtro vigente de bordes activos con precio para el tamaño seleccionado, sin duplicar catálogo. Cada tarjeta muestra estado real de la receta (Pendiente, Borrador, Por revisar o Configurada), selección roja, icono de borde y progreso por tamaño. Se elimina únicamente el desplegable de Bordes; Adicionales conserva su selector. El editor mantiene cantidades, guardado, cálculo, revisión de condiciones y protección de cambios sin guardar. La sección Insumos del borde tiene estado vacío explícito; el borde tradicional puede confirmarse sin insumos si no requiere consumo adicional, conforme a la validación existente. Sin cambios de API, datos, reglas de consumo ni migraciones. Se conservan los selectores de tamaño originales; iconos vectoriales sin fotografías inventadas. Validar CI y responsive antes de EasyPanel.

### Memoria de navegación y filtros de Inventario
Las preferencias de presentación se conservan en el navegador (`alento:inventory:preferences:v1:*`) mediante `useInventoryPreference` y validación en `inventoryPreferences`. Un tamaño compartido entre Bases, Especialidades, Bordes y Adicionales; producto seleccionado independiente por sección (incluye Acompañantes), última sección de Recetas y costos, categoría y búsqueda de Existencias. Guardar, recargar y volver al módulo no reinicia preferencias. Si una referencia ya no está disponible, se muestra la primera opción válida sin sobrescribir la preferencia original; Bordes avisa de la sustitución temporal. El formulario Nuevo insumo preselecciona la categoría filtrada, pero permite modificarla; editar conserva la categoría del insumo. Guardar no limpia categoría ni búsqueda. Los filtros se combinan incluso al seleccionar una tarjeta financiera. Se mantiene la pantalla principal de Inventario en Existencias al entrar; dentro de Recetas se recupera la última sección. Cocina no restaura pestañas administrativas. Se protege el borrador al cambiar sección/tamaño/producto o salir de Recetas, y se bloquean cambios de navegación durante guardado/cálculo. Solo se guardan IDs, categoría, búsqueda y pestaña, nunca cantidades o recetas. Almacenamiento bloqueado utiliza memoria temporal. No se modifican API, base de datos, costos, Caja ni reglas de inventario. Estándar UX: mantener filtros y selección tras mutaciones y recargas, validar contra catálogo vigente y conservar protección de cambios no guardados. Validar Quality CI y probar navegación real antes de EasyPanel.

### Inventario — saldo inicial desde Ingreso (2026-12-03)
ADMIN puede seleccionar Compra, Saldo inicial o Ajuste desde Ingreso. Saldo inicial añade exclusivamente cantidad anterior no contabilizada y costo unitario acreditado; no crea compra, pago, gasto ni cuenta por pagar. Ajuste reutiliza COUNT. INITIAL es un movimiento propio, auditado, idempotente y bloqueado por referencia, verifica saldo/unidad esperados; costo de entrada con ocho decimales y promedio ponderado en el motor existente. Si el saldo anterior tiene costo desconocido, la valoración permanece pendiente. Preparaciones conservan ingreso por lote. Historial y ficha distinguen INITIAL; anulación sujeta a restricciones manuales existentes. Migración aditiva 20261203020000_inventory_initial_stock; validar Quality CI, migración, permisos, reintentos, Caja cerrada, compras previas y responsive antes de desplegar manualmente. Carga masiva queda para etapa posterior.

### Inventario — piloto comercial de bases y acompañantes (2026-12-03)
ADMIN configura referencias individuales desde Existencias > Descuento automático por ventas. Seleccionar solo masas, cajas, láminas, queso, salsa, Muu, arequipe y Porta Pizza aprobados; no hay selección automática por nombre. Solo recetas BASE/SIDE confirmadas, vigentes, condiciones ALL y unidades válidas; variantes SIDE activas excluidas. Especialidades, bordes y adicionales no participan; bebidas conservan lógica. Indicador por referencia activo si pertenece a una receta elegible seleccionada o bebida activa; si receta deja de ser elegible se muestra por revisar. Configuración sin cambios de saldo; nuevas referencias inician desactivadas. Nuevos pedidos POS/WEB capturan mapa por ID de tamaño/producto y cantidades en milésimas, con líneas de combos y mitades/personalizadas sin duplicar sabores. InventoryOrderTracking conserva mapping/applied de bebidas y añade commercialMapping/commercialApplied opcionales; pedidos históricos sin mapa comercial no se importan. Comparte motor, bloqueo de pedido/referencias, transacción, auditoría SALE/SALE_RETURN y permite saldo negativo sin bloquear ventas. Ediciones antes de preparar ajustan diferencia; desde PREPARING preservan consumos previos y descuentan aumentos, cancelaciones comerciales no reintegran automáticamente desde PREPARING por incertidumbre física (conciliar con conteo si se confirma devolución); bebidas conservan reglas previas. Pausa/configuración afecta pedidos nuevos, anteriores mantienen snapshot. Migración aditiva 20261203030000_inventory_commercial_pilot, sin activación en migración. Validar Quality CI, pruebas PostgreSQL reales, POS/WEB/combos, cantidades decimales, cancelaciones, ediciones, concurrencia, permisos, Caja sin cambios y visual; conciliar existencias disponibles antes de activar en producción.

### Correctivo de compilación del piloto comercial (2026-12-03)
El build de 2eb2859 falló en inventoryBeverage.ts:24: Object.entries de Prisma.JsonObject permite valores JsonValue | undefined. quantities acepta ese tipo y conserva el rechazo explícito de valores ausentes, no objetos, arreglos y cantidades inválidas. Sin cambios de comportamiento, migración, recetas, stock, bebidas ni Caja. Verificar Quality CI del correctivo antes de desplegar en EasyPanel.

### Tarjetas compactas de existencias (2026-12-03)
InventoryStockCard conserva el componente único, colores de categoría y estado, cantidad disponible, mínimo, costo unitario y valor de inventario. Categoría y automatización comparten una fila flexible; descuento activo abreviado con icono, sin confundir automatización y disponibilidad. Se elimina la flecha superior derecha; la tarjeta sigue abriendo la ficha mediante su botón accesible de superficie completa, y editar/ingreso/producción/salida conservan acciones independientes. Métricas en dos columnas flexibles, sin truncar nombres ni cantidades; saldo negativo visible en rojo. Se mantienen grilla responsive, filtros, estados y permisos. Solo presentación; sin cambios de API, datos, migraciones o descuentos. Validar Quality CI y revisar navegador en escritorio y móvil antes del despliegue.

### Formato numérico operativo de inventario (2026-12-03)
`inventoryPresentation.ts` centraliza la presentación es-CO: cantidades desde una unidad y valores COP redondeados al entero más cercano, cantidades no nulas inferiores a uno conservan hasta tres decimales y costos unitarios menores a un peso conservan precisión para no aparentar cero; importes totales no nulos inferiores a un peso se muestran como inferiores a uno. Porcentajes conservan formato previo. Existencias, resumen financiero, historial, ficha, recetas, lotes, selectores, bebidas y resúmenes de movimientos comparten el formato. Campos editables, cálculos, persistencia, cantidades de confirmación y detalle exacto de gramajes de masa conservan precisión. doughPresentation reexporta el formato compartido por compatibilidad. Sin cambios de API, migración, compras, Caja o descuento automático. Pruebas unitarias de formato y validación Quality CI y revisión visual pendientes antes de EasyPanel.

### Producción con existencias negativas (2026-12-03)
PREVIEW y POST de producción (DOUGH, ADN, SAUCE) permiten consumir insumos desde cualquier saldo y registrar resultados sobre saldos negativos, sin quitar validaciones de receta, unidades, rendimiento, permisos, revisión de huella, bloqueo transaccional ni idempotencia. El faltante se advierte en la revisión con saldo final por referencia, no bloquea el lote físicamente elaborado. Si un insumo no cubre el consumo, su costo de lote queda desconocido aun si parte del saldo tenía promedio; se conserva aceptación explícita de valoración pendiente. No se inventan costos ni compras ni gastos de Caja. Los ingresos de producción compensan saldos negativos según motor existente; los movimientos históricos no se reescriben. Se conserva la reversión restringida. Sin migraciones. Validar Quality CI y pruebas de lotes con saldo cero/negativo, recuperación parcial/total, costos pendientes, reintentos, permisos y concurrencia antes de EasyPanel.

### Costo unitario de referencia independiente del saldo (2026-12-03)
Las tarjetas de existencias y ficha muestran el promedio vigente si existe; en su ausencia muestran el último costo de adquisición acreditado (compra no anulada, saldo inicial con costo o producción valorada no revertida), con etiqueta de último costo; si no existe, usan la base administrativa disponible. La referencia se calcula por cantidad recibida, independientemente del saldo y del rango de fechas de la ficha. No reemplaza el promedio contable, no altera valoración de saldos negativos, costos de lotes, reposición, Caja ni datos históricos. Lectura agrupada por referencias en Existencias; consultas históricas de valoración no consultan costos futuros. Sin migraciones. Verificar CI y casos de saldo positivo, cero, negativo, compras anuladas y producción revertida antes de desplegar.

### Costos automáticos de recetas y próximos lotes (2026-12-04)
Las recetas comerciales confirmadas consultan ESTIMATE al abrir, cambiar referencia/tamaño o recargar después de guardar, sin mutar recetas ni inventario. El cálculo manual pasa a Actualizar costo; borradores editados requieren actualización explícita, respuestas obsoletas se descartan y errores de lectura no bloquean navegación. El servidor usa promedio vigente o costo de referencia acreditado si falta promedio; si faltan costos reales mantiene pendiente. Próximos lotes DOUGH/ADN/SAUCE calculan costo con la misma preferencia aunque falten existencias, preservan costo unitario utilizado en snapshot inputUnitCost y averageCost anterior para reversión; si no existe costo acreditado mantienen confirmación de costo pendiente. No recalcular lotes históricos ni sobreescribir valoración manual actual de masas. No cambia cantidad, descuentos, Caja ni precios de venta. Sin migraciones. Validar CI, costos al abrir/guardar bases, especialidades heredadas, navegación, compras nuevas y lote con stock cero y costo conocido o desconocido.

### Desglose de costos siempre visible (2026-12-04)
RecipeEditor muestra permanentemente las filas de insumos y costos en bases, especialidades, bordes, acompañantes y adicionales; elimina el encabezado desplegable Detalle de costos. Conserva cantidades, etapas, importes, total, formato y cálculo automático existentes. Solo presentación; sin cambios de API, persistencia, permisos o migraciones. Validar Quality CI y revisión visual tras despliegue.
