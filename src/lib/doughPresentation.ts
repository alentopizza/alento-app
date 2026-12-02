// Formato exclusivamente visual: nunca utilizar para calcular o registrar consumos.
const whole = new Intl.NumberFormat("es-CO", {maximumFractionDigits:0,useGrouping:true});
const precise = new Intl.NumberFormat("es-CO", {maximumFractionDigits:3,useGrouping:true});

export function doughDisplayQuantity(value: number | string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  if (n !== 0 && Math.abs(n) < 1) {
    return Math.abs(n) < 0.001 ? (n < 0 ? "−<0,001" : "<0,001") : precise.format(n);
  }
  return whole.format(n);
}

export function doughExactQuantity(value: number | string): string {
  const n = Number(value);
  return Number.isFinite(n) ? precise.format(n) : "—";
}
