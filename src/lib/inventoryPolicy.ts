export const INVENTORY_CATEGORIES = ["Bebidas", "Ingredientes", "Empaques", "Aseo", "Suministros", "Preparaciones", "Otros insumos"] as const;
export const INVENTORY_UNITS = ["unidad", "g", "ml"] as const;
export const INVENTORY_PAYMENT_METHODS = ["Efectivo", "Nequi", "DaviPlata", "Tarjeta", "Transferencia", "Otro"] as const;
export function stockKey(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim().replace(/\s+/g, " ");
}
export function stockQuantity(value: unknown, unit: string, allowZero = false): number {
  if ((typeof value !== "number" && typeof value !== "string") || String(value).trim() === "") throw new Error("Cantidad inválida.");
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || (!allowZero && n === 0) || n > 1e9 || Math.abs(n * 1000 - Math.round(n * 1000)) > 0.0001 || (unit === "unidad" && !Number.isInteger(n))) throw new Error("Cantidad inválida para la unidad seleccionada.");
  return n;
}
export function stockDelta(kind: string, before: number, quantity: number) {
  const delta = kind === "COUNT" ? quantity - before : kind === "OUT" ? -quantity : quantity;
  const after = Math.round((before + delta) * 1000) / 1000;
  if (after < 0 && kind === "OUT") throw new Error("No hay existencias suficientes.");
  return { delta: Math.round(delta * 1000) / 1000, after };
}
export function purchaseAmount(value: unknown) {
  if ((typeof value !== "number" && typeof value !== "string") || String(value).trim() === "") throw new Error("Valor de compra inválido.");
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0 || n > 9999999999) throw new Error("El valor de compra debe ser un entero positivo en pesos.");
  return n;
}

export const INVENTORY_UNSPECIFIED = "Sin especificar";
export function purchaseOptionalText(value: unknown, max: number) {
  return (typeof value === "string" ? value.trim().slice(0,max) : "") || INVENTORY_UNSPECIFIED;
}

// Peso real de 1000 ML. Nunca inferir equivalencias de masa y volumen.
export function inventoryEquivalence(value:unknown){
  if(value===null||value===undefined||value==="")return null;
  const n=stockQuantity(value,"g");
  if(n>1000000)throw new Error("La equivalencia debe estar entre 0,001 y 1.000.000 G por litro.");
  return n;
}
export function compatibleInventoryUnit(recipeUnit:string,stockUnit:string){
  return recipeUnit===stockUnit||(["g","ml"].includes(recipeUnit)&&["g","ml"].includes(stockUnit));
}
export function convertInventoryQuantity(quantity:number,recipeUnit:string,stockUnit:string,gramsPerLiter:unknown){
  if(recipeUnit===stockUnit)return stockQuantity(Math.round(quantity*1000)/1000,stockUnit);
  if(!compatibleInventoryUnit(recipeUnit,stockUnit))throw new Error("Unidad incompatible con la receta.");
  const factor=inventoryEquivalence(gramsPerLiter);
  if(factor===null)throw new Error("Registra el peso en gramos de un litro del insumo.");
  const converted=recipeUnit==="ml"?quantity*factor/1000:quantity*1000/factor;
  return stockQuantity(Math.round(converted*1000)/1000,stockUnit);
}

export function inventoryStructureEditable(balance:number,hasHistory:boolean,linked:boolean){
  return balance===0&&!hasHistory&&!linked;
}
