"use client";

import { InventoryDialog } from "@/components/InventoryOverlays";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowUpFromLine, Boxes, CalendarDays, ChevronLeft, ChevronRight, CircleCheck, ClipboardList, ReceiptText, RefreshCcw, ShoppingCart, Coins, Layers3, Pencil, Undo2 } from "lucide-react";
import { TRACE_KINDS, type TraceView } from "@/lib/inventoryTracePolicy";

type Item={id:number;name:string;category:string;unit:string;balance:string;minimum:string};
type DetailItem=Item&{beverageLink:{active:boolean;activatedAt:string}|null};
type Summary={boughtQuantity:string;boughtAmount:string;purchaseCount:number;paidAmount:string;pendingAmount:string;salesOut:string;salesReturned:string;manualOut:string;averageCost:string|null;inventoryValue:string|null;basisId:number|null;lastMovementId:number|null;canSetCost:boolean};
type Movement={voidedAt:string|null;reversalOfId:number|null;canVoid:boolean;voidBlock:string|null;id:number;kind:string;quantity:string;balanceAfter:string;note:string;actorName:string;orderId:number|null;createdAt:string;productionBatchId:number|null;productionCost:string|null;initialUnitCost:string|null;purchase:{id:number;amount:string;quantity:string;invoice:string|null;supplier:string;paidAt:string|null;paymentMethod:string|null;cashExpense:{source:string;occurredAt:string}|null}|null};
type Purchase={movement:{voidedAt:string|null};id:number;quantity:string;amount:string;unitCost:string|null;packages:number|null;supplier:string;condition:string;invoice:string|null;expiresAt:string|null;receivedAt:string;paidAt:string|null;paymentMethod:string|null;cashExpenseId:number|null};
type TraceResult={item:DetailItem;summary:Summary;page:number;take:number;total:number}&({view:"MOVEMENTS";rows:Movement[]}|{view:"PURCHASES";rows:Purchase[]});
type ResponseState={key:string;data?:TraceResult;error?:string};

