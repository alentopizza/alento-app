import type { Prisma, UserRole } from "@prisma/client";

export type PushAudience =
  | "CUSTOMERS"
  | "CUSTOMERS_LINKED"
  | "CUSTOMERS_UNLINKED"
  | "ALL_STAFF"
  | "DRIVERS"
  | "KITCHEN"
  | "ADMIN"
  | "POS";

export type PushChannel = "WEB";

export type PushActionType =
  | "APP"
  | "SECTION"
  | "WEB"
  | "NONE";

export function rolesForPushAudience(
  audience: PushAudience,
): UserRole[] {
  if (isCustomerPushAudience(audience)) return [];
  if (audience === "DRIVERS") return ["DRIVER", "DISPATCH"];
  if (audience === "KITCHEN") return ["KITCHEN"];
  if (audience === "ADMIN") return ["ADMIN"];
  if (audience === "POS") return ["POS", "CASHIER"];

  return [
    "ADMIN",
    "POS",
    "KITCHEN",
    "CASHIER",
    "DRIVER",
    "DISPATCH",
  ];
}

export function defaultPushPath(audience: PushAudience) {
  if (isCustomerPushAudience(audience)) return "/";
  if (audience === "DRIVERS") return "/repartidor";
  if (audience === "KITCHEN") return "/cocina";
  if (audience === "ADMIN") return "/interno";
  if (audience === "POS") return "/interno";
  return "/interno";
}

export function normalizePushAction(input: {
  audience: PushAudience;
  actionType: PushActionType;
  actionValue?: string | null;
}) {
  if (input.actionType === "NONE") return "";

  if (input.actionType === "APP") {
    return defaultPushPath(input.audience);
  }

  const raw = input.actionValue?.trim() ?? "";

  if (input.actionType === "SECTION") {
    if (!raw.startsWith("/") || raw.startsWith("//")) {
      throw new Error("Selecciona una sección válida de Alentó.");
    }
    return raw.slice(0, 500);
  }

  if (input.actionType === "WEB") {
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      throw new Error("La dirección web no es válida.");
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("La dirección web debe usar http o https.");
    }

    return parsed.toString().slice(0, 1000);
  }

  return defaultPushPath(input.audience);
}

export function isPushAudience(
  value: unknown,
): value is PushAudience {
  return [
    "CUSTOMERS",
    "CUSTOMERS_LINKED",
    "CUSTOMERS_UNLINKED",
    "ALL_STAFF",
    "DRIVERS",
    "KITCHEN",
    "ADMIN",
    "POS",
  ].includes(String(value));
}

export function isPushChannel(
  value: unknown,
): value is PushChannel {
  return value === "WEB";
}

export function isPushActionType(
  value: unknown,
): value is PushActionType {
  return ["APP", "SECTION", "WEB", "NONE"].includes(String(value));
}

export const PUSH_AUDIENCES: PushAudience[] = [
  "CUSTOMERS", "CUSTOMERS_LINKED", "CUSTOMERS_UNLINKED", "DRIVERS", "KITCHEN", "POS", "ADMIN", "ALL_STAFF",
];

// Las audiencias históricas y operativas siguen siendo válidas para lectura y diagnóstico.
export const PUSH_CAMPAIGN_AUDIENCES = [
  "CUSTOMERS", "CUSTOMERS_LINKED", "CUSTOMERS_UNLINKED", "DRIVERS",
] as const satisfies readonly PushAudience[];

export type PushCampaignAudience = (typeof PUSH_CAMPAIGN_AUDIENCES)[number];

export function isPushCampaignAudience(value: unknown): value is PushCampaignAudience {
  return PUSH_CAMPAIGN_AUDIENCES.some((audience) => audience === value);
}

export function isCustomerPushAudience(audience: PushAudience) {
  return audience === "CUSTOMERS" || audience === "CUSTOMERS_LINKED" || audience === "CUSTOMERS_UNLINKED";
}

// Única selección para el conteo y para el envío manual.
export function pushAudienceWhere(audience: PushAudience): Prisma.DriverPushSubscriptionWhereInput {
  if (isCustomerPushAudience(audience)) {
    return {
      customerOptIn: true,
      marketingOptIn: true,
      staffOptIn: false,
      staffDevice: false,
      userId: null,
      ...(audience === "CUSTOMERS_LINKED" ? { customerId: { not: null } } : {}),
      ...(audience === "CUSTOMERS_UNLINKED" ? { customerId: null } : {}),
    };
  }
  return { staffOptIn: true, user: { active: true, roles: { hasSome: rolesForPushAudience(audience) } } };
}

export function pushCampaignStatus(status: string, target: number, accepted: number, failed: number) {
  if (status === "DRAFT") return "DRAFT";
  if (status === "SENDING") return "SENDING";
  if (target === 0 && accepted === 0 && failed === 0) return "NO_RECIPIENTS";
  if (accepted > 0 && (failed > 0 || accepted < target)) return "PARTIAL";
  if (accepted > 0) return "SENT";
  return "FAILED";
}

// Archivo separado del estado de entrega; las métricas consultan campañas no archivadas.
export function campaignArchiveWhere(filter: string | null = "ACTIVE"): Prisma.PushCampaignWhereInput {
  if (filter === "ALL") return {};
  if (filter === "ARCHIVED") return { archivedAt: { not: null } };
  return { archivedAt: null };
}

export function canChangeCampaignArchive(status: string) {
  return ["DRAFT", "SENT", "FAILED", "PARTIAL", "NO_RECIPIENTS"].includes(status);
}
