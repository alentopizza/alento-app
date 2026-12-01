"use client";

import { useEffect, useState, useRef } from "react";
import { ArrowRight, Code2, FileText, History, Info, LayoutDashboard, MessageCircle, Plus, RefreshCcw, ShieldCheck, Users } from "lucide-react";
import { CUSTOMER_SEGMENTS, type MarketingSegment } from "@/lib/customerCommercialSegment";

type DraftFields = { name: string; title: string; segment: MarketingSegment; language: string; body: string; headerType: string; footer: string; buttonLabel: string; buttonUrl: string };
type Draft = DraftFields & { id: string; updatedAt: string };
type Data = { audiences: Record<MarketingSegment, { total: number; withPhone: number }>; drafts: Draft[]; sendingEnabled: boolean; consentVerified: boolean };
type Tab = "summary" | "templates" | "history";
const labels: Record<MarketingSegment, string> = { ALL: "Todos los clientes", Nuevo: "Nuevos", Activo: "Activos", Frecuente: "Frecuentes", "Por recuperar": "Por recuperar", "Sin compras": "Sin compras" };
const descriptions: Record<MarketingSegment, string> = { ALL: "Base comercial completa", Nuevo: "Incentivar la segunda compra", Activo: "Aumentar frecuencia de compra", Frecuente: "Fidelizar a quienes regresan", "Por recuperar": "Invitar a volver a clientes fuera de su patrón habitual", "Sin compras": "Incentivar el primer pedido" };
const segments: MarketingSegment[] = ["Por recuperar", ...CUSTOMER_SEGMENTS.filter(s=>s!=="Por recuperar"), "ALL"];
const initial = (segment: MarketingSegment = "Por recuperar"): DraftFields => ({ name:"", title:"", segment, language:"es", body:"", headerType:"NONE", footer:"", buttonLabel:"Pide en línea", buttonUrl:"https://alentopizza.com/menu" });
const card="alento-card min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5";
const input="alento-input mt-1.5 min-h-11 w-full rounded-xl px-3 py-2 text-sm";
const secondary="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm font-bold text-neutral-900 hover:bg-neutral-50 disabled:opacity-40";
const primary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand-red)] px-4 py-2 text-sm font-bold text-white disabled:opacity-40";

