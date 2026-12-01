import { isRecord } from "./orderConfiguration";

export type InventoryQuantities = Record<string, number>;
export type InventorySaleLine = { productId: number | null; quantity: number; configuration: unknown };

// Solo IDs normalizados del pedido. Nunca nombres, precios ni el combo vigente.
export function beverageTotals(lines: InventorySaleLine[], mapping: InventoryQuantities): InventoryQuantities {
  const result: InventoryQuantities = {};
  function add(productId: unknown, quantity: number) {
    if (!Number.isSafeInteger(productId) || !Number.isSafeInteger(quantity) || quantity <= 0) return;
    const itemId = mapping[String(productId)];
    if (!Number.isSafeInteger(itemId) || itemId <= 0) return;
    const total = (result[String(itemId)] ?? 0) + quantity;
    if (!Number.isSafeInteger(total)) throw new Error("Cantidad de bebidas fuera de rango.");
    result[String(itemId)] = total;
  }
  for (const line of lines) {
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) continue;
    const config = isRecord(line.configuration) ? line.configuration : null;
    if (config?.kind === "COMBO") {
      for (const group of Array.isArray(config.groups) ? config.groups : []) {
        if (!isRecord(group) || !Array.isArray(group.selections)) continue;
        for (const option of group.selections) {
          if (!isRecord(option) || typeof option.quantity !== "number" || !Number.isSafeInteger(option.quantity) || option.quantity <= 0) continue;
          add(option.productId, option.quantity * line.quantity);
        }
      }
    } else if (config?.kind === "STANDARD") {
      add(line.productId ?? config.productId, line.quantity);
    }
  }
  return result;
}

export function beverageDeltas(previous: InventoryQuantities, next: InventoryQuantities) {
  return [...new Set([...Object.keys(previous), ...Object.keys(next)])]
    .map(Number).sort((a,b)=>a-b)
    .map(itemId=>({itemId, delta:(previous[String(itemId)]??0)-(next[String(itemId)]??0)}))
    .filter(entry=>entry.delta!==0);
}
export function cancellationReturnsStock(status: string) {
  return ["CONFIRMED","PREPARING","PREPARED","READY","DRAFT"].includes(status);
}

// No asumir devolución física de unidades que ya fueron despachadas.
export function preserveDispatchedConsumption(previous: InventoryQuantities, next: InventoryQuantities) {
  const result = {...next};
  for (const [itemId, count] of Object.entries(previous)) result[itemId] = Math.max(count,result[itemId]??0);
  return result;
}
