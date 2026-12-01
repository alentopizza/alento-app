"use client";

import { useState, type FormEvent } from "react";
import { Link2, PackageCheck, PauseCircle } from "lucide-react";

export type Beverage = {id:number;name:string;active:boolean;inventoryBeverageLink:{itemId:number;active:boolean;activatedAt:string}|null};
type Item={id:number;name:string;category:string;unit:string;balance:string;minimum:string};
type Save=(payload:Record<string,unknown>,message:string)=>Promise<boolean>;
const field="min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 alento-ui-control";
const label="mb-1 block alento-ui-label text-neutral-600";
function BeverageRow({beverage,items,allLinks,admin,busy,save}:{beverage:Beverage;items:Item[];allLinks:Beverage[];admin:boolean;busy:boolean;save:Save}){
  const link=beverage.inventoryBeverageLink;
  const existing=items.find(item=>item.id===link?.itemId);
  const [editing,setEditing]=useState(false);
  const [itemId,setItemId]=useState("");
  const eligible=items.filter(i=>i.category==="Bebidas"&&i.unit==="unidad"&&!allLinks.some(b=>b.id!==beverage.id&&b.inventoryBeverageLink?.itemId===i.id));
  function open(){
    setItemId(link?String(link.itemId):String(eligible.find(i=>i.name.trim().toLocaleLowerCase("es")===beverage.name.trim().toLocaleLowerCase("es"))?.id??""));
    setEditing(true);
  }
  async function activate(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    if(!window.confirm("Confirma el conteo físico inicial y que no hay pedidos abiertos. Se descontarán las ventas nuevas, sin registrar una salida de dinero."))return;
    if(await save({action:"ACTIVATE_BEVERAGE",productId:beverage.id,itemId,...fields},"Bebida activada con saldo inicial."))setEditing(false);
  }
  return <article className="rounded-xl border border-neutral-200 p-4">
    <div className="flex items-start gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-100"><PackageCheck size={22}/></div>
      <div className="min-w-0 flex-1"><h3 className="alento-ui-control font-bold">{beverage.name}</h3><p className="mt-1 alento-ui-label text-neutral-500">{existing?existing.name+" · "+Number(existing.balance).toLocaleString("es-CO")+" unidades":"Sin referencia de inventario"}</p></div>
      <span className={"rounded-full px-2 py-1 alento-ui-label "+(link?.active?"bg-emerald-50 text-emerald-800":"bg-amber-50 text-amber-800")}>{link?.active?"Automático":link?"Pausado":"Sin vincular"}</span>
    </div>
    {!beverage.active&&<p className="mt-2 alento-ui-label text-neutral-500">Producto inactivo en Menú.</p>}
    {admin&&link?.active&&<button className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-neutral-200 px-3 alento-ui-control" disabled={busy} onClick={()=>{if(window.confirm("Pausar para pedidos nuevos. Los pedidos anteriores conservan su control."))void save({action:"PAUSE_BEVERAGE",productId:beverage.id},"Descuento automático pausado.");}}><PauseCircle size={16}/>Pausar</button>}
    {admin&&beverage.active&&!link?.active&&!editing&&<button type="button" disabled={busy} onClick={open} className="mt-3 min-h-10 rounded-xl bg-[var(--brand-red)] px-3 alento-ui-control text-white disabled:opacity-50">{link?"Reactivar":"Vincular y activar"}</button>}
    {admin&&editing&&!link?.active&&<form onSubmit={activate} className="mt-4 grid gap-3">
      <label><span className={label}>Referencia física</span><select className={field} disabled={!!link} value={itemId} onChange={e=>setItemId(e.target.value)}>{!link&&<option value="">Crear desde el nombre del menú</option>}{eligible.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
      <label><span className={label}>Conteo físico inicial (unidades)</span><input className={field} type="number" name="initialQuantity" min="0" step="1" required/></label>
      <label><span className={label}>Existencia mínima</span><input key={itemId} className={field} type="number" name="minimum" min="0" step="1" defaultValue={items.find(i=>String(i.id)===itemId)?.minimum??"0"} required/></label>
      <p className="alento-ui-body text-neutral-500">1 unidad por bebida vendida. El conteo no genera gasto en Caja.</p>
      <div className="flex flex-wrap gap-2"><button disabled={busy} className="min-h-11 rounded-xl bg-[var(--brand-red)] px-4 alento-ui-control text-white disabled:opacity-50">Activar piloto</button><button type="button" disabled={busy} onClick={()=>setEditing(false)} className="min-h-11 rounded-xl border border-neutral-200 px-4 alento-ui-control">Cancelar</button></div>
    </form>}
  </article>;
}
export function InventoryBeverageLinks({beverages,items,admin,busy,save}:{beverages:Beverage[];items:Item[];admin:boolean;busy:boolean;save:Save}){
  const active=beverages.filter(b=>b.inventoryBeverageLink?.active).length;
  return <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-neutral-950 text-[#ffcc00]"><Link2 size={22}/></div><div><h2 className="alento-ui-title">Bebidas del menú</h2><p className="alento-ui-body text-neutral-600">Vincula las bebidas existentes, sin duplicar el catálogo.</p></div></div><p className="alento-ui-status">{active} de {beverages.length} vinculadas y activas</p></div>
    <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 alento-ui-body">Activa con los pedidos cerrados y un conteo físico. El saldo representa existencias disponibles, descontadas desde la creación del pedido (incluidos programados). Un faltante no bloquea ventas durante el piloto. Si cancelas o reduces cantidades después del despacho, verifica la devolución física antes de ajustar.</p>
    <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{beverages.map(b=><BeverageRow key={b.id} beverage={b} items={items} allLinks={beverages} admin={admin} busy={busy} save={save}/>)}</div>
    {!beverages.length&&<p className="mt-4 alento-ui-body text-neutral-500">No hay bebidas activas en el catálogo.</p>}
  </section>;
}
