"use client";
import { Wallet,Milk,Utensils,ChefHat,Package,Boxes,Sparkles,AlertTriangle,ClipboardCheck,ShoppingCart,RefreshCcw } from "lucide-react";
import type { StockFinancialSummary } from "@/lib/inventoryStockSummary";
export function inventoryCostLabel(value:string){
  const n=Number(value);
  if(!Number.isFinite(n))return "—";
  // Evitar mostrar como $0 un costo positivo por gramo/mililitro.
  return "$ "+n.toLocaleString("es-CO",{maximumFractionDigits:Math.abs(n)<1?12:2});
}
const groups=[
  {name:"Bebidas",Icon:Milk,tone:"text-red-700 bg-red-50"},
  {name:"Ingredientes",Icon:Utensils,tone:"text-orange-800 bg-orange-50"},
  {name:"Preparaciones",Icon:ChefHat,tone:"text-teal-800 bg-teal-50"},
  {name:"Empaques",Icon:Package,tone:"text-violet-800 bg-violet-50"},
  {name:"Suministros",Icon:Boxes,tone:"text-neutral-700 bg-neutral-100"},
  {name:"Aseo",Icon:Sparkles,tone:"text-sky-800 bg-sky-50"},
  {name:"Otros insumos",Icon:Package,tone:"text-stone-700 bg-stone-100"},
] as const;
const pct=(n:number)=>n.toLocaleString("es-CO",{maximumFractionDigits:1})+"%";
export function InventoryFinancialSummary({summary,loading,selectedCategory,onCategory,onRefresh}:{summary:StockFinancialSummary|null;loading:boolean;selectedCategory:string;onCategory:(category:string)=>void;onRefresh:()=>void}){
  return <section aria-label="Valoración del inventario" className="space-y-2 rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm sm:p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><span className="rounded-lg bg-red-50 p-2 text-red-700"><Wallet size={23}/></span><div><h2 className="alento-ui-title uppercase">Valoración del inventario</h2><p className="alento-ui-body text-neutral-600">Existencias al costo promedio vigente · COP</p></div></div><button type="button" disabled={loading} onClick={onRefresh} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-neutral-200 px-2 alento-ui-control disabled:opacity-50"><RefreshCcw size={15}/>Actualizar</button></div>
    {loading?<p role="status" className="rounded-lg bg-neutral-50 p-3 alento-ui-body">Calculando valoración…</p>:!summary?<p role="alert" className="rounded-lg bg-amber-50 p-3 alento-ui-body text-amber-900">Valoración no disponible. Actualiza para volver a consultar; puedes seguir gestionando existencias.</p>:<>
      <div className="grid gap-2 lg:grid-cols-[minmax(230px,1fr)_minmax(0,3fr)]">
        <button type="button" aria-pressed={!selectedCategory} onClick={()=>onCategory("")} className="flex min-w-0 flex-col justify-center rounded-xl bg-neutral-950 p-4 text-left text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500">
          <div className="flex items-center gap-2"><Wallet size={22} className="shrink-0 text-[#ffcc00]"/><span className="alento-ui-label uppercase font-semibold">Capital en inventario valorado</span></div>
          <strong className="mt-2 break-words text-2xl font-extrabold tabular-nums text-[#ffcc00] xl:text-3xl">{summary.value===null?"Pendiente":inventoryCostLabel(summary.value)}</strong>
          <span className="mt-1 alento-ui-label text-neutral-300">{summary.unvalued||summary.negative?"Valor parcial · no incluye saldos sin valorar ni negativos":"Total de existencias valoradas"}</span>
          <span className="mt-2 alento-ui-label text-[#ffcc00]">Ver todas las categorías</span>
        </button>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {groups.map(({name,Icon,tone})=>{
            const group=summary.categories.find(c=>c.category===name);
            const value=group?group.value:"0.00";
            const active=selectedCategory===name;
            const share=value!==null&&summary.value!==null&&Number(summary.value)>0?Number(value)/Number(summary.value)*100:0;
            return <button key={name} type="button" aria-pressed={active} onClick={()=>onCategory(active?"":name)} className={"min-w-0 rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-amber-500 "+(active?"border-amber-400 bg-amber-50":"border-neutral-200 bg-white hover:border-amber-400")}>
              <div className="flex items-center gap-1.5"><span className={"rounded-md p-1.5 "+tone}><Icon size={17}/></span><span className="alento-ui-label uppercase font-semibold text-neutral-700">{name}</span></div>
              <p className="mt-1 break-words alento-ui-title tabular-nums">{value===null?"Pendiente":inventoryCostLabel(value)}</p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-neutral-100"><div className="h-full rounded-full bg-[#ffcc00]" style={{width:Math.min(100,Math.max(0,share))+"%"}}/></div>
              <p className="mt-1 alento-ui-label text-neutral-600">{group&&(group.unvalued||group.negative)?group.unvalued+" sin costo"+(group.negative?" · "+group.negative+" negativos":""):pct(share)+" del valor conocido"}</p>
            </button>;
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 lg:grid-cols-4">
        <div className="flex min-w-0 items-start gap-2"><ClipboardCheck size={20} className="shrink-0 text-emerald-700"/><div><p className="alento-ui-label uppercase text-neutral-600">Cobertura de valoración</p><p className="alento-ui-title">{summary.coverage===null?"—":pct(summary.coverage)}</p><p className="alento-ui-label text-neutral-600">{summary.valued} de {summary.positive} referencias con stock positivo</p></div></div>
        <div className="flex min-w-0 items-start gap-2"><Boxes size={20} className="shrink-0 text-amber-700"/><div><p className="alento-ui-label uppercase text-neutral-600">Existencias sin valorar</p><p className="alento-ui-title">{summary.unvalued}</p><p className="alento-ui-label text-neutral-600">Referencias con saldo y costo pendiente</p></div></div>
        <div className="flex min-w-0 items-start gap-2"><ShoppingCart size={20} className="shrink-0 text-red-700"/><div className="min-w-0"><p className="alento-ui-label uppercase text-neutral-600">Reposición mínima estimada</p><p className="break-words alento-ui-title">{summary.restock===null?"Pendiente":inventoryCostLabel(summary.restock)}{summary.restockUnknown>0&&summary.restock!==null&&<span className="alento-ui-label"> · Parcial</span>}</p><p className="alento-ui-label text-neutral-600">{summary.restockUnknown?summary.restockUnknown+" faltantes sin costo de referencia":"Costo para alcanzar mínimos"}</p></div></div>
        <div className="flex min-w-0 items-start gap-2"><AlertTriangle size={20} className="shrink-0 text-red-700"/><div><p className="alento-ui-label uppercase text-neutral-600">Agotados / saldo negativo</p><p className="alento-ui-title">{summary.empty}</p><p className="alento-ui-label text-neutral-600">{summary.low} en mínimo o por debajo con stock positivo{summary.negative?" · "+summary.negative+" negativos":""}</p></div></div>
      </div>
    </>}
  </section>;
}
