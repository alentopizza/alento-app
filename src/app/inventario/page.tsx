"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Boxes, ClipboardCheck, Package, ReceiptText, ArrowLeftRight, RefreshCcw, Plus, Milk, AlertTriangle, CircleCheck, Search, Info, Layers3, ArrowDownToLine, ArrowUpFromLine, Utensils } from "lucide-react";
import { INVENTORY_CATEGORIES, INVENTORY_UNITS, INVENTORY_PAYMENT_METHODS } from "@/lib/inventoryPolicy";
import { CASH_EXPENSE_CATEGORIES } from "@/lib/cashExpenseCatalog";
import { InventoryBeverageLinks, type Beverage } from "@/components/InventoryBeverageLinks";
import { InventoryMovementForm } from "@/components/InventoryMovementForm";

type Item = { id:number; name:string; category:string; unit:string; balance:string; minimum:string };
type Purchase = { id:number; item:{name:string;unit:string}; quantity:string; amount:string; packages:number|null; supplier:string; condition:string; invoice:string|null; expiresAt:string|null; receivedAt:string; paidAt:string|null; paymentMethod:string|null; cashExpenseId:number|null };
type Movement = {id:number; item:{name:string;unit:string}; kind:string; quantity:string; balanceAfter:string; note:string; actorName:string; createdAt:string};
type Expense = {id:number; amount:string; category:string; subcategory:string|null; note:string|null; occurredAt:string};
type InventoryData = { beverages:Beverage[]; items:Item[]; purchases:Purchase[]; movements:Movement[]; legacyExpenses:Expense[]; pendingPurchases:Purchase[]; admin:boolean; cashPaymentAvailable:boolean; pending:number };
const empty:InventoryData={beverages:[],items:[],purchases:[],movements:[],legacyExpenses:[],pendingPurchases:[],admin:false,cashPaymentAvailable:false,pending:0};
const tabs=[{id:"STOCK",label:"Existencias",Icon:Boxes},{id:"PURCHASE",label:"Compras",Icon:ReceiptText},{id:"COUNT",label:"Conteos y salidas",Icon:ClipboardCheck},{id:"HISTORY",label:"Historial",Icon:ArrowLeftRight},{id:"LINKS",label:"Vinculación de bebidas",Icon:Package}] as const;
type Tab=typeof tabs[number]["id"];
const money=(n:number|string)=>Number(n).toLocaleString("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0});
const qty=(n:number|string)=>Number(n).toLocaleString("es-CO",{maximumFractionDigits:3});
const date=(s:string)=>new Date(s).toLocaleString("es-CO",{timeZone:"America/Bogota",dateStyle:"short",timeStyle:"short"});
const field="min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 alento-ui-control";
const panel="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-5";
const primary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand-red)] px-4 py-2 alento-ui-control font-bold text-white disabled:opacity-50";
const label="mb-1 block alento-ui-label text-neutral-600";
const secondary="inline-flex min-h-11 items-center justify-center rounded-xl border border-neutral-200 px-3 alento-ui-control font-bold disabled:opacity-50";
const suggestions=CASH_EXPENSE_CATEGORIES.find(c=>c.name==="Insumos")?.subcategories??[];

function unitName(unit:string,amount:number|string){
  return unit==="unidad" ? Number(amount)===1?"unidad":"unidades" : unit;
}

