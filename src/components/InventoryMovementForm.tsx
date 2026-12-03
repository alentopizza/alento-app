"use client";

import { inventoryQuantity, inventoryMoney, inventoryExactQuantity } from "@/lib/inventoryPresentation";
import { InventoryItemPicker } from "@/components/InventoryItemPicker";
import { useState, type FormEvent } from "react";
import { ClipboardCheck, Minus, Plus, ReceiptText, Wallet, ChevronDown } from "lucide-react";
import { INVENTORY_PAYMENT_METHODS, INVENTORY_UNSPECIFIED, stockQuantity, stockDelta, purchaseAmount } from "@/lib/inventoryPolicy";

import { parseInitialCost } from "@/lib/inventoryCostPolicy";
type Item={id:number;name:string;unit:string;category:string;balance:string;valuation?:{averageCost:string|null;inventoryValue:string|null}};
type Purchase={supplier:string;paymentMethod:string|null;paidAt:string|null};
type Expense={id:number;amount:string;category:string;subcategory:string|null;note:string|null;occurredAt:string};
type MovementKind="COUNT"|"OUT";
type Props={
  tab:"PURCHASE"|"COUNT";initialKind?:MovementKind;items:Item[];itemId:string;onItemChange:(id:string)=>void;
  purchases:Purchase[];legacyExpenses:Expense[];admin:boolean;cashPaymentAvailable:boolean;busy:boolean;
  save:(payload:Record<string,unknown>,message:string)=>Promise<boolean>;refresh:()=>Promise<boolean>;
  embedded?:boolean;onSuccess?:()=>void;
};
const field="min-h-11 w-full min-w-0 rounded-xl border border-neutral-200 bg-white px-3 py-2 alento-ui-control";
const label="mb-1.5 block alento-ui-label text-neutral-600";
const neutral="inline-flex min-h-10 items-center justify-center rounded-xl border border-neutral-200 bg-white px-3 py-2 alento-ui-control disabled:opacity-50";
const chosen=(on:boolean)=>neutral+(on?" !border-[#e7b800] !bg-[#fff4bc] text-neutral-950":" text-neutral-700 hover:bg-neutral-50");
const money=inventoryMoney;
const qty=inventoryQuantity;
const signed=(n:number)=>(n>0?"+":"")+qty(n);
const countReasons=["Diferencia en conteo físico","Otro"];
const outReasons=["Producto dañado","Consumo interno","Cortesía","Otro"];
const validMethods:readonly string[]=INVENTORY_PAYMENT_METHODS;

function recentMethod(purchases:Purchase[]){
  const last=purchases.filter(p=>p.paidAt&&p.paymentMethod&&validMethods.includes(p.paymentMethod)).sort((a,b)=>String(b.paidAt).localeCompare(String(a.paidAt)))[0];
  return last?.paymentMethod??"Efectivo";
}

