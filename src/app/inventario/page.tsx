"use client";

import { inventoryQuantity, inventoryMoney, inventoryUnitCost } from "@/lib/inventoryPresentation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Boxes, ClipboardCheck, Package, ReceiptText, ArrowLeftRight, RefreshCcw, Plus, Milk, AlertTriangle, CircleCheck, Search, ArrowDownToLine, ArrowUpFromLine, Utensils, ShoppingCart, Wallet, CalendarDays, UserRound, FileText, ChefHat, Pencil, Zap } from "lucide-react";
import { INVENTORY_CATEGORIES, INVENTORY_PAYMENT_METHODS } from "@/lib/inventoryPolicy";
import { CASH_EXPENSE_CATEGORIES } from "@/lib/cashExpenseCatalog";
import { InventoryBeverageLinks, type Beverage } from "@/components/InventoryBeverageLinks";
import { InventoryMovementForm } from "@/components/InventoryMovementForm";
import { InventoryItemTrace } from "@/components/InventoryItemTrace";
import { InventoryDialog, InventoryToast } from "@/components/InventoryOverlays";
import { InventoryItemEditor } from "@/components/InventoryItemEditor";
import { ProductionWorkspace } from "@/components/InventoryProduction";
import { useInventoryPreference } from "@/lib/useInventoryPreference";
import { stockCategory } from "@/lib/inventoryPreferences";
import type { StockValuation,StockFinancialSummary } from "@/lib/inventoryStockSummary";
import { InventoryCommercialConfig } from "@/components/InventoryCommercialConfig";
import { InventoryFinancialSummary, inventoryCostLabel } from "@/components/InventoryFinancialSummary";

type Item = { id:number; name:string; category:string; unit:string; balance:string; minimum:string; gramsPerLiter?:string|null; canChangeUnit?:boolean; categoryOptions?:string[]; canRename?:boolean; valuation?:StockValuation; autoCommercial?:boolean; automaticDiscount?:boolean; commercialEligible?:boolean };
type Purchase = { movement?:{voidedAt:string|null}; id:number; itemId:number; item:{name:string;unit:string}; quantity:string; amount:string; packages:number|null; supplier:string; condition:string; invoice:string|null; expiresAt:string|null; receivedAt:string; paidAt:string|null; paymentMethod:string|null; cashExpenseId:number|null };
type Movement = {voidedAt?:string|null;id:number; itemId:number; item:{name:string;unit:string}; kind:string; quantity:string; balanceAfter:string; note:string; actorName:string; createdAt:string};
type Expense = {id:number; amount:string; category:string; subcategory:string|null; note:string|null; occurredAt:string};
type InventoryData = { beverages:Beverage[]; items:Item[]; purchases:Purchase[]; movements:Movement[]; legacyExpenses:Expense[]; pendingPurchases:Purchase[]; admin:boolean; cashPaymentAvailable:boolean; pending:number; financialSummary?:StockFinancialSummary|null };
const empty:InventoryData={beverages:[],items:[],purchases:[],movements:[],legacyExpenses:[],pendingPurchases:[],admin:false,cashPaymentAvailable:false,pending:0};
const tabs=[{id:"STOCK",label:"Existencias",Icon:Boxes},{id:"PURCHASE",label:"Compras",Icon:ReceiptText},{id:"COUNT",label:"Conteos y salidas",Icon:ClipboardCheck},{id:"HISTORY",label:"Historial",Icon:ArrowLeftRight},{id:"LINKS",label:"Recetas y costos",Icon:ChefHat}] as const;
type Tab=typeof tabs[number]["id"];
type InventoryModal="CREATE"|"EDIT"|"PURCHASE"|"COUNT"|"COMMERCIAL";
const money=inventoryMoney;
const qty=inventoryQuantity;
const date=(s:string)=>new Date(s).toLocaleString("es-CO",{timeZone:"America/Bogota",dateStyle:"short",timeStyle:"short"});
const field="min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 alento-ui-control";
const panel="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-5";
const primary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand-red)] px-4 py-2 alento-ui-control font-bold text-white disabled:opacity-50";
const label="mb-1 block alento-ui-label text-neutral-600";
const secondary="inline-flex min-h-11 items-center justify-center rounded-xl border border-neutral-200 px-3 alento-ui-control font-bold disabled:opacity-50";
const suggestions=CASH_EXPENSE_CATEGORIES.find(c=>c.name==="Insumos")?.subcategories??[];

function unitName(unit:string,amount:number|string){
  return unit==="unidad" ? Math.abs(Number(amount))===1?"UNIDAD":"UNIDADES" : unit.toUpperCase();
}

