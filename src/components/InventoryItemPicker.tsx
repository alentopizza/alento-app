"use client";
import { inventoryQuantity } from "@/lib/inventoryPresentation";
import { useEffect,useId,useRef,useState } from "react";
import { Search, ChevronDown, Check, Package } from "lucide-react";
import { stockKey } from "@/lib/inventoryPolicy";
type Item={id:number;name:string;category:string;unit:string;balance:string};
export function InventoryItemPicker({items,value,onChange,disabled=false,recipeUnit}:{items:Item[];value:string;onChange:(id:string)=>void;disabled?:boolean;recipeUnit?:string}){
  const [open,setOpen]=useState(false),[query,setQuery]=useState("");
  const id=useId();
  const search=useRef<HTMLInputElement>(null),trigger=useRef<HTMLButtonElement>(null);
  useEffect(()=>{if(open)search.current?.focus();},[open]);
  const selected=items.find(i=>String(i.id)===value);
  const filtered=items.filter(i=>stockKey(i.name+" "+i.category).includes(stockKey(query)));
  return <div className="min-w-0" onKeyDown={e=>{if(open&&e.key==="Escape"){e.preventDefault();e.stopPropagation();setOpen(false);trigger.current?.focus();}}}>
    <button ref={trigger} type="button" disabled={disabled} aria-expanded={open} aria-controls={id} onClick={()=>{setOpen(v=>!v);setQuery("");}} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-left alento-ui-control hover:border-amber-400 focus-visible:outline-2 focus-visible:outline-amber-500 disabled:opacity-50"><span className="min-w-0 break-words">{selected?selected.name+" · "+selected.unit.toUpperCase():"Seleccionar insumo"}</span><ChevronDown size={18} className="shrink-0 text-neutral-500"/></button>
    {open&&<div id={id} className="mt-1 rounded-xl border border-neutral-200 bg-white p-2 shadow-md">
      <label className="flex items-center gap-2 rounded-lg border border-neutral-200 px-3"><Search size={17} className="text-neutral-500"/><input ref={search} aria-label="Buscar insumo" value={query} onChange={e=>setQuery(e.target.value)} className="min-h-10 w-full min-w-0 bg-transparent alento-ui-control outline-none" placeholder="Buscar por nombre o categoría"/></label>
      <div className="mt-2 max-h-56 space-y-1 overflow-y-auto" role="group" aria-label="Referencias disponibles">
        {filtered.map(i=><button key={i.id} type="button" aria-pressed={value===String(i.id)} onClick={()=>{onChange(String(i.id));setOpen(false);trigger.current?.focus();}} className={"flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-amber-50 "+(value===String(i.id)?"bg-amber-50":"bg-white")}><span className="rounded-lg bg-neutral-100 p-2 text-neutral-600"><Package size={17}/></span><span className="min-w-0 flex-1"><span className="block break-words alento-ui-control font-semibold">{i.name}</span><span className="block alento-ui-label uppercase text-neutral-600">{i.category} · {i.unit.toUpperCase()}</span>{recipeUnit&&recipeUnit!==i.unit&&<span className="block alento-ui-label text-amber-800">Requiere equivalencia G / ML</span>}</span><span className={"alento-ui-control shrink-0 "+(Number(i.balance)<=0?"text-red-700":"text-emerald-800")}>{inventoryQuantity(i.balance)} {i.unit.toUpperCase()}</span>{value===String(i.id)&&<Check size={17} className="shrink-0 text-amber-700"/>}</button>)}
        {!filtered.length&&<p className="p-3 alento-ui-body text-neutral-600">No hay referencias compatibles con esta búsqueda.</p>}
      </div>
    </div>}
  </div>;
}
