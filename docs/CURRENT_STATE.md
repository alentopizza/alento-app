# Estado actual del proyecto

Producción desde 2026-11-29: nueva VPS, mismo repositorio oficial `alentopizza/alento-app` y rama `main`. EasyPanel `app_alento`, PostgreSQL 18, app y notifier en red privada. Chatwoot y Make permanecen externos. Ver `docs/MASTER_MIGRATION_GUIDE.md` (registro de ejecución), `docs/INSTALLATION_AND_RECOVERY.md` y `docs/BACKUPS_AND_RECOVERY.md`. WhatsApp y Push reales confirmados por el responsable; backups horario y diario manuales exitosos. Pendientes: verificar ejecuciones automáticas, restore aislado, Make, y ausencia de escrituras/polling del origen.

Última actualización: 2026-11-29.

Este documento resume el comportamiento vigente de Alentó App y es una de las primeras referencias que debe leer una persona o IA al retomar el proyecto.

## Baseline de producción 2026-09-23

`docs/PRODUCTION_READINESS.md` conserva la revisión funcional de salida realizada en septiembre. Para el estado vigente usar este documento y `docs/FEATURE_INVENTORY.md`.

Cambios ya vigentes que prevalecen sobre referencias históricas posteriores de este documento:

- checkout WEB ya crea pedidos `source=WEB`;
- `CustomerAddress` ya persiste `formattedAddress`, `placeId`, latitude y longitude;
- el repartidor ya dispone de home propia, disponibilidad, GPS, autoasignación, límite simultáneo, checklist, navegación, rutas múltiples y cierre de entrega;
- el cliente ya ve seguimiento en vivo del repartidor con mapa, distancia y ETA;
- Pedidos ya dispone de Mapa De Entregas, asignación/desasignación y rutas múltiples;
- Desde el Mapa De Entregas, operación puede activar o desconectar repartidores. La desconexión remota limpia el GPS y se bloquea si el repartidor aún tiene domicilios asignados; la activación inicia GPS cuando la app del repartidor está abierta y con permisos.
- el domicilio se calcula automáticamente con Google Routes tanto al crear como al editar;
- Caja básica y pagos parciales/mixtos están implementados;
- Club acumula y muestra puntos, puede activarse/desactivarse desde administración y el canje transaccional sigue pendiente;
- los cupones disponen de visibilidad independiente por canal (`visibleInPos` / `visibleInCart`) y el checkout WEB los aplica server-side solo sobre productos elegibles;
- la navegación pública inferior responde visualmente desde el toque, usa prefetch/estados de carga y el carrito difiere la carga de mapa/checkout pesado hasta que el cliente continúa;
- `/masa`, notificaciones Meta/notifier y Chatwoot son extensiones exclusivas de Alentó, documentadas en `docs/ALENTO_EXCLUSIVE_MODULES.md`.

Pendientes de producción más importantes: verificar continuidad de backups tras migración (manuales exitosos), validación final de refund, pruebas Make, y decisión de alcance del canje Club. Baseline Prisma, CI y pruebas críticas ya están implementados.

## Módulos cerrados

Los siguientes módulos están **CERRADOS PARA LA ETAPA OPERATIVA ACTUAL**:

```text
Punto de venta   ✅
Pedidos          ✅
Cocina           ✅
Clientes         ✅
Menú             ✅
```

"Cerrado" significa:

- comportamiento operativo aprobado;
- estructura principal definida;
- documentación canónica disponible;
- pueden corregirse bugs y pequeños problemas de UX;
- no deben reabrirse decisiones de diseño o alcance salvo solicitud explícita.

Referencias canónicas:

- `docs/POS.md`
- `docs/ORDERS.md`
- `docs/KITCHEN.md`
- `docs/CUSTOMERS.md`
- `docs/MENU.md`

## Estado general

Alentó App ya funciona como sistema interno para:

- POS;
- clientes;
- catálogo;
- pedidos;
- Cocina;
- pagos;
- Caja;
- cupones;
- configuración;
- impresión térmica.

La primera versión de autenticación y autorización por roles ya está implementada para colaboradores. También existe acceso opcional de clientes por teléfono + OTP de WhatsApp.

Cupones, Caja y Configuración existen, pero no están incluidos en el grupo de cinco módulos declarados cerrados en esta actualización.

Las integraciones externas no bloquean el núcleo. El módulo `/metricas` ya implementa analítica propia y conexiones opcionales de medición/publicidad para Meta Pixel, Google Analytics 4, TikTok Pixel, Microsoft Clarity, Google Tag Manager y Google Ads. Chatwoot y el ecosistema WhatsApp/notifier continúan siendo extensiones exclusivas de Alentó; ver `docs/ALENTO_EXCLUSIVE_MODULES.md`.


## Módulos operativos adicionales ya implementados

Además de los cinco módulos cerrados:

- **Configuración** (`/configuracion`): sede, horarios, cobertura/tarifas, repartidores, clientes y medios de pago. Documento: `docs/CONFIGURATION.md`.
- **Turnos** (`/turnos`): calendario, costos y estados de pago. Documento: `docs/SHIFTS.md`.
- **Nómina en Caja**: pago de turnos, descuentos de préstamos, comprobante y reversión transaccional mientras la sesión siga abierta.
- **Notificaciones** (`/notificaciones`): campañas Web Push manuales y automatizaciones WhatsApp. Documento: `docs/PUSH_NOTIFICATIONS.md`.
- **Repartidor** (`/repartidor`): disponibilidad, GPS, autoasignación, navegación, seguimiento, desempeño y cartera. Documento: `docs/DRIVERS.md`.
- **Cupones** (`/cupones`): administración, métricas y visibilidad independiente en POS/Carrito. Documento: `docs/COUPONS.md`.
- **Club Puntos** (`/club-alento`): ranking, configuración de acumulación y switch maestro Activo/Inactivo. Documento: `docs/CLUB_POINTS.md`.
- **Personalización** (`/personalizacion`): imágenes públicas de Home y hero.
- **SEO local**: páginas indexables de producto/categoría más `/ubicacion` y `/domicilios`. Documento: `docs/SEO.md`.

El inventario completo de rutas, capacidades y documentos canónicos vive en `docs/FEATURE_INVENTORY.md`.

## Métricas y medición — V1 implementada

Ruta: `/metricas`

Documento canónico: `docs/METRICS_AND_TRACKING.md`.

El módulo separa:

- **Métricas internas**: visitas, personas únicas, productos, carrito, checkout, pedidos, abandono, venta atribuida, mapa de calor día/hora, embudo y origen del tráfico;
- **Integraciones externas**: configuración guiada, verificación y consentimiento para plataformas de medición/publicidad.

Eventos internos soportados:

```text
MENU_VIEW
PRODUCT_VIEW
ADD_TO_CART
CART_VIEW
CHECKOUT_STARTED
CART_EMPTIED
ORDER_CREATED
```

Conexiones disponibles:

- Meta Pixel;
- Google Analytics 4;
- TikTok Pixel;
- Microsoft Clarity;
- Google Tag Manager;
- Google Ads.

Estado actual de la instalación de Alentó:

- Meta Pixel configurado y validado hasta checkout;
- Google Analytics 4 configurado y validado en tiempo real hasta checkout;
- TikTok Pixel configurado y validado hasta `InitiateCheckout`;
- Microsoft Clarity configurado;
- Google Tag Manager pendiente/no necesario mientras se usen conexiones directas;
- Google Ads pendiente por decisión de negocio.