// Category colors are independent of stock alerts and do not change stored categories.
const inventoryCategoryTone:Record<string,string>={
  Bebidas:"border-red-200 bg-red-50 text-red-800",
  Ingredientes:"border-orange-200 bg-orange-50 text-orange-900",
  Suministros:"border-neutral-300 bg-neutral-100 text-neutral-800",
  Empaques:"border-violet-200 bg-violet-50 text-violet-800",
  Aseo:"border-sky-200 bg-sky-50 text-sky-800",
  Preparaciones:"border-teal-200 bg-teal-50 text-teal-900",
  "Otros insumos":"border-stone-300 bg-stone-100 text-stone-800",
};
function categoryStyle(category:string){
  return inventoryCategoryTone[category]??"border-neutral-200 bg-neutral-100 text-neutral-700";
}

function InventoryCategoryBadge({category}:{category:string}){
  return <span className={"inline-flex max-w-full rounded-md border px-2 py-0.5 alento-ui-label uppercase tracking-wide "+categoryStyle(category)}>{category}</span>;
}

function InventoryStockCard({item,busy,canProduce,onIncome,onOutcome,onTrace,onEdit}:{item:Item;busy:boolean;canProduce:boolean;onIncome:()=>void;onOutcome:()=>void;onTrace:()=>void;onEdit?:()=>void}){
  const balance=Number(item.balance);
  const low=balance<=Number(item.minimum);
  const critical=balance<=0;
  const status=balance<0?"Saldo negativo":balance===0?"Agotado":low?"En mínimo":"Disponible";
  const StatusIcon=low?AlertTriangle:CircleCheck;
  const CategoryIcon=item.category==="Bebidas"?Milk:item.category==="Ingredientes"?Utensils:item.category==="Preparaciones"?ChefHat:Package;
  const tone=critical?"bg-red-50 text-red-700":low?"bg-amber-50 text-amber-800":"bg-emerald-50 text-emerald-800";
  const categoryTone=categoryStyle(item.category);
  return <article className={"relative flex min-w-0 flex-col rounded-xl border border-neutral-200 border-l-[3px] bg-white p-3 shadow-sm transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-amber-400 "+(critical?"border-l-red-600":low?"border-l-amber-400":"border-l-emerald-500")}>
    <button type="button" aria-label={"Ver ficha de trazabilidad de "+item.name} title="Ver ficha de trazabilidad" disabled={busy} onClick={onTrace} className="absolute inset-0 z-10 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:cursor-default"/>
    <div className="flex min-w-0 items-start gap-2">
      <div className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border "+categoryTone}><CategoryIcon size={18} aria-hidden="true"/></div>
      <div className="min-w-0 flex-1">
        <h3 className="alento-ui-status break-words text-neutral-950">{item.name}</h3>
        <div className="mt-1 flex flex-wrap items-center gap-1">
          <InventoryCategoryBadge category={item.category}/>
          <span className={"inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 alento-ui-label uppercase "+(item.automaticDiscount?"bg-emerald-50 text-emerald-800":item.autoCommercial?"bg-amber-50 text-amber-900":"bg-neutral-100 text-neutral-600")} title={item.automaticDiscount?"Descuento automático activo":undefined}>{item.automaticDiscount?<><Zap size={12} className="shrink-0" aria-hidden="true"/>Descuento activo</>:item.autoCommercial?"Receta por revisar":"Control manual"}</span>
        </div>
      </div>
      {onEdit&&<button type="button" aria-label={"Editar "+item.name} title="Editar insumo" disabled={busy} onClick={onEdit} className="relative z-20 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:border-amber-400 hover:bg-amber-50"><Pencil size={17}/></button>}
    </div>
    <div className="mt-2 flex flex-1 flex-col justify-end gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="alento-ui-label uppercase tracking-wide text-neutral-600">Disponible</span>
        <span className={"inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 alento-ui-label uppercase "+tone}><StatusIcon size={12} className="shrink-0" aria-hidden="true"/>{status}</span>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] items-end gap-2">
        <p className="min-w-0 break-words tabular-nums"><strong className={"alento-ui-title "+(critical?"text-red-700":low?"text-amber-800":"text-neutral-950")}>{qty(item.balance)}</strong> <span className="alento-ui-label text-neutral-600">{unitName(item.unit,item.balance)}</span></p>
        <div className="min-w-0 border-l border-neutral-200 pl-2 text-right"><p className="alento-ui-label uppercase text-neutral-600">Stock mínimo</p><p className="alento-ui-control break-words tabular-nums text-neutral-800">{qty(item.minimum)} {unitName(item.unit,item.minimum)}</p></div>
      </div>
      <div className="grid grid-cols-2 gap-2 rounded-lg bg-neutral-50 px-2 py-1.5">
        <div className="min-w-0"><p className="alento-ui-label uppercase text-neutral-600">{item.valuation?.averageCost==null&&item.valuation?.referenceCost!=null?"Último costo / ":"Costo / "}{item.unit==="unidad"?"UND.":item.unit.toUpperCase()}</p><p className="break-words alento-ui-control font-bold tabular-nums">{item.valuation?.averageCost!=null?inventoryUnitCost(item.valuation.averageCost):item.valuation?.referenceCost!=null?inventoryUnitCost(item.valuation.referenceCost):"Sin costo"}</p></div>
        <div className="min-w-0 border-l border-neutral-200 pl-2"><p className="alento-ui-label uppercase text-neutral-600">Valor inventario</p><p className={"break-words alento-ui-control font-bold tabular-nums "+(item.valuation?.inventoryValue!=null?"text-emerald-800":balance<0?"text-red-700":"text-amber-800")}>{item.valuation?.inventoryValue!=null?inventoryCostLabel(item.valuation.inventoryValue):balance<0?"Saldo negativo":balance===0?"Sin existencias":item.valuation?"Costo pendiente":"—"}</p></div>
      </div>
    </div>
    <div className="relative z-20 mt-2 grid grid-cols-2 gap-1.5 border-t border-neutral-100 pt-1.5">
      <button type="button" className="inline-flex min-h-10 min-w-0 items-center justify-center gap-1 rounded-lg bg-[var(--brand-red)] px-1.5 py-1 alento-ui-control font-bold uppercase tracking-wide text-white hover:brightness-95 disabled:opacity-50" disabled={busy||item.category==="Preparaciones"&&!canProduce} title={item.category==="Preparaciones"&&!canProduce?"La producción se registra en Cocina o Administración":undefined} onClick={onIncome}><ArrowDownToLine size={15} className="shrink-0" aria-hidden="true"/>{item.category==="Preparaciones"?"PRODUCCIÓN":"INGRESO"}</button>
      <button type="button" className="inline-flex min-h-10 min-w-0 items-center justify-center gap-1 rounded-lg border border-neutral-300 px-1.5 py-1 text-center alento-ui-control font-bold uppercase tracking-wide text-neutral-900 hover:bg-neutral-50 disabled:opacity-50" disabled={busy} onClick={onOutcome}><ArrowUpFromLine size={15} className="shrink-0" aria-hidden="true"/>SALIDA</button>
    </div>
  </article>;
}