export default function WhatsAppMarketingManager() {
  const [tab,setTab]=useState<Tab>("summary");
  const [data,setData]=useState<Data|null>(null);
  const [loading,setLoading]=useState(true);
  const [revision,setRevision]=useState(0);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [draft,setDraft]=useState<DraftFields>(initial());
  const [editing,setEditing]=useState<Draft|null>(null);
  const [showEditor,setShowEditor]=useState(false);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/whatsapp-marketing",{cache:"no-store",signal:controller.signal}).then(async response=>{
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||"No fue posible cargar el centro.");
      if(!controller.signal.aborted) setData(result);
    }).catch(err=>{if(!controller.signal.aborted){setData(null);setError(err instanceof Error?err.message:"No fue posible cargar el centro.");}}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[revision]);
  function refresh(){setLoading(true);setRevision(n=>n+1);}
  function newDraft(segment:MarketingSegment="Por recuperar"){setEditing(null);setDraft(initial(segment));setShowEditor(true);setTab("templates");setError("");setNotice("");}
  function edit(row:Draft){setEditing(row);setDraft({...row});setShowEditor(true);setTab("templates");setError("");setNotice("");}
  function change<K extends keyof DraftFields>(key:K,value:DraftFields[K]){setDraft(prev=>({...prev,[key]:value}));}
  async function save(){
    if(lock.current)return;lock.current=true;setBusy(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/whatsapp-marketing",{method:editing?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...draft,...(editing?{id:editing.id,updatedAt:editing.updatedAt}:{})})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"No fue posible guardar.");
      setShowEditor(false);setEditing(null);setNotice("Borrador guardado. Crea y solicita aprobación de la plantilla en Meta.");refresh();
    }catch(err){setError(err instanceof Error?err.message:"No fue posible guardar.");}finally{lock.current=false;setBusy(false);}
  }
  function openTab(next:Tab){if(busy)return;setTab(next);}
  const count=(value:number|undefined)=>value==null?"—":value.toLocaleString("es-CO");
  return <div className="space-y-4">
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-[#ffcc00]"><MessageCircle size={25}/></span><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-black">Campañas WhatsApp</h2><span className="alento-ui-control inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-red)] px-2.5 py-1 text-white"><Code2 size={16} aria-hidden="true"/>Módulo en desarrollo</span></div><p className="alento-ui-body mt-1 text-neutral-600">Recuperación de clientes, recompra y fidelización.</p></div></div>
        <div className="flex flex-wrap gap-2"><button type="button" className={secondary} disabled={loading||busy} onClick={refresh}><RefreshCcw size={16}/> Actualizar</button><button type="button" className={primary} disabled={busy||showEditor} onClick={()=>newDraft()}><Plus size={18}/> Nueva plantilla</button></div>
      </div>
      <div className="alento-ui-body mt-3 flex items-start gap-2 rounded-xl bg-[#ffcc00]/15 px-3 py-2.5 text-neutral-800"><Info size={18} className="mt-0.5 shrink-0" aria-hidden="true"/><p>Estamos construyendo este módulo. Algunas funciones pueden cambiar durante las pruebas.</p></div>
      <nav aria-label="Campañas WhatsApp" className="mt-4 flex flex-wrap gap-1 border-t border-neutral-100 pt-3">{([{id:"summary",label:"Resumen",Icon:LayoutDashboard},{id:"templates",label:"Plantillas",Icon:FileText},{id:"history",label:"Historial",Icon:History}] as const).map(({id,label,Icon})=><button type="button" key={id} onClick={()=>openTab(id)} aria-current={tab===id?"page":undefined} className={"alento-ui-control flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 "+(tab===id?"bg-[#ffcc00] text-neutral-950":"text-neutral-600 hover:bg-neutral-100")}><Icon size={17}/>{label}</button>)}</nav>
    </section>
    <div className="flex items-start gap-3 rounded-xl border border-[#ffcc00]/50 bg-[#ffcc00]/10 p-3 text-sm text-neutral-800"><ShieldCheck size={22} className="shrink-0 text-neutral-900"/><p><b>Preparación comercial.</b> Los borradores no están aprobados por Meta. El envío permanece deshabilitado hasta integrar plantillas aprobadas, autorizaciones comerciales de WhatsApp y control de destinatarios.</p></div>
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}{notice&&<p role="status" className="rounded-xl bg-neutral-100 p-3 text-sm">{notice}</p>}
    {loading&&<p role="status" className="alento-ui-body text-neutral-600">Actualizando información…</p>}
    {tab==="summary"&&<>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[{label:"Clientes registrados",value:data?.audiences.ALL.total},{label:"Por recuperar",value:data?.audiences["Por recuperar"].total},{label:"Borradores guardados",value:data?.drafts.length},{label:"Autorizados para WhatsApp",value:undefined}].map(({label,value})=><section key={label} className={card}><p className="alento-ui-body text-neutral-600">{label}</p><b className="mt-1 block text-3xl tabular-nums">{count(value)}</b>{label==="Autorizados para WhatsApp"&&<p className="text-xs text-neutral-500">Pendiente de verificar</p>}</section>)}</div>
      <div className="grid items-start gap-4 xl:grid-cols-2"><section className={card}><h3 className="text-lg font-black">Audiencias comerciales</h3><p className="alento-ui-body mt-1 text-neutral-600">Misma clasificación que Clientes. Teléfono registrado no equivale a autorización.</p><div className="mt-3 space-y-2">{segments.map(segment=><button type="button" disabled={busy||showEditor} key={segment} onClick={()=>newDraft(segment)} className={"flex w-full items-center gap-3 rounded-xl border p-3 text-left hover:bg-neutral-50 "+(segment==="Por recuperar"?"border-red-200 bg-red-50":"border-neutral-200")}><Users size={20} className="shrink-0 text-[var(--brand-red)]"/><span className="min-w-0 flex-1"><b className="block">{labels[segment]}</b><span className="alento-ui-body block text-neutral-600">{descriptions[segment]}</span></span><span className="shrink-0 text-right"><b className="block tabular-nums">{count(data?.audiences[segment].total)}</b><span className="block text-xs text-neutral-600">{count(data?.audiences[segment].withPhone)} con teléfono</span></span><ArrowRight size={17} className="shrink-0 text-[var(--brand-red)]"/></button>)}</div></section>
      <section className={card}><h3 className="text-lg font-black">Biblioteca de plantillas</h3><p className="alento-ui-body mt-1 text-neutral-600">Diseña varios mensajes para cada segmento.</p><div className="mt-3 divide-y divide-neutral-100">{data?.drafts.slice(0,5).map(row=><button type="button" key={row.id} disabled={showEditor||busy} onClick={()=>edit(row)} className="flex w-full items-center gap-3 py-3 text-left"><FileText size={20} className="shrink-0 text-[var(--brand-red)]"/><span className="min-w-0 flex-1"><b className="block truncate">{row.title}</b><span className="text-xs text-neutral-600">{labels[row.segment]} · Borrador</span></span><ArrowRight size={16}/></button>)}</div>{data?.drafts.length===0&&<p className="py-6 text-center text-sm text-neutral-600">Todavía no hay borradores. Crea tu primera plantilla.</p>}<button type="button" className={secondary+" mt-3"} onClick={()=>openTab("templates")}>Ver biblioteca <ArrowRight size={16}/></button></section></div>
    </>}
    {tab==="templates"&&<div className="grid items-start gap-4 xl:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.15fr)]"><section className={card}><h3 className="text-lg font-black">Biblioteca de borradores</h3><p className="alento-ui-body text-neutral-600">Categoría Marketing · pendiente de aprobación externa.</p><div className="mt-3 divide-y divide-neutral-100">{data?.drafts.map(row=><button type="button" key={row.id} disabled={busy||showEditor} onClick={()=>edit(row)} className="flex w-full items-center gap-2 py-3 text-left"><FileText size={20} className="shrink-0 text-[var(--brand-red)]"/><span className="min-w-0 flex-1"><b className="block break-words">{row.title}</b><span className="block break-words text-xs text-neutral-600">{row.name} · {labels[row.segment]}</span></span><span className="rounded-lg bg-[#ffcc00]/20 px-2 py-1 text-xs font-semibold">Borrador</span></button>)}</div>{data?.drafts.length===0&&<p className="py-6 text-center text-sm text-neutral-600">Sin borradores guardados.</p>}</section>
      <section className={card}>{showEditor?<><h3 className="text-lg font-black">{editing?"Editar borrador":"Nueva plantilla comercial"}</h3><fieldset disabled={busy} className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="alento-ui-control">Título interno<input className={input} value={draft.title} maxLength={100} onChange={e=>change("title",e.target.value)} placeholder="Te extrañamos en Alentó"/></label>
      <label className="alento-ui-control">Nombre técnico en Meta<input className={input} value={draft.name} maxLength={128} onChange={e=>change("name",e.target.value)} placeholder="recuperar_clientes_v1"/></label>
      <label className="alento-ui-control">Segmento recomendado<select className={input} value={draft.segment} onChange={e=>change("segment",e.target.value as MarketingSegment)}>{segments.map(s=><option key={s} value={s}>{labels[s]}</option>)}</select></label>
      <label className="alento-ui-control">Idioma<select className={input} value={draft.language} onChange={e=>change("language",e.target.value)}><option value="es">Español (es)</option><option value="es_CO">Español Colombia (es_CO)</option></select></label>
      <label className="alento-ui-control sm:col-span-2">Encabezado<select className={input} value={draft.headerType} onChange={e=>change("headerType",e.target.value)}><option value="NONE">Sin imagen</option><option value="IMAGE">Imagen (se prepara en Meta)</option></select></label>
      <label className="alento-ui-control sm:col-span-2">Mensaje · {draft.body.length}/1024<textarea className={input+" min-h-32"} value={draft.body} maxLength={1024} onChange={e=>change("body",e.target.value)} placeholder="Hola, {{1}}. ¡Tu próxima pizza te espera!"/><span className="alento-ui-body mt-1 block text-neutral-600">Usa {"{{1}}"} para el nombre del cliente.</span></label>
      <label className="alento-ui-control sm:col-span-2">Pie de mensaje (opcional)<input className={input} maxLength={60} value={draft.footer} onChange={e=>change("footer",e.target.value)} placeholder="Responde BAJA si no deseas promociones."/></label>
      <label className="alento-ui-control">Texto del botón<input className={input} value={draft.buttonLabel} maxLength={25} onChange={e=>change("buttonLabel",e.target.value)}/></label>
      <label className="alento-ui-control">URL fija del botón<input className={input} value={draft.buttonUrl} maxLength={512} onChange={e=>change("buttonUrl",e.target.value)}/></label></fieldset>
      <div className="mt-4 rounded-2xl bg-neutral-100 p-3"><p className="mb-2 text-xs font-bold uppercase text-neutral-600">Vista previa ilustrativa</p><div className="max-w-sm rounded-xl bg-white p-3 shadow-sm">{draft.headerType==="IMAGE"&&<div className="mb-2 rounded-lg border border-dashed border-neutral-300 p-4 text-center text-xs text-neutral-600">Imagen a cargar en Meta</div>}<p className="whitespace-pre-wrap break-words text-sm">{draft.body.replaceAll("{{1}}","Cliente ejemplo")||"Aquí aparecerá tu mensaje."}</p>{draft.footer&&<p className="mt-2 break-words text-xs text-neutral-500">{draft.footer}</p>}{draft.buttonLabel&&<div className="mt-3 border-t border-neutral-100 pt-2 text-center text-sm font-bold text-[var(--brand-red)]">{draft.buttonLabel}</div>}</div></div>
      <div className="mt-4 flex flex-wrap justify-end gap-2"><button type="button" className={secondary} disabled={busy} onClick={()=>{setShowEditor(false);setEditing(null);}}>Cancelar</button><button type="button" className={primary} disabled={busy||!draft.name.trim()||!draft.title.trim()||!draft.body.trim()} onClick={()=>void save()}>{busy?"Guardando…":"Guardar borrador"}</button></div></>:<><h3 className="text-lg font-black">Prepara tu próxima campaña</h3><p className="alento-ui-body mt-2 text-neutral-600">Guarda un borrador por cada mensaje comercial. Luego registra su versión oficial en WhatsApp Manager y sincroniza Chatwoot. Las imágenes, variables y botones deben coincidir con la versión aprobada.</p><a href="https://business.facebook.com/wa/manage/home/" target="_blank" rel="noreferrer" className={secondary+" mt-4"}>Abrir WhatsApp Manager <ArrowRight size={16}/></a></>}</section></div>}
    {tab==="history"&&<section className={card}><h3 className="text-lg font-black">Historial de campañas</h3><p className="py-8 text-center text-sm text-neutral-600">La cola comercial y su historial aún no están habilitados. No se han generado campañas desde este módulo.</p></section>}
  </div>;
}
