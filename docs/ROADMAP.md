# Roadmap de implementación

### Continuidad operativa — 2026-11-29

Nueva instalación operativa; mantener `main` como fuente oficial. Prioridad inmediata: verificar automatización y restore independiente de backups, Make, ejecución real de jobs posteriores al corte, y confirmar origen sin escrituras/polling. Luego continuar validación final de devoluciones y canje Club según prioridades existentes. No se considera pendiente reinstalar Chatwoot ni migrar el repositorio. Ver `docs/MASTER_MIGRATION_GUIDE.md`.

## Estado de fases

```text
Punto de venta        ✅ CERRADO
Pedidos               ✅ CERRADO
Cocina                ✅ CERRADO
Clientes              ✅ CERRADO
Menú                  ✅ CERRADO
Autenticación/Roles   🟡 V1 IMPLEMENTADA
Caja / Nómina         ✅ OPERATIVA / REFUND IMPLEMENTADO, VALIDACIÓN FINAL EN CURSO
Inventario/Costos     🟡 PRIMERA ETAPA — compras, conteos y salidas manuales; consumo automático pendiente
Experiencia pública   ✅ EN PRODUCCIÓN / MEJORA CONTINUA
Reparto               ✅ FLUJO OPERATIVO + GPS + MAPAS IMPLEMENTADOS
Producción             ✅ ACTIVA / HARDENING CONTINUO
Métricas/medición      ✅ V1 IMPLEMENTADA
Auditoría               ✅ AUDIT LOG VALIDADO EN PRODUCCIÓN
Observabilidad          ✅ VALIDADA EN PRODUCCIÓN
Integraciones marketplace 🔒 OPCIONALES / FUTURAS
```

Los módulos cerrados pueden recibir correcciones de bugs y pequeños ajustes de UX, pero no deben reabrirse como fase de diseño sin una solicitud explícita.

---

# Fase completada — Punto de venta

Estado: **CERRADO PARA LA ETAPA OPERATIVA ACTUAL**

Referencia: `docs/POS.md`.

Incluye modalidades, clientes, catálogo, búsqueda, pizzas, dos sabores, tamaños, bordes, extras donde aplican, combos, carrito, notas, checkout, intención de pago, creación real del pedido, consecutivo global y recálculo server-side.

---

# Fase completada — Pedidos

Estado: **CERRADO PARA LA ETAPA OPERATIVA ACTUAL**

Referencia: `docs/ORDERS.md`.

Incluye tarjetas, búsqueda/filtros, drawer, edición estructurada, cliente, notas, pagos, saldo, impresión, cancelación, eliminación y estados posteriores a Cocina.

---

# Fase completada — Cocina

Estado: **CERRADO PARA LA ETAPA OPERATIVA ACTUAL**

Referencia: `docs/KITCHEN.md`.

Incluye cola real, prioridad de preparación, bebidas excluidas, preparación por cantidades, auto `PREPARED`, acción `READY`, cronómetro, cliente, configuración legible y notas.

---

# Fase completada — Clientes

Estado: **CERRADO PARA LA ETAPA OPERATIVA ACTUAL**

Referencia: `docs/CUSTOMERS.md`.

Incluye búsqueda, clasificación comercial, métricas, perfil, historial, impresión, importación/exportación CSV, edición, eliminación individual y eliminación masiva configurable.

---

# Fase completada — Menú

Estado: **CERRADO PARA LA ETAPA OPERATIVA ACTUAL**

Referencia: `docs/MENU.md`.

Incluye:

- categorías administrables;
- drag & drop de categorías;
- nombres editables sin cambiar slugs;
- categorías personalizadas;
- eliminación segura;
- productos;
- búsqueda;
- tarjetas visuales;
- drag & drop de productos;
- Destacados con orden independiente;
- Activo / Visible en POS / Destacado;
- edición visual;
- eliminación protegida;
- combos configurables;
- sincronización con POS.

## Backlog futuro de Menú

No forma parte del cierre actual:

1. **Tipos de producto**
   - convertir comportamiento rígido del enum actual en una capa más configurable;
   - definir capacidades por tipo: Cocina, tamaño, borde, sabores, modificadores, precio, combos.

2. **Modificadores**
   - grupos de modificadores;
   - mínimos/máximos;
   - disponibilidad por producto/categoría/tamaño;
   - reglas e incompatibilidades;
   - modificadores por mitad para pizzas de dos sabores.

No implementar estas mejoras como parche. Requieren diseño estructural porque afectan POS, Cocina, normalización de pedidos e inventario futuro.

---

# Autenticación y Roles

Estado: **PRIMERA VERSIÓN IMPLEMENTADA**

Documento: `docs/AUTH_ROLES_AND_PUBLIC_APP.md`.

Ya existe login interno, roles, sesiones firmadas, navegación por rol, protección de páginas/APIs y administración de usuarios. La revocación inmediata de sesiones, rate limiting y Audit Log ya están implementados. La recuperación de contraseña sigue como evolución futura.