const historyRow="min-w-0 rounded-xl border border-neutral-200 bg-white p-3";
const historyTag="inline-flex max-w-full items-center gap-1 rounded-md border px-2 py-0.5 alento-ui-label uppercase";
const historyLabel="alento-ui-label uppercase text-neutral-500";

function InventoryHistoryPanel({title,subtitle,icon,accent,children}:{title:string;subtitle:string;icon:ReactNode;accent:"red"|"amber";children:ReactNode}){
  return <section className={"min-w-0 self-start rounded-2xl border border-neutral-200 border-t-[3px] bg-white p-3 shadow-sm sm:p-4 "+(accent==="red"?"border-t-red-600":"border-t-amber-400")}>
    <div className="flex items-center gap-3 border-b border-neutral-100 pb-3">
      <div className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-xl "+(accent==="red"?"bg-red-50 text-red-700":"bg-amber-50 text-amber-800")}>{icon}</div>
      <div className="min-w-0"><h2 className="alento-ui-status uppercase text-neutral-950">{title}</h2><p className="mt-1 alento-ui-control text-neutral-500">{subtitle}</p></div>
    </div>
    <div className="mt-3 space-y-2.5">{children}</div>
  </section>;
}

function InventoryHistoryEmpty({loading,icon,title,description}:{loading:boolean;icon:ReactNode;title:string;description:string}){
  return <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-neutral-50 px-3 py-6 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-neutral-400">{icon}</div>
    <p className="alento-ui-status text-neutral-800">{loading?"Consultando registros…":title}</p>
    {!loading&&<p className="mt-1 max-w-xs alento-ui-body text-neutral-600">{description}</p>}
  </div>;
}

