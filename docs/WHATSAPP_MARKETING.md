# Campañas comerciales WhatsApp

## Primera entrega

En /notificaciones, pestaña Campañas WhatsApp: resumen de audiencias calculado en servidor sin devolver datos personales; biblioteca de borradores persistentes; editor con vista previa ilustrativa y auditoría de creación/edición. La señal de Cliente se comparte con /clientes; los conteos abarcan toda la base, no solo los primeros 1000. Se conserva el criterio no CANCELED de las métricas existentes. El panel de integración Chatwoot mantiene su contrato previo; se revisará aparte su fallback histórico de frecuencia cuando falte información.

## Plantillas

Los borradores son propuestas, no plantillas aprobadas. Crear la versión oficial en WhatsApp Manager (Marketing), idioma exacto, nombre técnico, cuerpo, ejemplo de variable 1 (nombre), encabezado opcional con muestra de imagen, pie opcional y URL fija de Alentó. Solicitar aprobación; luego sincronizar el inbox de Chatwoot y comprobar nombre, idioma, estado y forma de variables/botones. La imagen del borrador en esta primera versión es solo una elección de tipo de encabezado; no se almacena archivo ni se sincroniza con Meta. No usar variables arbitrarias para sustituir el texto aprobado.

## Límites de la entrega

No existe endpoint de envío comercial ni capacidad de aprobar plantillas desde Alentó. El registro de autorización comercial WhatsApp (distinto de Push/OTP/pedidos), prueba real, sincronización de catálogo Meta/Chatwoot, cola duradera, bajas, frecuencia, horarios, revalidación y estadísticas son fases siguientes. No inferir autorización por teléfono o compra. La vista Historial indica explícitamente que todavía no está habilitada. No se modifica el motor de avisos operativos ni se agregan secretos. La migración es aditiva y requiere backup y despliegue de alento-app después de CI.

## Archivos

- src/components/WhatsAppMarketingManager.tsx
- src/app/api/whatsapp-marketing/route.ts (solo ADMIN)
- src/lib/customerCommercialSegment.ts
- src/lib/whatsappMarketingDraft.ts
- prisma/schema.prisma / 20261130020000_whatsapp_marketing_drafts

Validación: reglas de segmentación y borradores con Vitest; validación visual y funcional en producción pendiente.

## Indicador de desarrollo — 2026-12-01

Campañas WhatsApp muestra una etiqueta «Módulo en desarrollo» junto al título y un aviso de funciones en construcción, en todas sus pestañas. Se conserva el aviso de preparación comercial y el bloqueo de envíos; no se modifican APIs, permisos, datos ni otros canales. Cambio visual reversible, sin migración. Validación visual en producción pendiente.
