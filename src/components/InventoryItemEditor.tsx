"use client";
import { useState,type FormEvent } from "react";
import { Package, Scale, LockKeyhole } from "lucide-react";
import { INVENTORY_CATEGORIES, INVENTORY_UNITS } from "@/lib/inventoryPolicy";
type Item={id:number;name:string;category:string;unit:string;minimum:string;balance:string;gramsPerLiter?:string|null;canChangeUnit?:boolean;canRename?:boolean};
const field="min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 alento-ui-control focus:border-amber-400 focus:outline-none disabled:bg-neutral-100";
const label="mb-1.5 block alento-ui-label uppercase tracking-wide text-neutral-600";
const unitLabels:Record<string,string>={unidad:"UNIDADES",g:"GRAMOS (G)",ml:"MILILITROS (ML)"};
export function InventoryItemEditor({item,busy,onClose,onSave,suggestions=[]}:{item?:Item;busy:boolean;suggestions?:string[];onClose:()=>void;onSave:(data:Record<string,string>)=>Promise<void>}){
  const [name,setName]=useState(item?.name??""),[category,setCategory]=useState(item?.category??"Bebidas"),[unit,setUnit]=useState(item?.unit??"unidad"),[minimum,setMinimum]=useState(item?.minimum??"0"),[equivalence,setEquivalence]=useState(item?.gramsPerLiter??"");
  const structural=!item||item.canChangeUnit===true;
  async function submit(e:FormEvent){e.preventDefault();if(!busy)await onSave({name,category,unit,minimum,gramsPerLiter:unit==="unidad"?"":equivalence});}
  return <form onSubmit={submit} className="space-y-4">
    {item&&<div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3"><Package size={24} className="text-neutral-500"/><div className="flex-1"><p className={label}>EXISTENCIA ACTUAL</p><p className="alento-ui-title">{Number(item.balance).toLocaleString("es-CO")} {item.unit.toUpperCase()}</p></div></div>}
    <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
      <label className="sm:col-span-2"><span className={label}>Nombre del insumo</span><input required maxLength={80} className={field} value={name} list={item?undefined:"inventory-editor-names"} disabled={item?.canRename===false} onChange={e=>setName(e.target.value)} placeholder="Ej. Aceite de oliva"/>{!item&&<datalist id="inventory-editor-names">{[...new Set([...suggestions,"Portapizzas"])].map(s=><option key={s} value={s}/>)}</datalist>}</label>
      <label><span className={label}>Categoría</span><select className={field} value={category} disabled={!structural} onChange={e=>setCategory(e.target.value)}>{INVENTORY_CATEGORIES.map(c=><option key={c} value={c}>{c.toUpperCase()}</option>)}</select></label>
      <label><span className={label}>Unidad base</span><select className={field} value={unit} disabled={!structural} onChange={e=>{setUnit(e.target.value);setMinimum(item?e.target.value===item.unit?item.minimum:"":"0");}}>{INVENTORY_UNITS.map(u=><option key={u} value={u}>{unitLabels[u]}</option>)}</select></label>
      <label className="sm:col-span-2"><span className={label}>Stock mínimo · {unitLabels[unit]}</span><input type="number" min="0" step={unit==="unidad"?"1":"0.001"} required className={field} value={minimum} onChange={e=>setMinimum(e.target.value)}/>{item&&unit!==item.unit&&<span className="mt-1 block alento-ui-body text-amber-800">Confirma el mínimo en la nueva unidad.</span>}</label>
      {!structural&&<p className="flex items-start gap-2 rounded-lg bg-neutral-100 p-3 alento-ui-body text-neutral-700 sm:col-span-2"><LockKeyhole size={18} className="shrink-0"/>La unidad y categoría están protegidas por historial o vinculaciones. Puedes usar equivalencias sin cambiar las cantidades registradas.</p>}
      {unit!=="unidad"&&<div className="rounded-xl border border-amber-200 bg-amber-50 p-3 sm:col-span-2"><div className="mb-2 flex items-center gap-2 alento-ui-status"><Scale size={19}/>EQUIVALENCIA G / ML</div><label><span className={label}>Peso real de 1 litro (G) · Opcional</span><input type="number" min="0.001" max="1000000" step="0.001" className={field} value={equivalence} onChange={e=>setEquivalence(e.target.value)} placeholder="Ingresa el peso medido"/></label><p className="mt-2 alento-ui-body text-neutral-700">Solo necesaria para recetas que usan una unidad distinta. No se supone que 1 ML equivale a 1 G.</p></div>}
    </fieldset>
    <p className="alento-ui-body text-neutral-600">{item?"No modifica existencias ni genera gastos en Caja.":"La referencia comienza en cero."}</p>
    <div className="flex flex-wrap justify-end gap-2 border-t border-neutral-100 pt-3"><button type="button" disabled={busy} onClick={onClose} className="min-h-11 rounded-xl border border-neutral-300 px-4 alento-ui-control font-semibold uppercase">Cancelar</button><button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-[var(--brand-red)] px-4 alento-ui-control font-bold uppercase text-white disabled:opacity-50">{busy?"Guardando…":item?"Guardar cambios":"Crear insumo"}</button></div>
  </form>;
}
