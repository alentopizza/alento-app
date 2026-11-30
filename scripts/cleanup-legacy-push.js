const { PrismaClient } = require("@prisma/client");
const { createHash } = require("node:crypto");

const MIGRATION = "20261129230000_order_push_consent";
const args = process.argv.slice(2);
const apply = args.includes("--apply");
const confirmation = args.find((arg) => arg.startsWith("--confirm="))?.slice("--confirm=".length);

function validateArguments() {
  if (args.some((arg) => !["--apply", "--backup-confirmed"].includes(arg) && !/^--confirm=[a-f0-9]{64}$/.test(arg))) throw new Error("Argumento desconocido.");
  if (apply && (!args.includes("--backup-confirmed") || !confirmation)) throw new Error("Para aplicar: --apply --backup-confirmed --confirm=<huella del diagnóstico>.");
  if (!apply && args.length) throw new Error("Ejecuta sin argumentos para diagnosticar.");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL no está configurada.");
}

function target() {
  const url = new URL(process.env.DATABASE_URL);
  return { host: url.hostname, port: url.port || "5432", database: url.pathname, schema: url.searchParams.get("schema") || "public" };
}

async function main() {
  validateArguments();
  const prisma = new PrismaClient();
  try {
    const result = await prisma.$transaction(async (tx) => {
      const migrationRows = await tx.$queryRaw`
        SELECT finished_at FROM "_prisma_migrations"
        WHERE migration_name = ${MIGRATION} AND finished_at IS NOT NULL AND rolled_back_at IS NULL
        ORDER BY finished_at DESC LIMIT 1
      `;
      const cutoff = migrationRows[0]?.finished_at;
      if (!(cutoff instanceof Date)) throw new Error("Primero despliega la migración de consentimiento.");
      const activeOrder = { status: { notIn: ["CANCELED", "DELIVERED", "COMPLETED", "DRAFT"] } };
      const base = {
        createdAt: { lt: cutoff },
        customerOptIn: true, marketingOptIn: false, marketingConsentAt: null,
        staffOptIn: false, staffDevice: false, userId: null,
        orderSubscriptions: { none: {} },
      };
      const anonymous = { ...base, customerId: null, customerIdentitySource: "ANONYMOUS" };
      const unconfirmed = { ...base, customerId: { not: null }, customerIdentitySource: "LEGACY", lastSuccessAt: null, customer: { is: { orders: { none: activeOrder } } } };
      const where = { OR: [anonymous, unconfirmed] };
      const [rows, historicalPending, linkedAccepted, internalCount] = await Promise.all([
        tx.driverPushSubscription.findMany({ where, orderBy: { id: "asc" }, select: { id: true, customerId: true, updatedAt: true } }),
        tx.customerPushSubscription.count(),
        tx.driverPushSubscription.count({ where: { ...base, customerId: { not: null }, customerIdentitySource: "LEGACY", lastSuccessAt: { not: null } } }),
        tx.driverPushSubscription.count({ where: { OR: [{ staffDevice: true }, { staffOptIn: true }, { userId: { not: null } }] } }),
      ]);
      const destination = target();
      const fingerprint = createHash("sha256").update(JSON.stringify({ destination, cutoff, rows, historicalPending })).digest("hex");
      const summary = {
        mode: apply ? "APLICAR" : "DIAGNOSTICO (sin escritura)",
        target: destination, cutoff: cutoff.toISOString(),
        anonymousToRevoke: rows.filter((row) => row.customerId == null).length,
        linkedWithoutAcceptedDeliveryToRevoke: rows.filter((row) => row.customerId != null).length,
        totalToRevoke: rows.length,
        historicalLinkedWithAcceptedDeliveryPreserved: linkedAccepted,
        internalDevicesPreserved: internalCount,
        legacyTablePending: historicalPending,
        confirmation: fingerprint,
      };
      if (!apply) return summary;
      if (historicalPending > 0) throw new Error("Hay registros pendientes de integración en CustomerPushSubscription. No se aplica la limpieza hasta revisar ese legado.");
      if (fingerprint !== confirmation) throw new Error("El diagnóstico cambió. Vuelve a ejecutar sin argumentos.");
      if (!rows.length) return { ...summary, revoked: 0 };
      const changed = await tx.driverPushSubscription.updateMany({
        where: { AND: [where, { id: { in: rows.map((row) => row.id) } }] },
        data: { customerOptIn: false, customerId: null, customerIdentitySource: null, marketingOptIn: false, marketingConsentAt: null },
      });
      if (changed.count !== rows.length) throw new Error("La selección cambió durante la limpieza. Se revierte la transacción.");
      return { ...summary, revoked: changed.count };
    }, { isolationLevel: "Serializable", timeout: 30000 });
    console.log(JSON.stringify(result, null, 2));
    if (result.legacyTablePending > 0) console.warn("Se requiere revisar la tabla legacy antes de aplicar.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  // No imprimir credenciales, endpoints ni claves de suscripciones.
  console.error("Depuración Push no completada:", error instanceof Error && !error.name.startsWith("Prisma") ? error.message : "Error de base de datos; verifica migraciones y conexión.");
  process.exitCode = 1;
});
