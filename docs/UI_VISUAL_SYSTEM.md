# Sistema visual y tipográfico de Alentó

Última actualización: 2026-12-01.

Este documento es la fuente canónica para tipografía operativa en superficies internas de Alentó App.

## Fuente

Usar siempre la pila de sistema definida en `src/app/globals.css`:

```css
system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif
```

No introducir fuentes externas salvo decisión explícita de marca.

## Escala tipográfica operativa

La escala oficial vive en variables CSS globales:

| Rol | Variable | Tamaño | Peso |
| --- | --- | ---: | ---: |
| Micro | `--ui-text-micro` | 10 px | 600 |
| Label | `--ui-text-label` | 11 px | 700 |
| Control | `--ui-text-control` | 13 px | 600 |
| Body | `--ui-text-body` | 14 px | 500 |
| Status / valor | `--ui-text-status` | 16 px | 700 |
| Title | `--ui-text-title` | 20 px | 800 |

Clases reutilizables:

- `.alento-ui-micro`
- `.alento-ui-label`
- `.alento-ui-control`
- `.alento-ui-body`
- `.alento-ui-status`
- `.alento-ui-title`

## Uso

### Micro — 10 px / 600

Usar para:

- fecha/hora secundaria;
- ayudas;
- metadatos;
- observaciones breves;
- información secundaria no crítica.

No usar texto funcional por debajo de 10 px.

### Label — 11 px / 700

Usar para:

- rótulos de campos;
- etiquetas de métricas;
- badges/estados compactos;
- pequeños encabezados en mayúscula.

### Control — 13 px / 600

Usar para:

- botones;
- inputs;
- selects;
- acciones;
- nombre principal dentro de tarjetas compactas.

### Body — 14 px / 500

Usar para:

- descripciones;
- mensajes explicativos;
- textos de lectura normal.

### Status / valor — 16 px / 700

Usar para:

- valores monetarios;
- cifras operativas;
- estados o datos que requieren lectura inmediata.

### Title — 20 px / 800

Usar para:

- títulos de módulos secundarios;
- encabezados de modal;
- títulos de sección.

Los headers hero de módulos pueden usar una escala mayor ya aprobada por su componente visual, pero no deben introducir tamaños arbitrarios nuevos.

## Pesos

- Evitar `font-black` en microtexto.
- Para labels y acciones usar 600–700.
- Reservar 800 para títulos.
- La UI debe sentirse clara y moderna, no pesada.

## Regla de implementación

No crear nuevos `text-[7px]`, `text-[8px]` o `text-[9px]` para UI funcional.

Para nuevas superficies:

1. elegir el rol tipográfico;
2. usar la clase `.alento-ui-*` correspondiente;
3. solo crear una excepción si existe una necesidad visual documentada.

La impresión térmica queda excluida porque tiene requisitos físicos distintos.

## Semántica de color

Cuando el estado represente dinero/operación:

- verde: pagado, recuperado, completado o correcto;
- ámbar/naranja: pendiente o por resolver;
- rojo: error, faltante, riesgo o acción destructiva;
- neutral: información sin estado.

No usar verde para una obligación pendiente.


## Compatibilidad heredada

Mientras existan componentes antiguos con tamaños locales, `src/app/globals.css` normaliza automáticamente:

- `7px / 8px` → Micro (10 px);
- `9px / 11px` → Label (11 px);
- `10px` → Micro (10 px);
- `12px` → Control (13 px);
- `font-black` en textos pequeños → peso 700.

La impresión térmica queda excluida.

Esta capa es de compatibilidad. Todo componente nuevo o refactorizado debe usar directamente las clases `.alento-ui-*`.


## Tarjeta canónica de producto

La tarjeta de producto del menú público es la referencia visual compartida para catálogo.

Se reutiliza en:

- menú del cliente;
- POS;
- menú administrativo.

Clases fuente:

`.alento-product-card*` en `src/app/globals.css`.

No duplicar esta estructura en componentes. Las superficies administrativas pueden superponer controles operativos, pero deben conservar la misma tarjeta base.


## Hub de Configuración

La ruta `/configuracion` funciona como un centro de accesos y no como una página continua de formularios.

Patrón:

- header compacto estándar de 116 px;
- cards de acceso para cada área real de configuración;
- una sola sección visible a la vez;
- la lógica y persistencia existentes se reutilizan, no se duplican;
- el guardado global permanece centralizado;
- cualquier nueva familia de ajustes debe agregarse primero como acceso del hub.

Secciones actuales:

- Sede;
- Domicilios;
- Repartidores;
- Clientes;
- Pagos.

No volver a apilar todas estas secciones simultáneamente en la vista principal.


### Distribución interna del Hub

Las secciones del Hub de Configuración deben aprovechar el ancho disponible según el tipo de contenido:

- **Sede:** buscador compartido de Google Places + ubicación actual a la izquierda; mapa de origen y pin editable a la derecha. No mostrar un campo de enlace de Google Maps ni un botón separado de validación manual.
- **Domicilios:** zonas y tarifas a la izquierda; mapa de cobertura a la derecha.
- **Repartidores:** operación y compensación en paneles paralelos.
- **Clientes:** controles sensibles en cards compactas, sin espacio vertical innecesario.
- **Pagos:** medios fijos como cards analíticas; solo activar/desactivar.

En desktop, los mapas pueden ser `sticky` dentro de su columna para mantener contexto mientras se editan datos.


### Búsqueda compartida de direcciones

La búsqueda de direcciones con Google Places usa el componente compartido `GoogleAddressSearch`.

Se reutiliza en:

- dirección del cliente;
- configuración de la sede.

La carga del SDK del navegador se centraliza en `src/lib/googleMapsClient.ts`.

No crear un segundo autocompletado propio para nuevas superficies. Cuando el usuario selecciona una dirección de Google deben conservarse `formattedAddress`, `placeId`, `latitude` y `longitude`. El reverse geocoding se usa únicamente al mover un pin o partir de coordenadas.


### Personalización dentro de Configuración

`/personalizacion` es un submódulo de `/configuracion`, no un módulo independiente del menú lateral.

Reglas:

- Configuración debe permanecer marcada como activa mientras se navega en Personalización.
- La vista debe ofrecer breadcrumb y acción explícita para volver a Configuración.
- Si existen cambios sin guardar, se debe advertir antes de abandonar la página.
- El guardado usa la acción compacta del header estándar.
- Las acciones que restablecen una pieza visual deben requerir confirmación y describirse como **Usar imagen predeterminada**, no como eliminación destructiva.
- La API administrativa de Personalización es exclusiva para rol `ADMIN`.

Piezas configurables actuales:

- Home móvil: 1080 × 2160 px.
- Home PC: 1920 × 1080 px.
- Portada del menú: 1920 × 1080 px (16:9).

No agregar controles de personalización que no tengan un consumidor real en la experiencia pública. El antiguo `brand.logoUrl` fue retirado porque ninguna superficie lo renderizaba.


## Navegación interna en teléfono

La experiencia móvil de colaboradores debe priorizar **supervisión**, no replicar todo el menú administrativo de escritorio.

Aplica únicamente en teléfono, por debajo del breakpoint `sm` (menos de 640 px). Tablet y escritorio conservan la navegación completa según ancho y rol.

Reglas vigentes:

- la hamburguesa se ubica en el costado izquierdo del header;
- el acceso principal del teléfono lleva a la primera superficie de supervisión disponible para el rol;
- el drawer móvil muestra únicamente los módulos de supervisión que el rol realmente puede abrir;
- para `ADMIN`, el orden canónico es:
  1. Pedidos;
  2. Cocina;
  3. Caja;
  4. Usuarios y Roles;
  5. Configuración;
- no mostrar en el drawer de teléfono POS, Clientes, Menú administrativo, Cupones, Turnos, Club, Notificaciones o Métricas aunque sigan existiendo y sean accesibles desde tablet/escritorio;
- esta simplificación es de navegación, **no cambia permisos de backend ni elimina rutas**;
- el estado **Abierta/Cerrada** de la tienda no debe flotar sobre el contenido interno en teléfono: se presenta dentro del drawer lateral;
- el detalle de horarios y el control del aviso sonoro continúan disponibles desde ese estado;
- tablet (`sm` a `lg`) conserva el menú completo y el comportamiento anterior del estado de tienda;
- la experiencia pública del cliente no comparte este patrón y no debe modificarse al ajustar la navegación interna.

Implementación principal:

- `src/components/AppShell.tsx`;
- `src/components/StaffStoreStatus.tsx`.

No ampliar el menú móvil por comodidad. Si una tarea administrativa no es de supervisión rápida, debe permanecer en tablet/escritorio salvo una decisión explícita de producto.

## Estándar de calidad visual antes de aprobar una interfaz (2026-12-01)
Aplicar a cada nueva superficie administrativa y a los cambios visuales de módulos existentes. Presentar un mockup representativo de la interfaz real antes de modificar código; revisar y aprobar su alcance, sin recrear logos ni introducir navegación no autorizada. La documentación visual no reemplaza la validación del resultado en navegador.