export function InventoryMovementForm({tab,initialKind,items,itemId,onItemChange,purchases,legacyExpenses,admin,cashPaymentAvailable,busy,save,refresh,embedded=false,onSuccess}:Props){
  const [income,setIncome]=useState<"PURCHASE"|"INITIAL"|"COUNT">("PURCHASE");
  const [initialCost,setInitialCost]=useState("");
  const purchase=tab==="PURCHASE"&&income==="PURCHASE";
  const initial=tab==="PURCHASE"&&income==="INITIAL";
  const [kind,setKind]=useState<MovementKind>(admin?(initialKind??"COUNT"):"OUT");
  const [quantity,setQuantity]=useState("");
  const [amount,setAmount]=useState("");
  const [payment,setPayment]=useState(()=>recentMethod(purchases));
  const [expenseId,setExpenseId]=useState("");
  const [reason,setReason]=useState("");
  const [details,setDetails]=useState(false);
  const [localError,setLocalError]=useState("");
  const item=items.find(i=>String(i.id)===itemId);
  const action=tab==="PURCHASE"?income:kind;
  let validInitialCost:string|null=null;
  try{if(initial)validInitialCost=parseInitialCost(initialCost.replace(",","."));}catch{}
  const mode=payment==="CREDIT"?"CREDIT":payment==="LEGACY"?"LEGACY":"CASH";
  const legacy=legacyExpenses.find(e=>String(e.id)===expenseId);
  const totalText=mode==="LEGACY"?(legacy?.amount??""):amount;
  const unit=item?.unit??"unidad";
  const isUnit=unit==="unidad";
  const unitLabel=isUnit?"UNIDADES":unit.toUpperCase();
  const min=action==="COUNT"?0:isUnit?1:0.001;
  let entered:number|null=null,total:number|null=null,projection:{delta:number;after:number}|null=null;
  try { if(item) entered=stockQuantity(quantity,unit,action==="COUNT"); } catch {}
  try { if(purchase) total=purchaseAmount(totalText); } catch {}
  try { if(item&&entered!==null) projection=stockDelta(action,Number(item.balance),entered); } catch {}
  const unavailable=purchase&&mode==="CASH"&&!cashPaymentAvailable;
  const suppliers=[...new Set(purchases.map(p=>p.supplier).filter(s=>s&&s!==INVENTORY_UNSPECIFIED))].slice(0,20);
  const reasons=action==="COUNT"?countReasons:outReasons;

  function changeKind(next:MovementKind){
    setKind(next);setQuantity("");setReason("");setLocalError("");
  }
  function bump(delta:number){
    const next=Math.min(1e9,Math.max(min,Math.round(((Number(quantity)||0)+delta)*1000)/1000));
    setQuantity(String(next));
  }
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setLocalError("");
    if(busy||!item||entered===null||!projection||(initial&&item.category==="Preparaciones"))return;
    const form=e.currentTarget;
    const values=Object.fromEntries(new FormData(form));
    if(purchase&&(total===null||unavailable||(mode==="LEGACY"&&!legacy)))return;
    const extra=String(values.note??"").trim();
    if(!purchase&&!initial&&(!reason||(reason==="Otro"&&!extra))){setLocalError("Selecciona el motivo del movimiento o escribe uno.");return;}
    const note=purchase||initial?extra:reason==="Otro"?extra:[reason,extra].filter(Boolean).join(" · ").slice(0,500);
    if(initial&&!validInitialCost)return;
    const confirmation=initial?"Se incorporará el saldo anterior sin compra ni salida de Caja. ¿Confirmar?":purchase
      ? mode==="CASH"?"Se agregarán "+inventoryExactQuantity(entered)+" "+unitLabel+" y se registrará una salida de "+money(total!)+" en Caja. ¿Confirmar?"
        : mode==="LEGACY"?"Se vinculará el gasto histórico sin descontar dinero otra vez. Registra solo existencias no contabilizadas previamente. ¿Confirmar?"
        :"Se agregará la mercancía y quedará pendiente de pago. No habrá salida de Caja ahora. ¿Confirmar?"
      : action==="COUNT"?"El saldo se ajustará al conteo físico registrado. ¿Confirmar?":"Se descontarán "+inventoryExactQuantity(entered)+" "+unitLabel+" por "+note+". ¿Confirmar?";
    if(!window.confirm(confirmation))return;
    const payload=purchase
      ? {action,itemId,expectedUnit:unit,quantity:entered,amount:total,mode,method:mode==="CASH"?payment:"",expenseId:mode==="LEGACY"?expenseId:"",supplier:String(values.supplier??""),condition:String(values.condition??""),packages:String(values.packages??""),invoice:String(values.invoice??""),expiresAt:String(values.expiresAt??""),note}
      : {action,itemId,expectedUnit:unit,quantity:entered,note,...(initial?{unitCost:validInitialCost,expectedBalance:item.balance}:{})};
    if(await save(payload,initial?"Saldo inicial registrado correctamente.":purchase?"Compra registrada correctamente.": "Movimiento registrado correctamente.")){
      form.reset();setQuantity("");setAmount("");setExpenseId("");setReason("");setDetails(false);
      if(purchase&&mode!=="CASH")setPayment(recentMethod(purchases));
      onSuccess?.();
    }
  }
  return <section className={embedded?"min-w-0":"rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-5"}>
    {!embedded&&<div className="flex items-center gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-[#ffcc00]">{purchase?<ReceiptText size={22}/>:<ClipboardCheck size={22}/>}</div>
      <div><h2 className="alento-ui-title">{tab==="PURCHASE"?"Registrar ingreso":"Conteos y salidas"}</h2><p className="alento-ui-body text-neutral-600">{purchase?"Recibe mercancía y registra su pago en una sola operación.":"Compara existencias o registra un retiro con su motivo."}</p></div>
    </div>}
    <form onSubmit={submit} className={(embedded?"":"mt-5 ")+"grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.55fr)]"}>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        {tab==="PURCHASE"&&admin&&<div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de ingreso">{(["PURCHASE","INITIAL","COUNT"] as const).map(k=><button key={k} type="button" className={chosen(income===k)} aria-pressed={income===k} onClick={()=>{setIncome(k);setQuantity("");setReason("");setInitialCost("");setLocalError("");}}>{k==="PURCHASE"?"Compra":k==="INITIAL"?"Saldo inicial":"Ajuste"}</button>)}</div>}
        {tab==="COUNT"&&<div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de movimiento">
          {admin&&<button type="button" disabled={busy} className={chosen(kind==="COUNT")} aria-pressed={kind==="COUNT"} onClick={()=>changeKind("COUNT")}>Conteo físico</button>}
          <button type="button" disabled={busy} className={chosen(kind==="OUT")} aria-pressed={kind==="OUT"} onClick={()=>changeKind("OUT")}>Salida manual</button>
        </div>}
        <div><span className={label+" uppercase"}>Producto o insumo</span><InventoryItemPicker items={items.filter(i=>(!purchase&&!initial)||i.category!=="Preparaciones")} disabled={busy} value={itemId} onChange={onItemChange}/></div>
        {item&&<p className="alento-ui-body text-neutral-500">Existencia registrada: <strong className="text-neutral-950">{qty(Number(item.balance))} {unitLabel}</strong></p>}
        <div className={"grid gap-4 "+(purchase?"sm:grid-cols-2":"")}>
          <div className="min-w-0">
            <label htmlFor="inventory-quantity" className={label}>{initial?"Cantidad anterior a incorporar":purchase?"Cantidad recibida":action==="COUNT"?"Cantidad física contada":"Cantidad a retirar"} ({unitLabel})</label>
            <div className="flex min-w-0 items-center gap-2">
              {isUnit&&<button className={neutral+" min-w-11"} type="button" aria-label="Restar una unidad" disabled={busy||!item} onClick={()=>bump(-1)}><Minus size={18}/></button>}
              <input id="inventory-quantity" className={field+" text-center"} required type="number" inputMode={isUnit?"numeric":"decimal"} step={isUnit?1:0.001} min={min} max={1e9} placeholder="0" disabled={busy||!item} value={quantity} onChange={e=>setQuantity(e.target.value)}/>
              {isUnit&&<button type="button" className={chosen(true)+" min-w-11"} aria-label="Agregar una unidad" disabled={busy||!item} onClick={()=>bump(1)}><Plus size={18}/></button>}
            </div>
            {purchase&&isUnit&&<div className="mt-2 flex flex-wrap gap-1.5" aria-label="Cantidades rápidas">{[6,12,24,48].map(n=><button type="button" key={n} disabled={busy||!item} aria-pressed={entered===n} className={chosen(entered===n)+" min-w-11"} onClick={()=>setQuantity(String(n))}>{n}</button>)}</div>}
          </div>
          {purchase&&<label className="block min-w-0"><span className={label}>Valor total de compra (COP)</span><input className={field} type="number" inputMode="numeric" min="1" step="1" max="9999999999" required readOnly={mode==="LEGACY"} disabled={busy} value={totalText} onChange={e=>setAmount(e.target.value)} placeholder="Ej. 36000"/>{total!==null&&<span className="mt-2 block alento-ui-body text-neutral-500">{money(total)}</span>}</label>}
        </div>
        {purchase&&<>
          <div>
            <p className={label}>¿Cómo se pagó?</p>
            <div role="group" aria-label="Medio de pago" className="flex flex-wrap gap-2">
              {[...INVENTORY_PAYMENT_METHODS,"CREDIT",...(admin?["LEGACY"]:[])].map(m=><button key={m} type="button" disabled={busy} aria-pressed={payment===m} className={chosen(payment===m)} onClick={()=>{setPayment(m);setLocalError("");}}>{m==="CREDIT"?"Por pagar":m==="LEGACY"?"Ya registrado en Caja":m}</button>)}
            </div>
            <p className="mt-2 alento-ui-body text-neutral-500">Confirma el medio utilizado. Sugerencia según el último pago registrado, o efectivo si no hay historial.</p>
          </div>
          {mode==="LEGACY"&&<label className="block"><span className={label}>Salida anterior por vincular</span><select className={field} required value={expenseId} disabled={busy} onChange={e=>setExpenseId(e.target.value)}><option value="">Selecciona una salida</option>{legacyExpenses.map(e=><option key={e.id} value={e.id}>{new Date(e.occurredAt).toLocaleDateString("es-CO",{timeZone:"America/Bogota"})} · {e.subcategory||e.note||e.category} · {money(Number(e.amount))}</option>)}</select></label>}
          {unavailable&&<div className="rounded-xl border border-amber-200 bg-amber-50 p-3 alento-ui-body text-amber-900"><p>Caja no está disponible para pagos. Ábrela y actualiza el estado. Si todavía no pagaste, selecciona «Por pagar».</p><button type="button" disabled={busy} className={neutral+" mt-2"} onClick={()=>void refresh()}>Actualizar estado de Caja</button></div>}
          <div className="rounded-xl border border-neutral-200">
            <button type="button" aria-expanded={details} aria-controls="inventory-purchase-details" className="flex min-h-12 w-full items-center justify-between gap-2 px-3 py-2 text-left alento-ui-control" onClick={()=>setDetails(!details)}><span>{details?"Ocultar detalles":"Agregar detalles opcionales"}<span className="mt-1 block alento-ui-label text-neutral-500">Proveedor, recepción, factura y observaciones</span></span><ChevronDown size={18} className={details?"rotate-180":""}/></button>
            <div id="inventory-purchase-details" hidden={!details} onInvalidCapture={()=>setDetails(true)} className="border-t border-neutral-200 p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label><span className={label}>Proveedor</span><input className={field} name="supplier" list="inventory-suppliers" maxLength={160} placeholder="Opcional"/><datalist id="inventory-suppliers">{suppliers.map(s=><option key={s} value={s}/>)}</datalist></label>
                <label><span className={label}>Paquetes o bloques</span><input className={field} name="packages" type="number" min="1" max="100000" step="1"/></label>
                <label><span className={label}>Factura o referencia</span><input className={field} name="invoice" maxLength={160}/></label>
                <label><span className={label}>Estado al recibir</span><input className={field} name="condition" maxLength={300} placeholder="Ej. Buen estado"/></label>
                <label><span className={label}>Vencimiento</span><input className={field} name="expiresAt" type="date"/></label>
                <label className="sm:col-span-2"><span className={label}>Observaciones</span><textarea className={field} name="note" maxLength={500}/></label>
              </div>
            </div>
          </div>
        </>}
        {initial&&<><label className="block"><span className={label}>Costo por {unit} (COP)</span><input className={field} required inputMode="decimal" value={initialCost} onChange={e=>setInitialCost(e.target.value)} placeholder="Costo original"/></label><label className="block"><span className={label}>Observaciones</span><textarea className={field} name="note" maxLength={470} placeholder="Existencias anteriores a la implementación"/></label></>}
        {!purchase&&!initial&&<div>
          <p className={label}>Motivo del movimiento</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Motivo">{reasons.map(r=><button type="button" key={r} disabled={busy} className={chosen(reason===r)} aria-pressed={reason===r} onClick={()=>setReason(r)}>{r}</button>)}</div>
          <label className="mt-3 block"><span className={label}>{reason==="Otro"?"Escribe el motivo":"Observación adicional (opcional)"}</span><textarea key={kind} name="note" className={field} required={reason==="Otro"} maxLength={reason==="Otro"?500:450}/></label>
          {action==="COUNT"&&<p className="mt-2 alento-ui-body text-neutral-500">Cuenta solo existencias disponibles, sin incluir insumos ya comprometidos en pedidos.</p>}
        </div>}
        {localError&&<p role="alert" className="alento-ui-body text-red-700">{localError}</p>}
        {item&&entered!==null&&!projection&&<p role="alert" className="alento-ui-body text-red-700">No hay existencias suficientes para esta salida.</p>}
      </fieldset>
      <aside className="min-w-0 self-start rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
        <div className="flex items-center gap-2"><Wallet size={20}/><h3 className="alento-ui-title">{initial?"Resumen de saldo inicial":purchase?"Resumen de compra":"Resumen del movimiento"}</h3></div>
        <div className="mt-3 space-y-3">
          <div><p className={label}>{initial?"Saldo anterior":purchase?"Entrada a inventario":action==="COUNT"?"Diferencia de conteo":"Salida de inventario"}</p><p className={"text-2xl font-extrabold tabular-nums "+(projection&&projection.delta<0?"text-red-700":projection&&projection.delta>0?"text-emerald-700":"text-neutral-900")}>{projection?signed(projection.delta)+" "+unitLabel:"—"}</p></div>
          <div className="flex items-center justify-between gap-2"><span className="alento-ui-body text-neutral-600">Existencia actual</span><strong className="alento-ui-status tabular-nums">{item?qty(Number(item.balance)):"—"}</strong></div>
          <div className="flex items-center justify-between gap-2"><span className="alento-ui-body text-neutral-600">Nueva existencia</span><strong className="alento-ui-status tabular-nums">{projection?qty(projection.after):"—"}</strong></div>
          {initial&&<div className="rounded-xl border border-amber-200 bg-amber-50 p-3"><p className={label}>Valor estimado en inventario</p><p className="alento-ui-title text-emerald-800">{item&&projection&&validInitialCost&&entered!==null?(projection.after<=0?"Sin saldo positivo":Number(item.balance)<=0?money(projection.after*Number(validInitialCost)):item.valuation?.averageCost!=null?money(Number(item.balance)*Number(item.valuation.averageCost)+entered*Number(validInitialCost)):"Costo pendiente"):"—"}</p><p className="mt-2 alento-ui-body text-neutral-700">No genera compra ni movimiento de Caja.</p></div>}
          {purchase&&<>
            <div className="flex items-center justify-between gap-2"><span className="alento-ui-body text-neutral-600">Costo por {unit}</span><strong className="alento-ui-status tabular-nums">{total!==null&&entered!==null&&entered>0?money(total/entered):"—"}</strong></div>
            <div className="border-t border-neutral-200 pt-4"><p className={label}>{mode==="CREDIT"?"Saldo por pagar":mode==="LEGACY"?"Gasto ya registrado":"Salida de Caja"}</p><p className="text-2xl font-extrabold tabular-nums">{total===null?"—":money(total)}</p><p className="mt-1 alento-ui-body text-neutral-500">{mode==="CASH"?payment:"Sin nueva salida de Caja"}</p></div>
          </>}
          <button type="submit" disabled={busy||!item||entered===null||!projection||(purchase&&(total===null||unavailable||(mode==="LEGACY"&&!legacy)))||(initial&&!validInitialCost)||(!purchase&&!initial&&!reason)} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--brand-red)] px-4 py-2 alento-ui-control font-bold text-white disabled:opacity-50">{busy?"Procesando…":initial?"Registrar saldo inicial":purchase?"Registrar compra":action==="COUNT"?"Confirmar conteo":"Registrar salida"}</button>
          <p className="text-center alento-ui-label text-neutral-500">{purchase?"Un registro. Inventario y Caja.":"Cada movimiento conserva fecha, responsable y motivo."}</p>
        </div>
      </aside>
    </form>
  </section>;
}
