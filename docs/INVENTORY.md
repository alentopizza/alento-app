# Inventario y compras — primera etapa

Ruta: /inventario. Acceso ADMIN/CASHIER. Crear referencias, ajustar conteos y vincular salidas históricas: ADMIN. Inventario es el origen de las nuevas compras de insumos. La categoría histórica Insumos se conserva en reportes, pero no se permite crear manualmente desde Caja.

## Operación
- Crear referencias con nombre, categoría, unidad base (unidad, g o ml), mínimo. No se asume un stock inicial: contar existencias o recibir una compra real. Las bebidas se cuentan por presentación y unidades enteras. Los paquetes/bloques son datos informativos; registrar peso/volumen total en unidad base.
- La compra registra proveedor, cantidad, valor COP, estado, factura y vencimiento opcionales. Cada compra corresponde a una referencia. El pago completo desde Caja crea CashExpense en la misma transacción; requiere sesión abierta. Pendiente de pago aumenta stock sin salida; se registra el pago completo posteriormente. No hay abonos parciales ni órdenes de compra multirreferencia en esta etapa.
- Para una compra ya registrada, ADMIN puede vincular una salida manual histórica de Otros/Insumos con el mismo importe. No crea otra salida. Registrar únicamente cantidades no contabilizadas antes y conciliar con conteo físico; no importar automáticamente gastos ni existencias anteriores.
- Las salidas manuales exigen motivo. El conteo registra diferencia contra el saldo y ajusta existencias; no implica automáticamente una pérdida atribuible a una persona. Los movimientos quedan en Auditoría. Las salidas de Caja vinculadas no se eliminan directamente; reversión guiada pendiente.
- No se modifican pedidos ni pagos de ventas. Descuento automático de bebidas (POS, web, combos, modificaciones y cancelaciones), recetas, lotes de producción, costo promedio y rentabilidad quedan pendientes. No usar existencias actuales como inventario perpetuo automático hasta integrar ventas.
- Historial de compras y movimientos: últimos 100; saldo pendiente agregado incluye todas las compras.

## Integridad
PostgreSQL: InventoryItem, InventoryMovement, InventoryPurchase; FK única opcional a CashExpense. Actualización de saldo con bloqueo de fila, clave de solicitud única y huella del contenido; transacciones con auditoría. El pago bloquea la sesión de Caja e invalida cierres calculados anteriormente. Se reutilizan las reglas y el resumen de Caja. No se modifica historial ni se crean referencias ficticias. Migración aditiva, requiere backup previo al despliegue.

## Validación antes de producción
Validar compra pagada (Caja + stock), pendiente y posterior pago, reintento, conteo, salida insuficiente, vinculación histórica y bloqueo de borrado de salida vinculada. Revisar UI escritorio/móvil, permisos y cierre de Caja. Los tests de inventoryPolicy cubren reglas puras de cantidad, saldo y valor, no sustituyen pruebas de integración.