- Jerarquía: título de sección y dato clave destacados; nombre de referencia legible, etiquetas cortas en mayúsculas y texto descriptivo en caja normal. Usar roles .alento-ui-*; evitar negrilla generalizada, microtexto y abreviaturas ambiguas.
- Organización: distinguir nombre, categoría, tipo, estado, importe/cantidad y contexto. Etiquetas de categoría mantienen el mismo color en todas las vistas de un módulo; colores de estado y texto explícito deben comunicar el significado sin depender solo del color. No confundir saldo actual con saldo histórico.
- Densidad: usar el ancho útil, cuadrículas adaptables, botones alineados, espacios consistentes y evitar altura vacía artificial. Preservar nombres, cifras, unidades y notas completas sin truncamiento ambiguo; probar valores largos y pantallas estrechas.
- Interacción: formularios modales cuando corresponda, mensajes de éxito flotantes que no desplacen contenido, errores persistentes donde se corrigen, estados de carga/vacío diferenciados, foco y cierre accesibles. Mantener validaciones, permisos y reglas de negocio compartidos.
- Entrega: revisar contraste, responsive, estados vacío/cargando/error, datos abundantes, importes y cantidades extremos, accesibilidad y acciones críticas. Revisar diff, ejecutar lint, TypeScript, tests y build disponibles; declarar expresamente lo no ejecutado. No dar por validada la UI en producción hasta comprobarla tras el despliegue manual.

### Selectores y modales de inventario
Reutilizar InventoryDialog e InventoryItemPicker. Los selectores de referencias muestran nombre, categoría, unidad y saldo, buscador, estado vacío y conversión requerida cuando aplica; conservar interacción por teclado y foco. Las acciones de editar, abrir ficha y registrar movimientos son independientes. Los formularios de alta/edición comparten campos y validaciones, y explican restricciones históricas antes de guardar.

### Preparación de Cocina
Aprovechar el ancho útil con tarjetas alineadas, pesos oficiales visibles, historial compacto y estados explícitos de borrador/lote/revertido. Acciones destructivas separadas, confirmadas y restringidas; usar InventoryDialog y las notificaciones flotantes existentes. Mantener navegación y marca reales, no recrear elementos del mockup.

### Gramajes operativos de masa
Mostrar cantidades principales legibles en G/ML, sin decimales desde una unidad, y conservar precisión de dosis pequeñas. Indicar aproximación; en revisión y detalle de lote mostrar también el consumo exacto si difiere. Mantener porcentajes y saldos con su precisión propia. Usar tarjetas de tamaños en negro/amarillo, resumen de peso en G/KG e iconografía de ingredientes; conservar el diálogo compartido y sus acciones accesibles.

## Recetas comerciales de pizza (2026-12-02)
Configuración ADMIN en Inventario > Recetas y costos > Especialidades: bases por tamaño, especialidades, adicionales y bordes, avance por tamaño, selector de insumos, cantidades en unidad base, condición por canal y etapa producción/empaque. Usa IDs del catálogo. Las masas se vinculan por diámetros oficiales 20/27/36/41 CM a las salidas de DOUGH; se requiere 1 masa correcta para confirmar la base. No se inventan cantidades. Queso, salsa y empaques se seleccionan manualmente. Especialidad hereda base y agrega ingredientes o sustituye cantidades heredadas (0 excluye), sin sustituir masa. Adicional y borde registran consumos incrementales, incluso cero con confirmación explícita. Cambiar base vuelve a borrador las especialidades confirmadas. Guardar y confirmar son exclusivamente administrativos.
GET/POST /api/inventario/recetas-pizza: SAVE y ESTIMATE. Control de revisión y bloqueos, unidad/categoría protegidas por vínculo, auditoría, costo promedio vigente por canal calculado en servidor. Costo pendiente si faltan datos. No modifica saldos, movimientos, pedidos, precios ni Caja. No activa descuentos ni reservas. Bebidas conservan comportamiento vigente. Mitades, combos, Arma Tu Pizza, consumo real por estado, mermas y costos históricos requieren fase posterior aprobada. Migración aditiva 20261202040000_inventory_pizza_recipes, sin backfill ni variables nuevas. Validar lint, typecheck, test, build, migración, permisos, concurrencia, condiciones, costos y responsive antes de desplegar. Ver docs/INVENTORY.md.