Regla crítica: no conectar la misma plataforma de forma directa y además dentro de Google Tag Manager, porque duplicaría eventos.

La analítica interna debe seguir funcionando aunque los rastreadores externos estén desactivados o el usuario no otorgue consentimiento.

## Infraestructura

- Next.js 15 + React 19 + TypeScript.
- Tailwind CSS 4.
- Prisma 6 + PostgreSQL.
- EasyPanel/VPS.
- Proyecto EasyPanel: `app_alento`.
- Servicio: `alento-app`.
- Base: `alento-db`.
- URL pública canónica configurada: `https://alentopizza.com/`.

`.env.example` y `src/lib/seo.ts` usan `https://alentopizza.com` como URL pública. No documentar Glide como plataforma pública vigente ni tratar un alias/subdominio técnico como dominio canónico.

## Punto de venta — cerrado

Ruta: `/interno`

Soporta:

- Domicilio, Recoger y Local;
- búsqueda, creación y edición de clientes;
- dirección obligatoria para Domicilio;
- búsqueda rápida de productos;
- categorías y orden heredados de Menú;
- destacados con orden independiente;
- tarjetas visuales 1:1;
- pizzas de uno y dos sabores;
- tamaños;
- bordes;
- ingredientes extra en pizzas de un sabor;
- extras deshabilitados en pizzas de dos sabores;
- notas cortas por pizza;
- combos configurables;
- productos simples;
- cupones/descuentos con elegibilidad canónica y visibilidad de canal;
- intención de pago;
- creación transaccional del pedido;
- consecutivo comercial global;
- recálculo server-side.
- pedidos inmediatos o programados desde el cierre del POS;

Ver `docs/POS.md`.

## Pedidos — cerrado

Ruta: `/pedidos`

Permite:

- búsqueda y filtros;
- tarjetas compactas;
- detalle lateral;
- edición de modalidad;
- edición estructurada de líneas;
- pizzas y combos configurados;
- cliente y dirección;
- notas;
- pagos parciales;
- múltiples medios;
- eliminación de pagos erróneos;
- saldo;
- impresión térmica;
- cancelación;
- eliminación definitiva después de cancelar;
- continuación de estados posteriores a Cocina.
- edición del horario entre **Lo antes posible** y **Programar pedido** sin recrear la orden;
- identificación visual de pedidos programados con reloj y acento violeta.

La tarjeta muestra un solo estado financiero: `PAGO PENDIENTE` o `PAGADO`.

Ver `docs/ORDERS.md`.

## Cocina — cerrado

Ruta: `/cocina`

Incluye:

- hasta 3 pedidos por fila;
- prioridad pizzas → antojos → otros preparables;
- bebidas excluidas;
- preparación por `preparedQuantity`;
- auto `PREPARED`;
- acción `PREPARED → READY`;
- cronómetro;
- cliente;
- jerarquía tamaño/borde/sabores/extras/nota;
- notas visibles en mayúsculas visuales;
- controles ocultos al completar una línea.
- entrada automática de pedidos programados 30 minutos antes de la hora solicitada;
- los pedidos programados solo aceptan fechas/horas incluidas en el horario de servicio configurado para cada día; creación y edición lo validan también en backend;
- alerta sonora al entrar a Cocina, cuando las alertas están habilitadas en el dispositivo;
- bloqueo de preparación anticipada y exclusión temporal de despacho/repartidores.

Ver `docs/KITCHEN.md`.

## Clientes — cerrado

Ruta: `/clientes`

Incluye:

- búsqueda;
- filtros por estado;
- estados Nuevo / Activo / Frecuente / Por recuperar / Sin compras;
- contadores;
- métricas;
- perfil;
- historial estructurado;
- impresión de copias;
- edición;
- eliminación individual;
- importación CSV;
- plantilla oficial;
- exportación CSV;
- explicación de filas omitidas;
- eliminación masiva de clientes sin pedidos;
- permiso de eliminación masiva controlado desde Configuración.

La única importación/exportación de datos operativa y soportada en producción es la de **Clientes**. Los flujos temporales usados para cargar pedidos, ingresos, salidas y préstamos al iniciar el sistema fueron retirados.

Ver `docs/CUSTOMERS.md`.

## Menú — cerrado

Ruta: `/interno/menu`

Capacidad vigente de imágenes:

- productos y combos conservan compatibilidad con URLs históricas;
- ADMIN puede cargar imagen principal/secundaria desde el dispositivo;
- la nueva imagen se guarda de forma persistente en PostgreSQL mediante `ProductImage`;
- al cargarla, `Product.imageUrl` / `imageUrl2` cambian a una ruta interna `/api/product-images/[id]`;
- la imagen cargada pasa a ser la fuente oficial inmediatamente;
- reemplazos internos eliminan la imagen anterior del mismo slot;
- formatos admitidos: JPG, PNG y WebP, máximo 8 MB;
- no se exponen campos de URL como flujo normal de administración.



Incluye:

- categorías horizontales;
- creación y renombrado de categorías;
- drag & drop de categorías;
- eliminación de categorías personalizadas vacías;
- protección de categorías base;
- herencia automática del nuevo nombre por relación `categoryId`;
- creación y edición de productos;
- imágenes principal/secundaria;
- búsqueda;
- tarjetas visuales;
- drag & drop de productos;
- orden independiente de Destacados;
- switches Activo / Visible en POS / Destacado;
- eliminación segura de productos;
- constructor de combos;
- tipo `PIZZA_CUSTOM` para **Arma Tu Pizza**;
- asistente compartido cliente/POS: tamaño → borde → completa/mitad y mitad → ingredientes;
- cobro usando el precio real de cada `MODIFIER`; en mitad y mitad se cobra la mitad con más ingredientes y, en empate, la de mayor valor;
- subcategorías dinámicas de ingredientes mediante `IngredientGroup`, compartidas por administración y Arma Tu Pizza;
- validación y recálculo server-side del precio de Arma Tu Pizza;
- tarjeta pública de `PIZZA_CUSTOM` con referencia `Desde $14.900` calculada desde la pizza completa más económica; dentro del configurador el total permanece oculto hasta la primera selección de ingrediente;
- Cocina muestra `PIZZA_CUSTOM` con bloques separados para completa o Mitad 1 / Mitad 2 e ingredientes individualizados;
- Cocina usa máximo 2 pedidos por fila y **un producto por línea** dentro de cada pedido para mantener una lectura uniforme;
- Cocina ordena pedidos de más antiguo a más nuevo y marca visualmente el primero como `MÁS ANTIGUO`;
- tamaño y borde usan distintivos grandes independientes con icono, etiqueta y color propio;
- sabores/especialidades usan el mismo estilo de distintivo grande, con color estable por especialidad y tarjetas separadas para cada mitad en pizzas de dos sabores;
- en pizzas normales, Tamaño + Borde + Sabor comparten la misma fila visual; ingredientes de Arma Tu Pizza se muestran en mayúscula y con mayor legibilidad;
- factura térmica de `PIZZA_CUSTOM` usa la misma lectura operativa: tamaño/borde/forma y bloques separados de ingredientes;
- historial `/cuenta` y seguimiento público ocultan el cálculo interno de ingredientes de `PIZZA_CUSTOM`; muestran solo la selección y `Ingredientes: N`, contando ingredientes únicos entre ambas mitades;
- sincronización de orden/nombres con POS.

Mejoras futuras registradas, no incluidas en el cierre:

- administración avanzada de tipos de producto;
- sistema de modificadores/grupos de modificadores.