Roles iniciales propuestos:

- `ADMIN`;
- `POS`;
- `KITCHEN`;
- `CASHIER`;
- `DRIVER`.

`DISPATCH` se conserva solo como compatibilidad legacy en Prisma.

`Customer` y el futuro `User` deben permanecer como entidades distintas.

---

# Fases posteriores conocidas

- cerrar validación productiva de devoluciones/reembolsos auditables;
- inventario;
- recetas;
- costos;
- rentabilidad;
- canje transaccional de Club Alentó;
- parametrización para replicar/comercializar;

---

# Métricas e integraciones

Estado de medición: **V1 IMPLEMENTADA**

Documento: `docs/METRICS_AND_TRACKING.md`.

Ya existe analítica interna del catálogo y configuración guiada para Meta Pixel, GA4, TikTok Pixel, Microsoft Clarity, Google Tag Manager y Google Ads. La analítica interna es independiente de los rastreadores externos.

Estado de marketplace/proveedores: **FUTURO / OPCIONAL**

No existe integración activa con marketplaces externos en el código actual.

No reintroducir una integración de marketplace sin:

- credenciales/API oficial;
- flujo aprobado por proveedor;
- estrategia de catálogo;
- estrategia de estados;
- conciliación financiera;
- pruebas aisladas.

---

# Regla de trabajo

Antes de modificar un módulo cerrado:

1. leer `docs/CURRENT_STATE.md`;
2. leer el documento canónico del módulo;
3. revisar `prisma/schema.prisma`;
4. revisar los endpoints y componentes indicados;
5. identificar reglas de no regresión;
6. hacer el cambio más pequeño posible;
7. validar build;
8. actualizar documentación;
9. revisar `docs/DEPLOYMENT.md` si hay cambios de schema; todo cambio nuevo debe incluir migración versionada porque el arranque vigente ejecuta `prisma migrate deploy`.

La documentación del repositorio debe tener prioridad sobre el historial de chats.


---

# Experiencia pública — V1

Estado: **CHECKOUT WEB Y SEGUIMIENTO IMPLEMENTADOS Y EN PRODUCCIÓN / VALIDACIÓN CONTINUA**.

### Implementado

- `/` Home pública aprobada;
- `/menu` catálogo público oficial;
- `/cart` carrito persistente;
- configurador público para productos simples, pizzas, dos sabores y combos;
- navegación persistente Menú / Carrito / Club / Perfil con feedback inmediato, prefetch y estados de carga;
- `/cart` difiere la carga de mapa/datos de checkout hasta que el usuario continúa;
- `/club` con reglas públicas y saldo/movimientos con sesión cuando Club está activo;
- Club puede apagarse desde administración, ocultándose de la app y pausando nuevas acreditaciones sin borrar saldos;
- `/login` unificado;
- Google Places y GPS opcional;
- origen oficial de Alentó en `pos_settings`;
- Google Routes calcula distancia, duración y geometría server-side;
- cobertura y tarifa server-side;
- checkout por defecto en Recoger en tienda;
- precarga de dirección guardada solo para cliente autenticado y sin bloquear;
- mapa 3:4 con cabecera integrada Ruta / Domicilio / Tiempo;
- asignación de repartidor y seguimiento tokenizado para pedidos internos.

### Implementado en cierre de compra

- paso de datos del cliente después de Recoger/Domicilio;
- compra como invitado sin login obligatorio;
- autocompletado inmediato cuando existe sesión de cliente;
- recuperación segura de datos mediante OTP de WhatsApp;
- cupones públicos opcionales con visibilidad por canal, selección en Entrega/Totales y recálculo server-side;
- promociones/no elegibles quedan fuera de la base de cupón;
- formas de pago públicas desde configuración;
- efectivo con "Paga con" y cálculo de vueltas;
- creación de pedido `Order.source=WEB`;
- recálculo server-side de productos y domicilio;
- creación/vinculación de `Customer` por teléfono;
- pago inicial `PENDING`;
- código comercial `WEB-xxxx`;
- enlace firmado de seguimiento;
- notificación de pedido creado cuando el notifier está configurado.

### Pendientes de evolución y hardening

1. Mantener pruebas end-to-end periódicas en móvil, PWA, tablet y escritorio.
2. Completar el canje transaccional de Club Alentó.
3. Mantener CI, migraciones versionadas, backups, auditoría y observabilidad alineados con cada cambio crítico.
4. Mantener validado el flujo de refund: devolución auditable antes de cancelar pedidos con dinero neto recibido.
5. Mantener `docs/FEATURE_INVENTORY.md` alineado con nuevas rutas y capacidades.

Referencias canónicas: `docs/PUBLIC_CHECKOUT_MAPS.md`, `docs/COUPONS.md` y `docs/CLUB_POINTS.md`.

No implementar un segundo motor comercial para la web.

## Home 1 / Home 2 — 2026-11-29