## Recetas comerciales unificadas y acompañantes
- Recetas comerciales reemplaza el nombre Especialidades; editor de insumos/cantidad/unidad y costo único, sin selector de canal ni etapa. Todas las líneas nuevas tienen condición ALL y etapa derivada en servidor por categoría Empaques/Producción. Las unidades provienen de inventario. No cambia el consumo de bebidas.
- SIDE identifica una porción de producto STANDARD activo de Antojos mediante productId, sizeId=0; sin herencia de base de pizza. Admite masas elaboradas en su unidad entera o insumos de preparación ya existentes; no presupone cantidades ni fracciona bolas. Palitos con queso y Canelones se obtienen del catálogo, sin duplicarlos. Si existen variantes activas se bloquea su guardado hasta definir recetas por variante. Una receta SIDE confirmada requiere al menos un insumo. No crea referencias ni modifica catálogo.
- Las condiciones antiguas se conservan almacenadas hasta aceptar explícitamente la unificación en el editor. Se muestra qué líneas requieren revisión, no se presentan como confirmadas, y se bloquea la confirmación de especialidades cuya base requiera revisión. Al guardar una base se invalidan sus especialidades como antes. El estimado unifica cantidades para todos los canales pero no ofrece total definitivo si quedan condiciones antiguas por revisar. Sin backfill de recetas. Migración 20261202050000_inventory_side_recipes solo amplía restricciones CHECK de identidad/tipo; no reescribe registros.
- Configuración administrativa sin reservas, descuentos de stock, cambios de pedidos, precios o Caja. Verificar Quality CI del commit exacto, incluyendo migración, lint, TypeScript, tests y build, antes de EasyPanel. Pruebas de identidad SIDE, unidades, masas y condiciones históricas añadidas.

### Separación de Inventario y Cocina (2026-12-02)
ProductionWorkspace conserva una sola implementación. Inventario > Recetas y costos > Preparaciones muestra únicamente CONFIGURAR para ADMIN, con botones de ancho completo e historial de lotes en filas; no muestra REGISTRAR LOTE ni IR A COCINA. Cocina > Preparación muestra únicamente REGISTRAR LOTE (ADN/salsa) o NUEVA PREPARACIÓN (masa), incluso para ADMIN. Los diálogos también se condicionan al contexto. Historial, consulta de costos por permiso y reversión administrativa existente permanecen en Inventario; Cocina conserva borradores, pesos oficiales y registro de producción. Cambio de interfaz, no de permisos de API: CONFIGURE/REVERSE siguen reservados a ADMIN, PREVIEW/POST a ADMIN/KITCHEN. Sin migración ni cambios de fórmula, costos, movimientos o descuento automático. Validar ambos módulos con ADMIN y Cocina y Quality CI antes de desplegar.

### Navegación unificada de Recetas y costos
Una barra en ProductionWorkspace: PREPARACIONES, BASES POR TAMAÑO, ESPECIALIDADES, BORDES, ACOMPAÑANTES, ADICIONALES, BEBIDAS, en ese orden. InventoryPizzaRecipes recibe el tipo desde el contenedor; elimina el segundo menú y encabezado redundante, conserva el editor compartido, selección de tamaño/producto, costos, estados y selector de inventario. El avance de la sección y número de referencias propias seleccionadas se muestran junto al título de la receta, con actualización accesible; acciones de guardado y revisión en una franja compacta. Las unidades son de solo lectura. Cambiar de pestaña de recetas exige confirmar descarte si hay cambios sin guardar; se bloquea durante guardado/cálculo. Al cambiar de sección se reinicia la selección de tamaño/producto, no los datos persistidos. Bebidas reutiliza la vinculación existente; Cocina no muestra esta navegación. Sin cambios de API, base de datos, fórmulas, costos ni activación de descuentos. Validar navegación, descarte/cancelación, estados, responsive y Quality CI antes de EasyPanel.

### Tarjetas de especialidades por tamaño
En Recetas y costos > Especialidades, el selector se reemplaza por tarjetas compactas (hasta cuatro por fila), con imágenes vigentes del catálogo e icono de pizza como alternativa, selección roja y estados por tamaño: Pendiente, Borrador, Por revisar o Configurada. Se conserva el selector de tamaño, el editor de ingredientes y el costo estimado. Se usa el orden persistente Product.sortOrder del menú (nombre e ID como desempate), sin lista fija; los nombres e IDs comerciales no se modifican. El orden original del catálogo coincide con Chicharrona, Hawaiana Clásica, Napolitana, Pollo & Champiñón, Fiesta Pepperoni, Tropical, Carnes Tradicional, Criolla Tradicional, Hawaiana Chick, La Paisa, Vegetariana y Mexicana Especial. El progreso excluye recetas que necesitan revisión de su base o condiciones. Las tarjetas reutilizan la protección de cambios sin guardar y el bloqueo durante operaciones. GET de recetas añade imageUrl y orden de catálogo; no cambia guardado, valoración, base de datos, permisos ni consumo. Pruebas de estados añadidas. Verificar Quality CI, orden real del menú y responsive antes de desplegar.