Ver `docs/MENU.md`.

## Integridad estructurada

`OrderItem.configuration` es la fuente estructurada de lo vendido.

Pizzas conservan IDs y snapshots de:

- tamaño;
- sabores;
- porciones;
- borde;
- modificadores cuando aplican.

Combos conservan:

- producto padre;
- reglas;
- pizzas;
- grupos;
- opciones;
- cantidades.

`OrderItem.notes` guarda instrucciones breves de preparación por pizza.

Ver `docs/ORDER_DATA_INTEGRITY.md`.

## Pedidos programados

`Order.scheduledFor` es opcional.

Para pedidos con preparación:

```text
Programado fuera de ventana → CONFIRMED
30 min antes → visible en Cocina
Preparación completa → PREPARED
```

La ventana compartida es de 30 minutos y vive en `src/lib/orderScheduling.ts`. Pedidos siempre ve la orden; Cocina, Mapa De Entregas y Repartidores la reciben únicamente cuando corresponde operativamente.

## Flujo de estados

Domicilio:

```text
PREPARING → PREPARED → READY → OUT_FOR_DELIVERY → ARRIVED → DELIVERED → COMPLETED
```

Recoger / Local:

```text
PREPARING → PREPARED → READY → COMPLETED
```

## Pagos y Caja

- `PENDING`: intención o medio previsto.
- `PAID`: dinero recibido.

Caja contabiliza únicamente pagos `PAID`.

## Consecutivo comercial

`Order.id` es técnico.

La identidad visible usa:

`Order.sequenceNumber + Order.source`

Ejemplos:

```text
POS-0001
POS-0002
WEB-0003
```

## Integraciones — pospuestas

Las integraciones de marketplace y otros proveedores externos no forman parte del código operativo activo.

La implementación experimental fue retirada.

**Las integraciones exclusivas de Alentó se mantienen separadas del criterio de cierre del núcleo genérico.**

## Autenticación y roles — primera versión implementada

Colaboradores:

- modelo `User`;
- roles múltiples;
- correo + contraseña;
- hash scrypt;
- cookie HttpOnly firmada;
- login/logout;
- bootstrap del primer ADMIN;
- pestaña `/usuarios`;
- navegación filtrada por rol;
- rutas internas protegidas;
- APIs internas principales protegidas.

Clientes:

- navegación pública y compra como invitado no requieren login;
- `/login` ofrece teléfono + OTP cuando la integración externa está configurada;
- `CustomerAccount` permanece separado de `Customer`;
- `/cuenta` muestra información privada del cliente autenticado.

Los modelos de autenticación ya forman parte del schema vigente. Cualquier sincronización de schema debe seguir la estrategia documentada en `docs/DEPLOYMENT.md`.

Ver `docs/AUTH_ROLES_AND_PUBLIC_APP.md`.

## Prisma

La base de producción ya tiene baseline formal de Prisma Migrate: `20261026190500_baseline`.

El start actual ejecuta `prisma migrate deploy && next start -p 3000`.

Las migraciones históricas previas al baseline se conservan en `prisma/legacy-migrations/` como referencia técnica. Toda evolución nueva del schema debe crear una migración posterior al baseline.

Quality CI reconstruye PostgreSQL vacío con `prisma migrate deploy` y verifica cero drift contra `prisma/schema.prisma`.

## Trabajo futuro

No asumir un siguiente módulo operativo sin una decisión explícita.

Pendientes estratégicos conocidos:

- endurecimiento futuro de autenticación: recuperación, auditoría y revocación inmediata de sesiones;
- cierre/conciliación avanzada de Caja;
- inventario;
- recetas;
- costos;
- rentabilidad;
- mejoras futuras de Menú: tipos de producto y modificadores;
- validación productiva de la experiencia pública ya implementada;
- integraciones externas solo como extensiones opcionales.

## Experiencia pública — estado vigente 2026-10-26

La experiencia pública ya es una parte activa de Alentó App y comparte el mismo catálogo y las mismas estructuras comerciales del sistema interno.

Rutas públicas vigentes:

- `/`: Home publicitaria principal, aprobada, con slider hacia `/menu`.
- `/menu`: catálogo público responsive.
- `/cart`: carrito público.
- `/club`: Club Alentó, navegable como invitado y con saldo/movimientos para clientes autenticados.
- `/login`: acceso unificado; inicia en modo cliente por teléfono + OTP y permite cambiar a colaborador.
- `/cuenta`: perfil privado del cliente autenticado.
- `/seguimiento/[token]`: seguimiento del pedido mediante token firmado.

Rutas internas relacionadas:

- `/interno`: Punto de Venta.
- `/interno/menu`: administración del catálogo, solo ADMIN.
- `/personalizacion`: piezas visuales públicas, solo ADMIN.

### Home, menú, configurador y carrito

La Home usa imágenes independientes para móvil y escritorio administradas desde `/personalizacion`:

- móvil: `1080 × 2160 px`;
- escritorio: `1920 × 1080 px`.

El gesto de la Home entra a `/menu`.

El menú público consume `GET /api/catalog`, reutiliza categorías, productos, precios y orden reales, y usa una sola experiencia responsive negro/rojo/blanco. El hero configurable usa `1920 × 730 px`.

El configurador público ya soporta productos simples, pizzas de un sabor, pizzas de dos sabores, tamaños, bordes, extras cuando aplican y combos configurables. El carrito persiste en navegador.

La navegación pública persistente usa Menú, Carrito, Club y Perfil en la parte inferior también en tablet y escritorio. Club solo aparece cuando `club_alento_settings.enabled` está activo. El tab cambia visualmente desde `pointerdown`, las rutas principales se precargan y `/cart` / `/club` tienen estados de carga inmediatos. El carrito carga diferidamente los componentes pesados de Entrega y Datos/Pago.

### Checkout público de domicilio

El carrito ya abre el paso de modalidad y domicilio mediante `PublicCheckoutDelivery`.

Comportamiento vigente:

- inicia por defecto en Recoger en tienda;
- Domicilio no reutiliza selecciones temporales de compras anteriores;
- la dirección guardada solo se consulta para un cliente autenticado y nunca bloquea el campo manual;
- si no hay sesión o la consulta falla, Google Places queda utilizable inmediatamente;
- el cliente puede escribir una dirección o solicitar explícitamente Mi ubicación;
- no se pinta ningún mapa hasta tener un destino validado;
- `POST /api/delivery/quote` calcula la ruta real server-side con Google Routes y aplica las bandas activas;
- el mapa dibuja la ruta sede → cliente y tiene formato `3:4`;
- Ruta, Domicilio y Tiempo están integrados como cabecera flotante dentro del mapa;
- fuera de cobertura no se puede confirmar Domicilio;
- el carrito muestra subtotal, domicilio, descuento aplicable y total provisional;
- si existen cupones públicos aplicables, se seleccionan en el paso Entrega/Totales, uno por fila y a ancho completo;
- si todo el carrito está en promoción/no elegible, no se muestran cupones y se informa que la compra no aplica;
- si el carrito mezcla promociones y productos elegibles, se aclara que el cupón solo afecta la base elegible;
- la pantalla Tus datos no repite la selección ni el descuento del cupón; recibe el total ya descontado.

La creación final de pedidos públicos ya está implementada mediante `/api/public-checkout`.

El flujo actual crea `Order.source=WEB`, reutiliza el consecutivo global, vuelve a normalizar precios y configuraciones en servidor, recalcula domicilio con Google Routes cuando aplica, crea el pago inicial como `PENDING` y devuelve un enlace firmado de seguimiento.