function InventoryPurchaseRecord({purchase:p,category,action}:{purchase:Purchase;category:string;action?:ReactNode}){
  return <article className={historyRow}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0 flex-1"><h3 className="alento-ui-status break-words text-neutral-950">{p.item.name}</h3><div className="mt-1"><InventoryCategoryBadge category={category}/></div></div>
      <div className="min-w-0 text-right"><p className={historyLabel}>Valor de compra</p><p className="alento-ui-status break-words tabular-nums text-neutral-950">{money(p.amount)}</p></div>
    </div>
    <div className="mt-3 flex flex-wrap gap-1.5"><span className={historyTag+(p.movement?.voidedAt?" border-neutral-200 bg-neutral-100 text-neutral-700":p.paidAt?" border-emerald-200 bg-emerald-50 text-emerald-800":" border-amber-200 bg-amber-50 text-amber-900")}>{p.movement?.voidedAt?"Anulada":p.paidAt?"Pagada":"Pendiente de pago"}</span></div>
    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-neutral-50 p-2.5">
      <div className="min-w-0"><dt className={historyLabel}>Cantidad recibida</dt><dd className="mt-0.5 alento-ui-control break-words tabular-nums text-neutral-900">{qty(p.quantity)} {unitName(p.item.unit,p.quantity)}</dd></div>
      <div className="min-w-0"><dt className={historyLabel}>Costo por {p.item.unit}</dt><dd className="mt-0.5 alento-ui-control break-words tabular-nums text-neutral-900">{money(Number(p.amount)/Number(p.quantity))}</dd></div>
    </dl>
    <div className="mt-3 space-y-1.5 border-t border-neutral-100 pt-2.5 alento-ui-body text-neutral-600">
      <p className="break-words"><span className={historyLabel}>Proveedor: </span>{p.supplier}</p>
      <p className="flex items-start gap-1.5"><CalendarDays size={15} className="mt-0.5 shrink-0 text-neutral-400" aria-hidden="true"/><span>{date(p.receivedAt)}</span></p>
      <p className="break-words"><span className={historyLabel}>Recepción: </span>{p.condition}</p>
      {p.packages!=null&&<p><span className={historyLabel}>Paquetes: </span>{p.packages}</p>}
      {p.invoice&&<p className="break-words"><span className={historyLabel}>Factura: </span>{p.invoice}</p>}
      {p.expiresAt&&<p><span className={historyLabel}>Vence: </span>{p.expiresAt.slice(0,10).split("-").reverse().join("/")}</p>}
      {p.paidAt&&<p className="break-words"><span className={historyLabel}>Pago: </span>{p.paymentMethod??"Sin especificar"}{p.cashExpenseId!=null?" · Salida #"+p.cashExpenseId:""} · {date(p.paidAt)}</p>}
    </div>
    {action&&<div className="mt-3 border-t border-neutral-100 pt-3">{action}</div>}
  </article>;
}

const movementPresentation:Record<string,{label:string;tone:string}>={
  INITIAL:{label:"Saldo inicial",tone:"border-emerald-200 bg-emerald-50 text-emerald-800"},
  COUNT:{label:"Conteo físico",tone:"border-amber-200 bg-amber-50 text-amber-900"},
  OUT:{label:"Salida manual",tone:"border-neutral-300 bg-neutral-100 text-neutral-800"},
  SALE:{label:"Venta automática",tone:"border-neutral-300 bg-neutral-100 text-neutral-800"},
  SALE_RETURN:{label:"Reintegro de pedido",tone:"border-sky-200 bg-sky-50 text-sky-800"},
  PRODUCTION_IN:{label:"Ingreso por producción",tone:"border-emerald-200 bg-emerald-50 text-emerald-800"},
  PRODUCTION_OUT:{label:"Consumo en producción",tone:"border-orange-200 bg-orange-50 text-orange-900"},
  MANUAL_REVERSAL:{label:"Anulación",tone:"border-neutral-200 bg-neutral-100 text-neutral-700"},
  PRODUCTION_REVERSAL:{label:"Reversión de producción",tone:"border-neutral-200 bg-neutral-100 text-neutral-700"},
  PURCHASE:{label:"Compra",tone:"border-neutral-200 bg-neutral-50 text-neutral-800"},
};