### Base protegida y editor de sabor (2026-12-02)
Las cantidades comunes solo se editan en Bases por tamaño. Las especialidades muestran base heredada compacta de solo lectura y solo admiten líneas ADD de Ingredientes o Preparaciones culinarias no heredadas, excluyendo masas, empaques, suministros y demás categorías. Se comparte el filtro entre editor y readPizzaRecipeLines; SAVE y ESTIMATE rechazan sustituciones y duplicaciones de la base aun desde clientes antiguos. Los lectores conservan soporte REPLACE histórico, pero no se permite guardarlo de nuevo. Recetas anteriores incompatibles aparecen Por revisar, con filas originales visibles y retirada explícita antes de guardar (auditoría before/after existente); no se reescriben registros automáticamente. Cambiar base sigue invalidando confirmación de especialidades. Editor más compacto, masa correcta fija, unidad de solo lectura, panel de costo con subtotales base/sabor calculados en servidor y detalle desplegable. Costos sin valoración o base sin confirmar quedan pendientes según corresponda. No se modifican cantidades guardadas, permisos, catálogo, stock, precios, Caja, ni fórmulas; sin migraciones ni descuentos nuevos. Validar Quality CI, conflicto histórico, cantidades heredadas protegidas, selector, costos y responsive antes del despliegue.

### Valoración financiera en Existencias
El resumen global solo aparece en EXISTENCIAS, debajo de navegación. Capital conocido al costo promedio, desglose por categorías reales (Aseo y Otros insumos independientes para filtrar), cobertura sobre referencias de saldo positivo, pendientes de valoración, agotados/negativos, y costo estimado para llegar al mínimo. La reposición usa exclusivamente costo promedio disponible, incluye preparaciones como costo de producción y no inventa precio de compra para agotados/negativos; es parcial o pendiente si faltan costos. Categorías y tarjeta total filtran existencias, no alteran el universo del resumen. Cada tarjeta muestra costo por unidad base y valor de saldo. Se conservan iconos, categorías, unidades, botones y trazabilidad; Compras conserva su propio saldo por pagar. GET /api/inventario?valuation=1 incorpora valoración y resumen opcionales; lectura de saldos y costos en snapshot RepeatableRead, por lotes de hasta 100 referencias positivas, reutiliza el mismo motor y selección de movimientos que la ficha individual; si falla, conserva operación de inventario y reporta incidente, sin mostrar ceros ficticios. Actualiza al volver a Existencias, al guardar movimientos/costos y con Actualizar; no es un stream en tiempo real. Sin escrituras nuevas, migración, cambios de permisos ni consumo de pizzas. Pruebas del resumen y validación CI obligatoria antes de EasyPanel.

### Ajuste visual del panel financiero de Existencias
Se mantiene InventoryFinancialSummary como componente único y solo visible en Existencias. Capital en inventario en tarjeta oscura con cifra protagonista, estado corto (Valor parcial/Valor conocido/Sin valoración), categorías con iconos, importes y participación porcentual del capital conocido; se conservan avisos de costos pendientes y saldos negativos. Los cuatro indicadores inferiores usan tarjetas compactas: Cobertura, Sin valorar, Reposición mínima y Agotados. Reposición parcial sigue identificada; las explicaciones extensas pasan a ayudas contextuales. Se reutilizan roles alento-ui-hero-title, alento-ui-metric y tipografía operativa. Se conservan filtros, actualización, estados de carga/error, formato COP, cálculos y API. No se cambian datos, movimientos, permisos, inventario ni Caja; sin migraciones nuevas. Verificar Quality CI y responsive antes de desplegar.