`POST /api/orders` continúa reservado para el flujo interno del POS y crea `source=POS`.

Referencia: `docs/PUBLIC_CHECKOUT_MAPS.md`.

### Pedidos cancelados en la experiencia del cliente

Los pedidos `CANCELED` permanecen visibles tanto en `/cuenta` como en la ficha interna de `/clientes` para conservar trazabilidad y comportamiento histórico.

En la ficha interna del cliente:

- el historial incluye compras válidas y cancelaciones;
- los cancelados se resaltan visualmente;
- existe una métrica separada de cantidad y porcentaje de cancelaciones;
- esa métrica sirve para detectar clientes con patrones repetidos de cancelación;
- ticket promedio, total comprado, frecuencia y estado comercial se calculan solo con pedidos válidos, no cancelados.

En la experiencia pública del cliente:

Reglas vigentes:

- muestran una etiqueta visible **CANCELADO**;
- el total se presenta atenuado/tachado;
- se aclara que no cuentan como compra;
- no suman al total de compras válidas mostrado en Perfil;
- no generan ni conservan puntos Club Alentó.

Al cancelar desde operación, cualquier `ClubPointTransaction` ligado al pedido se elimina como protección adicional. Perfil y Club también ignoran movimientos históricos asociados a pedidos cancelados.

### Club Alentó

Club Alentó ya tiene persistencia, superficie pública y un interruptor maestro administrable desde `/club-alento`.

Cuando está desactivado:

- desaparece de la navegación pública;
- `/club` redirige a `/menu`;
- no se acreditan puntos nuevos;
- saldos y movimientos históricos permanecen intactos.

Al reactivarlo, vuelve a mostrarse y continúa con los saldos existentes.

Configuración y reglas vigentes:

- acumulación configurable desde administración; el fallback inicial del código es 5% sobre subtotal elegible sin descuento;
- el domicilio no genera puntos;
- 1 punto equivale a $1 COP de valor de canje;
- compra mínima predeterminada para canje: $14.900;
- los puntos se acreditan cuando el pedido queda pagado y finalizado;
- un pedido acredita una sola vez;
- la tasa aplicada queda registrada en el movimiento.

Los movimientos viven en `ClubPointTransaction`. La UI de saldo e historial está implementada; el canje transaccional completo sigue pendiente.

### Seguimiento del cliente

Para clientes autenticados existe un indicador reutilizable de pedido activo en `/menu` y `/cart`.

Reglas vigentes:

- solo aparece si la sesión pertenece al cliente del pedido;
- muestra código, estado y una barra de 4 etapas adaptada a Domicilio o Recoger;
- se actualiza automáticamente mientras el pedido siga activo;
- enlaza a `/seguimiento/[token]`;
- al completar/cancelar el pedido deja de mostrarse como pedido activo;
- la página de seguimiento ofrece acciones para volver al menú y acceder a Cuenta/Login;
- el código visible respeta el origen real, por ejemplo `WEB-0020` o `POS-0020`.

Para invitados, el popup final recuerda que recibirán el enlace de seguimiento por mensaje y ofrece iniciar sesión para ver el pedido dentro de la app.

### Forma de pago en efectivo

El campo **¿Con cuánto pagas?** es opcional.

- si queda vacío, el pedido puede crearse normalmente con pago `PENDING`;
- si el cliente escribe un monto, debe ser igual o superior al total y se calculan las vueltas;
- `Pago exacto` continúa disponible como ayuda rápida.

### Repartidor y seguimiento

Los pedidos DELIVERY ya tienen relación explícita con `User` mediante `driverId` y `driverAssignedAt`.

Existe:

- listado de repartidores activos;
- asignación desde operación;
- notificación al repartidor por WhatsApp;
- enlace firmado de pedido;
- `/repartidor/pedido/[token]`;
- verificación obligatoria de productos antes de salir;
- transición `READY → OUT_FOR_DELIVERY`;
- transición `OUT_FOR_DELIVERY → ARRIVED`;
- autoactualización de la página del repartidor;
- seguimiento del cliente en `/seguimiento/[token]` con actualización automática.

La ubicación GPS en vivo del repartidor, las rutas y su representación sobre el mapa del cliente ya están implementadas.

## Pendientes inmediatos / mejora continua

La experiencia pública y el checkout WEB ya están implementados. Los pendientes actuales son de evolución y hardening:

1. mantener validación productiva continua en móvil/PWA/tablet/escritorio;
2. completar el canje transaccional de Club Alentó;
3. cerrar validación productiva del refund auditable después del hotfix de consistencia #10;
4. mantener baseline Prisma/migraciones y pruebas automatizadas críticas alineadas;
5. mejorar edición/selección de direcciones sin duplicar la fuente comercial;
6. mantener SEO, analítica y Push alineados con cambios de la experiencia pública.

## Caja

- Las salidas pueden eliminarse mientras la sesión de caja correspondiente siga abierta. Al cerrar caja, los movimientos quedan bloqueados.
- Nómina consume `WorkShift` pendientes, crea `PayrollPayment`, salida de Caja y descuentos de préstamos cuando aplican.
- El comprobante de nómina vive en `/caja/nomina/[id]/imprimir`.
- Si una salida de nómina se elimina con Caja abierta, la reversión devuelve turnos a pendientes y revierte descuentos de préstamo.
- Si se elimina un pago a repartidor con Caja abierta, el saldo vuelve a su cartera.

Documento canónico: `docs/PAYMENTS_AND_CASH.md`.


## Cambios consolidados — 2026-10-26

- `Coupon` incorpora `visibleInPos` y `visibleInCart`; POS y WEB validan el canal también en servidor.
- `POST /api/public-checkout/eligibility` es la ruta pública segura para calcular base elegible; no reutilizar `/api/discount/eligibility` desde la app cliente.
- POS y WEB comparten `normalizeOrderLine` para elegibilidad de cupones, incluidas pizzas configuradas y Arma Tu Pizza.
- el cupón público se elige antes de Datos/Pago y nunca descuenta domicilio.
- productos promocionales/no acumulables quedan fuera de la base del cupón.
- Club Puntos tiene `enabled` como interruptor maestro; apagarlo no borra puntos ni interrumpe otros efectos de `COMPLETED`.
- `/club` consulta sesión/configuración en paralelo y reduce refrescos en segundo plano; invitados ya no refrescan la página completa cada 8 s.
- `/cart` usa `dynamic()` para cargar `PublicCheckoutDelivery` y `PublicCheckoutCustomer` solo cuando se requieren.
- el arranque productivo ya no ejecuta backfills históricos en cada redeploy.


## Calidad automática — 2026-10-26

El repositorio ya cuenta con CI permanente en `.github/workflows/quality-ci.yml`.

Cada push a `main` y cada pull request valida en GitHub Actions:

- instalación reproducible mediante `npm ci`;
- `prisma validate`;
- aplicación de migraciones mediante `prisma migrate deploy` sobre PostgreSQL 16 efímero;
- verificación de cero drift contra `prisma/schema.prisma`;
- ESLint;
- TypeScript con `tsc --noEmit`;
- Vitest mediante `npm test`;
- `next build`.

La primera ejecución detectó tres errores de lint en scripts históricos CommonJS. Se corrigió la configuración de ESLint sin cambiar el comportamiento de esos scripts.

La suite automatizada ya está implementada con Vitest:

- 6 archivos de pruebas;
- 35 tests;
- Club Puntos;
- programación/ventanas de pedidos;
- domicilio/cobertura;
- flujo y códigos;
- normalización canónica de precios, incluida Arma Tu Pizza.

La corrida final del Quality CI terminó completamente verde. Las pruebas E2E de navegador siguen pendientes como evolución futura.


## Backups y recuperación — 2026-10-26

El hardening de backup ya está implementado y probado de extremo a extremo.

Política:

- RPO objetivo: 1 hora;
- RTO objetivo: 2 horas;
- backup horario remoto en Google Drive, retención 48;
- backup diario remoto en Google Drive, retención 30;
- restauración de prueba mensual en base separada.

Validación real realizada:

- backup horario y diario generados correctamente;
- archivos .sql.gz confirmados fuera del VPS;
- restore ejecutado sobre PostgreSQL temporal;
- prisma migrate status correcto;
- npm run db:verify-restore devolvió Database restore verification: OK;
- se leyeron correctamente clientes, usuarios, productos, pedidos, pagos, configuración, Caja, Club, turnos y migraciones;
- servicio temporal eliminado después de validar.

Documento canónico: docs/BACKUPS_AND_RECOVERY.md.

El siguiente punto de hardening es seguridad de sesiones y rate limiting, pendiente de autorización explícita del usuario.


## Seguridad de sesiones y rate limiting — 2026-10-27

El hardening #6 está implementado y validado en producción.

Cambios principales:

- `User.sessionVersion` permite revocación central por colaborador;
- desactivar usuario o cambiar correo, contraseña, roles o permisos invalida sesiones anteriores;
- middleware Node.js consulta PostgreSQL y autoriza con roles vigentes;
- cookies staff legacy se migran silenciosamente a versión revocable;
- `getStaffSession` y `getCustomerSession` vuelven a validar estado actual en DB;
- `SecurityRateLimit` persiste buckets en PostgreSQL;
- IP/email/teléfono se almacenan como HMAC, no en texto plano;
- login, bootstrap, OTP, Delivery Quote, elegibilidad y creación WEB tienen límites de abuso;
- HTTP 429 incluye `Retry-After`.

Migración:

`20261027022000_security_sessions_rate_limits`

Quality CI:

- migrate deploy: verde;
- cero drift;
- lint/types: verde;
- 6 archivos / 35 tests;
- build: verde.

Documento canónico:

`docs/SECURITY_HARDENING.md`.

Validación productiva completada: redeploy correcto, migraciones aplicadas, Next.js operativo y revocación inmediata confirmada con una sesión independiente de colaborador no ADMIN.

El siguiente punto pendiente es #7 Idempotencia de operaciones críticas.


## Idempotencia de operaciones críticas — 2026-10-27

El hardening #7 está implementado y validado en producción.

Cambios principales:

- pedidos POS y WEB exigen `Idempotency-Key`;
- registro de pagos exige `Idempotency-Key`;
- navegador reutiliza la misma clave durante retry del mismo intento;
- `Order` y `Payment` almacenan clave única + hash canónico;
- pedidos usan advisory lock PostgreSQL por clave;
- pagos usan row lock del pedido y recalculan saldo dentro de la transacción;
- un replay devuelve el recurso existente y no repite notificaciones;
- mismo key con request diferente devuelve 409;
- request crítico sin key devuelve 428.

Migración:

`20261027030000_order_payment_idempotency`

Quality CI:

- migrate deploy: verde;
- cero drift;
- lint/types: verde;
- **8 archivos / 43 tests**;
- prueba concurrente de pagos: verde;
- build: verde;
- workflow `40439799102`.

Documento canónico:

`docs/IDEMPOTENCY.md`.

Validación productiva completada: pedido POS, pedido WEB, registro de pagos y eliminación de pagos funcionaron con normalidad después del hotfix del advisory lock.

El siguiente punto pendiente es #8 Audit Log.


### Hotfix productivo del advisory lock — 2026-10-27

Durante la primera prueba POS del punto #7, Prisma rechazó el retorno `void` de `pg_advisory_xact_lock()`.

Se corrigió `lockIdempotencyKey()` para ejecutar el lock mediante un CTE materializado y devolver únicamente `1::int` a Prisma.

Se añadió una prueba de integración específica contra PostgreSQL.

Quality CI del hotfix:

- run `40596132160`;
- cero drift;
- lint verde;
- TypeScript verde;
- **44 tests verdes**;
- build verde.

Estado #7: ✅ completado. Hotfix redeployado y validado en producción.


## Audit Log central — 2026-10-27

El hardening #8 está **implementado y validado en producción**.

Arquitectura:

- tabla central `AuditLog`;
- append-only protegido mediante trigger PostgreSQL;
- actor snapshot sin FK;
- before/after/metadata JSON sanitizados;
- helper canónico `src/lib/auditLog.ts`;
- escritura transaccional junto con la operación sensible;
- pantalla ADMIN `/auditoria`;
- API ADMIN de solo lectura;
- presentación visible en español Colombia mediante `src/lib/auditPresentation.ts`.

Cobertura:

- usuarios/roles;
- pedidos y estados;
- transición automática Cocina → Horneando;
- transiciones del Repartidor;
- descuentos POS/WEB;
- pagos;
- Caja;
- ingresos/salidas;
- préstamos/abonos;
- nómina;
- pagos a repartidores;
- cupones;
- configuración POS/Club/home/tracking.

Migración:

`20261027224500_central_audit_log`

Validación productiva real:

- `/auditoria` cargó correctamente con sesión ADMIN;
- pedido comercial #801 registró **Horneando → Listo**;
- se confirmó actor, fecha, entidad y origen;
- se registró pago real de **$14.900 COP en Efectivo**;
- Pedidos y Pagos continuaron operativos.

Regla de idioma del producto:

- UI pública e interna: español Colombia (`es-CO`);
- fechas operativas: Bogotá (`America/Bogota`);
- valores visibles: COP;
- códigos/enums persistidos pueden mantenerse en inglés;
- nunca traducir valores técnicos persistidos solo para mostrar una etiqueta;
- usar una capa de presentación compartida.

Documento canónico:

`docs/AUDIT_LOG.md`.

CI final del #8: `40605413080` — 10 archivos / 51 tests, cero drift y build verde.

Estado #8: ✅ completado.

El hardening #9 Observabilidad está implementado y validado en producción.


## Sidebar interno compacto — 2026-10-27

Durante la validación visual del Audit Log se ajustó el menú interno de escritorio/tablet:

- menor altura del encabezado;
- módulos más compactos verticalmente;
- iconos y tipografía ligeramente reducidos;
- bloque de usuario más corto;
- estado ABIERTA/CERRADA reubicado para aprovechar el espacio;
- el control hamburguesa del sidebar de escritorio fue reemplazado por:
  - flecha izquierda al recoger;
  - flecha derecha al expandir;
- se conserva scroll como respaldo únicamente para alturas reducidas;
- el drawer móvil/tablet también recibió una compactación ligera.

Archivos:

- `src/components/AppShell.tsx`;
- `src/components/StaffStoreStatus.tsx`.

Quality CI:

- run `40601840078`: success.


### Hotfix de cobertura de estados en Audit Log — 2026-10-27

Durante la primera validación productiva del #8, un pedido pasó a **Horneando** pero la pantalla de Auditoría permaneció en 0.

Causa confirmada:

- `PREPARED` puede ser asignado automáticamente por Cocina cuando todas las líneas quedan preparadas;
- ese flujo usa `/api/orders/[id]/items/[itemId]/prepared` y actualizaba `Order.status` directamente;
- el endpoint general `/api/orders/[id]/status` sí estaba auditado, pero no era el único camino de transición.

Corrección:

- Cocina → `PREPARED` registra `ORDER_STATUS_CHANGED` dentro de la misma transacción;
- transiciones desde Repartidor también registran `ORDER_STATUS_CHANGED`;
- metadata identifica el origen de transición;
- la validación posterior confirmó registros reales en producción.

Estado #8: ✅ completado.


## Observabilidad de producción — 2026-10-27

El hardening #9 está **implementado y validado en producción**.

Capacidades:

- request ID server-side por solicitud;
- header `X-Request-Id`;
- logs JSON estructurados;
- incidentes operativos agregados por fingerprint;
- captura de errores frontend;
- captura de errores backend no controlados;
- health check con latencia PostgreSQL;
- pantalla ADMIN `/salud-sistema`;
- alertas activas/resueltas;
- resolución manual con reapertura automática;
- monitoreo de Notifier, Web Push, Google Maps, jobs y webhooks;
- prueba segura end-to-end desde la UI.

Modelo:

`OperationalIncident`

Migración:

`20261028001500_observability_operational_incidents`

Validación productiva real:

- estado inicial: Sistema operativo;
- PostgreSQL, Notifier, Web Push, Google Maps y Jobs: Operativos;
- 0 errores activos;
- 0 advertencias activas;
- 0 jobs fallidos en 24 h;
- alerta segura generada correctamente;
- estado cambió a Operativo con alertas;
- advertencias activas: 1;
- alerta visible con categoría Sistema y diagnóstico;
- alerta marcada como resuelta;
- sistema volvió a 0 advertencias;
- alerta visible en resueltas recientemente.

Backups:

`db:verify-restore` incluye `operationalIncidents`.

Quality CI final:

- migración aplicada;
- cero drift;
- lint/types verdes;
- **11 archivos / 54 tests**;
- build verde;
- run `40610330977`.

Documento canónico:

`docs/OBSERVABILITY.md`.

Estado #9: ✅ completado.

El siguiente punto es #10 Refund / devoluciones auditables y no debe iniciarse sin autorización explícita del usuario.


## Pedidos programados y fecha efectiva de venta — 2026-10-27

Antes de iniciar el hardening #10 se detectó una inconsistencia contable:

- un pedido creado el 27/10 pero programado para el 31/10 aparecía dentro de Ventas del 27/10;
- esto mezclaba fecha de creación con fecha real de servicio/venta.

Regla implementada:

- pedido inmediato: fecha efectiva = `createdAt`;
- pedido programado: fecha efectiva = `scheduledFor`.

Caja:

- Ventas usa fecha efectiva de venta;
- Cobros de ventas sigue usando `Payment.paidAt`;
- Entradas/Salidas mantienen sus fechas reales;
- un pedido programado puede aparecer como Venta de una fecha futura sin significar que ya ingresó dinero;
- el detalle de Ventas muestra la fecha programada y, como referencia secundaria, cuándo fue creado.

Protección operativa:

- el pedido futuro permanece visible en Pedidos;
- la tarjeta se presenta como **PROGRAMADO** mientras esté fuera de su ventana operativa;
- cobro real bloqueado antes de la fecha programada;
- creación y eliminación de movimientos de pago protegidas también en backend;
- cambios de estado y asignación de repartidor continúan bloqueados hasta 30 minutos antes;
- Cocina no recibe el pedido antes de esa ventana;
- consultar, editar, reprogramar, imprimir o cancelar siguen disponibles antes de la ventana.

Analítica de zonas de domicilio también atribuye pedidos programados a `scheduledFor`.

Fuente compartida:

`src/lib/orderScheduling.ts`

Pruebas añadidas:

- fecha Bogotá;
- detección de pedido programado para otro día;
- fecha comercial de pedido programado.

Quality CI: `40614116593` — 11 archivos / 56 tests, cero drift y build verde.

Estado: ✅ redeploy y validación productiva confirmados por el usuario; #10 autorizado.


## Devoluciones auditables — hardening #10

Implementado en `main` mediante PR #6. Quality CI `40615841655`: ✅ success. Redeploy en EasyPanel confirmado. Pendiente validación productiva.

- `PaymentRefund` persiste devoluciones parciales/totales sin borrar el cobro original;
- endpoint idempotente de refund;
- Audit Log `PAYMENT_REFUNDED`;
- Caja distingue cobros, gastos y devoluciones;
- el cobro permanece atribuido a `paidAt` y la devolución a `refundedAt`;
- flujo neto y cierre esperado descuentan devoluciones;
- saldo y edición de pedido usan dinero neto recibido;
- cancelación de un pedido cobrado exige neto recibido = 0;
- un pago que ya tenga devoluciones queda protegido contra eliminación física;
- Pedidos muestra acción de devolución e historial asociado.

Documento canónico: `docs/PAYMENTS_AND_CASH.md`.


## Revisión de consistencia de refunds — 2026-10-27

Antes de ejecutar la validación productiva final del hardening #10 se revisó el sistema de extremo a extremo. La implementación base ya estaba desplegada, pero se encontraron consumidores heredados que todavía trataban `PAID` como dinero bruto sin considerar devoluciones o filtraban el historial según el estado posterior del pedido.

Las correcciones están agrupadas en PR #7 e incluyen Caja/cierre, permisos CASHIER, finalización de pedidos, recálculos y replays de pagos, eliminación definitiva, estadísticas de medios y verificación de restore. La validación real del #10 debe hacerse únicamente después de merge/redeploy de ese hotfix.


## Borrador POS y visor web — 2026-11-14

El POS conserva localmente el pedido en construcción, sus configuraciones y el contexto de pantalla al navegar entre módulos; limpia el borrador al crear el pedido. La PWA incorpora un visor web en tercera columna dentro de `/interno`. Permite páginas HTTPS que admitan iframe; WhatsApp Web bloquea la incrustación y se abre en pestaña externa. Chatwoot requiere permitir el origen de Alentó en su política CSP/X-Frame-Options. El visor no cambia la lógica de pedidos. Ver `docs/POS_DRAFT_AND_WHATSAPP.md` y `docs/POS_WEB_VIEWER.md`.


El POS conserva localmente el pedido en construcción, sus configuraciones y el contexto de pantalla al navegar entre módulos; limpia el borrador al crear el pedido. Las superficies internas incluyen un acceso flotante a WhatsApp Web que abre una ventana independiente para autenticación por QR. Alcance y limitaciones: `docs/POS_DRAFT_AND_WHATSAPP.md`.


## Aplicación de escritorio y WhatsApp integrado — 2026-11-14

Se inicia implementación de wrapper Electron Windows para reproducir la distribución de referencia: POS a la izquierda/centro y WhatsApp Web en panel derecho dentro de la misma ventana. WhatsApp se aloja en WebContentsView con partición persistente local `persist:alento-whatsapp`; la primera sesión requiere QR. Se añade workflow para construir instalador Windows como artefacto. El wrapper carga el sitio alojado, por lo que el usuario deberá instalar el nuevo .exe; la PWA antigua no puede obtener esta capacidad solo con despliegue web. Ver `docs/DESKTOP_WHATSAPP.md`.


## Visor web integrado en POS — 2026-11-14

