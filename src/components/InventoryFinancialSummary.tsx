"use client";
import { Wallet,Milk,Utensils,ChefHat,Package,Boxes,Sparkles,AlertTriangle,ClipboardCheck,ShoppingCart,RefreshCcw,Clock3,CheckCircle2 } from "lucide-react";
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
  const partial=Boolean(summary&&(summary.unvalued||summary.negative));
  return <section aria-label="Valoración del inventario" className="space-y-2.5 rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm sm:p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2.5">
        <span className="rounded-lg bg-red-50 p-2 text-red-700"><Wallet size={23}/></span>
        <div><h2 className="alento-ui-title uppercase">Valoración del inventario</h2><p className="alento-ui-body text-neutral-600">Existencias al costo (COP)</p></div>
      </div>
      <button type="button" disabled={loading} onClick={onRefresh} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-neutral-200 px-3 alento-ui-control hover:bg-neutral-50 disabled:opacity-50"><RefreshCcw size={16}/>Actualizar</button>
    </div>
    {loading?<p role="status" className="rounded-lg bg-neutral-50 p-3 alento-ui-body">Calculando valoración…</p>:!summary?<p role="alert" className="rounded-lg bg-amber-50 p-3 alento-ui-body text-amber-900">Valoración no disponible. Pulsa Actualizar.</p>:<>
      <div className="grid gap-2 lg:grid-cols-[minmax(250px,1fr)_minmax(0,3fr)]">
        <button type="button" aria-pressed={!selectedCategory} aria-label="Capital en inventario. Ver todas las categorías" title="Ver todas las categorías. Solo incluye existencias con costo conocido; excluye saldos negativos." onClick={()=>onCategory("")} className="relative isolate flex min-w-0 flex-col justify-center overflow-hidden rounded-xl bg-neutral-950 p-4 text-left text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-neutral-900 via-neutral-950 to-amber-950/70"/>
          <svg aria-hidden="true" viewBox="0 0 320 70" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-12 w-full">
            <path d="M0 70 C55 24 110 48 160 51 S260 0 320 5 V70Z" fill="#ffcc00" fillOpacity=".09"/>
            <path d="M0 70 C55 24 110 48 160 51 S260 0 320 5" fill="none" stroke="#ffcc00" strokeOpacity=".35" strokeWidth="1"/>
          </svg>
          <div className="flex items-center gap-2"><Wallet size={25} className="shrink-0 text-[#ffcc00]"/><span className="alento-ui-status">Capital en inventario</span></div>
          <strong className="mt-3 break-words alento-ui-hero-title tabular-nums text-[#ffcc00]">{summary.value===null?"Pendiente":inventoryCostLabel(summary.value)}</strong>
          <span className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-md bg-amber-400/15 px-2 py-1.5 alento-ui-control text-[#ffdf60]">
            {summary.value===null||partial?<Clock3 size={15}/>:<CheckCircle2 size={15}/>}
            {summary.value===null?"Sin valoración":partial?"Valor parcial":"Valor conocido"}
          </span>
        </button>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {groups.map(({name,Icon,tone})=>{
            const group=summary.categories.find(c=>c.category===name);
            const value=group?group.value:"0.00";
            const active=selectedCategory===name;
            const share=value!==null&&summary.value!==null&&Number(summary.value)>0?Number(value)/Number(summary.value)*100:null;
            const issues=[group?.unvalued?group.unvalued+" sin costo":"",group?.negative?group.negative+" negativos":""].filter(Boolean).join(" · ");
            return <button key={name} type="button" aria-pressed={active} onClick={()=>onCategory(active?"":name)} className={"flex min-w-0 flex-col justify-between gap-2 rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-amber-500 "+(active?"border-amber-400 bg-amber-50 ring-1 ring-amber-400":"border-neutral-200 bg-white hover:border-amber-400")}>
              <div className="flex min-w-0 items-center gap-2">
                <span className={"shrink-0 rounded-lg p-2 "+tone}><Icon size={20}/></span>
                <span className="min-w-0 break-words alento-ui-control text-neutral-900">{name}</span>
              </div>
              {value===null?<span className="inline-flex w-fit items-center gap-1.5 rounded-md bg-amber-50 px-2 py-1 alento-ui-control text-amber-800"><Clock3 size={15}/>Pendiente</span>:<p className="break-words alento-ui-metric tabular-nums">{inventoryCostLabel(value)}</p>}
              {value!==null&&<div className="flex items-center gap-2" title="Participación en el capital conocido">
                <div aria-hidden="true" className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-neutral-100"><div className="h-full rounded-full bg-[#ffcc00]" style={{width:Math.min(100,Math.max(0,share??0))+"%"}}/></div>
                <span className="shrink-0 rounded-md bg-neutral-100 px-1.5 py-0.5 alento-ui-label tabular-nums text-neutral-700">{share===null?"—":pct(share)}</span>
              </div>}
              {issues&&<p className="alento-ui-label text-amber-800">{issues}</p>}
            </button>;
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <div className="flex min-w-0 items-start gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50/50 p-3" title="Referencias valoradas entre las que tienen saldo positivo">
          <span className="shrink-0 rounded-lg bg-emerald-50 p-2 text-emerald-700"><ClipboardCheck size={23}/></span>
          <div className="min-w-0 space-y-1"><p className="alento-ui-control">Cobertura</p><p className="alento-ui-metric tabular-nums">{summary.coverage===null?"—":pct(summary.coverage)}</p><p className="alento-ui-body text-neutral-600">{summary.valued} de {summary.positive} referencias</p></div>
        </div>
        <div className="flex min-w-0 items-start gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50/50 p-3" title="Referencias con saldo positivo cuyo costo todavía se desconoce">
          <span className="shrink-0 rounded-lg bg-orange-50 p-2 text-orange-700"><Boxes size={23}/></span>
          <div className="min-w-0 space-y-1"><p className="alento-ui-control">Sin valorar</p><p className="alento-ui-metric tabular-nums">{summary.unvalued}</p><p className="alento-ui-body text-neutral-600">Costo pendiente</p></div>
        </div>
        <div className="flex min-w-0 items-start gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50/50 p-3" title="Costo estimado para alcanzar el stock mínimo; excluye faltantes sin costo conocido">
          <span className="shrink-0 rounded-lg bg-red-50 p-2 text-red-700"><ShoppingCart size={23}/></span>
          <div className="min-w-0 space-y-1"><p className="alento-ui-control">Reposición mínima</p><p className="break-words alento-ui-metric tabular-nums">{summary.restock===null?"Pendiente":inventoryCostLabel(summary.restock)}</p><p className="alento-ui-body text-neutral-600">{summary.restockUnknown>0?(summary.restock!==null?"Parcial · ":"")+summary.restockUnknown+" sin costo":"Stock mínimo"}</p></div>
        </div>
        <div className="flex min-w-0 items-start gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50/50 p-3" title="Agotados incluye saldos cero y negativos; en mínimo incluye saldo positivo hasta el mínimo">
          <span className="shrink-0 rounded-lg bg-red-50 p-2 text-red-700"><AlertTriangle size={23}/></span>
          <div className="min-w-0 space-y-1"><p className="alento-ui-control">Agotados</p><p className="alento-ui-metric tabular-nums">{summary.empty}</p><p className="alento-ui-body text-neutral-600">{summary.low} en mínimo{summary.negative?" · "+summary.negative+" negativos":""}</p></div>
        </div>
      </div>
    </>}
  </section>;
}