function InventoryMovementRecord({movement:m,category}:{movement:Movement;category:string}){
  const delta=Number(m.quantity);
  const after=Number(m.balanceAfter);
  const movement=movementPresentation[m.kind]??{label:"Movimiento",tone:"border-neutral-200 bg-neutral-50 text-neutral-700"};
  return <article className={historyRow}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0 flex-1"><h3 className="alento-ui-status break-words text-neutral-950">{m.item.name}</h3><div className="mt-2 flex flex-wrap gap-1.5"><InventoryCategoryBadge category={category}/><span className={historyTag+" "+movement.tone}>{m.voidedAt?"Anulado":movement.label}</span></div></div>
      <div className="min-w-0 text-right"><p className={historyLabel}>Movimiento</p><p className={"mt-0.5 alento-ui-status break-words tabular-nums "+(delta<0?"text-red-700":delta>0?"text-emerald-700":"text-neutral-700")}>{delta>0?"+":""}{qty(m.quantity)} {unitName(m.item.unit,Math.abs(delta))}</p></div>
    </div>
    <div className="mt-3 flex flex-wrap items-baseline justify-between gap-1 rounded-lg bg-neutral-50 px-2.5 py-2"><span className={historyLabel}>Saldo después del movimiento</span><span className={"alento-ui-status break-words tabular-nums "+(after<0?"text-red-700":"text-neutral-900")}>{qty(m.balanceAfter)} {unitName(m.item.unit,after)}</span></div>
    <div className="mt-2.5 space-y-1.5 border-t border-neutral-100 pt-2.5 alento-ui-body text-neutral-600">
      {m.note&&<p className="flex items-start gap-2"><FileText size={15} className="mt-0.5 shrink-0 text-neutral-400" aria-hidden="true"/><span className="min-w-0 break-words">{m.note}</span></p>}
      <div className="flex flex-wrap gap-x-3 gap-y-1"><p className="flex min-w-0 items-start gap-1.5"><UserRound size={15} className="mt-0.5 shrink-0 text-neutral-400" aria-hidden="true"/><span className="min-w-0 break-words">{m.actorName}</span></p><p className="flex items-start gap-1.5"><CalendarDays size={15} className="mt-0.5 shrink-0 text-neutral-400" aria-hidden="true"/><span>{date(m.createdAt)}</span></p></div>
    </div>
  </article>;
}

