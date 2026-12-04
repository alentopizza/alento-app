"use client";

import { inventoryQuantity, inventoryMoney, inventoryUnitCost } from "@/lib/inventoryPresentation";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ChefHat, Droplet, CookingPot, Package, ChevronRight, Plus, Trash2, ClipboardCheck, Layers3, Pizza, Utensils, Circle, RefreshCcw, Settings2 } from "lucide-react";
import { InventoryPizzaRecipes } from "@/components/InventoryPizzaRecipes";
import { useInventoryPreference } from "@/lib/useInventoryPreference";
import { recipeSection,type RecipeSection } from "@/lib/inventoryPreferences";
import { InventoryItemPicker } from "@/components/InventoryItemPicker";
import { compatibleInventoryUnit, inventoryEquivalence } from "@/lib/inventoryPolicy";
import { doughDisplayQuantity, doughExactQuantity } from "@/lib/doughPresentation";
import { InventoryDialog, InventoryToast } from "@/components/InventoryOverlays";
import { INPUT_SLOTS, OUTPUTS, PRODUCTION_NAMES, ADN_FORMULA, SAUCE_BASE_GRAMS, productionInputUnit, type ProductionKind, type RecipeConfig, type DoughSource } from "@/lib/inventoryProductionPolicy";

type Item={id:number;name:string;category:string;unit:string;balance:string;gramsPerLiter:string|null};
type Recipe={kind:ProductionKind;revision:number;config:RecipeConfig};
type PlanRow={itemId:number;name:string;unit:string;quantity:string;balance:string;cost?:string|null};
type Preview={previewHash:string;completeCost:boolean;inputs:PlanRow[];outputs:PlanRow[];totalCost:string|null};
type Batch={id:number;kind:ProductionKind;createdAt:string;actorName:string;doughPreparationId:number|null;reversedAt:string|null;reversalReason:string|null;totalCost?:string|null;snapshot?:{inputs:PlanRow[];outputs:PlanRow[]}};
type WorkspaceData={admin:boolean;items:Item[];recipes:Recipe[];batches:Batch[]};
const control="min-h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 alento-ui-control text-neutral-900 disabled:bg-neutral-100";
const button="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 alento-ui-control font-semibold uppercase text-neutral-800 hover:bg-neutral-50 disabled:opacity-50";
const primary="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[var(--brand-red)] px-4 py-2 alento-ui-control font-bold uppercase text-white hover:brightness-95 disabled:opacity-50";
const label="mb-1 block alento-ui-label uppercase tracking-wide text-neutral-600";
const qty=inventoryQuantity;
const money=inventoryMoney;
const unitMoney=inventoryUnitCost;
const units=(u:string,n:string|number)=>u==="unidad"?Math.abs(Number(n))===1?"UNIDAD":"UNIDADES":u.toUpperCase();
const quantity=(v:string|number,u:string)=>qty(v)+" "+units(u,v);
const date=(v:string)=>new Date(v).toLocaleString("es-CO",{timeZone:"America/Bogota",dateStyle:"short",timeStyle:"short"});
const descriptions={ADN:"Aceite preparado con orégano y ajo en polvo.",SAUCE:"Transformación de pasta de tomate y demás ingredientes.",DOUGH:"Fórmula vigente de Cocina y porciones por tamaño."};
const icons={ADN:Droplet,SAUCE:CookingPot,DOUGH:ChefHat};
const kinds:ProductionKind[]=["ADN","DOUGH","SAUCE"];

