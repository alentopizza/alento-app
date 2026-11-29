# Arquitectura de Alentó App

Producción desde 2026-11-29: nueva VPS, mismo repositorio oficial `alentopizza/alento-app` y rama `main`. EasyPanel `app_alento`, PostgreSQL 18, app y notifier en red privada. Chatwoot y Make permanecen externos. Ver `docs/MASTER_MIGRATION_GUIDE.md` (registro de ejecución), `docs/INSTALLATION_AND_RECOVERY.md` y `docs/BACKUPS_AND_RECOVERY.md`. WhatsApp y Push reales confirmados por el responsable; backups horario y diario manuales exitosos. Pendientes: verificar ejecuciones automáticas, restore aislado, Make, y ausencia de escrituras/polling del origen.

Flujo productivo: navegador HTTPS → Traefik → alento-app HTTP :3000 → PostgreSQL 18 (:5432) y Notifier HTTP privado (`http://app_alento_alento-notifier:3000/events`) → Chatwoot externo → WhatsApp. Notifier consulta trabajos programados mediante el dominio oficial. EasyPanel respalda PostgreSQL en Google Drive; no hay base propia del notifier. CI usa PostgreSQL 16 efímero.

Este documento describe la arquitectura actual y las decisiones que deben respetarse al continuar el desarrollo.

## Objetivo

Alentó App es la plataforma operativa y comercial de Alentó Pizza. Debe centralizar:

- POS;
- catálogo;
- clientes;
- pedidos;
- Cocina;
- pagos;
- Caja;
- cupones;
- configuración;
- experiencia pública;
- futuras recetas, inventario, costos e integraciones.

La plataforma debe poder adaptarse a otros restaurantes sin reescribir su núcleo.

## Principio obligatorio: reutilización antes de implementación

La aplicación está en producción y no se deben crear flujos paralelos cuando ya existe una fuente de verdad reutilizable.

Antes de implementar cualquier ajuste se debe:

- buscar componentes, helpers, endpoints, validadores, presentadores y reglas existentes;
- extender la implementación compartida cuando represente la misma acción;
- conservar contratos y compatibilidad con datos históricos;
- mantener la validación crítica en servidor;
- revisar todos los consumidores activos del dato o flujo modificado;
- preferir cambios incrementales y reversibles sobre refactorizaciones masivas.

Para configuración persistida de pedidos, los lectores deben tolerar versiones históricas. Por ejemplo, los combos antiguos pueden conservar `pizza.flavor`, mientras los nuevos pueden incluir `pizza.flavors`; la capa de presentación compartida debe resolver ambas formas.

Ver `AGENTS.md` para las reglas operativas completas y el mapa de fuentes compartidas vigentes.

## Stack

- Next.js 15.
- React 19.
- TypeScript.
- Tailwind CSS 4.
- Prisma 6.
- PostgreSQL.
- EasyPanel/VPS.

## Infraestructura actual

- Proyecto EasyPanel: `app_alento`.
- Servicio web: `alento-app`.
- PostgreSQL: `alento-db`.
- URL pública canónica: `https://alentopizza.com`.
- EasyPanel aloja el servicio `alento-app`; cualquier subdominio técnico adicional debe tratarse como alias y no como fuente canónica.

## Arquitectura de dominio vigente

La decisión de producto es utilizar un solo dominio principal.

Estructura canónica:

```text
alentopizza.com/
├── experiencia pública
├── menú
├── carrito
├── checkout
└── seguimiento

alentopizza.com/interno
├── login
├── POS
├── Pedidos
├── Cocina
├── Clientes
├── Caja
├── Menú administrativo
├── Cupones
└── Configuración
```

No diseñar módulos internos suponiendo que cada uno necesita un dominio propio.

## Separación público / interno

El contenido público y el sistema interno pueden vivir en la misma aplicación Next.js, pero deben tener responsabilidades y permisos claramente separados.

La experiencia pública podrá consumir catálogo, precios, cobertura y creación de pedidos autorizada.