const money=(n:string|number)=>Number(n).toLocaleString("es-CO",{style:"currency",currency:"COP",minimumFractionDigits:0,maximumFractionDigits:2});
const costMoney=(n:string|number)=>Number(n).toLocaleString("es-CO",{style:"currency",currency:"COP",minimumFractionDigits:0,maximumFractionDigits:Number(n)>=1?2:12});
const qty=(n:string|number)=>Number(n).toLocaleString("es-CO",{maximumFractionDigits:3});
const date=(s:string)=>new Date(s).toLocaleString("es-CO",{timeZone:"America/Bogota",dateStyle:"short",timeStyle:"short"});
const unit=(u:string,n:string|number)=>u==="unidad"?Math.abs(Number(n))===1?"UNIDAD":"UNIDADES":u.toUpperCase();
const quantity=(n:string|number,u:string)=>qty(n)+" "+unit(u,n);
const signed=(n:string,u:string)=>(Number(n)>0?"+":"")+quantity(n,u);
const control="min-h-10 rounded-xl border border-neutral-200 bg-white px-3 py-2 alento-ui-control text-neutral-900";
const action="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 alento-ui-control text-neutral-900 hover:bg-neutral-50 disabled:opacity-50";
const label="mb-1 block alento-ui-label uppercase tracking-wide text-neutral-600";
const cell="border-b border-neutral-100 px-3 py-3 align-top alento-ui-control";
const header="px-3 py-2.5 text-left alento-ui-label uppercase text-neutral-600";
const movementInfo:Record<string,{label:string;tone:string}>={
  PURCHASE:{label:"Compra",tone:"bg-emerald-50 text-emerald-800"},
  OUT:{label:"Salida manual",tone:"bg-red-50 text-red-800"},
  INITIAL:{label:"Saldo inicial",tone:"bg-emerald-50 text-emerald-800"},
  COUNT:{label:"Conteo físico",tone:"bg-amber-50 text-amber-900"},
  SALE:{label:"Venta automática",tone:"bg-amber-50 text-amber-900"},
  SALE_RETURN:{label:"Reintegro",tone:"bg-sky-50 text-sky-800"},
  PRODUCTION_IN:{label:"Ingreso por producción",tone:"bg-emerald-50 text-emerald-800"},
  PRODUCTION_OUT:{label:"Consumo en producción",tone:"bg-orange-50 text-orange-900"},
  MANUAL_REVERSAL:{label:"Anulación",tone:"bg-neutral-100 text-neutral-700"},
  PRODUCTION_REVERSAL:{label:"Reversión de producción",tone:"bg-neutral-100 text-neutral-700"},
};
const views=[{id:"MOVEMENTS",label:"Movimientos",Icon:ClipboardList},{id:"PURCHASES",label:"Compras",Icon:ShoppingCart}] as const;
function bogotaDay(){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bogota",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  return ["year","month","day"].map(type=>parts.find(p=>p.type===type)?.value??"").join("-");
}
function earlier(day:string,days:number){const value=new Date(day+"T12:00:00Z");value.setUTCDate(value.getUTCDate()-days);return value.toISOString().slice(0,10);}
function Metric({title,value,icon,tone,detail}:{title:string;value:string;icon:ReactNode;tone:string;detail?:string}){
  return <div className={"min-w-0 rounded-xl border border-neutral-200 p-3 "+tone}><div className="flex items-center gap-2 text-neutral-700">{icon}<span className="alento-ui-label uppercase">{title}</span></div><p className="mt-2 alento-ui-title break-words tabular-nums text-neutral-950">{value}</p>{detail&&<p className="mt-1 alento-ui-label uppercase text-neutral-600">{detail}</p>}</div>;
}
function Tag({children,tone="bg-neutral-100 text-neutral-700"}:{children:ReactNode;tone?:string}){
  return <span className={"inline-flex rounded-md px-2 py-1 alento-ui-label uppercase "+tone}>{children}</span>;
}
function Table({titles,children}:{titles:string[];children:ReactNode}){
  return <><p className="mb-2 alento-ui-label text-neutral-500 lg:hidden">Desliza horizontalmente para ver todos los datos.</p><div className="overflow-x-auto rounded-xl border border-neutral-200"><table className="w-full min-w-[820px] border-collapse"><thead className="bg-neutral-100"><tr>{titles.map(t=><th key={t} scope="col" className={header}>{t}</th>)}</tr></thead><tbody>{children}</tbody></table></div></>;
}
function MovementRows({rows,u,onVoid}:{rows:Movement[];u:string;onVoid:(m:Movement)=>void}){
  return <Table titles={["Fecha / responsable","Movimiento","Referencia / motivo","Cantidad","Costo / compra","Saldo posterior","Acción"]}>{rows.map(m=>{
    const meta=movementInfo[m.kind]??{label:"Movimiento",tone:"bg-neutral-100 text-neutral-700"};
    return <tr key={m.id} className="hover:bg-neutral-50">
      <td className={cell}><p>{date(m.createdAt)}</p><p className="mt-1 alento-ui-label text-neutral-500">{m.actorName}</p></td>
      <td className={cell}><Tag tone={m.voidedAt?"bg-neutral-200 text-neutral-700":meta.tone}>{m.voidedAt?"Anulado":m.kind==="COUNT"&&m.note==="Conteo inicial para activar descuento automático"?"Conteo de activación":meta.label}</Tag></td>
      <td className={cell}><div className="max-w-sm break-words"><p>{m.kind==="COUNT"&&m.note==="Conteo inicial para activar descuento automático"?"Registro de existencias para activar descuento automático":m.note||"Sin observación"}</p>{m.orderId!=null&&<p className="mt-1 alento-ui-label text-neutral-500">Pedido interno #{m.orderId}</p>}{m.purchase&&<p className="mt-1 alento-ui-label text-neutral-500">Compra #{m.purchase.id}{m.purchase.invoice?" · Factura "+m.purchase.invoice:""}{m.purchase.supplier?" · "+m.purchase.supplier:""}</p>}</div></td>
      <td className={cell}><span className={"alento-ui-status tabular-nums "+(Number(m.quantity)<0?"text-red-700":Number(m.quantity)>0?"text-emerald-700":"text-neutral-700")}>{signed(m.quantity,u)}</span></td>
      <td className={cell}>{m.purchase?money(m.purchase.amount):m.initialUnitCost!=null?costMoney(m.initialUnitCost)+" / "+u:m.productionBatchId!=null?m.productionCost!=null?money(m.productionCost):"COSTO PENDIENTE":"—"}</td>
      <td className={cell}><span className={"inline-block rounded-lg bg-neutral-100 px-2 py-1 alento-ui-status tabular-nums "+(Number(m.balanceAfter)<0?"text-red-700":"text-neutral-900")}>{quantity(m.balanceAfter,u)}</span></td>
      <td className={cell}>{m.canVoid?<button type="button" className={action+" !text-red-700 !border-red-200 uppercase"} onClick={()=>onVoid(m)}><Undo2 size={15}/>Anular</button>:<span title={m.voidBlock??undefined} className="text-neutral-500">{m.voidedAt?"Anulado":m.voidBlock&&["PURCHASE","COUNT","OUT","INITIAL"].includes(m.kind)?"Bloqueado":"—"}</span>}</td>
    </tr>;
  })}</Table>;
}
function PurchaseRows({rows,u}:{rows:Purchase[];u:string}){
  return <Table titles={["Recepción / factura","Proveedor / detalle","Cantidad","Costo unitario","Valor total","Pago"]}>{rows.map(p=><tr key={p.id} className="hover:bg-neutral-50">
    <td className={cell}><p>{date(p.receivedAt)}</p><p className="mt-1 alento-ui-label text-neutral-500">Compra #{p.id}{p.invoice?" · Factura "+p.invoice:" · Sin factura registrada"}</p></td>
    <td className={cell}><p className="break-words">{p.supplier}</p><p className="mt-1 alento-ui-label text-neutral-500">{p.condition}{p.packages!=null?" · "+p.packages+" paquetes":""}{p.expiresAt?" · Vence "+p.expiresAt.slice(0,10).split("-").reverse().join("/"):""}</p></td>
    <td className={cell}>{quantity(p.quantity,u)}</td><td className={cell}>{p.unitCost!=null?costMoney(p.unitCost)+" / "+u.toUpperCase():"—"}</td><td className={cell}><strong className="alento-ui-status tabular-nums">{money(p.amount)}</strong></td>
    <td className={cell}><Tag tone={p.movement.voidedAt?"bg-neutral-200 text-neutral-700":p.paidAt?"bg-emerald-50 text-emerald-800":"bg-amber-50 text-amber-900"}>{p.movement.voidedAt?"Anulada":p.paidAt?"Pagada":"Pendiente"}</Tag>{p.paidAt&&<p className="mt-1 alento-ui-label text-neutral-500">{p.paymentMethod??"Sin especificar"} · {date(p.paidAt)}{p.cashExpenseId!=null?" · Salida #"+p.cashExpenseId:""}</p>}</td>
  </tr>)}</Table>;
}
export function InventoryItemTrace({item,categoryBadge,onCostSaved,onVoided}:{item:Item;categoryBadge:ReactNode;onCostSaved:()=>void;onVoided:()=>void}){
  const [view,setView]=useState<TraceView>("MOVEMENTS");
  const [period,setPeriod]=useState("MONTH");
  const [from,setFrom]=useState(()=>bogotaDay().slice(0,7)+"-01");
  const [to,setTo]=useState(()=>bogotaDay());
  const [kind,setKind]=useState("");
  const [page,setPage]=useState(1);
  const [refresh,setRefresh]=useState(0);
  const [response,setResponse]=useState<ResponseState|null>(null);
  const [costOpen,setCostOpen]=useState(false);
  const [voidTarget,setVoidTarget]=useState<Movement|null>(null);
  const params=new URLSearchParams({view,page:String(page),...(from?{from}:{}),...(to?{to}:{}),...(view==="MOVEMENTS"&&kind?{kind}:{})}).toString();
  const key=item.id+":"+params+":"+refresh;
  const invalid=Boolean(from&&to&&from>to);
  useEffect(()=>{
    if(invalid)return;
    const controller=new AbortController();
    let active=true;
    async function fetchTrace(){
      try{
        const res=await fetch("/api/inventario/"+item.id+"/trace?"+params,{cache:"no-store",signal:controller.signal});
        const json=await res.json();
        if(!res.ok)throw new Error(json.error||"No fue posible consultar la ficha.");
        if(active)setResponse({key,data:json as TraceResult});
      }catch(e){if(active&&!controller.signal.aborted)setResponse({key,error:e instanceof Error?e.message:"No fue posible consultar la ficha."});}
    }
    void fetchTrace();
    return ()=>{active=false;controller.abort();};
  },[item.id,params,key,invalid]);
  const current=response?.key===key?response:undefined;
  const data=invalid?undefined:current?.data;
  const loading=!invalid&&!current;
  const error=invalid?"La fecha inicial no puede superar la final.":current?.error;
  const actual=data?.item??item;
  const summary=data?.summary;
  const u=actual.unit;
  const lastPage=data?Math.max(1,Math.ceil(data.total/data.take)):1;
  function changePeriod(value:string){
    setPeriod(value);setPage(1);
    if(value==="CUSTOM")return;
    const today=bogotaDay();
    if(value==="ALL"){setFrom("");setTo("");return;}
    setTo(today);
    setFrom(value==="TODAY"?today:value==="WEEK"?earlier(today,6):today.slice(0,7)+"-01");
  }
  return <section className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      {categoryBadge}
      {data?.item.beverageLink&&<Tag tone={data.item.beverageLink.active?"bg-emerald-50 text-emerald-800":"bg-amber-50 text-amber-900"}>{data.item.beverageLink.active?<CircleCheck size={14} className="mr-1" aria-hidden="true"/>:null}{data.item.beverageLink.active?"Vinculada al menú":"Vinculación pendiente"}</Tag>}
      {data&&!data.item.beverageLink&&<Tag>{actual.category==="Preparaciones"?"Elaboración interna":"Control manual"}</Tag>}
      <span className="ml-auto alento-ui-label text-neutral-500">Existencia y costo actuales · Compras y salidas según rango</span>
    </div>
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
      <Metric title="Existencia actual" value={quantity(actual.balance,u)} detail={"STOCK MÍNIMO: "+quantity(actual.minimum,u)} icon={<Boxes size={18} aria-hidden="true"/>} tone={Number(actual.balance)<=Number(actual.minimum)?"bg-amber-50":"bg-emerald-50"}/>
      <Metric title="Costo unitario promedio" value={summary?summary.averageCost!=null?costMoney(summary.averageCost):Number(actual.balance)<=0?"Sin existencias":"COSTO PENDIENTE":"—"} detail={"POR "+u.toUpperCase()} icon={<Coins size={18} aria-hidden="true"/>} tone="bg-neutral-50"/>
      <Metric title="Valor del inventario" value={summary?summary.inventoryValue!=null?money(summary.inventoryValue):Number(actual.balance)<0?"Saldo negativo":"COSTO PENDIENTE":"—"} icon={<Layers3 size={18} aria-hidden="true"/>} tone="bg-amber-50"/>
      <Metric title={u==="unidad"?"Unidades compradas":"Cantidad comprada"} value={summary?quantity(summary.boughtQuantity,u):"—"} icon={<ShoppingCart size={18} aria-hidden="true"/>} tone="bg-sky-50"/>
      <Metric title="Valor de compras" value={summary?money(summary.boughtAmount):"—"} icon={<ReceiptText size={18} aria-hidden="true"/>} tone="bg-violet-50"/>
      <Metric title="Salidas por venta" value={summary?quantity(summary.salesOut,u):"—"} icon={<ArrowUpFromLine size={18} aria-hidden="true"/>} tone="bg-red-50"/>
    </div>
    <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-lg bg-neutral-50 p-3 alento-ui-control text-neutral-700">
      <span className="uppercase">Reintegros: <strong>{summary?quantity(summary.salesReturned,u):"—"}</strong></span>
      <span className="uppercase">Salidas manuales: <strong>{summary?quantity(summary.manualOut,u):"—"}</strong></span>
      {summary?.canSetCost&&<button type="button" className="ml-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 py-2 alento-ui-control font-bold uppercase text-red-700 hover:bg-red-50" onClick={()=>setCostOpen(true)}><Pencil size={16} aria-hidden="true"/>Registrar costo inicial</button>}
    </div>
    <nav aria-label="Ficha del insumo" className="flex flex-wrap gap-1 border-b-2 border-[#ffcc00]">
      {views.map(({id,label:caption,Icon})=><button key={id} type="button" aria-pressed={view===id} onClick={()=>{setView(id);setPage(1);}} className={"inline-flex min-h-11 items-center gap-2 rounded-t-xl px-3 py-2 alento-ui-control uppercase "+(view===id?"bg-[#ffcc00] text-neutral-950":"border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")}><Icon size={18} aria-hidden="true"/>{caption}</button>)}
    </nav>
    <div className="flex flex-wrap items-end gap-2">
      <label><span className={label}>Rango de fecha</span><select className={control} value={period} onChange={e=>changePeriod(e.target.value)}><option value="TODAY">Hoy</option><option value="WEEK">Últimos 7 días</option><option value="MONTH">Mes actual</option><option value="ALL">Todo el historial</option><option value="CUSTOM">Personalizado</option></select></label>
      <label><span className={label}>Desde</span><input type="date" className={control+" max-w-full"} value={from} onChange={e=>{setFrom(e.target.value);setPeriod("CUSTOM");setPage(1);}}/></label>
      <label><span className={label}>Hasta</span><input type="date" className={control+" max-w-full"} value={to} onChange={e=>{setTo(e.target.value);setPeriod("CUSTOM");setPage(1);}}/></label>
      {view==="MOVEMENTS"&&<label><span className={label}>Tipo de movimiento</span><select className={control} value={kind} onChange={e=>{setKind(e.target.value);setPage(1);}}><option value="">Todos</option>{TRACE_KINDS.map(k=><option key={k} value={k}>{movementInfo[k].label}</option>)}</select></label>}
      <button type="button" className={action+" ml-auto uppercase"} disabled={loading||invalid} onClick={()=>setRefresh(v=>v+1)}><RefreshCcw size={16} aria-hidden="true"/>Actualizar</button>
    </div>
    {error&&<p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 alento-ui-body text-red-800">{error}</p>}
    {loading&&<div role="status" className="rounded-xl border border-neutral-200 p-8 text-center alento-ui-body text-neutral-600">Consultando trazabilidad…</div>}
    {data&&<>
      {data.view==="PURCHASES"&&summary&&<div className="flex flex-wrap gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 alento-ui-control text-neutral-700"><span>Compras: <strong>{summary.purchaseCount}</strong></span><span>Pagadas: <strong>{money(summary.paidAmount)}</strong></span><span>Por pagar: <strong>{money(summary.pendingAmount)}</strong></span></div>}
      {data.total===0?<div className="flex flex-col items-center rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-8 text-center"><CalendarDays size={28} className="mb-2 text-neutral-400" aria-hidden="true"/><p className="alento-ui-status">Sin registros en este rango</p><p className="mt-1 alento-ui-body text-neutral-500">Puedes ampliar las fechas o cambiar el filtro.</p></div>:data.view==="MOVEMENTS"?<MovementRows rows={data.rows} u={u} onVoid={setVoidTarget}/>:<PurchaseRows rows={data.rows} u={u}/>}
      {data.total>0&&<div className="flex flex-wrap items-center justify-between gap-2"><p className="alento-ui-control text-neutral-600">{data.total} registros · Página {page} de {lastPage}</p><div className="flex gap-2"><button type="button" className={action} disabled={page<=1} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={17} aria-hidden="true"/>Anterior</button><button type="button" className={action} disabled={page>=lastPage} onClick={()=>setPage(p=>p+1)}>Siguiente<ChevronRight size={17} aria-hidden="true"/></button>{page>lastPage&&<button type="button" className={action} onClick={()=>setPage(lastPage)}>Última página</button>}</div></div>}
    </>}

    {voidTarget&&<VoidDialog item={actual} movement={voidTarget} onClose={()=>setVoidTarget(null)} onSaved={()=>{setVoidTarget(null);setRefresh(v=>v+1);onVoided();}}/>}
    {costOpen&&data&&summary&&<CostDialog item={data.item} summary={summary} onClose={()=>setCostOpen(false)} onRefresh={()=>{setCostOpen(false);setRefresh(v=>v+1);}} onSaved={()=>{setCostOpen(false);setRefresh(v=>v+1);onCostSaved();}}/>}
  </section>;
}

function CostDialog({item,summary,onClose,onRefresh,onSaved}:{item:DetailItem;summary:Summary;onClose:()=>void;onRefresh:()=>void;onSaved:()=>void}){
  const saving=useRef(false);
  const [cost,setCost]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [conflict,setConflict]=useState(false);
  const valid=/^\d{1,10}(?:\.\d{1,8})?$/.test(cost)&&Number(cost)>0&&Number(cost)<=9999999999;
  async function submit(e:FormEvent){
    e.preventDefault();if(saving.current||!valid||conflict)return;
    saving.current=true;setBusy(true);setError("");
    try{
      const res=await fetch("/api/inventario/"+item.id+"/trace",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({unitCost:cost,expectedBalance:item.balance,expectedMovementId:summary.lastMovementId,expectedBasisId:summary.basisId})});
      const json=await res.json();
      if(!res.ok){if(res.status===409)setConflict(true);throw new Error(json.error||"No se pudo registrar el costo.");}
      onSaved();
    }catch(e){setError(e instanceof Error?e.message:"No se pudo guardar. Actualiza la ficha antes de reintentar.");}
    finally{saving.current=false;setBusy(false);}
  }
  return <InventoryDialog title="REGISTRAR COSTO INICIAL" description={item.name} wide={false} busy={busy} error={error} onClose={onClose}>
    <form onSubmit={submit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-neutral-50 p-3"><span className={label}>Existencia actual</span><strong className="alento-ui-title">{quantity(item.balance,item.unit)}</strong></div>
      <label className="block"><span className={label}>Costo por {item.unit.toUpperCase()} (COP)</span><input className={control+" w-full"} inputMode="decimal" type="text" required disabled={busy||conflict} value={cost} onChange={e=>setCost(e.target.value.replace(",","."))} placeholder="Ej. 5000"/></label>
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3"><p className={label}>Valor inicial estimado del inventario</p><p className="alento-ui-title text-emerald-800">{valid?money(Number(cost)*Number(item.balance)):"—"}</p></div>
      <p className="alento-ui-body text-neutral-600">Registra el costo real por unidad base de las existencias actuales. No modifica cantidades ni genera una salida de Caja.</p>
      <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} className={action} onClick={onClose}>Cancelar</button>{conflict?<button type="button" className={action} onClick={onRefresh}>Actualizar ficha</button>:<button type="submit" disabled={busy||!valid} className="min-h-10 rounded-xl bg-[var(--brand-red)] px-4 py-2 alento-ui-control font-bold uppercase text-white disabled:opacity-50">{busy?"Guardando…":"Guardar costo"}</button>}</div>
    </form>
  </InventoryDialog>;
}

function VoidDialog({item,movement,onClose,onSaved}:{item:Item;movement:Movement;onClose:()=>void;onSaved:()=>void}){
 const [reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const lock=useRef(false);
 const purchase=movement.purchase;
 const paymentText=purchase?.cashExpense?.source==="INVENTORY_PURCHASE"?"Se corregirá la salida de Caja asociada. No se devuelve dinero físicamente.":purchase?.cashExpense?.source==="MANUAL"?"El gasto histórico se conservará y se liberará su vinculación.":purchase?"La compra dejará de figurar en las obligaciones pendientes.":"No se genera una salida de Caja.";
 async function submit(e:FormEvent){
  e.preventDefault();if(lock.current||reason.trim().length<5)return;
  lock.current=true;setBusy(true);setError("");
  try{const res=await fetch("/api/inventario/"+item.id+"/trace",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"VOID",movementId:movement.id,reason,confirmed:true})});const data=await res.json();if(!res.ok)throw Error(data.error||"No se pudo anular.");onSaved();}
  catch(e){setError(e instanceof Error?e.message:"No se pudo anular. Actualiza la ficha.");}
  finally{lock.current=false;setBusy(false);}
 }
 return <InventoryDialog title="ANULAR MOVIMIENTO" description={item.name+(purchase?" · Compra #"+purchase.id:" · Movimiento #"+movement.id)} wide={false} busy={busy} error={error} onClose={onClose}>
 <form onSubmit={submit} className="space-y-4">
 <p className="rounded-lg bg-emerald-50 p-3 alento-ui-control text-emerald-800">CAJA ABIERTA · MOVIMIENTO DEL DÍA (se valida nuevamente al confirmar)</p>
 <div className="grid grid-cols-2 gap-2 sm:grid-cols-3"><Metric title="Existencia actual" value={quantity(item.balance,item.unit)} icon={<Boxes size={18}/>} tone="bg-amber-50"/><Metric title="Existencia resultante" value={quantity(Number(item.balance)-Number(movement.quantity),item.unit)} icon={<Boxes size={18}/>} tone="bg-neutral-50"/><Metric title={purchase?"Valor de compra":"Cantidad a revertir"} value={purchase?money(purchase.amount):quantity(-Number(movement.quantity),item.unit)} icon={<Coins size={18}/>} tone="bg-amber-50"/></div>
 <label className="block"><span className={label}>Motivo de anulación</span><textarea className={control+" w-full"} rows={3} minLength={5} maxLength={300} required disabled={busy} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Describe el error de registro"/></label>
 <p className="rounded-lg bg-neutral-50 p-3 alento-ui-body text-neutral-700">El movimiento original y su reversión permanecerán en el historial y auditoría. {paymentText}</p>
 <div className="flex flex-wrap justify-end gap-2"><button type="button" className={action} disabled={busy} onClick={onClose}>Cancelar</button><button type="submit" disabled={busy||reason.trim().length<5} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand-red)] px-4 py-2 alento-ui-control font-bold uppercase text-white disabled:opacity-50"><Undo2 size={17}/>{busy?"Anulando…":"Confirmar anulación"}</button></div>
 </form></InventoryDialog>;
}