async function api<T>(body?:Record<string,unknown>,batchId?:number):Promise<T>{
  const res=await fetch("/api/produccion-inventario"+(batchId===undefined?"":"?batchId="+batchId),body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"}:{cache:"no-store"});
  const data=await res.json();
  if(!res.ok)throw new Error(data.error||"No fue posible realizar la operación.");
  return data as T;
}
function Status({children,ready=false}:{children:ReactNode;ready?:boolean}){
  return <span className={"inline-flex rounded-md border px-2 py-0.5 alento-ui-label uppercase "+(ready?"border-emerald-200 bg-emerald-50 text-emerald-800":"border-amber-200 bg-amber-50 text-amber-900")}>{children}</span>;
}
// Las cantidades base tienen tres decimales; calcular la proyección en milésimas.
function projectedBalance(row:PlanRow,output=false){return (Math.round(Number(row.balance)*1000)+(output?1:-1)*Math.round(Number(row.quantity)*1000))/1000;}
function RowList({rows,costs,output=false,dough=false,project=false}:{rows:PlanRow[];costs:boolean;output?:boolean;dough?:boolean;project?:boolean}){
  return <div className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200">
    {rows.map(r=><div key={r.itemId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
      <div className="min-w-0 flex-1"><p className="alento-ui-control break-words font-semibold">{r.name}</p>{!output&&<p className="alento-ui-label text-neutral-500">DISPONIBLE: {quantity(r.balance,r.unit)}</p>}{project&&<p className={"alento-ui-label "+(projectedBalance(r,output)<0?"text-red-700":"text-neutral-600")}>SALDO FINAL: {quantity(projectedBalance(r,output),r.unit)}</p>}{costs&&<p className="alento-ui-label text-neutral-600">{r.cost!=null?money(r.cost):"COSTO PENDIENTE"}</p>}</div>
      <span className={"rounded-lg px-2 py-1 alento-ui-status tabular-nums "+(output?"bg-emerald-50 text-emerald-800":"bg-neutral-100 text-neutral-900")}>{output?"+":"−"}{dough&&!output&&["g","ml"].includes(r.unit)?doughDisplayQuantity(r.quantity)+" "+r.unit.toUpperCase():quantity(r.quantity,r.unit)}{dough&&!output&&["g","ml"].includes(r.unit)&&doughDisplayQuantity(r.quantity)!==doughExactQuantity(r.quantity)&&<span className="block text-right alento-ui-label font-normal text-neutral-600">Exacto: {doughExactQuantity(r.quantity)} {r.unit.toUpperCase()}</span>}</span>
    </div>)}
  </div>;
}

type DraftRow={key:string;itemId:string;quantity:string;gramsPerLiter:string};
function RecipeDialog({kind,recipe,items,onClose,onSaved}:{kind:ProductionKind;recipe?:Recipe;items:Item[];onClose:()=>void;onSaved:()=>void}){
  const [rows,setRows]=useState<DraftRow[]>(()=>recipe?recipe.config.inputs.map(r=>({key:r.key,itemId:String(r.itemId),quantity:r.quantity==null?"":String(r.quantity),gramsPerLiter:items.find(i=>i.id===r.itemId)?.gramsPerLiter??""})):INPUT_SLOTS[kind].map(s=>({key:s.key,itemId:"",quantity:s.key==="tomato"?String(SAUCE_BASE_GRAMS):"",gramsPerLiter:""})));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const lock=useRef(false);
  function change(index:number,patch:Partial<DraftRow>){setRows(r=>r.map((x,i)=>i===index?{...x,...patch}:x));}
  function add(){const next=Array.from({length:26},(_,i)=>"extra"+(i+1)).find(key=>!rows.some(r=>r.key===key));if(next)setRows(r=>[...r,{key:next,itemId:"",quantity:"",gramsPerLiter:""}]);}
  async function submit(e:FormEvent){
    e.preventDefault();if(lock.current)return;
    lock.current=true;setBusy(true);setError("");
    try{const inputs=rows.map(r=>{const item=items.find(i=>String(i.id)===r.itemId);if(!item)throw new Error("Selecciona todos los insumos.");const slot=INPUT_SLOTS[kind].find(s=>s.key===r.key);if(slot&&productionInputUnit(kind,r.key,item.unit)!==item.unit&&inventoryEquivalence(r.gramsPerLiter)===null)throw new Error("Completa la equivalencia de "+item.name+".");return {...r,expectedUnit:item.unit,expectedEquivalence:item.gramsPerLiter};});await api({action:"CONFIGURE",kind,revision:recipe?.revision??0,inputs});onSaved();}
    catch(e){setError(e instanceof Error?e.message:"No se pudo guardar la receta.");}
    finally{lock.current=false;setBusy(false);}
  }
  return <InventoryDialog title="CONFIGURAR RECETA" description={PRODUCTION_NAMES[kind]} wide busy={busy} error={error} onClose={onClose}>
    <form onSubmit={submit} className="space-y-4">
      <p className="alento-ui-body text-neutral-600">{kind==="SAUCE"?"Define la receta base para 4.000 G de pasta comprada. Registra las cantidades reales de todos los ingredientes; el rendimiento final se pesa en cada lote.":"Selecciona las referencias existentes de inventario. Las cantidades se calculan a partir de la fórmula oficial."}</p>
      <fieldset disabled={busy} className="space-y-2">
        {rows.map((r,i)=>{
          const slot=INPUT_SLOTS[kind].find(s=>s.key===r.key);
          const selected=items.find(x=>String(x.id)===r.itemId);
          const eligible=items.filter(x=>(slot?.unit?(kind==="DOUGH"&&r.key==="adn"?x.unit==="g":compatibleInventoryUnit(slot.unit,x.unit)):["g","ml"].includes(x.unit))&&(kind==="DOUGH"&&r.key==="adn"?x.category==="Preparaciones":["Ingredientes","Suministros"].includes(x.category))&&!rows.some((other,j)=>j!==i&&other.itemId===String(x.id)));
          return <div key={r.key} className="grid items-end gap-2 rounded-xl border border-neutral-200 p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
            <div className="min-w-0"><span className={label}>{slot?.label??"Ingrediente adicional"}{slot?" · "+slot.unit.toUpperCase():""}</span><InventoryItemPicker items={eligible} value={r.itemId} disabled={busy} recipeUnit={kind==="DOUGH"&&r.key==="water"?undefined:slot?.unit} onChange={itemId=>change(i,{itemId,gramsPerLiter:items.find(x=>String(x.id)===itemId)?.gramsPerLiter??""})}/></div>
            {kind==="SAUCE"?<label><span className={label}>Cantidad base ({(slot?.unit??selected?.unit??"g").toUpperCase()})</span><input type="number" className={control} min="0.001" max="1000000000" step="0.001" required readOnly={r.key==="tomato"} value={r.quantity} onChange={e=>change(i,{quantity:e.target.value})}/></label>:<div className="rounded-lg bg-neutral-50 p-2 alento-ui-body text-neutral-600">{kind==="ADN"?qty(ADN_FORMULA[r.key as keyof typeof ADN_FORMULA])+" "+(r.key==="oil"?"ML":"G"):"Según preparación guardada"}</div>}
            {selected&&slot&&productionInputUnit(kind,r.key,selected.unit)!==selected.unit&&<div className="rounded-xl border border-amber-200 bg-amber-50 p-3 sm:col-span-full"><label><span className={label}>EQUIVALENCIA · ¿CUÁNTOS GRAMOS PESA 1 LITRO?</span><input type="number" min="0.001" max="1000000" step="0.001" required className={control} value={r.gramsPerLiter} onChange={e=>change(i,{gramsPerLiter:e.target.value})} placeholder="Peso medido en G"/></label><p className="mt-1 alento-ui-body text-neutral-700">La equivalencia se guarda en el insumo. No se modifican existencias ni compras anteriores.</p></div>}
            {!slot&&<button type="button" className={button} aria-label="Quitar ingrediente" onClick={()=>setRows(x=>x.filter((_,j)=>j!==i))}><Trash2 size={17}/></button>}
          </div>;
        })}
        {kind==="SAUCE"&&<button type="button" className={button} onClick={add} disabled={rows.length>=30}><Plus size={16}/>Agregar insumo</button>}
      </fieldset>
      <div className="rounded-xl border border-teal-200 bg-teal-50 p-3"><p className={label}>REFERENCIAS DE RESULTADO</p><div className="flex flex-wrap gap-2">{OUTPUTS[kind].map(o=><span key={o.key} className="rounded-lg bg-white px-2.5 py-1.5 alento-ui-control">{o.name} · {o.unit.toUpperCase()}</span>)}</div><p className="mt-2 alento-ui-body text-neutral-600">El sistema crea las referencias de Preparaciones que falten, sin registrar compras ni existencias iniciales.</p></div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-neutral-100 pt-3"><button type="button" className={button} disabled={busy} onClick={onClose}>Cancelar</button><button type="submit" className={primary} disabled={busy}>{busy?"Guardando…":"Guardar receta"}</button></div>
    </form>
  </InventoryDialog>;
}

export function ProductionLotDialog({kind,dough,onClose,onSaved}:{kind:ProductionKind;dough?:DoughSource;onClose:()=>void;onSaved:(id:number)=>void}){
  const [scale,setScale]=useState("1");
  const [yieldGrams,setYieldGrams]=useState("");
  const [counts,setCounts]=useState<Record<string,string>>(()=>Object.fromEntries(OUTPUTS.DOUGH.map(o=>[o.key,String(dough?.counts[o.key]??0)])));
  const [preview,setPreview]=useState<Preview|null>(null);
  const [confirmed,setConfirmed]=useState(false);
  const [acceptUnknownCost,setAcceptUnknownCost]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const lock=useRef(false);
  const requestKey=useRef<string|null>(null);
  const submitted=useRef<Record<string,unknown>|null>(null);
  const payload=()=>({kind,...(kind==="DOUGH"?{doughId:dough?.id,counts}:{scale,yieldGrams})});
  function invalidate(){setPreview(null);setConfirmed(false);setAcceptUnknownCost(false);setError("");}
  async function review(e:FormEvent){
    e.preventDefault();if(lock.current||submitted.current)return;
    lock.current=true;setBusy(true);invalidate();
    try{setPreview(await api<Preview>({action:"PREVIEW",...payload()}));}
    catch(e){setError(e instanceof Error?e.message:"No se pudo revisar el lote.");}
    finally{lock.current=false;setBusy(false);}
  }
  async function post(){
    if(lock.current||!preview||!confirmed||(!preview.completeCost&&!acceptUnknownCost))return;
    lock.current=true;setBusy(true);setError("");
    if(!requestKey.current)requestKey.current=crypto.randomUUID();
    const body=submitted.current??{action:"POST",...payload(),requestKey:requestKey.current,previewHash:preview.previewHash,confirmed:true,acceptUnknownCost};
    submitted.current=body;
    try{const result=await api<{id:number}>(body);onSaved(result.id);}
    catch(e){setError((e instanceof Error?e.message:"No se pudo guardar el lote.")+" Si hubo una falla de conexión, reintenta esta misma solicitud o consulta el historial antes de crear otro lote.");}
    finally{lock.current=false;setBusy(false);}
  }
  const costs=Boolean(preview&&(preview.inputs.some(r=>r.cost!==undefined)||preview.outputs.some(r=>r.cost!==undefined)));
  const locked=busy||submitted.current!==null;
  const shortages=preview?.inputs.filter(r=>projectedBalance(r)<0)??[];
  return <InventoryDialog title="REGISTRAR LOTE DE PRODUCCIÓN" description={PRODUCTION_NAMES[kind]+(dough?" · Preparación #"+dough.id:"")} production={kind==="DOUGH"} wide busy={busy} error={error} onClose={onClose}>
    <form onSubmit={review} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><Status>Borrador</Status><p className="alento-ui-label text-neutral-500">CONFIRMA CANTIDADES REALES</p></div>
      {kind==="DOUGH"?<fieldset disabled={locked} className="grid grid-cols-2 gap-2 lg:grid-cols-4">{OUTPUTS.DOUGH.map(o=><label key={o.key} className="overflow-hidden rounded-xl border border-neutral-200 bg-white p-2 shadow-sm"><span className="mb-2 block rounded-lg bg-neutral-950 p-2 alento-ui-label uppercase text-white">{o.name} · <span className="text-[#ffcc00]">{o.weight} G</span></span><input className={control+" text-center font-bold tabular-nums"} type="number" min="0" max={dough?.counts[o.key]??0} step="1" required value={counts[o.key]} onChange={e=>{invalidate();setCounts(c=>({...c,[o.key]:e.target.value}));}}/><p className="mt-1 alento-ui-label text-neutral-500">Planificadas: {dough?.counts[o.key]??0}</p></label>)}</fieldset>:<fieldset disabled={locked} className="grid gap-3 sm:grid-cols-2">
        <label><span className={label}>{kind==="ADN"?"Litros de aceite utilizados":"Cantidad de recetas base (4.000 G de pasta)"}</span><input className={control} type="number" min="0.001" max="1000" step="0.001" required value={scale} onChange={e=>{invalidate();setScale(e.target.value);}}/></label>
        <label><span className={label}>Peso real obtenido (G)</span><input className={control} type="number" min="0.001" max="1000000000" step="0.001" required placeholder="Pesar preparación" value={yieldGrams} onChange={e=>{invalidate();setYieldGrams(e.target.value);}}/></label>
      </fieldset>}
      {shortages.length>0&&<div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950"><p className="alento-ui-status">Existencias insuficientes · puedes continuar</p><p className="alento-ui-body mt-1">Registra únicamente el lote elaborado. Estos insumos quedarán con saldo negativo; concilia las existencias después.</p><div className="mt-2 space-y-1">{shortages.map(r=><div key={r.itemId} className="flex flex-wrap justify-between gap-2 alento-ui-control"><span>{r.name}</span><strong className="text-red-700 tabular-nums">{quantity(projectedBalance(r),r.unit)}</strong></div>)}</div></div>}
      <div className="grid items-start gap-4 md:grid-cols-2">
        <section className="min-w-0 space-y-2"><h3 className="flex items-center gap-2 alento-ui-status uppercase"><Package size={19}/>Insumos a consumir</h3>{kind==="DOUGH"&&<p className="alento-ui-body text-neutral-600">Pesaje aproximado. Al revisar se muestra también el consumo exacto cuando difiere.</p>}
          {preview?<RowList rows={preview.inputs} costs={costs} dough={kind==="DOUGH"} project/>:kind==="ADN"?<div className="divide-y rounded-xl border border-neutral-200">{INPUT_SLOTS.ADN.map(slot=>({name:slot.label,q:ADN_FORMULA[slot.key as keyof typeof ADN_FORMULA],u:slot.unit.toUpperCase()})).map(r=><div key={r.name} className="flex justify-between gap-2 p-3 alento-ui-control"><span>{r.name}</span><strong>{qty((Number(scale)||0)*r.q)} {r.u}</strong></div>)}</div>:kind==="DOUGH"&&dough?<div className="divide-y rounded-xl border border-neutral-200">{INPUT_SLOTS.DOUGH.map(r=><div key={r.key} className="flex justify-between gap-2 p-3 alento-ui-control"><span>{r.label}</span><strong title={"Cantidad calculada: "+doughExactQuantity(dough.ingredients[r.key]??0)+" "+r.unit.toUpperCase()}>{doughDisplayQuantity(dough.ingredients[r.key]??0)} {r.unit.toUpperCase()}</strong></div>)}</div>:<p className="rounded-xl bg-neutral-50 p-4 alento-ui-body text-neutral-600">La receta configurada se calculará al revisar el lote.</p>}
        </section>
        <section className="min-w-0 space-y-2"><h3 className="flex items-center gap-2 alento-ui-status uppercase"><ClipboardCheck size={19}/>Resultado de producción</h3>
          {preview?<RowList rows={preview.outputs} costs={costs} output project/>:<div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 alento-ui-body">{kind==="DOUGH"?"Se ingresarán las porciones aprovechables de cada tamaño.":PRODUCTION_NAMES[kind]+" · "+(yieldGrams?qty(yieldGrams)+" G":"Rendimiento por confirmar")}</div>}
          {preview&&costs&&<div className="rounded-xl border border-amber-200 bg-amber-50 p-3"><p className={label}>Costo del lote</p><p className="alento-ui-title text-amber-950">{preview.totalCost!=null?money(preview.totalCost):"COSTO PENDIENTE"}</p>{preview.outputs.length===1&&preview.totalCost!=null&&<p className="mt-1 alento-ui-control text-neutral-700">Costo estimado por {preview.outputs[0].unit.toUpperCase()}: {unitMoney(Number(preview.totalCost)/Number(preview.outputs[0].quantity))}</p>}</div>}
        </section>
      </div>
      {!preview&&<div className="flex justify-end"><button type="submit" className={primary} disabled={locked}>{busy?"Consultando…":"Revisar lote"}</button></div>}
      {preview&&<div className="space-y-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
        <label className="flex items-start gap-2 alento-ui-body text-neutral-800"><input type="checkbox" className="mt-1 accent-yellow-500" checked={confirmed} disabled={locked} onChange={e=>setConfirmed(e.target.checked)}/><span>Confirmo que los insumos aún no se descontaron y que el resultado físico de este lote no está registrado en inventario.</span></label>
        {!preview.completeCost&&<label className="flex items-start gap-2 alento-ui-body text-amber-900"><input type="checkbox" className="mt-1 accent-yellow-500" checked={acceptUnknownCost} disabled={locked} onChange={e=>setAcceptUnknownCost(e.target.checked)}/><span>Hay insumos sin costo acreditado o existencias insuficientes. Acepto registrar el lote con valoración pendiente.</span></label>}
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-3"><p className="alento-ui-body text-neutral-600">La producción no genera una salida de Caja.</p><div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={busy} onClick={onClose}>Cancelar</button>{preview&&<button type="button" className={primary} disabled={busy||!confirmed||(!preview.completeCost&&!acceptUnknownCost)} onClick={()=>void post()}>{busy?"Registrando…":"Registrar lote"}</button>}</div></div>
    </form>
  </InventoryDialog>;
}

export function ProductionWorkspace({canConfigure,kitchen=false,direct,onChanged,refreshKey,onNewDough,renderKitchenContent,onRecipeDirty,onRecipeBusy}:{canConfigure:boolean;kitchen?:boolean;direct?:ReactNode;onChanged:()=>void;refreshKey?:string;onNewDough?:()=>void;renderKitchenContent?:(openBatch:(id:number)=>void,recipeReady:boolean)=>ReactNode;onRecipeDirty?:(dirty:boolean)=>void;onRecipeBusy?:(busy:boolean)=>void}){
  const allowed=canConfigure||kitchen;
  // Las acciones dependen del módulo, no solo del rol del usuario.
  const [storedTab,setTab]=useInventoryPreference("recipe-section","PREP");
  const tab=kitchen?"PREP":recipeSection(storedTab);
  const [recipeDirty,setRecipeDirty]=useState(false);
  const [recipeBusy,setRecipeBusy]=useState(false);
  function updateRecipeDirty(value:boolean){setRecipeDirty(value);onRecipeDirty?.(value);}
  function updateRecipeBusy(value:boolean){setRecipeBusy(value);onRecipeBusy?.(value);}
  function changeTab(next:RecipeSection){
    if(next===tab||recipeBusy)return;
    if(recipeDirty&&!window.confirm("Tienes cambios sin guardar. ¿Deseas descartarlos?"))return;
    updateRecipeDirty(false);
    setTab(next);
  }
  const [data,setData]=useState<WorkspaceData|null>(null);
  const mayConfigure=!kitchen&&canConfigure&&Boolean(data?.admin);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const [config,setConfig]=useState<ProductionKind|null>(null);
  const [lot,setLot]=useState<ProductionKind|null>(null);
  const [detail,setDetail]=useState<Batch|null>(null);
  const [detailRequest,setDetailRequest]=useState<number|null>(null);
  const [detailError,setDetailError]=useState("");
  const detailLock=useRef(false);
  const [reversing,setReversing]=useState(false);
  const [reverseReason,setReverseReason]=useState("");
  const [reverseConfirmed,setReverseConfirmed]=useState(false);
  const [reverseError,setReverseError]=useState("");
  const reverseLock=useRef(false);
  const [notice,setNotice]=useState("");
  const dismissNotice=useCallback(()=>setNotice(""),[]);
  const load=useCallback(async()=>{
    if(!allowed)return;
    setLoading(true);setError("");
    try{setData(await api<WorkspaceData>());}
    catch(e){setError(e instanceof Error?e.message:"No se pudo consultar producción.");}
    finally{setLoading(false);}
  },[allowed]);
  useEffect(()=>{void load();},[load,refreshKey]);
  function changed(message:string){setConfig(null);setLot(null);setNotice(message);void load();onChanged();}
  async function openBatch(id:number){
    if(detailLock.current)return;
    setReverseReason("");setReverseConfirmed(false);setReverseError("");setDetailError("");
    detailLock.current=true;setDetailRequest(id);
    try{const result=await api<WorkspaceData>(undefined,id);const found=result.batches[0];if(!found)throw new Error("Lote no encontrado.");setDetail(found);setDetailRequest(null);}
    catch(e){setDetailError(e instanceof Error?e.message:"No se pudo consultar el lote.");}
    finally{detailLock.current=false;}
  }
  async function reverse(){
    if(!mayConfigure||!detail||reverseLock.current||!reverseConfirmed||reverseReason.trim().length<5)return;
    reverseLock.current=true;setReversing(true);setReverseError("");
    try{await api({action:"REVERSE",batchId:detail.id,confirmed:true,reason:reverseReason});setDetail(null);changed("Lote revertido correctamente.");}
    catch(e){setReverseError(e instanceof Error?e.message:"No se pudo revertir el lote.");}
    finally{reverseLock.current=false;setReversing(false);}
  }
  if(!allowed)return direct?<section className="space-y-3">{direct}</section>:null;
  return <section className="min-w-0 space-y-3">
    {!kitchen&&<nav aria-label="Recetas y costos" className="flex flex-wrap gap-2 rounded-xl border border-neutral-200 bg-white p-2">
      {([{id:"PREP",name:"Preparaciones",Icon:ChefHat},{id:"BASE",name:"Bases por tamaño",Icon:Layers3},{id:"FLAVOR",name:"Especialidades",Icon:Pizza},{id:"CRUST",name:"Bordes",Icon:Circle},{id:"SIDE",name:"Acompañantes",Icon:Utensils},{id:"MODIFIER",name:"Adicionales",Icon:Plus},{id:"DIRECT",name:"Bebidas",Icon:Droplet}] as const).map(({id,name,Icon})=><button key={id} type="button" aria-pressed={tab===id} disabled={recipeBusy} onClick={()=>changeTab(id)} className={"inline-flex min-h-10 items-center gap-2 rounded-lg px-3 alento-ui-control font-semibold uppercase disabled:opacity-50 "+(tab===id?"bg-[#ffcc00] text-neutral-950":"border border-neutral-200 text-neutral-700 hover:bg-neutral-50")}><Icon size={18}/>{name}</button>)}
    </nav>}
    {!kitchen&&tab==="DIRECT"?direct:!kitchen&&tab!=="PREP"&&tab!=="DIRECT"?<InventoryPizzaRecipes key={tab} kind={tab} onChanged={onChanged} dirty={recipeDirty} onDirty={updateRecipeDirty} onBusy={updateRecipeBusy}/>:<>
      <section className="rounded-xl border border-neutral-200 bg-white p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-3"><div className="rounded-xl bg-neutral-950 p-2.5 text-[#ffcc00]"><ChefHat size={22}/></div><div><h2 className="alento-ui-title uppercase">{kitchen?"Preparaciones internas":"Preparaciones"}</h2><p className="alento-ui-body text-neutral-600">{kitchen?"Registro de la producción y lotes de preparaciones.":"Administración de recetas y fórmulas de producción."}</p></div></div><button type="button" className={button} disabled={loading} onClick={()=>void load()}><RefreshCcw size={16}/>Actualizar</button></div>
        {error&&<p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 alento-ui-body text-red-800">{error}</p>}
        {loading&&!data?<p role="status" className="p-5 alento-ui-body text-neutral-500">Consultando preparaciones…</p>:<div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">{kinds.filter(k=>!kitchen||k!=="DOUGH"||Boolean(onNewDough)).map(kind=>{
          const recipe=data?.recipes.find(r=>r.kind===kind);
          const Icon=icons[kind];
          return <article key={kind} className="flex min-w-0 flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-3 shadow-sm">
            <div className="flex items-start gap-3"><div className={"rounded-xl p-2.5 "+(kitchen?kind==="DOUGH"?"bg-amber-50 text-amber-800":"bg-red-50 text-red-700":"bg-teal-50 text-teal-800")}><Icon size={24}/></div><div className="min-w-0 flex-1"><h3 className="alento-ui-status uppercase">{PRODUCTION_NAMES[kind]}</h3><p className="mt-1 alento-ui-body text-neutral-600">{descriptions[kind]}</p></div></div>
            <div className="flex flex-wrap gap-1.5"><Status ready={!!recipe}>{recipe?"Receta configurada":"Por configurar"}</Status>{kind==="DOUGH"&&kitchen&&<Status>Fórmula fija</Status>}</div>
            {kitchen&&<p className="alento-ui-body text-neutral-600">{kind==="DOUGH"?"Planifica las bolas, elabora la masa y registra las porciones reales.":kind==="ADN"?"Indica el aceite utilizado y pesa el resultado final antes de registrar.":"Confirma el rendimiento real de la salsa preparada."}</p>}
            <div className="mt-auto">{kitchen?(kind==="DOUGH"&&onNewDough?<button type="button" className={primary+" w-full"} onClick={onNewDough}><Plus size={16}/>Nueva preparación</button>:kind!=="DOUGH"?<button type="button" className={primary+" w-full"} disabled={!recipe||loading} onClick={()=>setLot(kind)}><Plus size={16}/>Registrar lote</button>:null):mayConfigure?<button type="button" className={button+" w-full"} disabled={loading} onClick={()=>setConfig(kind)}><Settings2 size={16}/>Configurar</button>:null}</div>
          </article>;
        })}</div>}
      </section>
      {kitchen&&renderKitchenContent?.(id=>void openBatch(id),Boolean(data?.recipes.some(r=>r.kind==="DOUGH")))}
      <section className="rounded-xl border border-neutral-200 bg-white p-3 sm:p-4"><h2 className="alento-ui-status uppercase">Últimos lotes de producción</h2><p className="mt-1 alento-ui-label text-neutral-500">Hasta 50 registros recientes</p>
        {!data?.batches.length?<p className="mt-3 rounded-lg bg-neutral-50 p-4 alento-ui-body text-neutral-600">No hay lotes contabilizados para mostrar.</p>:<div className={"mt-3 grid gap-2 "+(kitchen?"md:grid-cols-2 xl:grid-cols-3":"grid-cols-1")}>{data.batches.map(b=><button key={b.id} type="button" className="flex min-w-0 items-start justify-between gap-3 rounded-xl border border-neutral-200 p-3 text-left hover:bg-neutral-50" onClick={()=>void openBatch(b.id)}><div className="min-w-0"><p className="alento-ui-status">{PRODUCTION_NAMES[b.kind]} · #{b.id}</p><p className="mt-1 alento-ui-label text-neutral-500">{date(b.createdAt)} · {b.actorName}</p><p className={"mt-1 alento-ui-label uppercase "+(b.reversedAt?"text-neutral-500":"text-emerald-800")}>{b.reversedAt?"Revertido":"En inventario"}</p></div><div className="text-right"><ChevronRight size={17} className="ml-auto text-neutral-400"/>{data.admin&&<p className="mt-1 alento-ui-control font-semibold">{b.totalCost!=null?money(b.totalCost):"COSTO PENDIENTE"}</p>}</div></button>)}</div>}
      </section>
    </>}
    {mayConfigure&&config&&data&&<RecipeDialog kind={config} recipe={data.recipes.find(r=>r.kind===config)} items={data.items} onClose={()=>setConfig(null)} onSaved={()=>changed("Receta guardada correctamente.")}/>}
    {kitchen&&lot&&<ProductionLotDialog kind={lot} onClose={()=>setLot(null)} onSaved={id=>changed("Lote #"+id+" ingresado a inventario.")}/>}
    {detailRequest!==null&&<InventoryDialog title={"LOTE #"+detailRequest} description="Consulta de producción" wide={false} busy={!detailError} error={detailError} onClose={()=>{setDetailRequest(null);setDetailError("");}}><p role="status" className="alento-ui-body text-neutral-600">{detailError?"Cierra esta ventana y vuelve a intentar.":"Consultando lote…"}</p></InventoryDialog>}
    {detail&&<InventoryDialog title={"LOTE #"+detail.id} description={PRODUCTION_NAMES[detail.kind]} wide busy={reversing} error={reverseError} onClose={()=>setDetail(null)}><div className="space-y-3"><p className="alento-ui-body text-neutral-600">{date(detail.createdAt)} · {detail.actorName}</p>{detail.doughPreparationId!=null&&<p className="alento-ui-control">Preparación de masa #{detail.doughPreparationId}</p>}{detail.snapshot&&<div className="grid gap-3 md:grid-cols-2"><section><h3 className="mb-2 alento-ui-status uppercase">Insumos consumidos</h3><RowList rows={detail.snapshot.inputs} costs={Boolean(data?.admin)} dough={detail.kind==="DOUGH"}/></section><section><h3 className="mb-2 alento-ui-status uppercase">Resultado</h3><RowList rows={detail.snapshot.outputs} costs={Boolean(data?.admin)} output/></section></div>}{data?.admin&&<div className="rounded-xl bg-amber-50 p-3"><p className={label}>Costo del lote</p><p className="alento-ui-title">{detail.totalCost!=null?money(detail.totalCost):"COSTO PENDIENTE"}</p></div>}{detail.reversedAt?<p className="rounded-xl bg-neutral-100 p-3 alento-ui-body">REVERTIDO · {date(detail.reversedAt)} · {detail.reversalReason}</p>:mayConfigure&&<section className="space-y-2 rounded-xl border border-neutral-200 p-3"><h3 className="alento-ui-status uppercase">Corregir registro erróneo</h3><p className="alento-ui-body text-neutral-600">Solo si la transformación no ocurrió físicamente. No aplica a mermas o productos ya utilizados. No se permite si hubo movimientos posteriores.</p><label><span className={label}>Motivo de corrección</span><textarea value={reverseReason} disabled={reversing} maxLength={300} onChange={e=>setReverseReason(e.target.value)} className={control}/></label><label className="flex items-start gap-2 alento-ui-body"><input type="checkbox" checked={reverseConfirmed} disabled={reversing} onChange={e=>setReverseConfirmed(e.target.checked)} className="mt-1"/><span>Confirmo que los insumos no fueron transformados físicamente.</span></label><button type="button" className={button} disabled={reversing||!reverseConfirmed||reverseReason.trim().length<5} onClick={()=>void reverse()}>{reversing?"Revirtiendo…":"Revertir lote"}</button></section>}</div></InventoryDialog>}
    {notice&&<div className="pointer-events-none fixed inset-x-3 top-3 z-[250] sm:left-auto sm:right-4 sm:w-96"><InventoryToast message={notice} success onClose={dismissNotice}/></div>}
  </section>;
}