export default function InventoryPage(){
  const [data,setData]=useState<InventoryData>(empty);
  const [tab,setTab]=useState<Tab>("STOCK");
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const dismissNotice=useCallback(()=>setNotice(""),[]);
  const dismissError=useCallback(()=>setError(""),[]);
  const [query,setQuery]=useInventoryPreference("stock-query");
  const [storedCategory,setCategoryFilter]=useInventoryPreference("stock-category");
  const categoryFilter=stockCategory(storedCategory);
  const [recipeDirty,setRecipeDirty]=useState(false),[recipeBusy,setRecipeBusy]=useState(false);
  const [modal,setModal]=useState<InventoryModal|null>(null);
  const [traceItem,setTraceItem]=useState<Item|null>(null);
  const [itemId,setItemId]=useState("");
  const [initialMovement,setInitialMovement]=useState<"COUNT"|"OUT"|undefined>();
  const [method,setMethod]=useState("Efectivo");
  const mutation=useRef(false);
  const request=useRef<{payload:string;key:string}|null>(null);
  const loadSequence=useRef(0);
  const load=useCallback(async()=>{
    const sequence=++loadSequence.current;
    setLoading(true);
    try{
      const r=await fetch("/api/inventario?valuation=1",{cache:"no-store"});
      const d=await r.json();
      if(!r.ok)throw Error(d.error||"No fue posible consultar el inventario.");
      if(sequence===loadSequence.current)setData(d as InventoryData);
      return true;
    }catch(e){
      if(sequence===loadSequence.current){
        setData(previous=>({...previous,financialSummary:null,items:previous.items.map(i=>({...i,valuation:undefined}))}));
        setError(e instanceof Error?e.message:"No fue posible consultar el inventario.");
      }
      return false;
    }
    finally{if(sequence===loadSequence.current)setLoading(false);}
  },[]);
  useEffect(()=>{void load();},[load]);

  const filtered=data.items.filter(i=>(!categoryFilter||i.category===categoryFilter)&&i.name.toLocaleLowerCase("es").includes(query.toLocaleLowerCase("es")));

  function changeTab(next:Tab){
    if(next===tab||recipeBusy)return;
    if(tab==="LINKS"&&recipeDirty&&!window.confirm("Tienes cambios sin guardar. ¿Deseas descartarlos?"))return;
    setRecipeDirty(false);setTab(next);setError("");if(next==="STOCK")void load();
  }
  function openModal(next:InventoryModal,item?:Item,movement?:"COUNT"|"OUT"){
    if(recipeBusy)return;
    if(next==="CREATE"&&tab==="LINKS"&&recipeDirty&&!window.confirm("Si guardas el nuevo insumo, regresarás a Existencias y se descartarán los cambios de la receta. ¿Continuar?"))return;
    setItemId(item?String(item.id):"");setInitialMovement(movement);setError("");setNotice("");setModal(next);
  }
  function closeModal(){if(!mutation.current){setModal(null);setError("");}}
  async function save(payload:Record<string,unknown>,message:string){
    if(mutation.current)return false;
    mutation.current=true;setBusy(true);setError("");setNotice("");
    const signature=JSON.stringify(payload);
    if(request.current?.payload!==signature)request.current={payload:signature,key:crypto.randomUUID()};
    try{
      const r=await fetch("/api/inventario",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...payload,requestKey:request.current.key})});
      const d=await r.json();
      if(!r.ok)throw Error(d.error||"No se pudo guardar.");
      request.current=null;
      setNotice(message);
      await load();
      return true;
    }catch(e){setError(e instanceof Error?e.message:"No se pudo guardar.");return false;}
    finally{mutation.current=false;setBusy(false);}
  }
  const methods=<label className="block"><span className={label}>Medio de pago</span><select className={field} value={method} onChange={e=>setMethod(e.target.value)}>{INVENTORY_PAYMENT_METHODS.map(m=><option key={m}>{m}</option>)}</select></label>;

  const categoriesByItem=new Map(data.items.map(i=>[i.id,i.category]));
  const categoryFor=(id:number)=>categoriesByItem.get(id)??"Sin categoría";
  const pendingPanel=<InventoryHistoryPanel title="Compras por pagar" subtitle="Todas las compras pendientes" icon={<Wallet size={21} aria-hidden="true"/>} accent="red">
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
      <div><p className={historyLabel}>Saldo por pagar</p><p className={"mt-1 alento-ui-title tabular-nums "+(data.pending>0?"text-amber-800":"text-neutral-950")}>{loading?"—":money(data.pending)}</p></div>
      <span className={historyTag+(data.pendingPurchases.length?" border-amber-200 bg-amber-50 text-amber-900":" border-neutral-200 bg-white text-neutral-600")}>{loading?"—":data.pendingPurchases.length} pendientes</span>
    </div>
    {data.pendingPurchases.length>0&&<div className="space-y-2">{methods}{!data.cashPaymentAvailable&&<p className="rounded-lg bg-amber-50 p-2 alento-ui-body text-amber-900">Abre Caja y actualiza para registrar pagos pendientes.</p>}</div>}
    {data.pendingPurchases.map(p=><InventoryPurchaseRecord key={p.id} purchase={p} category={categoryFor(p.itemId)} action={<button type="button" className={primary+" w-full uppercase"} disabled={busy||loading||!data.cashPaymentAvailable} onClick={()=>{if(window.confirm("¿Confirmar el pago completo de esta compra desde Caja?"))void save({action:"PAY",purchaseId:p.id,method},"Pago registrado en Caja.");}}>Registrar pago</button>}/>)}
    {!data.pendingPurchases.length&&<InventoryHistoryEmpty loading={loading} icon={<Wallet size={25} aria-hidden="true"/>} title="Sin compras pendientes" description="Las compras que queden por pagar aparecerán aquí."/>}
  </InventoryHistoryPanel>;

  return <main className="min-h-screen w-full min-w-0 space-y-3 p-3 lg:p-4">
    <header className="rounded-2xl bg-[linear-gradient(110deg,#111,#171717_58%,#641018)] px-4 py-3 text-white">
      <p className="text-xs font-bold uppercase tracking-wider text-[#ffcc00]">Alentó Pizza</p>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-extrabold sm:text-3xl">Inventario y compras</h1><button type="button" onClick={()=>void load()} disabled={loading||busy} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/25 px-3 alento-ui-control disabled:opacity-50"><RefreshCcw size={16}/>Actualizar</button></div>
      <p className="mt-1 alento-ui-body text-white/85">Control de insumos, entradas de mercancía y pagos vinculados a Caja.</p>
    </header>
    <nav aria-label="Secciones de inventario" className="flex flex-wrap items-center gap-1 rounded-xl border border-neutral-200 bg-white p-1.5">
      {tabs.map(({id,label:caption,Icon})=><button key={id} type="button" disabled={busy||recipeBusy} onClick={()=>changeTab(id)} aria-current={tab===id?"page":undefined} className={"alento-ui-control flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 py-1.5 "+(tab===id?"bg-[#ffcc00] text-neutral-950":"text-neutral-700 hover:bg-neutral-100")}><Icon size={18} aria-hidden="true"/>{caption}</button>)}
      {data.admin&&<button type="button" disabled={busy||loading||recipeBusy} className={primary+" ml-auto uppercase tracking-wide shadow-sm hover:brightness-95"} onClick={()=>openModal("CREATE")}><Plus size={18} aria-hidden="true"/>NUEVO INSUMO</button>}
    </nav>
    {!modal&&!traceItem&&!busy&&(notice||error)&&typeof document!=="undefined"&&createPortal(
      <div className="pointer-events-none fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[250] flex flex-col gap-2 sm:left-auto sm:right-4 sm:w-96">
        {notice&&<InventoryToast key={"success:"+notice} message={notice} success onClose={dismissNotice}/>}
        {error&&<InventoryToast key={"error:"+error} message={error} success={false} onClose={dismissError}/>}
      </div>,document.body
    )}
    {tab==="LINKS"&&<ProductionWorkspace canConfigure={data.admin} onRecipeDirty={setRecipeDirty} onRecipeBusy={setRecipeBusy} onChanged={()=>{void load();}} direct={<InventoryBeverageLinks beverages={data.beverages} items={data.items} admin={data.admin} busy={busy||loading} save={save}/>}/> }
    {tab==="STOCK"&&<>
      <section className={panel+" flex flex-wrap items-center justify-between gap-3"}><div><h2 className="alento-ui-title">Descuento automático por ventas</h2><p className="alento-ui-body text-neutral-600">{data.items.filter(i=>i.autoCommercial&&i.commercialEligible).length} referencias comerciales activas · Bases y acompañantes confirmados.</p><p className="alento-ui-body text-neutral-500">Especialidades, bordes y adicionales pendientes. Las ventas continúan con saldo negativo.</p></div>{data.admin&&<button type="button" disabled={busy||loading} className={secondary} onClick={()=>openModal("COMMERCIAL")}>CONFIGURAR</button>}</section>
      <InventoryFinancialSummary summary={data.financialSummary??null} loading={loading} selectedCategory={categoryFilter} onCategory={setCategoryFilter} onRefresh={()=>void load()}/>
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 alento-ui-title"><Package size={20} className="text-[var(--brand-red)]" aria-hidden="true"/>Existencias <span className="alento-ui-label text-neutral-500">({filtered.length})</span></h2>
          <div className="flex w-full flex-wrap gap-2 lg:w-auto">
            <div className="relative min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" aria-hidden="true"/><input aria-label="Buscar insumo" className={field+" !pl-9 lg:w-64"} placeholder="Buscar por nombre" value={query} onChange={e=>setQuery(e.target.value)}/></div>
            <select aria-label="Filtrar categoría" className={field+" sm:w-auto"} value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="">Todas las categorías</option>{INVENTORY_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select>
          </div>
        </div>
        <div className="@container mt-3">
        <div className="grid grid-cols-1 gap-2.5 @min-[540px]:grid-cols-2 @min-[810px]:grid-cols-3 @min-[1120px]:grid-cols-4">
          {filtered.map(i=><InventoryStockCard key={i.id} item={i} busy={busy||loading} canProduce={data.admin} onIncome={()=>i.category==="Preparaciones"?changeTab("LINKS"):openModal("PURCHASE",i)} onOutcome={()=>openModal("COUNT",i,"OUT")} onTrace={()=>{setNotice("");setTraceItem(i);}} onEdit={data.admin?()=>openModal("EDIT",i):undefined}/>)}
          {!loading&&filtered.length===0&&<div className="col-span-full rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-8 text-center"><Boxes className="mx-auto mb-3 text-neutral-400" size={30}/><p className="alento-ui-title">No hay referencias para mostrar</p><p className="mt-1 alento-ui-body text-neutral-500">Crea un insumo o vincula una bebida del menú y registra su conteo inicial.</p><button type="button" onClick={()=>changeTab("LINKS")} className={secondary+" mt-3"}>Ver bebidas del menú</button></div>}
        </div></div>
      </section>
    </>}
    {(tab==="PURCHASE"||tab==="COUNT")&&<section className={panel+" flex flex-wrap items-center justify-between gap-3"}><div><h2 className="alento-ui-title">{tab==="PURCHASE"?"Registrar compra":"Conteos y salidas"}</h2><p className="alento-ui-body text-neutral-500">{tab==="PURCHASE"?"Recibe mercancía y registra el pago.":"Registra retiros o ajusta el saldo con un conteo físico."}</p></div><div className="flex flex-wrap gap-2">{tab==="PURCHASE"?<button type="button" className={primary} disabled={busy||loading} onClick={()=>openModal("PURCHASE")}><Plus size={16}/>Registrar ingreso</button>:<><button type="button" className={primary} disabled={busy||loading} onClick={()=>openModal("COUNT",undefined,"OUT")}>Registrar salida</button>{data.admin&&<button type="button" className={secondary} disabled={busy||loading} onClick={()=>openModal("COUNT",undefined,"COUNT")}>Conteo físico</button>}</>}</div></section>}
    {tab==="PURCHASE"&&pendingPanel}
    {tab==="HISTORY"&&<div className="@container">
      <div className="grid items-start gap-3 @min-[720px]:grid-cols-2 @min-[1200px]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)]">
        <InventoryHistoryPanel title="Últimas compras" subtitle="Hasta 100 registros recientes" icon={<ShoppingCart size={21} aria-hidden="true"/>} accent="red">
          {data.purchases.map(p=><InventoryPurchaseRecord key={p.id} purchase={p} category={categoryFor(p.itemId)}/>)}
          {!data.purchases.length&&<InventoryHistoryEmpty loading={loading} icon={<ShoppingCart size={25} aria-hidden="true"/>} title="Sin compras registradas" description="Las compras que registres aparecerán aquí."/>}
        </InventoryHistoryPanel>
        <InventoryHistoryPanel title="Movimientos físicos" subtitle="Hasta 100 registros recientes" icon={<ArrowLeftRight size={21} aria-hidden="true"/>} accent="amber">
          {data.movements.map(m=><InventoryMovementRecord key={m.id} movement={m} category={categoryFor(m.itemId)}/>)}
          {!data.movements.length&&<InventoryHistoryEmpty loading={loading} icon={<ClipboardCheck size={25} aria-hidden="true"/>} title="Sin movimientos registrados" description="Aquí podrás consultar entradas, salidas y conteos físicos."/>}
        </InventoryHistoryPanel>
        <div className="min-w-0 @min-[720px]:col-span-2 @min-[1200px]:col-span-1">{pendingPanel}</div>
      </div>
    </div>}
    {traceItem&&!modal&&<InventoryDialog key={"trace-"+traceItem.id} title={traceItem.name} description="Ficha de trazabilidad del insumo" wide full busy={false} error="" onClose={()=>setTraceItem(null)}>
      <InventoryItemTrace key={traceItem.id} item={traceItem} categoryBadge={<InventoryCategoryBadge category={traceItem.category}/>} onCostSaved={()=>{setNotice("Costo de inventario registrado correctamente.");void load();}} onVoided={()=>{setNotice("Movimiento anulado correctamente.");void load();}}/>
      {notice&&<div className="pointer-events-none fixed inset-x-3 top-3 z-[250] sm:left-auto sm:right-4 sm:w-96"><InventoryToast key={"trace:"+notice} message={notice} success onClose={dismissNotice}/></div>}
    </InventoryDialog>}
    {modal&&<InventoryDialog key={modal} title={modal==="COMMERCIAL"?"Descuento automático por ventas":modal==="EDIT"?"EDITAR INSUMO":modal==="CREATE"?"NUEVO INSUMO":modal==="PURCHASE"?"Registrar ingreso":"Salida / ajuste"} description={modal==="COMMERCIAL"?"Selecciona las referencias autorizadas de las recetas confirmadas.":modal==="EDIT"?"Corrige los datos de la referencia sin alterar existencias.":modal==="CREATE"?"Crea una referencia de inventario.":modal==="PURCHASE"?"Registra compras, saldos anteriores o ajustes de existencias.":"Registra una salida o compara existencias físicas."} wide={modal==="PURCHASE"||modal==="COUNT"||modal==="COMMERCIAL"} busy={busy} error={error} onClose={closeModal}>
      {modal==="COMMERCIAL"?<InventoryCommercialConfig items={data.items} busy={busy||loading} onSave={async (itemIds,expectedItemIds)=>{if(await save({action:"CONFIGURE_COMMERCIAL",itemIds,expectedItemIds},"Descuento automático actualizado."))setModal(null);}}/>:modal==="CREATE"||modal==="EDIT"?<InventoryItemEditor key={modal+itemId} initialCategory={categoryFilter} suggestions={suggestions} item={modal==="EDIT"?data.items.find(i=>String(i.id)===itemId):undefined} busy={busy} onClose={closeModal} onSave={async values=>{const item=modal==="EDIT"?data.items.find(i=>String(i.id)===itemId):undefined;if(modal==="EDIT"&&!item)return;if(await save(item?{action:"EDIT",itemId:item.id,...values,expectedName:item.name,expectedUnit:item.unit,expectedCategory:item.category,expectedMinimum:item.minimum,expectedEquivalence:item.gramsPerLiter}:{action:"CREATE",...values},item?"Insumo actualizado correctamente.":"Insumo creado correctamente.")){setRecipeDirty(false);setTab("STOCK");setModal(null);}}}/>:<InventoryMovementForm key={modal+"-"+itemId+"-"+(initialMovement??"default")} tab={modal} initialKind={initialMovement} items={data.items} itemId={itemId} onItemChange={setItemId} purchases={data.purchases.filter(p=>!p.movement?.voidedAt)} legacyExpenses={data.legacyExpenses} admin={data.admin} cashPaymentAvailable={data.cashPaymentAvailable} busy={busy||loading} save={save} refresh={load} embedded onSuccess={()=>setModal(null)}/>}
    </InventoryDialog>}
  </main>;
}