Home 1 conserva las rutas públicas oficiales. Se incorpora Home 2 como laboratorio experimental en `/home2`, inicialmente ADMIN y posteriormente abierto por URL directa, con navegación y estilos propios, menú de referencia de solo lectura y secciones reservadas. Diseño final, configuradores, carrito aislado y selector de versión en Ajustes pendientes de propuesta y aprobación. Ver `docs/HOME_VARIANTS.md`. No se modifica checkout, catálogo ni schema.

## Home 2 navideña — 2026-11-29

Primera iteración visual experimental, accesible por URL directa sin autenticación: portada con botón Pide ahora e inicio de sesión de prueba, imágenes vigentes de Personalización, menú real con búsqueda, categorías y detalle, configuradores compartidos y carrito temporal aislado en memoria; Club respeta habilitación real. No se crean pedidos, pagos, OTP ni cambios en Home 1. Pendientes: validar en navegador y aprobar ajustes, checkout simulado y selector de versión. Ver `docs/HOME_VARIANTS.md`.

Acceso de prueba Home 2: público por URL directa desde 2026-11-29 por autorización del responsable. Se conserva noindex, aislamiento de carrito y simulación de cuenta; no se habilita checkout real. Home 1 y permisos internos permanecen intactos.

## Centro de notificaciones PWA — 2026-11-29

Etapas 1–3: interfaz por cuatro vistas, conteos completos de suscripciones, audiencias vinculadas/anónimas, paginación server-side, filtros, revisión antes del envío y prueba genérica de un único dispositivo. Historial con estado parcial derivado. Sin cambios en esquema, VAPID, WhatsApp ni flujos transaccionales. Pendientes fiabilidad avanzada y programación; ver `docs/PUSH_NOTIFICATIONS.md`.

## Centro de marketing WhatsApp — primera entrega

Navegación Marketing y comunicaciones con Push, Campañas WhatsApp y Automatizaciones. `customerCommercialSegment.ts` comparte la señal de Clientes y el resumen server-side de audiencias; se mantiene la regla histórica, incluidos pedidos no cancelados. Clientes lista hasta 1000 registros; el resumen comercial consulta todos, por lo que puede diferir por alcance. Teléfono presente no implica válido ni autorizado. Borradores persistentes y auditados con `WhatsAppMarketingTemplate` (migración aditiva `20261130020000_whatsapp_marketing_drafts`), categoría Marketing implícita, variable de nombre, encabezado planeado, pie y URL fija. No se envían mensajes; Meta sigue siendo fuente de aprobación. Pendientes: consentimiento WhatsApp independiente y revocación, catálogo aprobado sincronizado, imágenes y envío de prueba, cola comercial, límites, métricas e historial real. No altera Notifier ni automatizaciones vigentes. Backup previo y CI antes de desplegar.

## Costos y producción de Alentó
Etapa de preparaciones internas: ADN, salsa y masa vinculadas a inventario, sin afectar pedidos existentes. Siguientes etapas sujetas a aprobación: maduración y disponibilidad por lote, recetas de especialidades y adicionales/combos, consumo real de Cocina (sin doble descuento), costo histórico por pedido y dashboard de resultado operativo con Turnos/Nómina/Caja sin duplicar compras ni pagos. Ver docs/INVENTORY.md.

## Recetas comerciales de pizza (2026-12-02)
Configuración ADMIN en Inventario > Recetas y costos > Especialidades: bases por tamaño, especialidades, adicionales y bordes, avance por tamaño, selector de insumos, cantidades en unidad base, condición por canal y etapa producción/empaque. Usa IDs del catálogo. Las masas se vinculan por diámetros oficiales 20/27/36/41 CM a las salidas de DOUGH; se requiere 1 masa correcta para confirmar la base. No se inventan cantidades. Queso, salsa y empaques se seleccionan manualmente. Especialidad hereda base y agrega ingredientes o sustituye cantidades heredadas (0 excluye), sin sustituir masa. Adicional y borde registran consumos incrementales, incluso cero con confirmación explícita. Cambiar base vuelve a borrador las especialidades confirmadas. Guardar y confirmar son exclusivamente administrativos.
GET/POST /api/inventario/recetas-pizza: SAVE y ESTIMATE. Control de revisión y bloqueos, unidad/categoría protegidas por vínculo, auditoría, costo promedio vigente por canal calculado en servidor. Costo pendiente si faltan datos. No modifica saldos, movimientos, pedidos, precios ni Caja. No activa descuentos ni reservas. Bebidas conservan comportamiento vigente. Mitades, combos, Arma Tu Pizza, consumo real por estado, mermas y costos históricos requieren fase posterior aprobada. Migración aditiva 20261202040000_inventory_pizza_recipes, sin backfill ni variables nuevas. Validar lint, typecheck, test, build, migración, permisos, concurrencia, condiciones, costos y responsive antes de desplegar. Ver docs/INVENTORY.md.