El sistema interno deberá requerir sesión y rol para páginas y APIs.

Ver `docs/AUTH_ROLES_AND_PUBLIC_APP.md`.

## Clientes vs usuarios internos

`Customer` representa a quien compra.

Los empleados usan un modelo independiente (`User`) y nunca reutilizan `Customer` como cuenta administrativa.

La primera versión de autenticación ya está implementada:

- colaboradores: correo + contraseña;
- clientes: teléfono + OTP de WhatsApp;
- cookies de sesión separadas;
- roles internos múltiples;
- middleware de protección;
- administración de usuarios en `/usuarios`.

## Roles objetivo iniciales

- `ADMIN`
- `POS`
- `KITCHEN`
- `CASHIER`
- `DRIVER`

La autorización debe validarse en servidor, no solo ocultando elementos de UI.

## Módulos actuales

### `/`

Home pública principal. Si existe sesión de colaborador, redirige a la superficie interna permitida por sus roles.

### `/menu`

Catálogo público oficial y configurador.

### `/cart`

Carrito público y entrada al selector de modalidad/domicilio.

### `/club`

Club Alentó para invitados y clientes autenticados.

### `/login`

Acceso unificado cliente/colaborador.

### `/cuenta`

Información privada del cliente autenticado.

### `/seguimiento/[token]`

Seguimiento público firmado de un pedido.

### `/interno`

Punto de Venta protegido para ADMIN, POS y CASHIER.

### `/interno/menu`

Administración interna del catálogo, solo ADMIN.

### `/pedidos`

Dashboard operativo de pedidos, pagos, edición, impresión y asignación de repartidor.

### `/cocina`

Preparación por cantidades y transición PREPARING → PREPARED → READY.

### `/caja`

Dinero efectivamente recibido.

### `/clientes`

Gestión comercial de clientes.

### `/cupones`

Administración de descuentos.

### `/configuracion`

Configuración operativa, tarifas, medios de pago y sede.

### `/personalizacion`

Configuración visual pública, solo ADMIN.

### `/usuarios`

Administración de colaboradores, roles y permisos, solo ADMIN.

### `/repartidor/pedido/[token]`

Superficie firmada del repartidor para verificar el pedido e informar salida/llegada.

### `/pedidos/[id]/imprimir`

Comprobante térmico 80 mm.

## Principio crítico: configuración estructurada

Cada orden debe conservar exactamente qué se vendió.

`OrderItem.configuration` es la fuente estructurada para pizzas, combos y futuras recetas/costos.

Nunca reconstruir inventario o costos desde texto visible del ticket.

Ver `docs/ORDER_DATA_INTEGRITY.md`.

## Creación de pedidos

`POST /api/orders` es la entrada principal del POS.

Debe:

- validar modalidad;
- validar cliente/dirección cuando aplique;
- validar zona;
- validar medio de pago seleccionado;
- validar configuración estructurada;
- recalcular precios;
- aplicar descuentos;
- crear pedido y líneas de forma transaccional;
- asignar consecutivo comercial global;
- crear pago inicial como pendiente cuando corresponda.

Los pedidos nuevos nacen directamente en `PREPARING`.

## Consecutivo comercial

`Order.id` es técnico.

`Order.sequenceNumber` es el número comercial compartido por todos los canales.

`OrderSequence.current` mantiene el contador global.

Ejemplo:

```text
POS-0001
WEB-0002
POS-0003
```

El prefijo proviene de `Order.source` y el número nunca se separa por canal.

Ver `docs/ORDER_NUMBERING.md`.

## Flujo de estados

### Domicilio

```text
PREPARING
→ PREPARED
→ READY
→ OUT_FOR_DELIVERY
→ ARRIVED
→ DELIVERED
→ COMPLETED
```

### Recoger / Local

```text
PREPARING
→ PREPARED
→ READY
→ COMPLETED
```

Cocina es responsable de `PREPARING`, `PREPARED` y el paso a `READY`.

Pedidos gestiona las etapas posteriores a `READY`.

