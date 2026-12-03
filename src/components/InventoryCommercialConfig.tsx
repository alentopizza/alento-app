"use client";
import {useState} from "react";
type Item={id:number;name:string;category:string;unit:string;autoCommercial?:boolean;commercialEligible?:boolean};
export function InventoryCommercialConfig({items,busy,onSave}:{items:Item[];busy:boolean;onSave:(ids:number[],expected:number[])=>Promise<void>}){
 const [expected]=useState(()=>items.filter(i=>i.autoCommercial).map(i=>i.id));
 const [selected,setSelected]=useState(()=>expected);
 const [query,setQuery]=useState("");
 const candidates=items.filter(i=>i.commercialEligible||i.autoCommercial);
 const visible=candidates.filter(i=>i.name.toLocaleLowerCase("es-CO").includes(query.toLocaleLowerCase("es-CO")));
 const valid=selected.every(id=>candidates.some(i=>i.id===id&&i.commercialEligible));
 return <div className="space-y-3">
  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 alento-ui-body text-amber-900">Selecciona únicamente masas, cajas, láminas, queso, salsa, Muu, arequipe y Porta Pizza autorizados. No se modifican recetas ni existencias al guardar. Afecta pedidos nuevos, incluso con saldo cero.</p>
  <input className="min-h-11 w-full rounded-xl border border-neutral-200 px-3 alento-ui-control" placeholder="Buscar referencia" aria-label="Buscar referencia" value={query} onChange={e=>setQuery(e.target.value)} disabled={busy}/>
  <p className="alento-ui-status">{selected.length} referencias seleccionadas</p>
  <div className="grid gap-2 sm:grid-cols-2">{visible.map(i=><label key={i.id} className={"flex min-h-12 items-center gap-3 rounded-xl border p-3 "+(selected.includes(i.id)?"border-emerald-300 bg-emerald-50":"border-neutral-200")}><input type="checkbox" className="h-5 w-5 shrink-0 accent-emerald-700" checked={selected.includes(i.id)} disabled={busy||!i.commercialEligible&&!selected.includes(i.id)} onChange={e=>setSelected(old=>e.target.checked?[...old,i.id]:old.filter(id=>id!==i.id))}/><span className="min-w-0"><strong className="block alento-ui-control break-words">{i.name}</strong><span className="alento-ui-label text-neutral-600">{i.category} · {i.unit}{!i.commercialEligible?" · Receta por revisar":""}</span></span></label>)}</div>
  {!visible.length&&<p className="alento-ui-body text-neutral-600">No hay referencias coincidentes de recetas confirmadas.</p>}
  {!valid&&<p className="alento-ui-body text-amber-900">Desmarca las referencias con receta por revisar antes de guardar.</p>}
  <p className="alento-ui-body text-neutral-600">Los pedidos ya registrados conservan su configuración. Después de entrar a preparación, las reducciones y cancelaciones no reintegran automáticamente insumos comerciales.</p>
  <button type="button" disabled={busy||!valid} className="min-h-11 w-full rounded-xl bg-[var(--brand-red)] px-4 alento-ui-control font-bold text-white disabled:opacity-50" onClick={()=>{if(window.confirm("¿Guardar esta selección para los pedidos nuevos? No se ajustarán existencias anteriores."))void onSave(selected,expected);}}>GUARDAR CONFIGURACIÓN</button>
 </div>;
}
