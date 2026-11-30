export const CUSTOMER_SEGMENTS = ["Nuevo", "Activo", "Frecuente", "Por recuperar", "Sin compras"] as const;
export type CustomerCommercialSegment = (typeof CUSTOMER_SEGMENTS)[number];
export type MarketingSegment = CustomerCommercialSegment | "ALL";

export function customerDaysSince(value: string | Date | null, now = Date.now()) {
  if (!value) return null;
  return Math.max(0, Math.floor((now - new Date(value).getTime()) / 86400000));
}

export function customerFrequencyDays(count: number, first: Date | null, last: Date | null) {
  return count > 1 && first && last ? Math.max(1, Math.round((last.getTime() - first.getTime()) / 86400000 / (count - 1))) : null;
}

export function customerCommercialSegment(metrics: { purchaseCount: number; lastOrderAt: string | Date | null; frequencyDays: number | null }, now = Date.now()): CustomerCommercialSegment {
  if (metrics.purchaseCount === 0) return "Sin compras";
  if (metrics.purchaseCount === 1) return "Nuevo";
  const inactive = customerDaysSince(metrics.lastOrderAt, now);
  if (inactive !== null && inactive > Math.max(21, Math.round((metrics.frequencyDays ?? 30) * 1.6))) return "Por recuperar";
  return metrics.purchaseCount >= 4 ? "Frecuente" : "Activo";
}

export function isMarketingSegment(value: unknown): value is MarketingSegment {
  return value === "ALL" || CUSTOMER_SEGMENTS.some(segment => segment === value);
}