Se reemplaza el panel fijo de WhatsApp de la ventana Electron por un visor web reutilizable que solo se muestra en `/interno`, a la derecha del catálogo y del panel Nuevo pedido. Incluye selector de WhatsApp Web/Chatwoot, dirección HTTPS personalizada, recarga, ampliar/reducir y ocultar/mostrar. La PWA y las rutas ajenas a POS no cambian. El visor usa WebContentsView y perfil persistente local. Documentación: `docs/POS_WEB_VIEWER.md`.


## Reapertura de Caja — 2026-11-28

Implementación: ADMIN puede reabrir la caja cerrada del día operativo actual (Bogotá) con motivo obligatorio, sin otra sesión abierta ni posterior. Se preservan apertura, movimientos y cierre previo en Auditoría. Validación productiva pendiente de despliegue y prueba. Ver `docs/PAYMENTS_AND_CASH.md`.

## Corrección de confirmación POS — 2026-11-29

Se separaron las fases borrador, pago y pedido creado del POS activo. Tras éxito de la API se cierra el pago, se limpia el borrador y se muestra el modal existente con el consecutivo real. Nuevo pedido permite continuar sin recarga; el siguiente borrador se sigue persistiendo. No cambia la API ni PostgreSQL. Validación en navegador productivo pendiente de despliegue. Ver `docs/POS.md`.

## Home 1 / Home 2 — 2026-11-29

Home 1 conserva las rutas públicas oficiales. Se incorpora Home 2 como laboratorio experimental en `/home2`, inicialmente ADMIN y posteriormente abierto por URL directa, con navegación y estilos propios, menú de referencia de solo lectura y secciones reservadas. Diseño final, configuradores, carrito aislado y selector de versión en Ajustes pendientes de propuesta y aprobación. Ver `docs/HOME_VARIANTS.md`. No se modifica checkout, catálogo ni schema.

## Home 2 navideña — 2026-11-29

Primera iteración visual experimental, accesible por URL directa sin autenticación: portada con botón Pide ahora e inicio de sesión de prueba, imágenes vigentes de Personalización, menú real con búsqueda, categorías y detalle, configuradores compartidos y carrito temporal aislado en memoria; Club respeta habilitación real. No se crean pedidos, pagos, OTP ni cambios en Home 1. Pendientes: validar en navegador y aprobar ajustes, checkout simulado y selector de versión. Ver `docs/HOME_VARIANTS.md`.

Acceso de prueba Home 2: público por URL directa desde 2026-11-29 por autorización del responsable. Se conserva noindex, aislamiento de carrito y simulación de cuenta; no se habilita checkout real. Home 1 y permisos internos permanecen intactos.

## Bienvenida oficial Home 1 — 2026-11-29

Por aprobación del responsable tras la prueba móvil de Home 2, se actualiza únicamente la portada `/`: tema negro, logo original, eslogan, botón Pide ahora (sin deslizar) hacia `/menu` y acceso Inicia sesión hacia `/cuenta` (login real para invitados). Conserva imágenes configuradas, horario/cierre, contacto, SEO, PWA y redirección de colaboradores. Home 2 permanece experimental sin cambios. Validación en navegador pendiente de despliegue. Ver `docs/HOME_VARIANTS.md`.

Ajuste posterior aprobado de Home 1: bienvenida compacta con colores de marca (negro, rojo, amarillo y blanco), icono original y enlace de inicio de sesión visible como acción secundaria completa. Conserva safe-area inferior y permite scroll si el espacio no alcanza. Ver `docs/HOME_VARIANTS.md`. Validación móvil pendiente de despliegue.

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


## Inventario — primera etapa (2026-12-01)
Ver `docs/INVENTORY.md`. Compras, referencias, conteos y salidas manuales; pagos vinculados a Caja. Consumo automático por ventas pendiente; validación de despliegue pendiente.

### Inventario — segunda etapa, piloto de bebidas
Ancho completo y vinculación individual desde el menú. Descuento transaccional en nuevos pedidos POS/WEB y combos para referencias activadas; ajustes por edición y cancelación antes del despacho. Sin backfill, sin activación automática ni bloqueo de ventas por saldo negativo. Pendiente de pruebas operativas antes de ampliar a recetas. Ver docs/INVENTORY.md.

### Inventario — formularios rápidos
Compras con cantidades rápidas, resumen de costo/stock/Caja, detalles opcionales y consulta de disponibilidad de Caja; conteos y salidas con motivos guiados. Sin migración ni cambios en el piloto de bebidas. Ver docs/INVENTORY.md.

### Inventario — ficha de trazabilidad individual
Consulta de solo lectura desde cada tarjeta, con historial paginado, compras, referencias de pedidos, saldos y valores directos disponibles. Sin migración ni cambios en reglas de descuento o Caja. Valores de líneas actuales de pedidos no equivalen a cobros o rentabilidad histórica. Validación de compilación e integración pendiente; ver docs/INVENTORY.md.

### Inventario — valoración de mercancía
Ficha de Movimientos y Compras sin importes de venta. Costo promedio y valor actual desde movimientos y bases iniciales auditadas. Si falta evidencia de costo se muestra pendiente. Migración aditiva; sin cambios en Caja o descuento de pedidos. Validación de integración pendiente.

### Preparaciones internas de inventario
Recetas ADN/salsa/masa, producción transaccional, costos transferidos, integración de Cocina, reversión restringida e historial protegido. Especialidades y descuento automático de ingredientes por pedido aún no activos. Requiere migración aditiva y validación. Ver docs/INVENTORY.md.

### Inventario — referencias editables
Edición administrativa, unidad protegida cuando hay historial o vinculación, equivalencia G/ML por insumo y selector compartido de recetas/movimientos. Migración aditiva y validaciones productivas pendientes. Ver docs/INVENTORY.md.

### Cocina — preparación y lotes
Interfaz unificada de preparación, planificación sin movimientos, borradores editables/eliminables antes de contabilizar y lotes bloqueados con consulta de resultado real. Sin migración adicional; validación de compilación e integración pendiente.

## Recetas comerciales de pizza (2026-12-02)
Configuración ADMIN en Inventario > Recetas y costos > Especialidades: bases por tamaño, especialidades, adicionales y bordes, avance por tamaño, selector de insumos, cantidades en unidad base, condición por canal y etapa producción/empaque. Usa IDs del catálogo. Las masas se vinculan por diámetros oficiales 20/27/36/41 CM a las salidas de DOUGH; se requiere 1 masa correcta para confirmar la base. No se inventan cantidades. Queso, salsa y empaques se seleccionan manualmente. Especialidad hereda base y agrega ingredientes o sustituye cantidades heredadas (0 excluye), sin sustituir masa. Adicional y borde registran consumos incrementales, incluso cero con confirmación explícita. Cambiar base vuelve a borrador las especialidades confirmadas. Guardar y confirmar son exclusivamente administrativos.
GET/POST /api/inventario/recetas-pizza: SAVE y ESTIMATE. Control de revisión y bloqueos, unidad/categoría protegidas por vínculo, auditoría, costo promedio vigente por canal calculado en servidor. Costo pendiente si faltan datos. No modifica saldos, movimientos, pedidos, precios ni Caja. No activa descuentos ni reservas. Bebidas conservan comportamiento vigente. Mitades, combos, Arma Tu Pizza, consumo real por estado, mermas y costos históricos requieren fase posterior aprobada. Migración aditiva 20261202040000_inventory_pizza_recipes, sin backfill ni variables nuevas. Validar lint, typecheck, test, build, migración, permisos, concurrencia, condiciones, costos y responsive antes de desplegar. Ver docs/INVENTORY.md.

