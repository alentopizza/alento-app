// Solo presentación. Nunca utilizar estos textos para persistir, calcular o validar.
const whole = new Intl.NumberFormat("es-CO", {maximumFractionDigits:0,useGrouping:true});
const precise = new Intl.NumberFormat("es-CO", {maximumFractionDigits:3,useGrouping:true});
const smallCost = new Intl.NumberFormat("es-CO", {maximumFractionDigits:12,useGrouping:true});
export function inventoryQuantity(value:number|string):string {
  const n=Number(value);
  if(!Number.isFinite(n))return "—";
  if(n!==0&&Math.abs(n)<1)return Math.abs(n)<0.001?(n<0?"−<0,001":"<0,001"):precise.format(n);
  return whole.format(n);
}
export function inventoryExactQuantity(value:number|string):string {
  const n=Number(value);
  return Number.isFinite(n)?precise.format(n):"—";
}
export function inventoryMoney(value:number|string):string {
  const n=Number(value);
  if(!Number.isFinite(n))return "—";
  if(n!==0&&Math.abs(n)<1)return n<0?"−$ <1":"$ <1";
  return "$ "+whole.format(n);
}
// Un costo por gramo/ml menor a un peso no debe aparecer como cero.
export function inventoryUnitCost(value:number|string):string {
  const n=Number(value);
  if(!Number.isFinite(n))return "—";
  if(n!==0&&Math.abs(n)<1)return Math.abs(n)<1e-12?(n<0?"−$ <0,000000000001":"$ <0,000000000001"):"$ "+smallCost.format(n);
  return inventoryMoney(n);
}