function InventoryStockCard({item,busy,onIncome,onOutcome}:{item:Item;busy:boolean;onIncome:()=>void;onOutcome:()=>void}){
  const balance=Number(item.balance);
  const low=balance<=Number(item.minimum);
  const critical=balance<=0;
  const status=balance<0?"Saldo negativo":balance===0?"Agotado":low?"En mínimo":"Disponible";
  const StatusIcon=low?AlertTriangle:CircleCheck;
  const CategoryIcon=item.category==="Bebidas"?Milk:item.category==="Ingredientes"?Utensils:Package;
  return <article className={"flex min-w-0 flex-col overflow-hidden rounded-2xl border border-neutral-200 border-l-4 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5 "+(critical?"border-l-red-600":low?"border-l-amber-400":"border-l-emerald-500")}>
    <div className="flex flex-1 flex-wrap items-start gap-3 sm:items-center sm:gap-4">
      <div className={"flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl sm:h-16 sm:w-16 "+(critical?"bg-red-50 text-red-700":low?"bg-amber-50 text-amber-800":"bg-neutral-100 text-neutral-800")}><CategoryIcon size={28} aria-hidden="true"/></div>
      <div className="min-w-0 flex-1 basis-28 space-y-1">
        <h3 className="alento-ui-title break-words text-neutral-950">{item.name}</h3>
        <p className="alento-ui-body flex items-center gap-1.5 text-neutral-600"><CategoryIcon size={15} aria-hidden="true"/>{item.category}</p>
        <p className="alento-ui-body flex items-center gap-1.5 text-neutral-600"><Layers3 size={15} aria-hidden="true"/>Mínimo: {qty(item.minimum)} {unitName(item.unit,item.minimum)}</p>
      </div>
      <div className="flex w-full min-w-0 flex-col gap-2 border-t border-neutral-100 pt-3 sm:w-auto sm:items-end sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
        <span className={"inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 alento-ui-control "+(critical?"bg-red-50 text-red-700":low?"bg-amber-50 text-amber-800":"bg-emerald-50 text-emerald-800")}><StatusIcon size={15} aria-hidden="true"/>{status}</span>
        <div className="flex flex-wrap items-baseline gap-1.5">
          <span className={"text-3xl font-extrabold leading-none tabular-nums break-all "+(critical?"text-red-700":low?"text-amber-800":"text-neutral-950")}>{qty(item.balance)}</span>
          <span className="alento-ui-body text-neutral-600">{unitName(item.unit,item.balance)}</span>
        </div>
        <span className="alento-ui-control text-neutral-500">Existencia disponible</span>
      </div>
    </div>
    <div className="mt-5 grid grid-cols-1 gap-2.5 border-t border-neutral-200 pt-4 min-[400px]:grid-cols-2">
      <button type="button" className={primary+" min-h-12 w-full whitespace-normal text-center"} disabled={busy} onClick={onIncome}><ArrowDownToLine size={19} className="shrink-0" aria-hidden="true"/>Registrar ingreso</button>
      <button type="button" className={secondary+" min-h-12 w-full gap-2 whitespace-normal border-neutral-400 text-center text-neutral-900 hover:bg-neutral-100"} disabled={busy} onClick={onOutcome}><ArrowUpFromLine size={19} className="shrink-0" aria-hidden="true"/>Registrar salida / ajuste</button>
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
  const [query,setQuery]=useState("");
  const [categoryFilter,setCategoryFilter]=useState("");
  const [creating,setCreating]=useState(false);
  const [itemId,setItemId]=useState("");
  const [initialMovement,setInitialMovement]=useState<"COUNT"|"OUT"|undefined>();
  const [method,setMethod]=useState("Efectivo");
  const mutation=useRef(false);
  const request=useRef<{payload:string;key:string}|null>(null);
  const load=useCallback(async()=>{
    setLoading(true);
    try{
      const r=await fetch("/api/inventario",{cache:"no-store"});
      const d=await r.json();
      if(!r.ok)throw Error(d.error||"No fue posible consultar el inventario.");
      setData(d as InventoryData);
      return true;
    }catch(e){setError(e instanceof Error?e.message:"No fue posible consultar el inventario.");return false;}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{void load();},[load]);

  const filtered=data.items.filter(i=>(!categoryFilter||i.category===categoryFilter)&&i.name.toLocaleLowerCase("es").includes(query.toLocaleLowerCase("es")));
  const low=data.items.filter(i=>Number(i.balance)<=Number(i.minimum)).length;

  function changeTab(next:Tab,movement?:"COUNT"|"OUT"){
    setTab(next);setInitialMovement(movement);setError("");setNotice("");
  }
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
  async function create(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const form=e.currentTarget;const values=Object.fromEntries(new FormData(form));
    if(await save({action:"CREATE",...values},"Referencia creada.")){form.reset();setCreating(false);}
  }
  function pick(item:Item,next:Tab,movement?:"COUNT"|"OUT"){setItemId(String(item.id));changeTab(next,movement);}
  const methods=<label className="block"><span className={label}>Medio de pago</span><select className={field} value={method} onChange={e=>setMethod(e.target.value)}>{INVENTORY_PAYMENT_METHODS.map(m=><option key={m}>{m}</option>)}</select></label>;

  return <main className="min-h-screen w-full min-w-0 space-y-4 p-4 lg:p-5">
    <header className="rounded-2xl bg-[linear-gradient(110deg,#111,#171717_58%,#641018)] px-5 py-4 text-white">
      <p className="text-xs font-bold uppercase tracking-wider text-[#ffcc00]">Alentó Pizza</p>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-extrabold sm:text-3xl">Inventario y compras</h1><button type="button" onClick={()=>void load()} disabled={loading||busy} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/25 px-3 alento-ui-control disabled:opacity-50"><RefreshCcw size={16}/>Actualizar</button></div>
      <p className="mt-1 alento-ui-body text-white/85">Control de insumos, entradas de mercancía y pagos vinculados a Caja.</p>
    </header>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {[
        {name:"Referencias",value:String(data.items.length),Icon:Boxes,accent:"border-l-amber-400",tone:"bg-amber-50 text-amber-800"},
        {name:"Bebidas",value:String(data.items.filter(i=>i.category==="Bebidas").length),Icon:Milk,accent:"border-l-red-500",tone:"bg-red-50 text-red-700"},
        {name:"En mínimo o agotadas",value:String(low),Icon:AlertTriangle,accent:low?"border-l-amber-400":"border-l-neutral-200",tone:low?"bg-amber-50 text-amber-800":"bg-neutral-100 text-neutral-600"},
        {name:"Compras por pagar",value:money(data.pending),Icon:ReceiptText,accent:data.pending>0?"border-l-amber-400":"border-l-neutral-200",tone:data.pending>0?"bg-amber-50 text-amber-800":"bg-neutral-100 text-neutral-600"},
      ].map(({name,value,Icon,accent,tone})=><section key={name} className={"flex min-w-0 flex-col gap-3 border-l-4 sm:flex-row sm:items-center "+panel+" "+accent}><div className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-xl "+tone}><Icon size={24} aria-hidden="true"/></div><div className="min-w-0"><p className="alento-ui-body text-neutral-600">{name}</p><p className="mt-2 alento-ui-metric break-words tabular-nums text-neutral-950">{loading?"—":value}</p></div></section>)}
    </div>
    <nav aria-label="Secciones de inventario" className="flex flex-wrap gap-1.5 rounded-2xl border border-neutral-200 bg-white p-2">
      {tabs.map(({id,label:caption,Icon})=><button key={id} type="button" disabled={busy} onClick={()=>changeTab(id)} aria-current={tab===id?"page":undefined} className={"alento-ui-body flex min-h-12 items-center gap-2 rounded-xl px-3 py-2 font-semibold sm:px-4 "+(tab===id?"bg-[#ffcc00] text-neutral-950":"text-neutral-700 hover:bg-neutral-100")}><Icon size={18} aria-hidden="true"/>{caption}</button>)}
    </nav>
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 alento-ui-body text-neutral-800"><Info size={20} className="mt-0.5 shrink-0 text-amber-800" aria-hidden="true"/><p><strong>Piloto de bebidas:</strong> solo las referencias activadas descuentan ventas POS y web, incluidos combos. No registres otra salida manual por la misma venta. Los demás insumos siguen con control manual.</p></div>
    {error&&<div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 alento-ui-body text-red-800">{error}</div>}
    {notice&&<div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 alento-ui-body text-emerald-800">{notice}</div>}
    {tab==="LINKS"&&<InventoryBeverageLinks beverages={data.beverages} items={data.items} admin={data.admin} busy={busy||loading} save={save}/>}
    {tab==="STOCK"&&<>
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><Package size={26} className="shrink-0 text-[var(--brand-red)]" aria-hidden="true"/><div><h2 className="alento-ui-title">Existencias por referencia</h2><p className="mt-1 alento-ui-body text-neutral-500">Consulta el saldo y registra movimientos de cada insumo.</p></div></div>{data.admin&&<button type="button" disabled={busy} className={primary} onClick={()=>setCreating(!creating)}><Plus size={18}/>Nuevo insumo</button>}</div>
        {creating&&<form onSubmit={create} className="mt-4 grid gap-3 rounded-xl border border-neutral-200 p-3 sm:grid-cols-2">
          <label><span className={label}>Nombre</span><input className={field} name="name" required maxLength={80} list="inventory-names" placeholder="Ej. Coca-Cola 400 ml"/><datalist id="inventory-names">{suggestions.map(s=><option key={s} value={s}/>)}<option value="Portapizzas"/></datalist></label>
          <label><span className={label}>Categoría</span><select className={field} name="category">{INVENTORY_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label>
          <label><span className={label}>Unidad base</span><select className={field} name="unit">{INVENTORY_UNITS.map(u=><option key={u}>{u}</option>)}</select></label>
          <label><span className={label}>Existencia mínima</span><input className={field} type="number" name="minimum" step="0.001" min="0" defaultValue="0" required/></label>
          <p className="alento-ui-body text-neutral-500 sm:col-span-2">Las referencias comienzan en cero. Registra el saldo inicial con un conteo físico, o una compra nueva si corresponde.</p>
          <button className={primary} disabled={busy}>Crear referencia</button>
        </form>}
        <div className="mt-5 grid gap-3 sm:grid-cols-[3fr_2fr]"><div className="relative"><Search size={19} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" aria-hidden="true"/><input aria-label="Buscar insumo" className={field+" !pl-10 min-h-12"} placeholder="Buscar por nombre" value={query} onChange={e=>setQuery(e.target.value)}/></div><select aria-label="Filtrar categoría" className={field+" min-h-12"} value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="">Todas las categorías</option>{INVENTORY_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></div>
        <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filtered.map(i=><InventoryStockCard key={i.id} item={i} busy={busy||loading} onIncome={()=>pick(i,"PURCHASE")} onOutcome={()=>pick(i,"COUNT","OUT")}/>)}
          {!loading&&filtered.length===0&&<div className="col-span-full rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-8 text-center"><Boxes className="mx-auto mb-3 text-neutral-400" size={30}/><p className="alento-ui-title">No hay referencias para mostrar</p><p className="mt-1 alento-ui-body text-neutral-500">Crea un insumo o vincula una bebida del menú y registra su conteo inicial.</p><button type="button" onClick={()=>changeTab("LINKS")} className={secondary+" mt-3"}>Ver bebidas del menú</button></div>}
        </div>
      </section>
    </>}
    {(tab==="PURCHASE"||tab==="COUNT")&&<InventoryMovementForm key={tab+"-"+itemId+"-"+(initialMovement??"default")} tab={tab} initialKind={initialMovement} items={data.items} itemId={itemId} onItemChange={setItemId} purchases={data.purchases} legacyExpenses={data.legacyExpenses} admin={data.admin} cashPaymentAvailable={data.cashPaymentAvailable} busy={busy||loading} save={save} refresh={load}/>}
    {tab==="PURCHASE"&&<section className={panel}><h2 className="alento-ui-title">Compras por pagar</h2>{data.pendingPurchases.length>0&&<><div className="mt-3 max-w-xs">{methods}</div>{!data.cashPaymentAvailable&&<p className="mt-2 alento-ui-body text-amber-800">Abre Caja y actualiza para registrar pagos pendientes.</p>}</>}<div className="mt-3 space-y-2">{data.pendingPurchases.map(p=><div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 p-3"><div><b>{p.item.name} · {money(p.amount)}</b><p className="alento-ui-label text-neutral-500">{p.supplier} · {date(p.receivedAt)}</p></div><button className={primary} disabled={busy||loading||!data.cashPaymentAvailable} onClick={()=>{if(window.confirm("¿Confirmar el pago completo de esta compra desde Caja?"))void save({action:"PAY",purchaseId:p.id,method},"Pago registrado en Caja.");}}>Registrar pago</button></div>)}{!data.pendingPurchases.length&&<p className="alento-ui-body text-neutral-500">Sin compras pendientes.</p>}</div></section>}
    {tab==="HISTORY"&&<div className="grid gap-3 lg:grid-cols-2">
      <section className={panel}><h2 className="alento-ui-title">Últimas compras</h2><p className="alento-ui-label text-neutral-500">Hasta 100 registros recientes</p><div className="mt-3 space-y-2">{data.purchases.map(p=><article key={p.id} className="rounded-xl border border-neutral-200 p-3"><div className="flex justify-between gap-2"><b>{p.item.name}</b><b>{money(p.amount)}</b></div><p className="alento-ui-body text-neutral-600">{qty(p.quantity)} {p.item.unit} · {money(Number(p.amount)/Number(p.quantity))} por {p.item.unit}</p><p className="alento-ui-label text-neutral-500">{p.supplier} · {date(p.receivedAt)} · {p.condition}</p><p className="alento-ui-label text-neutral-500">{p.packages? p.packages+" paquetes · ":""}{p.invoice?"Factura "+p.invoice+" · ":""}{p.expiresAt?"Vence "+p.expiresAt.slice(0,10):""}</p><p className={"mt-1 alento-ui-control "+(p.paidAt?"text-emerald-700":"text-amber-700")}>{p.paidAt?"Pagada · "+p.paymentMethod+" · Salida #"+p.cashExpenseId:"Pendiente de pago"}</p></article>)}{!data.purchases.length&&<p className="alento-ui-body text-neutral-500">Sin compras registradas.</p>}</div></section>
      <section className={panel}><h2 className="alento-ui-title">Movimientos físicos</h2><p className="alento-ui-label text-neutral-500">Hasta 100 registros recientes</p><div className="mt-3 space-y-2">{data.movements.map(m=><article key={m.id} className="rounded-xl border border-neutral-200 p-3"><div className="flex justify-between gap-2"><b>{m.item.name}</b><b className={Number(m.quantity)<0?"text-red-700":"text-neutral-900"}>{Number(m.quantity)>0?"+":""}{qty(m.quantity)} {m.item.unit}</b></div><p className="alento-ui-body">{m.kind==="COUNT"?"Conteo físico":m.kind==="OUT"?"Salida manual":m.kind==="SALE"?"Venta automática":m.kind==="SALE_RETURN"?"Reintegro de pedido":"Compra"} · Saldo {qty(m.balanceAfter)}</p><p className="alento-ui-label text-neutral-500">{m.note} · {m.actorName} · {date(m.createdAt)}</p></article>)}{!data.movements.length&&<p className="alento-ui-body text-neutral-500">Sin movimientos registrados.</p>}</div></section>
    </div>}
  </main>;
}