## Pagos

Un medio de pago seleccionado no equivale a ingreso recibido.

`Payment.status = PAID` y `paidAt` representan un ingreso real.

Caja distingue el cobro histórico del dinero neto todavía recibido. Un cobro real se conserva por `paidAt`; una devolución se registra por separado en `PaymentRefund` y afecta el neto en `refundedAt`.

Eliminar un pago ingresado por error es un borrado físico y debe sacarlo de Caja, pero queda prohibido cuando ese pago ya tiene devoluciones.

Ver `docs/PAYMENTS_AND_CASH.md`.

## Edición de pedidos

La edición debe preservar la integridad estructurada.

Actualmente se permite modificar modalidad, tarifa, cantidades y agregar productos simples. Si la modificación afecta trabajo ya iniciado, la orden puede regresar a `PREPARING`.

La futura edición completa de pizzas/combos debe reutilizar los mismos configuradores estructurados del POS.

## Eliminación y cancelación

Cancelar conserva trazabilidad con estado `CANCELED`.

Eliminar borra físicamente el pedido y sus dependencias. El backend elimina pagos y líneas antes de la orden dentro de una transacción.

Estas dos acciones no deben confundirse.

## Experiencia pública

La experiencia pública ya existe y debe seguir reutilizando el mismo motor comercial.

Actualmente están implementados Home, menú, configurador, carrito, Club y el paso de domicilio con Google Maps/Routes.

El checkout público crea órdenes reales mediante `POST /api/public-checkout` con `Order.source=WEB`, consecutivo global compartido y recálculo server-side de catálogo, precios, cupones, cobertura y configuración estructurada.

`POST /api/orders` continúa siendo el endpoint interno del POS y fija `source=POS`. No exponerlo directamente como contrato público ni crear un segundo motor comercial.

## Escala tipográfica operativa

Desde 2026-09-22, las interfaces operativas de Alentó deben evitar microtexto excesivo.

Escala base definida en `src/app/globals.css`:

- `--ui-text-micro: 10px`: ayudas muy secundarias;
- `--ui-text-label: 11px`: rótulos y etiquetas;
- `--ui-text-control: 13px`: inputs, selects y botones;
- `--ui-text-body: 14px`: texto normal;
- `--ui-text-status: 16px`: estados y acciones;
- `--ui-text-title: 20px`: títulos de bloque.

Reglas:

- no usar texto operativo por debajo de 10 px;
- evitar `font-black` en tamaños pequeños;
- preferir `font-semibold` / `font-bold` para controles y etiquetas;
- `font-synthesis: none` está activo globalmente para evitar negrillas sintéticas borrosas;
- usar las clases `alento-ui-micro`, `alento-ui-label`, `alento-ui-control`, `alento-ui-body`, `alento-ui-status` y `alento-ui-title` antes de inventar nuevos tamaños;
- si un texto es funcional o necesario para operar, debe priorizar legibilidad sobre densidad;
- `globals.css` contiene una capa de compatibilidad para clases heredadas: `text-[7px]` y `text-[8px]` se elevan a 10 px, `text-[9px]` a 11 px y negrillas pequeñas `font-black` se normalizan a peso 700;
- la impresión térmica queda excluida de esa compatibilidad porque tiene requisitos físicos distintos;
- al modificar un componente heredado, preferir migrarlo gradualmente a las clases semánticas en lugar de seguir agregando tamaños arbitrarios.

## Sincronización reactiva entre módulos

Los cambios de datos compartidos no deben depender de F5.

Desde 2026-09-22 existe `src/lib/liveDataEvents.ts` como señal ligera entre superficies abiertas:

- `CustomEvent` actualiza componentes en la misma pestaña;
- `localStorage/storage` propaga el cambio a otras pestañas o ventanas;
- polling silencioso periódico funciona como respaldo para cambios originados en procesos que todavía no emiten el evento;
- foco y regreso de visibilidad fuerzan una comprobación inmediata.

Scopes vigentes:

- `orders`;
- `customers`;
- `club`;
- `account`.

