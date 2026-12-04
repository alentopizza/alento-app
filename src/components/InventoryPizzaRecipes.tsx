"use client";
import { inventoryQuantity, inventoryMoney } from "@/lib/inventoryPresentation";
import { useCallback,useEffect,useRef,useState } from "react";
import { Pizza,Layers3,Plus,Trash2,Calculator,Save,RefreshCcw,Utensils,ChefHat,CheckCircle2,ChevronRight,Clock3,Pencil,AlertCircle,LockKeyhole,List,CircleDot } from "lucide-react";
import { InventoryItemPicker } from "@/components/InventoryItemPicker";
import { useInventoryPreference } from "@/lib/useInventoryPreference";
import { preferredOption } from "@/lib/inventoryPreferences";
import { InventoryToast } from "@/components/InventoryOverlays";
import { eligibleRecipeItem,eligibleFlavorItem,flavorLineConflict,effectiveCommercialRecipe,commercialPhase,commercialNeedsReview,normalizeCommercialLine,flavorRecipeStatus,CONDITIONS_LABEL,type RecipeLine,type PizzaRecipe,type PizzaRecipeKind } from "@/lib/inventoryPizzaRecipePolicy";

type Item={id:number;name:string;category:string;unit:string;balance:string};
type Size={id:number;name:string;diameterCm:number;weight:number|null;doughId:number|null};
type Target={id:number;name:string;imageUrl?:string|null;description?:string|null;variants?:{id:number;name:string}[]};
type Data={sizes:Size[];sides:Target[];flavors:Target[];modifiers:Target[];crusts:(Target&{prices:{sizeId:number}[]})[];items:Item[];doughIds:number[];recipes:PizzaRecipe[]};
type DraftLine=Omit<RecipeLine,"itemId"|"quantity">&{itemId:string;quantity:string;rowKey:number};
type Estimate={rows:(RecipeLine&{name:string;cost:string|null})[];total:string|null;baseCost?:string|null;flavorCost?:string|null};
const primary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand-red)] px-4 py-2 alento-ui-control font-bold uppercase text-white disabled:opacity-50";
const button="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 alento-ui-control font-semibold uppercase text-neutral-800 hover:bg-neutral-50 disabled:opacity-50";
const field="min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-2 py-2 alento-ui-control text-neutral-900 disabled:bg-neutral-100";
const label="block alento-ui-label uppercase tracking-wide text-neutral-600";
const quantity=inventoryQuantity;
const money=inventoryMoney;
const unit=(u:string)=>u==="unidad"?"UND.":u.toUpperCase();
const sideSize:Size={id:0,name:"Porción",diameterCm:0,weight:null,doughId:null};
const keyFor=(kind:PizzaRecipeKind,size:number,target:number)=>kind+":"+size+":"+target;
async function request<T>(body?:Record<string,unknown>):Promise<T>{
  const res=await fetch("/api/inventario/recetas-pizza",body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"}:{cache:"no-store"});
  const data=await res.json();if(!res.ok)throw new Error(data.error||"No fue posible completar la operación.");return data as T;
}
function RecipeEditor({data,size,kind,target,onSaved,onDirty,onBusy,progress,onRefresh}:{data:Data;size:Size;kind:PizzaRecipeKind;target:Target;onSaved:(message:string)=>Promise<void>;onDirty:(dirty:boolean)=>void;onBusy:(busy:boolean)=>void;progress:string;onRefresh:()=>void}){
  const existing=data.recipes.find(r=>r.key===keyFor(kind,size.id,target.id));
  const base=data.recipes.find(r=>r.key===keyFor("BASE",size.id,0));
  const oldInherited=kind==="FLAVOR"?base?.lines??[]:[];
  const inherited=oldInherited.map(r=>normalizeCommercialLine(r,data.items));
  const baseReview=kind==="FLAVOR"&&commercialNeedsReview(oldInherited,data.items);
  const legacyReview=Boolean(existing&&commercialNeedsReview(existing.lines,data.items));
  const [reviewUnified,setReviewUnified]=useState(false);
  const next=useRef(1000);
  const [rows,setRows]=useState<DraftLine[]>(()=>existing?existing.lines.map((r,i)=>({...normalizeCommercialLine(r,data.items),itemId:String(r.itemId),quantity:String(r.quantity),rowKey:i})):kind==="BASE"&&size.doughId?[{itemId:String(size.doughId),quantity:"1",unit:"unidad",condition:"ALL",mode:"ADD",phase:"PRODUCTION",rowKey:0}]:[]);
  const hasStoredConflict=kind==="FLAVOR"&&Boolean(existing?.lines.some(r=>flavorLineConflict(r,inherited,data.items,data.doughIds)));
  const [confirmed,setConfirmed]=useState(Boolean(existing?.confirmed&&!legacyReview&&!baseReview&&!hasStoredConflict&&(kind!=="FLAVOR"||base?.confirmed)));
  const [estimate,setEstimate]=useState<Estimate|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const lock=useRef(false);
  const [isDirty,setIsDirty]=useState(false);
  const [autoLoading,setAutoLoading]=useState(false);
  const [autoError,setAutoError]=useState("");
  const estimateSequence=useRef(0);
  function invalidate(){estimateSequence.current++;setAutoLoading(false);setAutoError("");setEstimate(null);setConfirmed(false);setError("");onDirty(true);setIsDirty(true);}
  function update(rowKey:number,patch:Partial<DraftLine>){invalidate();setRows(r=>r.map(x=>x.rowKey===rowKey?{...x,...patch}:x));}
  function add(){invalidate();setRows(r=>[...r,{itemId:"",quantity:"",unit:"",condition:"ALL",mode:"ADD",phase:"PRODUCTION",rowKey:next.current++}]);}
  function remove(id:number){invalidate();setRows(r=>r.filter(x=>x.rowKey!==id));}
  async function run(action:"SAVE"|"ESTIMATE"){
    if(lock.current)return;estimateSequence.current++;setAutoLoading(false);setAutoError("");lock.current=true;setBusy(true);onBusy(true);setError("");
    try{
      const lines=rows.map(({itemId,quantity,unit,condition,mode,phase})=>({itemId,quantity,unit,condition,mode,phase}));
      const body={action,kind,sizeId:size.id,targetId:target.id,revision:existing?.revision??0,baseRevision:base?.revision??0,lines,confirmed,reviewUnified};
      if(action==="ESTIMATE")setEstimate(await request<Estimate>(body));
      else{await request(body);onDirty(false);await onSaved(confirmed?"Receta confirmada. Sin descuentos de inventario.":"Borrador guardado correctamente.");}
    }catch(e){setError(e instanceof Error?e.message:"No se pudo completar la operación.");}
    finally{lock.current=false;setBusy(false);onBusy(false);}
  }
  const name=kind==="BASE"?"Base de pizza "+size.name:kind==="SIDE"?"Receta · "+target.name:target.name+" · "+size.name;
  const available=data.items.filter(i=>kind==="FLAVOR"?eligibleFlavorItem(i,inherited,data.doughIds):eligibleRecipeItem(i)&&(kind==="SIDE"||!data.doughIds.includes(i.id)||kind==="BASE"&&i.id===size.doughId));
  const conflicts=kind==="FLAVOR"?rows.filter(r=>r.itemId&&flavorLineConflict({itemId:Number(r.itemId),mode:r.mode},inherited,data.items,data.doughIds)):[];
  const hasConflict=conflicts.length>0;
  // Al montar o recargar una receta guardada, consultar el mismo estimador del servidor.
  // No guardar ni bloquear la navegación por una lectura; descartar respuestas obsoletas.
  useEffect(()=>{
    if(!existing?.confirmed||isDirty||legacyReview||baseReview||hasStoredConflict||(kind==="SIDE"&&target.variants?.length))return;
    const sequence=++estimateSequence.current;
    let active=true;
    setAutoLoading(true);setAutoError("");
    const lines=existing.lines.map(r=>normalizeCommercialLine(r,data.items));
    void request<Estimate>({action:"ESTIMATE",kind,sizeId:size.id,targetId:target.id,revision:existing.revision,baseRevision:base?.revision??0,lines,confirmed:true,reviewUnified:false}).then(value=>{if(active&&sequence===estimateSequence.current)setEstimate(value);}).catch(e=>{if(active&&sequence===estimateSequence.current)setAutoError(e instanceof Error?e.message:"No se pudo actualizar el costo.");}).finally(()=>{if(active&&sequence===estimateSequence.current)setAutoLoading(false);});
    return ()=>{active=false;};
  },[existing,base?.revision,baseReview,legacyReview,hasStoredConflict,isDirty,kind,size.id,target.id,target.variants,data.items]);
  // Vista de herencia; el servidor valida y calcula el costo con datos vigentes.
  const localLines:RecipeLine[]=rows.filter(r=>r.itemId&&r.quantity.trim()!==""&&Number.isFinite(Number(r.quantity))).map(r=>({itemId:Number(r.itemId),quantity:Number(r.quantity),unit:r.unit,condition:r.condition,mode:r.mode,phase:r.phase}));
  let summary:RecipeLine[]=[];
  try{summary=hasConflict?[]:effectiveCommercialRecipe(inherited,localLines,data.items);}catch{/* La validación del servidor mostrará el error al revisar. */}
  return <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
    <section className="min-w-0 space-y-2.5 rounded-xl border border-neutral-200 bg-white p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-3"><span className="rounded-xl bg-amber-100 p-3 text-amber-900">{kind==="CRUST"?<CircleDot size={23}/>:<Pizza size={23}/>}</span><div><h3 className="alento-ui-title uppercase">{name}</h3><p className="alento-ui-body text-neutral-600">{kind==="BASE"?"Insumos comunes de una pizza completa.":kind==="FLAVOR"?"Base heredada + ingredientes propios de la especialidad.":kind==="SIDE"?"Cantidades por porción comercial.":"Consumo adicional por una selección completa."}</p></div></div><div className="flex flex-wrap items-center gap-2"><span className={"rounded-md px-2 py-1 alento-ui-label uppercase "+(existing?.confirmed&&!isDirty&&!legacyReview&&!baseReview&&!hasStoredConflict&&(kind!=="FLAVOR"||base?.confirmed)?"bg-emerald-50 text-emerald-800":"bg-amber-50 text-amber-900")}>{existing?.confirmed&&!isDirty&&!legacyReview&&!baseReview&&!hasStoredConflict&&(kind!=="FLAVOR"||base?.confirmed)?"Confirmada":isDirty?"Sin guardar":legacyReview||baseReview||hasStoredConflict||kind==="FLAVOR"&&existing&&!base?.confirmed?"Por revisar":existing?"Borrador":"Por configurar"}</span><span className="rounded-md bg-neutral-100 px-2 py-1 alento-ui-label text-neutral-700" title="Avance de configuración de esta sección">{progress}</span><span className="alento-ui-label text-neutral-600">Ingredientes {rows.filter(r=>r.itemId).length}</span><button type="button" title="Actualizar recetas" aria-label="Actualizar recetas" className={button+" !px-2"} disabled={busy} onClick={onRefresh}><RefreshCcw size={16}/></button></div></div>
      {legacyReview&&<div className="rounded-lg border border-amber-200 bg-amber-50 p-3 alento-ui-body"><p className="font-semibold">Revisión de receta anterior</p><p>Las cantidades se conservan. Las condiciones anteriores se unificarán para todos los pedidos y la etapa se asignará por categoría.</p><ul className="my-2 space-y-1">{existing?.lines.filter(r=>commercialNeedsReview([r],data.items)).map(r=><li key={r.itemId}>{data.items.find(i=>i.id===r.itemId)?.name??"Referencia #"+r.itemId}: {CONDITIONS_LABEL[r.condition]} · {r.phase==="PACKAGING"?"Empaque":"Producción"}</li>)}</ul><label className="flex items-start gap-2"><input type="checkbox" checked={reviewUnified} disabled={busy} onChange={e=>{setReviewUnified(e.target.checked);setConfirmed(false);setEstimate(null);setIsDirty(true);onDirty(true);}}/>Acepto aplicar estas cantidades a todos los pedidos.</label></div>}
      {kind==="SIDE"&&Boolean(target.variants?.length)&&<p className="rounded-lg bg-amber-50 p-3 alento-ui-body">Este producto tiene variantes activas. Su configuración requiere una receta por variante.</p>}
      {error&&<p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 alento-ui-body text-red-800">{error}</p>}
      {kind==="BASE"&&!size.doughId&&<p className="rounded-lg bg-amber-50 p-3 alento-ui-body text-amber-900">No se encontró una masa de producción vinculada a este tamaño. Revisa su configuración antes de confirmar.</p>}
      {kind==="FLAVOR"&&<>
        <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><span className="rounded-lg bg-amber-100 p-2 text-amber-900"><Layers3 size={20}/></span><div><h4 className="alento-ui-status uppercase">Base heredada · {size.name}</h4><p className="alento-ui-body text-neutral-600">Se configura únicamente en Bases por tamaño.</p></div></div><span className="inline-flex items-center gap-1.5 rounded-lg bg-[#ffcc00] px-2 py-1 alento-ui-label text-neutral-950"><LockKeyhole size={15}/>BASE PROTEGIDA</span></div>
          {(!base?.confirmed||baseReview)&&<p className="alento-ui-body text-amber-900">Confirma primero la base de este tamaño.</p>}
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{inherited.map(r=><div key={r.itemId} className="flex min-w-0 items-center gap-2 rounded-lg border border-neutral-200 bg-white p-2"><Layers3 size={17} className="shrink-0 text-neutral-500" aria-hidden="true"/><div className="min-w-0 flex-1"><p className="break-words alento-ui-control font-semibold">{data.items.find(i=>i.id===r.itemId)?.name??"Referencia #"+r.itemId}</p><p className="alento-ui-status tabular-nums">{quantity(r.quantity)} <span className="alento-ui-label">{unit(r.unit)}</span></p></div></div>)}</div>
        </div>
        <div className="flex items-center gap-2 pt-2"><Utensils size={21} className="text-red-700"/><div><h4 className="alento-ui-status uppercase">Ingredientes del sabor</h4><p className="alento-ui-body text-neutral-600">Solo los ingredientes propios de {target.name}.</p></div></div>
        {hasConflict&&<p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 alento-ui-body text-amber-900">Esta receta contiene referencias anteriores que ahora están protegidas o no corresponden al sabor. Revisa las filas marcadas y retíralas explícitamente antes de guardar. No se eliminará nada hasta confirmar el guardado.</p>}
      </>}
      {kind==="CRUST"&&<div className="flex items-center gap-2 rounded-lg bg-neutral-100 px-3 py-2"><Layers3 size={19} className="text-neutral-600"/><h4 className="alento-ui-status uppercase">Insumos del borde</h4></div>}
      <fieldset disabled={busy} className="space-y-1.5">
        {(kind!=="CRUST"||rows.length>0)&&<div className="hidden grid-cols-[minmax(0,1fr)_120px_76px_40px] gap-2 px-2 lg:grid"><span className={label}>Insumo / referencia</span><span className={label}>Cantidad</span><span className={label}>Unidad</span><span className={label}>Acción</span></div>}
        {rows.map(r=>{
          const selected=data.items.find(i=>String(i.id)===r.itemId);
          const isDough=kind==="BASE"&&Boolean(selected&&selected.id===size.doughId&&Number(r.quantity)===1);
          const conflict=conflicts.some(x=>x.rowKey===r.rowKey);
          return <div key={r.rowKey} className={"grid items-center gap-2 rounded-lg border p-1.5 sm:grid-cols-[minmax(0,1fr)_100px_65px_40px] lg:grid-cols-[minmax(0,1fr)_120px_76px_40px] "+(conflict?"border-amber-300 bg-amber-50":isDough?"border-amber-200 bg-amber-50/60":"border-neutral-200 bg-white")}>
            <div className="min-w-0"><span className={"lg:hidden "+label}>Insumo</span>{conflict||isDough?<div className="flex min-h-11 items-center gap-2 px-2 alento-ui-control font-semibold"><LockKeyhole size={17} className="shrink-0 text-neutral-500"/><span className="break-words">{selected?.name??"Referencia #"+r.itemId}</span></div>:<InventoryItemPicker disabled={busy} items={available.filter(i=>String(i.id)===r.itemId||!rows.some(x=>x.rowKey!==r.rowKey&&Number(x.itemId)===i.id))} value={r.itemId} onChange={id=>{const item=data.items.find(i=>String(i.id)===id);const mass=kind==="BASE"&&Boolean(item&&data.doughIds.includes(item.id));update(r.rowKey,{itemId:id,unit:item?.unit??"",quantity:mass?"1":"",condition:"ALL",phase:item?commercialPhase(item):"PRODUCTION"});}}/>}{conflict&&<p className="mt-1 alento-ui-label text-amber-900">REFERENCIA ANTERIOR · RETIRAR PARA GUARDAR</p>}</div>
            <label><span className={"lg:hidden "+label}>Cantidad</span><input aria-label="Cantidad de insumo" className={field+" text-center font-semibold tabular-nums"} type="number" min={r.unit==="unidad"?"1":"0.001"} max="1000000000" step={r.unit==="unidad"?"1":"0.001"} value={r.quantity} disabled={isDough||conflict} onChange={e=>update(r.rowKey,{quantity:e.target.value})}/></label>
            <div className="flex items-center gap-2 lg:min-h-11 lg:justify-center"><span className={"lg:hidden "+label}>Unidad</span><span className="rounded-md bg-neutral-100 px-2 py-1 alento-ui-control font-semibold">{unit(r.unit)||"—"}</span></div>
            {isDough?<span className="flex justify-center text-neutral-500" title="Masa fija del tamaño"><LockKeyhole size={17}/></span>:<button type="button" aria-label="Retirar insumo de receta" className={button+" !px-2 !text-red-700"} onClick={()=>remove(r.rowKey)}><Trash2 size={17}/></button>}
          </div>;
        })}
        {kind==="CRUST"&&!rows.length?<div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-neutral-300 bg-neutral-50/60 p-5 text-center"><Layers3 size={28} className="text-neutral-500"/><div><p className="alento-ui-status">Sin ingredientes adicionales</p><p className="alento-ui-body text-neutral-600">Agrega un insumo o confirma que no requiere consumo adicional.</p></div><button type="button" className={button} onClick={()=>add()}><Plus size={17}/>Agregar insumo</button></div>:<>
          {!rows.length&&<p className="rounded-lg bg-neutral-50 p-3 alento-ui-body text-neutral-600">Sin ingredientes propios. Agrega los insumos o confirma expresamente que no requiere adicionales.</p>}
          <button type="button" className={button} disabled={rows.length>=100} onClick={()=>add()}><Plus size={17}/>{kind==="FLAVOR"?"Agregar ingrediente":"Agregar insumo"}</button>
        </>}
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5"><label className="flex items-center gap-2 alento-ui-body"><input type="checkbox" className="mt-1 accent-yellow-500" disabled={busy||hasConflict||kind==="FLAVOR"&&(!base?.confirmed||baseReview)||legacyReview&&!reviewUnified} checked={confirmed} onChange={e=>{estimateSequence.current++;setAutoLoading(false);setAutoError("");setConfirmed(e.target.checked);setEstimate(null);onDirty(true);setIsDirty(true);}}/><span>Marcar receta como revisada</span></label>
      <div className="flex flex-wrap justify-end gap-2"><button type="button" className={button} disabled={busy||hasConflict||Boolean(kind==="SIDE"&&target.variants?.length)} onClick={()=>void run("ESTIMATE")}><Calculator size={17}/>{autoLoading?"Consultando costo…":"Actualizar costo"}</button><button type="button" className={primary} disabled={busy||hasConflict||legacyReview&&!reviewUnified||Boolean(kind==="SIDE"&&target.variants?.length)} onClick={()=>void run("SAVE")}><Save size={17}/>{busy?"Procesando…":confirmed?"Guardar receta confirmada":"Guardar borrador"}</button></div></div>
    </section>
    <aside className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4">
      <div className="flex items-center gap-2"><Calculator size={22} className="text-red-700"/><h3 className="alento-ui-title uppercase">Costo estimado</h3></div>
      {kind==="FLAVOR"&&<div className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-neutral-50 px-3"><div className="flex items-center justify-between gap-2 py-3 alento-ui-control"><span>Costo de la base</span><strong>{estimate?.baseCost!=null?money(estimate.baseCost):"—"}</strong></div><div className="flex items-center justify-between gap-2 py-3 alento-ui-control"><span>Costo del sabor</span><strong>{estimate?.flavorCost!=null?money(estimate.flavorCost):"—"}</strong></div></div>}
      <div className="rounded-xl bg-neutral-950 p-3 text-white"><p className="alento-ui-label uppercase text-neutral-300">{kind==="MODIFIER"||kind==="CRUST"?"Costo adicional":kind==="SIDE"?"Costo por porción":kind==="FLAVOR"?"Costo total por pizza":"Costo de una pizza"}</p><p className="mt-1 text-2xl font-bold text-[#ffcc00]">{estimate?.total!=null?money(estimate.total):estimate?"Costo pendiente":autoLoading?"Consultando…":autoError?"No disponible":isDirty?"Actualizar costo":"Por calcular"}</p></div>
      <details open={kind!=="FLAVOR"} className="rounded-xl border border-neutral-200 px-3"><summary className="flex cursor-pointer items-center gap-2 py-3 alento-ui-control font-semibold"><List size={18}/>Detalle de costos</summary><div className="divide-y divide-neutral-100">{(estimate?.rows??summary).map(r=><div key={r.itemId+":"+r.phase} className="flex items-start justify-between gap-2 py-2"><div className="min-w-0"><p className="alento-ui-control font-semibold">{data.items.find(i=>i.id===r.itemId)?.name??"Referencia #"+r.itemId}</p><p className="alento-ui-label text-neutral-600">{quantity(r.quantity)} {unit(r.unit)} · {r.phase==="PACKAGING"?"EMPAQUE":"PRODUCCIÓN"}</p></div><p className="alento-ui-control font-semibold">{("cost" in r)&&typeof r.cost==="string"?money(r.cost):"—"}</p></div>)}</div></details>
      {autoError&&<p role="alert" className="alento-ui-body text-amber-900">{autoError} Usa Actualizar costo para reintentar.</p>}
      <p className="border-t border-neutral-100 pt-3 alento-ui-body text-neutral-600">Costo estimado vigente para todos los pedidos. Usa el promedio o último costo acreditado, independiente del saldo. Se actualiza al abrir o guardar una receta confirmada. Si falta un costo, el total queda pendiente.</p>
    </aside>
  </div>;
}

export function InventoryPizzaRecipes({kind,onChanged,dirty,onDirty,onBusy}:{kind:PizzaRecipeKind;onChanged:()=>void;dirty:boolean;onDirty:(dirty:boolean)=>void;onBusy:(busy:boolean)=>void}){
  const [data,setData]=useState<Data|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const [sizeId,setSizeId]=useInventoryPreference("recipe-size");
  const [targetId,setTargetId]=useInventoryPreference("recipe-target:"+kind);
  const [version,setVersion]=useState(0);
  const [editorBusy,setEditorBusy]=useState(false);
  const dismiss=useCallback(()=>setNotice(""),[]);
  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{setData(await request<Data>());setVersion(v=>v+1);}
    catch(e){setError(e instanceof Error?e.message:"No se pudieron consultar las recetas.");}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{void load();},[load]);
  function navigate(fn:()=>void){if(editorBusy||loading)return;if(dirty&&!window.confirm("Tienes cambios sin guardar. ¿Deseas descartarlos?"))return;onDirty(false);fn();}
  function editorStatus(busy:boolean){setEditorBusy(busy);onBusy(busy);}
  const size=kind==="SIDE"?sideSize:preferredOption(data?.sizes??[],sizeId);
  const targets:Target[]=kind==="BASE"?[{id:0,name:"Base"}]:kind==="FLAVOR"?data?.flavors??[]:kind==="SIDE"?data?.sides??[]:kind==="MODIFIER"?data?.modifiers??[]:(data?.crusts??[]).filter(c=>c.prices.some(p=>p.sizeId===size?.id));
  const target=preferredOption(targets,targetId);
  const progressNames:Record<PizzaRecipeKind,string>={BASE:"Base",FLAVOR:"Especialidades",CRUST:"Bordes",SIDE:"Acompañantes",MODIFIER:"Adicionales"};
  const flavorBase=data?.recipes.find(r=>r.key===keyFor("BASE",size?.id??0,0));
  const reviewed=targets.filter(t=>data&&(kind==="FLAVOR"?flavorRecipeStatus(data.recipes.find(r=>r.key===keyFor("FLAVOR",size?.id??0,t.id)),flavorBase,data.items,data.doughIds)==="CONFIRMED":data.recipes.some(r=>r.key===keyFor(kind,size?.id??0,t.id)&&r.confirmed&&!commercialNeedsReview(r.lines,data.items)))).length;
  const progress=progressNames[kind]+" "+reviewed+"/"+targets.length;
  async function saved(message:string){setNotice(message);await load();onChanged();}
  return <section className="min-w-0 space-y-3">
    {error&&<div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 alento-ui-body text-red-800"><p>{error}</p><button type="button" className={button} disabled={loading||editorBusy} onClick={()=>navigate(()=>void load())}><RefreshCcw size={16}/>Reintentar</button></div>}
    {loading?<p role="status" className="rounded-xl bg-white p-4 alento-ui-body">Consultando catálogo y recetas…</p>:data&&<>
      {kind==="SIDE"?<div className="grid gap-2 sm:grid-cols-2">{data.sides.map(s=>{const recipe=data.recipes.find(r=>r.key===keyFor("SIDE",0,s.id));const ready=Boolean(recipe?.confirmed&&!commercialNeedsReview(recipe.lines,data.items));return <button key={s.id} type="button" aria-pressed={target?.id===s.id} disabled={editorBusy} onClick={()=>{if(target?.id!==s.id)navigate(()=>setTargetId(String(s.id)));}} className={"flex items-center gap-3 rounded-xl border-2 p-4 text-left "+(target?.id===s.id?"border-[#ffcc00] bg-amber-50":"border-neutral-200 bg-white")}><span className="rounded-lg bg-neutral-950 p-3 text-[#ffcc00]"><Utensils size={23}/></span><span className="min-w-0 flex-1"><strong className="block alento-ui-status uppercase">{s.name}</strong><span className="block alento-ui-body text-neutral-600">{s.description||"Porción comercial"}</span></span><span className={"alento-ui-label uppercase "+(ready?"text-emerald-800":"text-amber-800")}>{ready?"Confirmada":recipe?"Por revisar":"Por configurar"}</span></button>;})}</div>:<div className="grid grid-cols-2 gap-2 xl:grid-cols-4">{data.sizes.map(s=>{
        const ready=data.recipes.some(r=>r.key===keyFor("BASE",s.id,0)&&r.confirmed&&!commercialNeedsReview(r.lines,data.items));
        return <button key={s.id} type="button" aria-pressed={size?.id===s.id} disabled={editorBusy} onClick={()=>{if(size?.id!==s.id)navigate(()=>setSizeId(String(s.id)));}} className={"overflow-hidden rounded-xl border-2 bg-white text-left shadow-sm "+(size?.id===s.id?"border-[#ffcc00]":"border-neutral-200")}><div className="flex items-center gap-2 bg-neutral-950 p-3 text-white"><Pizza size={25} className="shrink-0 text-[#ffcc00]"/><div><p className="alento-ui-status uppercase">{s.name}</p><p className="alento-ui-label text-[#ffcc00]">{s.diameterCm} CM{s.weight!=null?" · "+s.weight+" G":""}</p></div></div><div className={"flex items-center gap-1.5 p-2 alento-ui-label uppercase "+(ready?"text-emerald-800":"text-amber-800")}>{ready?<CheckCircle2 size={15}/>:<ChefHat size={15}/>} {ready?"Base confirmada":"Base por configurar"}</div></button>;
      })}</div>}
      {(kind==="FLAVOR"||kind==="CRUST")&&<section aria-label={progressNames[kind]+" del tamaño seleccionado"} className="space-y-2 rounded-xl border border-neutral-200 bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2">{kind==="CRUST"?<CircleDot size={21} className="text-red-700"/>:<Pizza size={21} className="text-red-700"/>}<h3 className="alento-ui-title uppercase">{progressNames[kind]} · {size?.name??"Selecciona tamaño"}</h3></div><span className="rounded-md bg-neutral-100 px-2 py-1 alento-ui-control font-semibold">{reviewed}/{targets.length} configuradas</span></div>
        {!targets.length?<p className="alento-ui-body text-neutral-600">{kind==="CRUST"?"No hay bordes disponibles para este tamaño.":"No hay especialidades activas en el menú."}</p>:<div className={"grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 "+(kind==="CRUST"?"xl:grid-cols-5":"xl:grid-cols-4")}>
          {targets.map(s=>{
            const active=target?.id===s.id;
            const recipe=data.recipes.find(r=>r.key===keyFor(kind,size?.id??0,s.id));
            const status=kind==="FLAVOR"?flavorRecipeStatus(recipe,flavorBase,data.items,data.doughIds):!recipe?"PENDING":commercialNeedsReview(recipe.lines,data.items)?"REVIEW":recipe.confirmed?"CONFIRMED":"DRAFT";
            const style=status==="CONFIRMED"?{label:"Configurada",tone:"bg-emerald-50 text-emerald-800",Icon:CheckCircle2}:status==="DRAFT"?{label:"Borrador",tone:"bg-blue-50 text-blue-800",Icon:Pencil}:status==="REVIEW"?{label:"Por revisar",tone:"bg-amber-50 text-amber-900",Icon:AlertCircle}:{label:"Pendiente",tone:"bg-amber-50 text-amber-900",Icon:Clock3};
            return <button key={s.id} type="button" aria-pressed={active} disabled={editorBusy||!size} onClick={()=>{if(!active)navigate(()=>setTargetId(String(s.id)));}} className={"flex min-h-[68px] min-w-0 items-center gap-2 rounded-xl border-2 p-2 text-left shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-50 "+(active?"border-red-600 bg-red-50":"border-neutral-200 bg-white hover:border-amber-400 hover:bg-amber-50/40")}>
              <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-amber-50 text-amber-900">{kind==="CRUST"?<CircleDot size={25} aria-hidden="true"/>:<Pizza size={25} aria-hidden="true"/>}
                {kind==="FLAVOR"&&s.imageUrl&&(
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.imageUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain" onError={e=>{e.currentTarget.style.display="none";}}/>
                )}
              </span>
              <span className="min-w-0 flex-1"><strong className="block break-words alento-ui-status uppercase leading-tight">{s.name}</strong><span className={"mt-1 inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 alento-ui-label uppercase "+style.tone}><style.Icon size={13} className="shrink-0" aria-hidden="true"/>{style.label}</span></span>
              <ChevronRight size={17} className={"shrink-0 "+(active?"text-red-700":"text-neutral-400")} aria-hidden="true"/>
            </button>;
          })}
        </div>}
      </section>}
      {kind==="MODIFIER"&&<div className="rounded-xl border border-neutral-200 bg-white p-3"><label><span className={label}>Seleccionar adicional</span><select className={field+" mt-1"} value={target?.id??""} disabled={editorBusy} onChange={e=>navigate(()=>setTargetId(e.target.value))}>{!targets.length&&<option value="">No hay opciones disponibles</option>}{targets.map(t=><option key={t.id} value={t.id}>{t.name} · {data.recipes.some(r=>r.key===keyFor(kind,size?.id??0,t.id)&&r.confirmed&&!commercialNeedsReview(r.lines,data.items))?"CONFIRMADA":"PENDIENTE"}</option>)}</select></label></div>}
      {kind==="CRUST"&&targetId&&target&&String(target.id)!==targetId&&<p className="rounded-lg bg-amber-50 px-3 py-2 alento-ui-body text-amber-900">El borde anterior no está disponible en este tamaño. Se muestra {target.name}.</p>}
      {size&&target?<RecipeEditor key={keyFor(kind,size.id,target.id)+":"+version} data={data} size={size} kind={kind} target={target} onSaved={saved} onDirty={onDirty} onBusy={editorStatus} progress={progress} onRefresh={()=>navigate(()=>void load())}/>:<div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white p-4 alento-ui-body text-neutral-600"><p>No hay tamaños o productos activos para configurar.</p><button type="button" className={button} disabled={editorBusy} onClick={()=>navigate(()=>void load())}><RefreshCcw size={16}/>Actualizar</button></div>}
    </>}
    {notice&&<div className="pointer-events-none fixed inset-x-3 top-3 z-[250] sm:left-auto sm:right-4 sm:w-96"><InventoryToast message={notice} success onClose={dismiss}/></div>}
  </section>;
}
