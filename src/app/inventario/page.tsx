"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Boxes, ClipboardCheck, Package, ReceiptText, ArrowLeftRight, RefreshCcw, Plus } from "lucide-react";
import { INVENTORY_CATEGORIES, INVENTORY_UNITS, INVENTORY_PAYMENT_METHODS } from "@/lib/inventoryPolicy";
import { CASH_EXPENSE_CATEGORIES } from "@/lib/cashExpenseCatalog";
import { InventoryBeverageLinks, type Beverage } from "@/components/InventoryBeverageLinks";

type Item = { id:number; name:string; category:string; unit:string; balance:string; minimum:string };
type Purchase = { id:number; item:{name:string;unit:string}; quantity:string; amount:string; packages:number|null; supplier:string; condition:string; invoice:string|null; expiresAt:string|null; receivedAt:string; paidAt:string|null; paymentMethod:string|null; cashExpenseId:number|null };
type Movement = {id:number; item:{name:string;unit:string}; kind:string; quantity:string; balanceAfter:string; note:string; actorName:string; createdAt:string};
type Expense = {id:number; amount:string; category:string; subcategory:string|null; note:string|null; occurredAt:string};
type InventoryData = { beverages:Beverage[]; items:Item[]; purchases:Purchase[]; movements:Movement[]; legacyExpenses:Expense[]; pendingPurchases:Purchase[]; admin:boolean; pending:number };
const empty:InventoryData={beverages:[],items:[],purchases:[],movements:[],legacyExpenses:[],pendingPurchases:[],admin:false,pending:0};
const tabs=[{id:"STOCK",label:"Existencias",Icon:Boxes},{id:"PURCHASE",label:"Compras",Icon:ReceiptText},{id:"COUNT",label:"Conteos y salidas",Icon:ClipboardCheck},{id:"HISTORY",label:"Historial",Icon:ArrowLeftRight},{id:"LINKS",label:"Vinculación de bebidas",Icon:Package}] as const;
type Tab=typeof tabs[number]["id"];
const money=(n:number|string)=>Number(n).toLocaleString("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0});
const qty=(n:number|string)=>Number(n).toLocaleString("es-CO",{maximumFractionDigits:3});
const date=(s:string)=>new Date(s).toLocaleString("es-CO",{timeZone:"America/Bogota",dateStyle:"short",timeStyle:"short"});
const field="min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 alento-ui-control";
const panel="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm";
const primary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand-red)] px-4 py-2 alento-ui-control font-bold text-white disabled:opacity-50";
const label="mb-1 block alento-ui-label text-neutral-600";
const secondary="inline-flex min-h-11 items-center justify-center rounded-xl border border-neutral-200 px-3 alento-ui-control font-bold disabled:opacity-50";
const suggestions=CASH_EXPENSE_CATEGORIES.find(c=>c.name==="Insumos")?.subcategories??[];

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
  const [kind,setKind]=useState("OUT");
  const [mode,setMode]=useState("CASH");
  const [method,setMethod]=useState("Efectivo");
  const [expenseId,setExpenseId]=useState("");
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

  const selected=data.items.find(i=>String(i.id)===itemId);
  const legacy=data.legacyExpenses.find(e=>String(e.id)===expenseId);
  const filtered=data.items.filter(i=>(!categoryFilter||i.category===categoryFilter)&&i.name.toLocaleLowerCase("es").includes(query.toLocaleLowerCase("es")));
  const low=data.items.filter(i=>Number(i.balance)<=Number(i.minimum)).length;

  function changeTab(next:Tab){
    setTab(next);setError("");setNotice("");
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
  async function movement(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const form=e.currentTarget;const values=Object.fromEntries(new FormData(form));
    const action=tab==="PURCHASE"?"PURCHASE":kind;
    if(action==="COUNT"&&!window.confirm("Este conteo ajustará el saldo al valor físico registrado. ¿Confirmar?"))return;
    if(action==="PURCHASE"&&mode==="CASH"&&!window.confirm("La compra aumentará las existencias y registrará el pago completo en Caja. ¿Confirmar?"))return;
    if(action==="PURCHASE"&&mode==="LEGACY"&&!window.confirm("Vincularás una salida anterior sin descontar dinero nuevamente. Registra únicamente existencias que no hayas contado antes. ¿Confirmar?"))return;
    if(await save({action,...values,itemId,mode,method,expenseId},"Movimiento registrado correctamente.")){form.reset();setExpenseId("");}
  }
  function pick(item:Item,next:Tab){setItemId(String(item.id));changeTab(next);}
  const itemSelect=<label className="block"><span className={label}>Referencia</span><select required className={field} value={itemId} onChange={e=>setItemId(e.target.value)}><option value="">Selecciona un insumo</option>{data.items.map(i=><option key={i.id} value={i.id}>{i.name} · {i.unit}</option>)}</select></label>;
  const methods=<label className="block"><span className={label}>Medio de pago</span><select className={field} value={method} onChange={e=>setMethod(e.target.value)}>{INVENTORY_PAYMENT_METHODS.map(m=><option key={m}>{m}</option>)}</select></label>;

  return <main className="min-h-screen w-full min-w-0 space-y-4 p-4 lg:p-5">
    <header className="rounded-2xl bg-[linear-gradient(110deg,#111,#171717_58%,#641018)] px-5 py-4 text-white">
      <p className="text-xs font-bold uppercase tracking-wider text-[#ffcc00]">Alentó Pizza</p>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-black">Inventario y compras</h1><button type="button" onClick={()=>void load()} disabled={loading||busy} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/25 px-3 alento-ui-control disabled:opacity-50"><RefreshCcw size={16}/>Actualizar</button></div>
      <p className="mt-1 alento-ui-body text-white/85">Control de insumos, entradas de mercancía y pagos vinculados a Caja.</p>
    </header>
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {[["Referencias",String(data.items.length)],["Bebidas",String(data.items.filter(i=>i.category==="Bebidas").length)],["En mínimo o agotadas",String(low)],["Compras por pagar",money(data.pending)]].map(([name,value])=><section key={name} className={panel}><p className="alento-ui-label text-neutral-500">{name}</p><p className="mt-1 text-xl font-black tabular-nums">{loading?"—":value}</p></section>)}
    </div>
    <nav aria-label="Secciones de inventario" className="flex flex-wrap gap-1 rounded-2xl border border-neutral-200 bg-white p-1.5">
      {tabs.map(({id,label:caption,Icon})=><button key={id} type="button" disabled={busy} onClick={()=>changeTab(id)} aria-current={tab===id?"page":undefined} className={"alento-ui-control flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 "+(tab===id?"bg-[#ffcc00] text-neutral-950":"text-neutral-700 hover:bg-neutral-100")}><Icon size={18} aria-hidden="true"/>{caption}</button>)}
    </nav>
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 alento-ui-body text-neutral-800">Piloto de bebidas: solo las referencias activadas descuentan ventas POS y web, incluidos combos. No registres otra salida manual por la misma venta. Los demás insumos siguen con control manual.</div>
    {error&&<div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 alento-ui-body text-red-800">{error}</div>}
    {notice&&<div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 alento-ui-body text-emerald-800">{notice}</div>}
    {tab==="LINKS"&&<InventoryBeverageLinks beverages={data.beverages} items={data.items} admin={data.admin} busy={busy||loading} save={save}/>}
    {tab==="STOCK"&&<>
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="alento-ui-title">Existencias por referencia</h2>{data.admin&&<button type="button" disabled={busy} className={primary} onClick={()=>setCreating(!creating)}><Plus size={18}/>Nuevo insumo</button>}</div>
        {creating&&<form onSubmit={create} className="mt-4 grid gap-3 rounded-xl border border-neutral-200 p-3 sm:grid-cols-2">
          <label><span className={label}>Nombre</span><input className={field} name="name" required maxLength={80} list="inventory-names" placeholder="Ej. Coca-Cola 400 ml"/><datalist id="inventory-names">{suggestions.map(s=><option key={s} value={s}/>)}<option value="Portapizzas"/></datalist></label>
          <label><span className={label}>Categoría</span><select className={field} name="category">{INVENTORY_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label>
          <label><span className={label}>Unidad base</span><select className={field} name="unit">{INVENTORY_UNITS.map(u=><option key={u}>{u}</option>)}</select></label>
          <label><span className={label}>Existencia mínima</span><input className={field} type="number" name="minimum" step="0.001" min="0" defaultValue="0" required/></label>
          <p className="alento-ui-body text-neutral-500 sm:col-span-2">Las referencias comienzan en cero. Registra el saldo inicial con un conteo físico, o una compra nueva si corresponde.</p>
          <button className={primary} disabled={busy}>Crear referencia</button>
        </form>}
        <div className="mt-4 grid gap-2 sm:grid-cols-2"><input aria-label="Buscar insumo" className={field} placeholder="Buscar por nombre" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filtrar categoría" className={field} value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="">Todas las categorías</option>{INVENTORY_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></div>
        <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map(i=><article key={i.id} className="rounded-xl border border-neutral-200 p-3"><div className="flex gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100"><Package size={20}/></div><div className="min-w-0 flex-1"><p className="alento-ui-control font-bold">{i.name}</p><p className="alento-ui-label text-neutral-500">{i.category} · Mínimo {qty(i.minimum)} {i.unit}</p></div><div className="text-right"><p className={"alento-ui-status "+(Number(i.balance)<=Number(i.minimum)?"text-red-700":"text-neutral-900")}>{qty(i.balance)}</p><p className="alento-ui-label text-neutral-500">{i.unit}</p></div></div><div className="mt-3 flex gap-2"><button className={secondary} disabled={busy} onClick={()=>pick(i,"PURCHASE")}>Comprar</button><button className={secondary} disabled={busy} onClick={()=>pick(i,"COUNT")}>Contar / retirar</button></div></article>)}
          {!loading&&filtered.length===0&&<div className="col-span-full rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-8 text-center"><Boxes className="mx-auto mb-3 text-neutral-400" size={30}/><p className="alento-ui-title">No hay referencias para mostrar</p><p className="mt-1 alento-ui-body text-neutral-500">Crea un insumo o vincula una bebida del menú y registra su conteo inicial.</p><button type="button" onClick={()=>changeTab("LINKS")} className={secondary+" mt-3"}>Ver bebidas del menú</button></div>}
        </div>
      </section>
    </>}
    {(tab==="PURCHASE"||tab==="COUNT")&&<section className={panel}>
      <h2 className="alento-ui-title">{tab==="PURCHASE"?"Registrar compra de inventario":"Registrar conteo o salida"}</h2>
      <p className="mt-1 alento-ui-body text-neutral-500">{tab==="PURCHASE"?"Recibe mercancía y registra su pago una sola vez.":"Los conteos ajustan el saldo. Las salidas descuentan la cantidad indicada."}</p>
      <form key={tab} onSubmit={movement} className="mt-4 grid gap-3 md:grid-cols-2">
        {itemSelect}
        {tab==="COUNT"&&<label><span className={label}>Tipo de movimiento</span><select className={field} value={kind} onChange={e=>setKind(e.target.value)}>{data.admin&&<option value="COUNT">Conteo físico / saldo inicial</option>}<option value="OUT">Salida manual</option></select></label>}
        <label><span className={label}>{tab==="COUNT"&&kind==="COUNT"?"Cantidad física contada":"Cantidad total"} ({selected?.unit??"unidad base"})</span><input className={field} required name="quantity" type="number" step={selected?.unit==="unidad"?"1":"0.001"} min={tab==="COUNT"&&kind==="COUNT"?"0":selected?.unit==="unidad"?"1":"0.001"}/></label>
        {tab==="PURCHASE"&&<>
          <label><span className={label}>Número de paquetes / bloques (opcional)</span><input className={field} name="packages" type="number" min="1" step="1"/></label>
          <label><span className={label}>Valor total de la compra (COP)</span><input key={mode==="LEGACY"?expenseId:"amount"} className={field} name="amount" required type="number" min="1" step="1" defaultValue={mode==="LEGACY"?legacy?.amount:undefined}/></label>
          <label><span className={label}>Proveedor</span><input className={field} name="supplier" required maxLength={160}/></label>
          <label><span className={label}>Factura o referencia (opcional)</span><input className={field} name="invoice" maxLength={160}/></label>
          <label><span className={label}>Estado al recibir</span><input className={field} name="condition" required maxLength={300} defaultValue="Buen estado"/></label>
          <label><span className={label}>Vencimiento (opcional)</span><input className={field} name="expiresAt" type="date"/></label>
          <label><span className={label}>Origen del pago</span><select className={field} value={mode} onChange={e=>setMode(e.target.value)}><option value="CASH">Pagado desde Caja</option><option value="CREDIT">Pendiente de pago</option>{data.admin&&<option value="LEGACY">Ya registrado en Caja</option>}</select></label>
          {mode==="CASH"&&methods}
          {mode==="LEGACY"&&<label><span className={label}>Salida anterior por vincular</span><select className={field} required value={expenseId} onChange={e=>setExpenseId(e.target.value)}><option value="">Selecciona una salida</option>{data.legacyExpenses.map(e=><option key={e.id} value={e.id}>{date(e.occurredAt)} · {e.subcategory||e.note||e.category} · {money(e.amount)}</option>)}</select></label>}
        </>}
        <label className="md:col-span-2"><span className={label}>{tab==="COUNT"?"Motivo obligatorio":"Observaciones (opcional)"}</span><textarea className={field} name="note" required={tab==="COUNT"} maxLength={500}/></label>
        <button className={primary} disabled={busy||!selected||loading}>{busy?"Guardando…":tab==="PURCHASE"?"Registrar compra":"Registrar movimiento"}</button>
      </form>
    </section>}
    {tab==="PURCHASE"&&<section className={panel}><h2 className="alento-ui-title">Compras por pagar</h2><div className="mt-3 max-w-xs">{methods}</div><div className="mt-3 space-y-2">{data.pendingPurchases.map(p=><div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 p-3"><div><b>{p.item.name} · {money(p.amount)}</b><p className="alento-ui-label text-neutral-500">{p.supplier} · {date(p.receivedAt)}</p></div><button className={primary} disabled={busy} onClick={()=>{if(window.confirm("¿Confirmar el pago completo de esta compra desde Caja?"))void save({action:"PAY",purchaseId:p.id,method},"Pago registrado en Caja.");}}>Registrar pago</button></div>)}{!data.pendingPurchases.length&&<p className="alento-ui-body text-neutral-500">Sin compras pendientes.</p>}</div></section>}
    {tab==="HISTORY"&&<div className="grid gap-3 lg:grid-cols-2">
      <section className={panel}><h2 className="alento-ui-title">Últimas compras</h2><p className="alento-ui-label text-neutral-500">Hasta 100 registros recientes</p><div className="mt-3 space-y-2">{data.purchases.map(p=><article key={p.id} className="rounded-xl border border-neutral-200 p-3"><div className="flex justify-between gap-2"><b>{p.item.name}</b><b>{money(p.amount)}</b></div><p className="alento-ui-body text-neutral-600">{qty(p.quantity)} {p.item.unit} · {money(Number(p.amount)/Number(p.quantity))} por {p.item.unit}</p><p className="alento-ui-label text-neutral-500">{p.supplier} · {date(p.receivedAt)} · {p.condition}</p><p className="alento-ui-label text-neutral-500">{p.packages? p.packages+" paquetes · ":""}{p.invoice?"Factura "+p.invoice+" · ":""}{p.expiresAt?"Vence "+p.expiresAt.slice(0,10):""}</p><p className={"mt-1 alento-ui-control "+(p.paidAt?"text-emerald-700":"text-amber-700")}>{p.paidAt?"Pagada · "+p.paymentMethod+" · Salida #"+p.cashExpenseId:"Pendiente de pago"}</p></article>)}{!data.purchases.length&&<p className="alento-ui-body text-neutral-500">Sin compras registradas.</p>}</div></section>
      <section className={panel}><h2 className="alento-ui-title">Movimientos físicos</h2><p className="alento-ui-label text-neutral-500">Hasta 100 registros recientes</p><div className="mt-3 space-y-2">{data.movements.map(m=><article key={m.id} className="rounded-xl border border-neutral-200 p-3"><div className="flex justify-between gap-2"><b>{m.item.name}</b><b className={Number(m.quantity)<0?"text-red-700":"text-neutral-900"}>{Number(m.quantity)>0?"+":""}{qty(m.quantity)} {m.item.unit}</b></div><p className="alento-ui-body">{m.kind==="COUNT"?"Conteo físico":m.kind==="OUT"?"Salida manual":m.kind==="SALE"?"Venta automática":m.kind==="SALE_RETURN"?"Reintegro de pedido":"Compra"} · Saldo {qty(m.balanceAfter)}</p><p className="alento-ui-label text-neutral-500">{m.note} · {m.actorName} · {date(m.createdAt)}</p></article>)}{!data.movements.length&&<p className="alento-ui-body text-neutral-500">Sin movimientos registrados.</p>}</div></section>
    </div>}
  </main>;
}
