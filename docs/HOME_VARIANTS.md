# Home 1 y Home 2 — laboratorio visual del cliente

Estado al 2026-11-29: Home 1 es la experiencia oficial; Home 2 es la base privada de diseño, no una tienda alternativa operativa. El diseño definitivo espera la plantilla del responsable.

## Rutas y responsabilidades

- Home 1: `/`, `/menu`, `/cart`, `/club`, `/cuenta` y rutas canónicas actuales; sin cambio de comportamiento, URLs, SEO ni checkout.
- Home 2: `/home2`, `/home2/menu`, `/home2/cart`, `/home2/club`, `/home2/cuenta`. Layout, navegación y estilos propios en `src/app/home2/`. La portada muestra la imagen de referencia configurada (si existe), el menú lee `GET /api/catalog`; carrito, Club y cuenta son espacios reservados.
- Seguridad: middleware ADMIN para toda la ruta y comprobación server-side en layout; noindex, fuera de sitemap y navegación oficial. AppShell no monta navegación, seguimiento ni scripts de medición públicos para estas rutas. Abrir el laboratorio en una pestaña nueva mediante URL directa; scripts de terceros previamente cargados en otra navegación SPA no se desinstalan automáticamente.
- No se usan el carrito oficial ni sus claves localStorage, ni endpoints de escritura comercial. No hay creación de pedidos, pagos, OTP, acciones de Club ni campañas de prueba. No confundir con un entorno de staging separado; comparte origen y datos de catálogo. En fases posteriores, diseñar carrito y checkout simulados aislados y bloquear efectos externos antes de habilitar interacción.

## Plan

1. Base privada (este cambio).
2. Recibir plantilla del responsable; propuesta visual responsive antes de modificar.
3. Diseñar portada, menú, configuradores, carrito, Club y cuenta de forma incremental, reutilizando reglas comerciales y APIs sin duplicarlas.
4. Validar accesibilidad, dispositivos, precios/configuraciones, navegación, PWA, SEO y ausencia de efectos reales en preview.
5. Solo después de aprobación integral, proponer selector en Configuración/Personalización para publicar Home 1 o Home 2 (y futuras versiones). Mantener Home 1 predeterminada, permitir revertir, conservar URLs públicas canónicas, permisos ADMIN y registro de auditoría. Evaluar configuración en AppSetting y una única resolución de variante server-side; no implementar todavía ni exponer una variante incompleta.

El selector de versión y el flujo de compra de Home 2 no forman parte de esta primera base. Validación de producción posterior a CI y despliegue manual.
