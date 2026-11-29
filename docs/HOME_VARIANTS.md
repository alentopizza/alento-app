# Home 1 y Home 2 — laboratorio visual del cliente

Estado al 2026-11-29: Home 1 es la experiencia oficial; Home 2 presenta la primera iteración navideña aprobada como concepto y pendiente de validación en navegador. No es una tienda alternativa operativa.

## Rutas y responsabilidades

- Home 1: `/`, `/menu`, `/cart`, `/club`, `/cuenta` y rutas canónicas actuales; portada actualizada a bienvenida negra por aprobación del responsable el 2026-11-29. Las URLs canónicas, menú, SEO y checkout se conservan.
- Home 2: `/home2`, `/home2/menu`, `/home2/cart`, `/home2/club`, `/home2/cuenta`. Layout, navegación y estilos propios en `src/app/home2/`. La portada usa las imágenes vigentes de Personalización y su mismo fallback oficial; menú con banner configurado cuando está habilitado, búsqueda, categorías, destacados, detalle y configuradores existentes. Carrito temporal en memoria del layout; Club refleja habilitación y tasa configurada; cuenta es una vista de acceso simulada.
- Acceso: desde 2026-11-29, por autorización del responsable, Home 2 y sus secciones son públicas por URL directa, sin sesión de administrador ni de cliente. Se retiran únicamente las dos barreras de autenticación de Home 2 (middleware y layout). Las rutas y APIs internas mantienen sus permisos. Se conserva noindex, exclusión del sitemap y de navegación oficial; noindex no es control de acceso y cualquier persona con la URL puede abrir la vista. No se muestra enlace al sistema interno. AppShell no monta navegación, seguimiento ni scripts de medición públicos para estas rutas. Abrir el laboratorio en una pestaña nueva mediante URL directa; scripts de terceros previamente cargados en otra navegación SPA no se desinstalan automáticamente.
- No se usan el carrito oficial ni sus claves localStorage, ni endpoints de escritura comercial. No hay creación de pedidos, pagos, OTP, acciones de Club ni campañas de prueba. No confundir con un entorno de staging separado; comparte origen y datos de catálogo. El carrito de prueba se conserva al navegar entre rutas Home 2, pero se pierde al recargar o salir. No se habilita checkout ni OTP. Los configuradores compartidos solo entregan objetos al contexto local de Home 2, sin eventos de analítica ni escrituras reales.

## Plan

1. Base experimental creada inicialmente como privada; acceso público directo autorizado después para pruebas en dispositivos.
2. Recibir plantilla del responsable; propuesta visual responsive antes de modificar.
3. Diseñar portada, menú, configuradores, carrito, Club y cuenta de forma incremental, reutilizando reglas comerciales y APIs sin duplicarlas.
4. Validar accesibilidad, dispositivos, precios/configuraciones, navegación, PWA, SEO y ausencia de efectos reales en preview.
5. Solo después de aprobación integral, proponer selector en Configuración/Personalización para publicar Home 1 o Home 2 (y futuras versiones). Mantener Home 1 predeterminada, permitir revertir, conservar URLs públicas canónicas, permisos ADMIN y registro de auditoría. Evaluar configuración en AppSetting y una única resolución de variante server-side; no implementar todavía ni exponer una variante incompleta.

El selector de versión y checkout final siguen pendientes de aprobación. Se utiliza el logo original referenciado por SEO, fotos reales de catálogo y configuración vigente; luces, regalos y copos son decoración CSS/iconos. No se crean promociones, precios, reseñas o productos ficticios. Las tarjetas de productos configurables muestran Ver opciones; el precio se obtiene del configurador compartido. El inicio de sesión se simula para evitar OTP reales. Validación de producción posterior a CI y despliegue manual.

## Adaptación aprobada a Home 1 — 2026-11-29

Tras probar Home 2 en celular, el responsable aprobó únicamente trasladar la bienvenida a Home 1, con fondo/degradado negro, logo original, eslogan, texto de apoyo, CTA amarillo Pide ahora y enlace Inicia sesión. Se sustituye el slider por Link a `/menu`; el acceso de cuenta usa `/cuenta`, que redirige a login real para invitados y conserva el perfil si hay sesión. Se mantienen imágenes configuradas, fallback, aviso de local cerrado, horarios/contacto, PWA, SEO y redirección de colaboradores. Home 2 continúa como laboratorio sin cambios; no se aprueba su diseño completo ni el selector de variantes. Validación visual posterior al despliegue.

### Ajuste responsive y de marca de Home 1

Tras la prueba móvil y la aprobación del mockup ajustado, se compacta la bienvenida para reservar espacio a ambos accesos. Se elimina el padding superior proporcional a la altura, se usa altura dinámica del viewport, margen inferior seguro y medidas compactas para pantallas bajas. Si falta espacio (por ejemplo, aviso de cierre o zoom), el contenido puede desplazarse sin recortar controles. Pide ahora usa amarillo con borde rojo de marca; Inicia sesión es un enlace secundario completo de al menos 44 px con borde blanco y texto amarillo destacado. Se conserva `SEO_ICON` como icono original sin redibujar ni añadir logotipo ficticio; las imágenes siguen viniendo de Personalización. Estilos aislados en `PublicLandingPageClient.module.css`. No se cambia la navegación, autenticación, avisos de instalación/Push ni Home 2. Validar en dispositivo real tras despliegue.