Ejemplo: eliminar, cancelar, editar o registrar un pago en Pedidos emite una señal para Pedidos/Clientes/Club/Perfil. Clientes vuelve a consultar su listado y, si hay una ficha abierta, vuelve a cargar ese cliente sin mostrar una pantalla de carga.

`LivePageRefresh` acepta `scopes` y debe usarse en páginas server que dependan de datos mutables.

Regla de implementación:

- después de una mutación exitosa, actualizar primero la superficie local y luego llamar `emitLiveDataChange(...)`;
- no usar recarga completa del navegador;
- conservar polling moderado como respaldo, no como único mecanismo;
- los refrescos silenciosos no deben provocar parpadeos de loading.

## Integraciones

Chatwoot debe actuar como canal de atención, no como un segundo motor de pedidos.

Cualquier integración futura debe terminar utilizando las mismas reglas comerciales y el mismo modelo de Order.

## Portabilidad

Para que el proyecto pueda replicarse o comercializarse, separar siempre:

### Núcleo reutilizable

- motor de pedidos;
- estados;
- configuración estructurada;
- pagos;
- permisos;
- inventario/costos futuros;
- interfaces operativas.

### Configuración por negocio

- marca;
- logos;
- colores;
- catálogo;
- precios;
- tarifas;
- medios de pago;
- usuarios;
- dominio;
- secretos e infraestructura.

La arquitectura actual es una instalación por negocio. No introducir multi-tenancy sin una decisión explícita y un diseño separado.

## Seguridad

Ya existen:

- usuarios internos;
- hash scrypt de contraseñas;
- login/logout;
- cookies HttpOnly firmadas;
- páginas internas protegidas;
- APIs internas principales protegidas;
- permisos iniciales por rol;
- administración de usuarios;
- login opcional de clientes por WhatsApp OTP.

Aunque la aplicación ya opera con `alentopizza.com` como dominio canónico, siguen pendientes endurecimientos como:

- recuperación de contraseña;
- auditoría;
- revocación inmediata de sesiones activas;
- pruebas de permisos por rol;
- revisión final de secretos/cookies en producción.

## Base de datos y despliegue

Producción no tiene baseline formal de Prisma Migrate.

El arranque vigente ejecuta `prisma db push` automáticamente antes de iniciar Next.js. Por eso cualquier cambio de schema debe revisarse **antes del redeploy**; no se debe añadir un segundo `db push` manual como paso rutinario.

No usar `prisma migrate deploy` hasta realizar baseline.

`db push` no ejecuta SQL personalizado existente únicamente dentro de migraciones. Evitar que lógica crítica dependa de triggers no instalados.

## Documentación relacionada

- `docs/CURRENT_STATE.md`
- `docs/AUTH_ROLES_AND_PUBLIC_APP.md`
- `docs/ORDER_DATA_INTEGRITY.md`
- `docs/ORDER_NUMBERING.md`
- `docs/PAYMENTS_AND_CASH.md`
- `docs/ORDERS.md`
- `docs/DEPLOYMENT.md`
- `docs/HANDOFF.md`

## Domicilios y rol Repartidor

El rol operativo vigente es `DRIVER`. `DISPATCH` permanece únicamente como valor legacy de compatibilidad.

La relación pedido–repartidor ya es explícita:

- `Order.driverId → User`;
- `Order.driverAssignedAt`;
- asignación a usuarios activos DRIVER/legacy DISPATCH;
- notificación por WhatsApp al asignar;
- enlace firmado de trabajo;
- `/repartidor/pedido/[token]`;
- verificación obligatoria de productos;
- transiciones `READY → OUT_FOR_DELIVERY → ARRIVED`.

El cliente dispone de `/seguimiento/[token]` con actualización automática.

Pendiente futuro:

- ubicación GPS en vivo del repartidor;
- almacenamiento/expiración de coordenadas;
- representación de la moto sobre el mapa;
- ETA dinámico;
- reglas de privacidad y frecuencia de actualización.
