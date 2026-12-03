export const TRACE_PAGE_SIZE = 25;
export const TRACE_KINDS = ["PURCHASE","INITIAL","OUT","COUNT","SALE","SALE_RETURN","PRODUCTION_IN","PRODUCTION_OUT","PRODUCTION_REVERSAL","MANUAL_REVERSAL"] as const;
export type TraceKind = typeof TRACE_KINDS[number];
export type TraceView = "MOVEMENTS"|"PURCHASES";
export function traceDate(value:string|null){
  if(!value)return undefined;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new Error("Fecha inválida.");
  const date=new Date(value+"T00:00:00-05:00");
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)throw new Error("Fecha inválida.");
  return date;
}
export function traceFilters(params:URLSearchParams){
  const from=traceDate(params.get("from"));
  const last=traceDate(params.get("to"));
  if(from&&last&&from>last)throw new Error("La fecha inicial no puede superar la final.");
  const until=last?new Date(last.getTime()+86400000):undefined;
  const rawPage=params.get("page")??"1";
  const page=Number(rawPage);
  if(!/^\d+$/.test(rawPage)||!Number.isSafeInteger(page)||page<1||page>1000000)throw new Error("Página inválida.");
  const view=params.get("view")??"MOVEMENTS";
  if(view!=="MOVEMENTS"&&view!=="PURCHASES")throw new Error("Vista inválida.");
  const kind=params.get("kind")||undefined;
  if(kind&&!TRACE_KINDS.some(k=>k===kind))throw new Error("Movimiento inválido.");
  return {from,until,page,view,kind} as {from:Date|undefined;until:Date|undefined;page:number;view:TraceView;kind:string|undefined};
}