### Reclasificación de insumos con historial
EDIT separa categoría y unidad. GET devuelve categoryOptions calculadas con la misma política usada por el servidor bajo los bloqueos existentes de recetas, bebidas e insumo. Una referencia ordinaria con historial puede reclasificarse entre categorías compatibles; referencias vinculadas a bebidas o resultados de producción quedan protegidas. Entrar/salir de Bebidas o Preparaciones requiere referencia sin saldo, historial ni vínculo; insumos de producción solo admiten categorías de materia prima compatibles y especialidades solo ingredientes culinarios. Las recetas comerciales vinculadas conservan ID, cantidades, unidad, condición, modo y confirmación: se actualiza únicamente la etapa derivada de la categoría para esa referencia y se incrementa la revisión para proteger ediciones concurrentes. Cada ajuste de receta y categoría tiene auditoría antes/después dentro de la misma transacción. No se cambian compras, saldos, costos, Caja ni movimientos históricos. El editor habilita las categorías compatibles de forma independiente, muestra origen/destino y mantiene el aviso breve de unidad protegida. La recarga existente actualiza el resumen financiero. Sin migraciones ni cambios en descuentos. Validar CI, reclasificación Suministros→Empaques, restricciones y estados de recetas antes de desplegar.

### Tarjetas de Bordes por tamaño
Recetas y costos > Bordes reutiliza la grilla de Especialidades, con hasta cinco tarjetas por fila en escritorio y adaptación responsive. Conserva el orden sortOrder del catálogo y el filtro vigente de bordes activos con precio para el tamaño seleccionado, sin duplicar catálogo. Cada tarjeta muestra estado real de la receta (Pendiente, Borrador, Por revisar o Configurada), selección roja, icono de borde y progreso por tamaño. Se elimina únicamente el desplegable de Bordes; Adicionales conserva su selector. El editor mantiene cantidades, guardado, cálculo, revisión de condiciones y protección de cambios sin guardar. La sección Insumos del borde tiene estado vacío explícito; el borde tradicional puede confirmarse sin insumos si no requiere consumo adicional, conforme a la validación existente. Sin cambios de API, datos, reglas de consumo ni migraciones. Se conservan los selectores de tamaño originales; iconos vectoriales sin fotografías inventadas. Validar CI y responsive antes de EasyPanel.

### Memoria de navegación y filtros de Inventario
Las preferencias de presentación se conservan en el navegador (`alento:inventory:preferences:v1:*`) mediante `useInventoryPreference` y validación en `inventoryPreferences`. Un tamaño compartido entre Bases, Especialidades, Bordes y Adicionales; producto seleccionado independiente por sección (incluye Acompañantes), última sección de Recetas y costos, categoría y búsqueda de Existencias. Guardar, recargar y volver al módulo no reinicia preferencias. Si una referencia ya no está disponible, se muestra la primera opción válida sin sobrescribir la preferencia original; Bordes avisa de la sustitución temporal. El formulario Nuevo insumo preselecciona la categoría filtrada, pero permite modificarla; editar conserva la categoría del insumo. Guardar no limpia categoría ni búsqueda. Los filtros se combinan incluso al seleccionar una tarjeta financiera. Se mantiene la pantalla principal de Inventario en Existencias al entrar; dentro de Recetas se recupera la última sección. Cocina no restaura pestañas administrativas. Se protege el borrador al cambiar sección/tamaño/producto o salir de Recetas, y se bloquean cambios de navegación durante guardado/cálculo. Solo se guardan IDs, categoría, búsqueda y pestaña, nunca cantidades o recetas. Almacenamiento bloqueado utiliza memoria temporal. No se modifican API, base de datos, costos, Caja ni reglas de inventario. Estándar UX: mantener filtros y selección tras mutaciones y recargas, validar contra catálogo vigente y conservar protección de cambios no guardados. Validar Quality CI y probar navegación real antes de EasyPanel.

### Formato numérico operativo de inventario (2026-12-03)
`inventoryPresentation.ts` centraliza la presentación es-CO: cantidades desde una unidad y valores COP redondeados al entero más cercano, cantidades no nulas inferiores a uno conservan hasta tres decimales y costos unitarios menores a un peso conservan precisión para no aparentar cero; importes totales no nulos inferiores a un peso se muestran como inferiores a uno. Porcentajes conservan formato previo. Existencias, resumen financiero, historial, ficha, recetas, lotes, selectores, bebidas y resúmenes de movimientos comparten el formato. Campos editables, cálculos, persistencia, cantidades de confirmación y detalle exacto de gramajes de masa conservan precisión. doughPresentation reexporta el formato compartido por compatibilidad. Sin cambios de API, migración, compras, Caja o descuento automático. Pruebas unitarias de formato y validación Quality CI y revisión visual pendientes antes de EasyPanel.
