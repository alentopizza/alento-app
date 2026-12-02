"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ChefHat, Plus, Pizza, ClipboardList, ClipboardCheck, Layers3, LockKeyhole, Eye, Pencil, Trash2, RefreshCcw, ArrowRight, Info, Droplets, Wheat, Package, Scale, Droplet, Boxes } from "lucide-react";
import { SIZES, RECIPE, calculatePreparation } from "@/lib/doughRecipe";
import { doughDisplayQuantity, doughExactQuantity } from "@/lib/doughPresentation";
import { ProductionWorkspace, ProductionLotDialog } from "@/components/InventoryProduction";
import { InventoryDialog, InventoryToast } from "@/components/InventoryOverlays";

type PizzaKey=keyof typeof SIZES;
type DoughCounts=Record<PizzaKey,number>;
type DoughIngredients={flour:number;water:number;adn:number;sugar:number;salt:number;yeast:number};
type DoughPreparation={id:number;productionBatchId:number|null;productionReversed:boolean;inputMode:string;createdAt:string;createdByName:string;counts:DoughCounts;totalBalls:number;totalWeightGrams:number;formula:{hydrationPct:number;adnPct:number;sugarPct:number;saltPct:number;yeastPct:number};ingredients:DoughIngredients};
const PIZZA_SIZES:{key:PizzaKey;label:string;short:string;diameter:number;weight:number}[]=[
  {key:"personal",label:"Personal",short:"P",diameter:20,weight:SIZES.personal},
  {key:"mediana",label:"Mediana",short:"M",diameter:27,weight:SIZES.mediana},
  {key:"grande",label:"Grande",short:"G",diameter:36,weight:SIZES.grande},
  {key:"extra",label:"Extra grande",short:"XG",diameter:41,weight:SIZES.extra},
];
const EMPTY_COUNTS:DoughCounts={personal:0,mediana:0,grande:0,extra:0};
const primary="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[var(--brand-red)] px-4 py-2 alento-ui-control font-bold uppercase text-white hover:brightness-95 disabled:opacity-50";
const button="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 alento-ui-control font-semibold uppercase text-neutral-800 hover:bg-neutral-50 disabled:opacity-50";
const label="block alento-ui-label uppercase tracking-wide text-neutral-600";
const control="min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 alento-ui-control text-neutral-950";
const qty=(v:number)=>v.toLocaleString("es-CO",{maximumFractionDigits:3});
const dateTime=(v:string)=>new Date(v).toLocaleString("es-CO",{timeZone:"America/Bogota",dateStyle:"short",timeStyle:"short"});
const prepNumber=(id:number)=>"P-"+String(id).padStart(5,"0");
function Ingredients({ingredients,formula}:{ingredients:DoughIngredients;formula?:DoughPreparation["formula"]}){
  const rows=[
    {name:"Harina",key:"flour",pct:100,Icon:Wheat,unit:"G",tone:"bg-amber-100 text-amber-900"},
    {name:"Agua fría",key:"water",pct:formula?.hydrationPct??RECIPE.hydration*100,Icon:Droplets,unit:"ML",tone:"bg-sky-100 text-sky-800"},
    {name:"ADN Alentó",key:"adn",pct:formula?.adnPct??RECIPE.adn*100,Icon:Droplet,unit:"G",tone:"bg-red-100 text-red-800"},
    {name:"Azúcar",key:"sugar",pct:formula?.sugarPct??RECIPE.sugar*100,Icon:Boxes,unit:"G",tone:"bg-violet-100 text-violet-800"},
    {name:"Sal",key:"salt",pct:formula?.saltPct??RECIPE.salt*100,Icon:Package,unit:"G",tone:"bg-emerald-100 text-emerald-800"},
    {name:"Levadura",key:"yeast",pct:formula?.yeastPct??RECIPE.yeast*100,Icon:Package,unit:"G",tone:"bg-orange-100 text-orange-900"},
  ] as const;
  return <div className="space-y-2">
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map(({name,key,pct,Icon,unit,tone})=><div key={key} className="flex min-w-0 items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3 shadow-sm">
        <span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-xl "+tone}><Icon size={24} aria-hidden="true"/></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-1"><p className="alento-ui-label font-semibold uppercase text-neutral-800">{name}</p><span className={"rounded-md px-2 py-0.5 alento-ui-label "+tone}>{qty(pct)}%</span></div>
          <p title={"Cantidad calculada: "+doughExactQuantity(ingredients[key])+" "+unit} className="mt-1 break-words text-xl font-bold leading-tight tabular-nums text-neutral-950">{doughDisplayQuantity(ingredients[key])} <span className="alento-ui-control">{unit}</span></p>
        </div>
      </div>)}
    </div>
    <p className="alento-ui-body text-neutral-600">Cantidades aproximadas para pesaje; las inferiores a 1 conservan decimales.</p>
  </div>;
}
export default function PreparationPage(){
  const [counts,setCounts]=useState<DoughCounts>(EMPTY_COUNTS);
  const [inputMode,setInputMode]=useState<"COUNTS"|"FLOUR">("COUNTS");
  const [flourGrams,setFlourGrams]=useState("");
  const [preparations,setPreparations]=useState<DoughPreparation[]>([]);
  const [loading,setLoading]=useState(true);
  const [formOpen,setFormOpen]=useState(false);
  const [editing,setEditing]=useState<DoughPreparation|null>(null);
  const [saving,setSaving]=useState(false);
  const [posting,setPosting]=useState<DoughPreparation|null>(null);
  const [removing,setRemoving]=useState<DoughPreparation|null>(null);
  const [deleting,setDeleting]=useState(false);
  const [confirmed,setConfirmed]=useState(false);
  const [viewing,setViewing]=useState<DoughPreparation|null>(null);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [dialogError,setDialogError]=useState("");
  const [filter,setFilter]=useState<"ALL"|"DRAFT"|"POSTED">("ALL");
  const operation=useRef(false);
  const requestSeq=useRef(0);
  const dismissNotice=useCallback(()=>setNotice(""),[]);
  const calculation=useMemo(()=>calculatePreparation({...counts,inputMode,flourGrams}),[counts,inputMode,flourGrams]);
  const loadPreparations=useCallback(async()=>{
    const seq=++requestSeq.current;
    setLoading(true);setError("");
    try{
      const res=await fetch("/api/dough-preparations",{cache:"no-store"});const data=await res.json();
      if(!res.ok)throw new Error(data.error||"No fue posible cargar las preparaciones.");
      if(seq===requestSeq.current)setPreparations(Array.isArray(data.preparations)?data.preparations:[]);
    }catch(e){if(seq===requestSeq.current)setError(e instanceof Error?e.message:"No fue posible cargar las preparaciones.");}
    finally{if(seq===requestSeq.current)setLoading(false);}
  },[]);
  useEffect(()=>{void loadPreparations();},[loadPreparations]);
  function updateCount(key:PizzaKey,value:number){setCounts(current=>({...current,[key]:Number.isFinite(value)?Math.max(0,Math.floor(value)):0}));}
  function openNewPreparation(){setInputMode("COUNTS");setFlourGrams("");setCounts({...EMPTY_COUNTS});setEditing(null);setDialogError("");setFormOpen(true);}
  function openEdit(p:DoughPreparation){if(p.productionBatchId!==null)return;setInputMode(p.inputMode==="FLOUR"?"FLOUR":"COUNTS");setFlourGrams(String(p.ingredients.flour));setCounts({...p.counts});setEditing(p);setDialogError("");setFormOpen(true);}
  function closeForm(){if(operation.current)return;setFormOpen(false);setEditing(null);setDialogError("");}
  async function submitPreparation(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(operation.current||!calculation.valid)return;
    const submitter=(e.nativeEvent as SubmitEvent).submitter;
    const register=submitter instanceof HTMLButtonElement&&submitter.value==="register";
    operation.current=true;setSaving(true);setDialogError("");
    try{
      const res=await fetch(editing?"/api/dough-preparations?id="+editing.id:"/api/dough-preparations",{method:editing?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...counts,inputMode,flourGrams})});
      const data=await res.json();if(!res.ok)throw new Error(data.error||"No fue posible guardar la preparación.");
      const saved=data.preparation as DoughPreparation;
      setPreparations(prev=>editing?prev.map(p=>p.id===saved.id?saved:p):[saved,...prev]);
      setFormOpen(false);setEditing(null);setCounts({...EMPTY_COUNTS});setFilter("ALL");
      if(register)setPosting(saved);else setNotice("Borrador guardado. Aún no afecta inventario.");
      void loadPreparations();
    }catch(e){setDialogError(e instanceof Error?e.message:"No se pudo guardar la preparación.");}
    finally{operation.current=false;setSaving(false);}
  }
  async function deleteDraft(){
    if(!removing||!confirmed||operation.current||removing.productionBatchId!==null)return;
    operation.current=true;setDeleting(true);setDialogError("");
    try{
      const res=await fetch("/api/dough-preparations?id="+removing.id,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({confirmed:true})});
      const data=await res.json();if(!res.ok)throw new Error(data.error||"No fue posible eliminar el borrador.");
      setPreparations(prev=>prev.filter(p=>p.id!==removing.id));setRemoving(null);setNotice("Borrador eliminado. Inventario sin cambios.");void loadPreparations();
    }catch(e){setDialogError(e instanceof Error?e.message:"No se pudo eliminar el borrador.");void loadPreparations();}
    finally{operation.current=false;setDeleting(false);}
  }
  const filtered=preparations.filter(p=>filter==="ALL"||(filter==="DRAFT"?p.productionBatchId===null:p.productionBatchId!==null));
  return <main className="min-w-0 p-3 sm:p-4 lg:p-5">
    <div className="w-full space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-4 sm:px-5">
        <div><p className="alento-ui-label text-neutral-500">PRODUCCIÓN</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-neutral-950">Preparación</h1><div className="mt-1 h-1 w-12 rounded-full bg-[#ffcc00]"/><p className="mt-2 alento-ui-body text-neutral-600">Planifica, prepara y registra tus lotes de producción.</p></div>
        <button type="button" className={primary} onClick={openNewPreparation}><Plus size={18}/>Nueva preparación</button>
      </header>
      <ProductionWorkspace kitchen canConfigure={false} onNewDough={openNewPreparation} refreshKey={preparations.map(p=>String(p.productionBatchId??0)+":"+String(p.productionReversed)).join(",")} onChanged={()=>{void loadPreparations();}} renderKitchenContent={(openBatch,recipeReady)=><>
        <section className="grid gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 md:grid-cols-[auto_repeat(3,minmax(0,1fr))] md:items-center">
          <div className="flex items-center gap-2 md:border-r md:border-amber-200 md:pr-4"><span className="rounded-lg bg-[#ffcc00] p-2 text-neutral-950"><Layers3 size={21}/></span><h2 className="alento-ui-title">Cómo funciona</h2></div>
          {[{name:"Crea el borrador",description:"Define las cantidades. No cambia el inventario."},{name:"Prepara físicamente",description:"Elabora y confirma el rendimiento aprovechable."},{name:"Registra el lote",description:"Descuenta insumos, ingresa producción y calcula su costo."}].map((step,i)=><div key={step.name} className="flex items-start gap-2"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand-red)] alento-ui-control font-bold text-white">{i+1}</span><div className="min-w-0 flex-1"><h3 className="alento-ui-status">{step.name}</h3><p className="mt-1 alento-ui-body text-neutral-700">{step.description}</p></div>{i<2&&<ArrowRight size={16} className="mt-2 hidden shrink-0 text-neutral-500 xl:block"/>}</div>)}
        </section>
        <section className="space-y-2">
          <div><h2 className="alento-ui-title">Fórmula de masa por tamaño</h2><p className="alento-ui-body text-neutral-600">Pesos oficiales de Alentó · fórmula fija</p></div>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{PIZZA_SIZES.map(size=><div key={size.key} className="flex min-w-0 flex-wrap items-stretch overflow-hidden rounded-xl bg-neutral-950 text-white"><div className="flex min-w-0 flex-1 items-center gap-2 px-3 py-3"><Pizza size={22} className="shrink-0 text-[#ffcc00]"/><div className="min-w-0"><p className="alento-ui-status uppercase break-words">{size.label}</p><p className="alento-ui-label text-neutral-300">{size.diameter} CM</p></div></div><div className="flex shrink-0 items-center bg-[#ffcc00] px-3 py-2 alento-ui-title text-neutral-950">{size.weight} G</div></div>)}</div>
        </section>
        <section className="space-y-3 rounded-xl border border-neutral-200 bg-white p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="alento-ui-title">Preparaciones guardadas</h2><p className="alento-ui-body text-neutral-600">Borradores y lotes de masa · hasta 100 registros</p></div><div className="flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1 rounded-lg bg-neutral-100 px-2 py-2 alento-ui-label text-neutral-700"><LockKeyhole size={15}/>Los lotes registrados no se eliminan</span><button type="button" className={button} disabled={loading} onClick={()=>void loadPreparations()}><RefreshCcw size={16}/>Actualizar</button></div></div>
          <div className="flex flex-wrap gap-2">{([{key:"ALL",name:"Todos"},{key:"DRAFT",name:"Borradores"},{key:"POSTED",name:"Lotes registrados"}] as const).map(t=><button key={t.key} type="button" aria-pressed={filter===t.key} className={button+(filter===t.key?" !border-amber-300 !bg-[#ffcc00]":"")} onClick={()=>setFilter(t.key)}>{t.name}</button>)}</div>
          {error&&<p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 alento-ui-body text-red-800">{error}</p>}
          {loading?<p role="status" className="rounded-xl bg-neutral-50 p-5 alento-ui-body text-neutral-600">Cargando preparaciones…</p>:!filtered.length?<div className="flex flex-col items-center rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center"><ClipboardList size={26} className="mb-2 text-neutral-400"/><p className="alento-ui-status">No hay preparaciones para mostrar</p><p className="mt-1 alento-ui-body text-neutral-600">Crea un borrador para planificar tu siguiente lote de masa.</p></div>:<div className="overflow-x-auto rounded-xl border border-neutral-200"><table className="w-full min-w-[820px] text-left"><thead className="bg-neutral-100 alento-ui-label uppercase text-neutral-600"><tr>{["Preparación","Fecha / responsable","Tamaños planificados","Estado","Acciones"].map(t=><th key={t} scope="col" className="px-3 py-3">{t}</th>)}</tr></thead><tbody className="divide-y divide-neutral-100">{filtered.map(p=><tr key={p.id} className="hover:bg-neutral-50"><td className="px-3 py-3"><button type="button" onClick={()=>setViewing(p)} className="flex items-center gap-2 text-left hover:underline"><span className="rounded-lg bg-amber-50 p-2 text-amber-800"><ChefHat size={20}/></span><span><strong className="alento-ui-status">{prepNumber(p.id)}</strong><span className="block alento-ui-label text-neutral-600">Masa Alentó · {p.totalBalls} UND.</span></span></button></td><td className="px-3 py-3 alento-ui-control"><p>{dateTime(p.createdAt)}</p><p className="alento-ui-label text-neutral-600">{p.createdByName}</p></td><td className="px-3 py-3"><div className="flex flex-wrap gap-1">{PIZZA_SIZES.map(size=><span key={size.key} title={size.label} className="rounded-md bg-neutral-100 px-2 py-1 alento-ui-control tabular-nums">{size.short}: <strong>{p.counts[size.key]}</strong></span>)}</div><p className="mt-1 alento-ui-label text-neutral-500">{qty(p.totalWeightGrams)} G planificados</p></td><td className="px-3 py-3">{p.productionBatchId===null?<span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 alento-ui-label uppercase text-amber-900"><Pencil size={14}/>Borrador</span>:<span className={"inline-flex items-center gap-1 rounded-md px-2 py-1 alento-ui-label uppercase "+(p.productionReversed?"bg-neutral-100 text-neutral-700":"bg-emerald-50 text-emerald-800")}><LockKeyhole size={14}/>{p.productionReversed?"Lote revertido":"Lote registrado"} · #{p.productionBatchId}</span>}</td><td className="px-3 py-3"><div className="flex flex-wrap items-center gap-1.5">{p.productionBatchId!==null?<button type="button" className={button} onClick={()=>openBatch(p.productionBatchId!)}><Eye size={16}/>Ver lote</button>:<><button type="button" className={button} onClick={()=>openEdit(p)}><Pencil size={16}/>Editar</button><button type="button" className={button+" !border-red-200 !text-red-700"} onClick={()=>{setRemoving(p);setConfirmed(false);setDialogError("");}}><Trash2 size={16}/>Eliminar</button><button type="button" disabled={!recipeReady} title={recipeReady?"Registrar producción real":"Configura primero la receta de masa en Inventario"} className={primary} onClick={()=>setPosting(p)}><ClipboardCheck size={16}/>Registrar lote</button></>}</div></td></tr>)}</tbody></table></div>}
        </section>
        {formOpen&&<InventoryDialog title={editing?"EDITAR BORRADOR":"NUEVA PREPARACIÓN DE MASA"} description="Fórmula oficial Alentó · la planificación no modifica inventario" production wide busy={saving} error={dialogError} onClose={closeForm}>
          <form onSubmit={submitPreparation} className="space-y-4">
            <fieldset disabled={saving} className="space-y-3">
              <div className="grid gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 sm:grid-cols-2"><label><span className={label}>Planificar por</span><select className={control+" mt-1"} value={inputMode} onChange={e=>setInputMode(e.target.value==="FLOUR"?"FLOUR":"COUNTS")}><option value="COUNTS">Cantidad de bolas</option><option value="FLOUR">Cantidad de harina</option></select></label>{inputMode==="FLOUR"&&<label><span className={label}>Harina disponible (G)</span><input className={control+" mt-1"} required type="number" min="0.001" step="0.001" value={flourGrams} onChange={e=>setFlourGrams(e.target.value)}/></label>}{inputMode==="FLOUR"&&<p className="sm:col-span-2 alento-ui-body text-neutral-700">Rendimiento teórico: {qty(calculation.theoreticalWeightGrams)} G · {calculation.theoreticalWeightGrams>=calculation.totalWeightGrams?"Por distribuir: "+qty(calculation.theoreticalWeightGrams-calculation.totalWeightGrams)+" G":"Supera el rendimiento disponible"}. Confirma el rendimiento aprovechable; las pérdidas se absorben en su costo.</p>}</div>
              <h3 className="alento-ui-status uppercase">Cantidades por tamaño</h3>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{PIZZA_SIZES.map(size=><div key={size.key} className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm"><div className="flex min-h-20 flex-col items-center justify-center gap-1.5 bg-neutral-950 px-2 py-3 text-center text-white"><p className="alento-ui-status uppercase">{size.label}</p><p className="rounded-lg bg-[#ffcc00] px-2 py-1 alento-ui-label font-semibold text-neutral-950">{size.weight} G · {size.diameter} CM</p></div><div className="m-2 grid grid-cols-[36px_minmax(0,1fr)_36px] items-center overflow-hidden rounded-lg border border-neutral-300 sm:m-3"><button type="button" aria-label={"Restar "+size.label} disabled={counts[size.key]===0} className="h-11 bg-neutral-50 text-xl font-semibold hover:bg-neutral-200 disabled:opacity-40" onClick={()=>updateCount(size.key,counts[size.key]-1)}>−</button><input aria-label={"Cantidad "+size.label} type="number" min={0} step={1} className="h-11 min-w-0 border-x border-neutral-200 text-center text-2xl font-bold tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" value={counts[size.key]} onChange={e=>updateCount(size.key,Number(e.target.value))}/><button type="button" aria-label={"Sumar "+size.label} className="h-11 bg-neutral-50 text-xl font-semibold hover:bg-neutral-200" onClick={()=>updateCount(size.key,counts[size.key]+1)}>+</button></div></div>)}</div>
              <div className="grid gap-3 rounded-xl bg-[#ffcc00] p-3 text-neutral-950 sm:grid-cols-2 sm:p-4"><div className="flex items-center gap-3"><Boxes size={30} className="shrink-0" aria-hidden="true"/><div><p className="alento-ui-label uppercase font-semibold">Total bolas</p><p className="text-2xl font-bold tabular-nums">{doughDisplayQuantity(calculation.totalBalls)} UND.</p></div></div><div className="flex items-center gap-3 border-t border-black/20 pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0"><Scale size={30} className="shrink-0" aria-hidden="true"/><div className="min-w-0"><p className="alento-ui-label uppercase font-semibold">Masa planificada</p><p className="break-words text-2xl font-bold tabular-nums">{doughDisplayQuantity(calculation.totalWeightGrams)} G <span className="alento-ui-control font-semibold">· {doughExactQuantity(calculation.totalWeightGrams/1000)} KG</span></p></div></div></div>
              <h3 className="alento-ui-status uppercase">Ingredientes necesarios · cálculo automático</h3><Ingredients ingredients={calculation}/>
            </fieldset>
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 alento-ui-body text-amber-950"><Info size={18} className="shrink-0"/>Guarda el borrador para preparar después. Si ya elaboraste la masa, registra el lote y confirma las cantidades reales antes de descontar inventario.</div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-neutral-100 pt-3"><button type="button" className={button} disabled={saving} onClick={closeForm}>Cancelar</button><button type="submit" value="draft" className={button+" !border-red-300 !text-red-700 hover:!bg-red-50"} disabled={saving||!calculation.valid}>Guardar borrador</button><button type="submit" value="register" className={primary} disabled={saving||!calculation.valid||!recipeReady} title={!recipeReady?"Configura primero la receta de masa":undefined}>{saving?"Guardando…":"Registrar lote"}</button></div>
          </form>
        </InventoryDialog>}
      </>}/>
    </div>
    {viewing&&<InventoryDialog title={prepNumber(viewing.id)} description={"Masa Alentó · "+dateTime(viewing.createdAt)} wide busy={false} error="" onClose={()=>setViewing(null)}><div className="space-y-3"><p className="alento-ui-body text-neutral-600">Planificación original · {viewing.totalBalls} UND. · {qty(viewing.totalWeightGrams)} G</p><div className="grid grid-cols-2 gap-2 md:grid-cols-4">{PIZZA_SIZES.map(s=><div key={s.key} className="rounded-lg bg-neutral-100 p-3"><p className={label}>{s.label}</p><p className="alento-ui-title">{viewing.counts[s.key]} UND.</p></div>)}</div><Ingredients ingredients={viewing.ingredients} formula={viewing.formula}/>{viewing.productionBatchId!==null&&<p className="alento-ui-body text-neutral-600">Para consultar el resultado real y el costo, utiliza VER LOTE en el historial.</p>}</div></InventoryDialog>}
    {posting&&<ProductionLotDialog kind="DOUGH" dough={{id:posting.id,counts:posting.counts,ingredients:posting.ingredients}} onClose={()=>{setPosting(null);void loadPreparations();}} onSaved={id=>{setPosting(null);setNotice("Lote #"+id+" ingresado a inventario.");void loadPreparations();}}/>}
    {removing&&<InventoryDialog title="ELIMINAR BORRADOR" description={prepNumber(removing.id)+" · "+removing.totalBalls+" bolas planificadas"} wide={false} busy={deleting} error={dialogError} onClose={()=>{if(!operation.current){setRemoving(null);setDialogError("");}}}><div className="space-y-3"><p className="alento-ui-body">Esta acción elimina la planificación, no devuelve ni descuenta materias primas. Si ya consumiste ingredientes, registra su consumo o merma por separado.</p><label className="flex items-start gap-2 rounded-xl bg-neutral-50 p-3 alento-ui-body"><input type="checkbox" className="mt-1 accent-yellow-500" disabled={deleting} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>Confirmo que es un borrador sin lote registrado y que no dejaré consumos físicos sin contabilizar.</label><div className="flex justify-end gap-2"><button type="button" className={button} disabled={deleting} onClick={()=>setRemoving(null)}>Cancelar</button><button type="button" className={primary} disabled={!confirmed||deleting} onClick={()=>void deleteDraft()}><Trash2 size={17}/>{deleting?"Eliminando…":"Eliminar borrador"}</button></div></div></InventoryDialog>}
    {notice&&<div className="pointer-events-none fixed inset-x-3 top-3 z-[250] sm:left-auto sm:right-4 sm:w-96"><InventoryToast message={notice} success onClose={dismissNotice}/></div>}
  </main>;
}