### Anulación auditada de movimientos manuales
ADMIN puede anular desde la ficha el último PURCHASE, OUT o COUNT manual del día Colombia, dentro de la sesión abierta, sin saldo negativo resultante, sin valoración posterior ni dependencias. Excluye ventas, reintegros, activación y lotes. POST trace action VOID requiere confirmación y motivo. Transacción bloquea referencia, compra y sesión de Caja; conserva original con voidedAt y crea MANUAL_REVERSAL enlazada por reversalOfId, restaura saldo y costo anterior usando el mismo motor (productionRestoreCost es el campo de restauración exacta también para anulación manual). Compra original permanece para historial; se excluye de totales activos y pendientes, se bloquea PAY. Si la salida vinculada es INVENTORY_PURCHASE y del día/sesión vigente, se desvincula y elimina únicamente ese gasto con auditoría before; si es MANUAL histórico, solo se desvincula y conserva el gasto. No constituye devolución física. Se conserva información de pago anterior y auditoría de original/reversión/valoración. Migración aditiva 20261203010000_inventory_movement_void; verificar CI, cierre concurrente, reintentos, permisos, compras crédito/contado/históricas y costo antes de desplegar. No se ejecutan anulaciones en producción por el despliegue.

### Inventario — saldo inicial desde Ingreso (2026-12-03)
ADMIN puede seleccionar Compra, Saldo inicial o Ajuste desde Ingreso. Saldo inicial añade exclusivamente cantidad anterior no contabilizada y costo unitario acreditado; no crea compra, pago, gasto ni cuenta por pagar. Ajuste reutiliza COUNT. INITIAL es un movimiento propio, auditado, idempotente y bloqueado por referencia, verifica saldo/unidad esperados; costo de entrada con ocho decimales y promedio ponderado en el motor existente. Si el saldo anterior tiene costo desconocido, la valoración permanece pendiente. Preparaciones conservan ingreso por lote. Historial y ficha distinguen INITIAL; anulación sujeta a restricciones manuales existentes. Migración aditiva 20261203020000_inventory_initial_stock; validar Quality CI, migración, permisos, reintentos, Caja cerrada, compras previas y responsive antes de desplegar manualmente. Carga masiva queda para etapa posterior.

### Inventario — piloto comercial de bases y acompañantes (2026-12-03)
ADMIN configura referencias individuales desde Existencias > Descuento automático por ventas. Seleccionar solo masas, cajas, láminas, queso, salsa, Muu, arequipe y Porta Pizza aprobados; no hay selección automática por nombre. Solo recetas BASE/SIDE confirmadas, vigentes, condiciones ALL y unidades válidas; variantes SIDE activas excluidas. Especialidades, bordes y adicionales no participan; bebidas conservan lógica. Indicador por referencia activo si pertenece a una receta elegible seleccionada o bebida activa; si receta deja de ser elegible se muestra por revisar. Configuración sin cambios de saldo; nuevas referencias inician desactivadas. Nuevos pedidos POS/WEB capturan mapa por ID de tamaño/producto y cantidades en milésimas, con líneas de combos y mitades/personalizadas sin duplicar sabores. InventoryOrderTracking conserva mapping/applied de bebidas y añade commercialMapping/commercialApplied opcionales; pedidos históricos sin mapa comercial no se importan. Comparte motor, bloqueo de pedido/referencias, transacción, auditoría SALE/SALE_RETURN y permite saldo negativo sin bloquear ventas. Ediciones antes de preparar ajustan diferencia; desde PREPARING preservan consumos previos y descuentan aumentos, cancelaciones comerciales no reintegran automáticamente desde PREPARING por incertidumbre física (conciliar con conteo si se confirma devolución); bebidas conservan reglas previas. Pausa/configuración afecta pedidos nuevos, anteriores mantienen snapshot. Migración aditiva 20261203030000_inventory_commercial_pilot, sin activación en migración. Validar Quality CI, pruebas PostgreSQL reales, POS/WEB/combos, cantidades decimales, cancelaciones, ediciones, concurrencia, permisos, Caja sin cambios y visual; conciliar existencias disponibles antes de activar en producción.

### Correctivo de compilación del piloto comercial (2026-12-03)
El build de 2eb2859 falló en inventoryBeverage.ts:24: Object.entries de Prisma.JsonObject permite valores JsonValue | undefined. quantities acepta ese tipo y conserva el rechazo explícito de valores ausentes, no objetos, arreglos y cantidades inválidas. Sin cambios de comportamiento, migración, recetas, stock, bebidas ni Caja. Verificar Quality CI del correctivo antes de desplegar en EasyPanel.

### Producción con existencias negativas (2026-12-03)
PREVIEW y POST de producción (DOUGH, ADN, SAUCE) permiten consumir insumos desde cualquier saldo y registrar resultados sobre saldos negativos, sin quitar validaciones de receta, unidades, rendimiento, permisos, revisión de huella, bloqueo transaccional ni idempotencia. El faltante se advierte en la revisión con saldo final por referencia, no bloquea el lote físicamente elaborado. Si un insumo no cubre el consumo, su costo de lote queda desconocido aun si parte del saldo tenía promedio; se conserva aceptación explícita de valoración pendiente. No se inventan costos ni compras ni gastos de Caja. Los ingresos de producción compensan saldos negativos según motor existente; los movimientos históricos no se reescriben. Se conserva la reversión restringida. Sin migraciones. Validar Quality CI y pruebas de lotes con saldo cero/negativo, recuperación parcial/total, costos pendientes, reintentos, permisos y concurrencia antes de EasyPanel.

### Costo unitario de referencia independiente del saldo (2026-12-03)
Las tarjetas de existencias y ficha muestran el promedio vigente si existe; en su ausencia muestran el último costo de adquisición acreditado (compra no anulada, saldo inicial con costo o producción valorada no revertida), con etiqueta de último costo; si no existe, usan la base administrativa disponible. La referencia se calcula por cantidad recibida, independientemente del saldo y del rango de fechas de la ficha. No reemplaza el promedio contable, no altera valoración de saldos negativos, costos de lotes, reposición, Caja ni datos históricos. Lectura agrupada por referencias en Existencias; consultas históricas de valoración no consultan costos futuros. Sin migraciones. Verificar CI y casos de saldo positivo, cero, negativo, compras anuladas y producción revertida antes de desplegar.

### Costos automáticos de recetas y próximos lotes (2026-12-04)
Las recetas comerciales confirmadas consultan ESTIMATE al abrir, cambiar referencia/tamaño o recargar después de guardar, sin mutar recetas ni inventario. El cálculo manual pasa a Actualizar costo; borradores editados requieren actualización explícita, respuestas obsoletas se descartan y errores de lectura no bloquean navegación. El servidor usa promedio vigente o costo de referencia acreditado si falta promedio; si faltan costos reales mantiene pendiente. Próximos lotes DOUGH/ADN/SAUCE calculan costo con la misma preferencia aunque falten existencias, preservan costo unitario utilizado en snapshot inputUnitCost y averageCost anterior para reversión; si no existe costo acreditado mantienen confirmación de costo pendiente. No recalcular lotes históricos ni sobreescribir valoración manual actual de masas. No cambia cantidad, descuentos, Caja ni precios de venta. Sin migraciones. Validar CI, costos al abrir/guardar bases, especialidades heredadas, navegación, compras nuevas y lote con stock cero y costo conocido o desconocido.
