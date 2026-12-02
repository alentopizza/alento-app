"use client";
import { useEffect, useRef, useId, type ReactNode } from "react";
import { X, CircleCheck, AlertTriangle, Package, ChefHat } from "lucide-react";
export function InventoryDialog({title,description,wide,full=false,production=false,busy,error,onClose,children}:{title:string;description:string;wide:boolean;full?:boolean;production?:boolean;busy:boolean;error:string;onClose:()=>void;children:ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null);
  const titleId=useId(),descriptionId=useId();
  useEffect(()=>{
    const node=dialog.current;
    if(!node)return;
    const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
    node.showModal();
    return ()=>{if(node.open)node.close();if(previous?.isConnected)previous.focus();};
  },[]);
  return <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId} onCancel={e=>{e.preventDefault();if(!busy)onClose();}} className={"m-auto max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-2xl border border-neutral-200 bg-white p-0 text-neutral-950 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm "+(full?"w-[96vw] max-w-[1440px]":"w-[calc(100%-2rem)] "+(wide?"max-w-5xl":"max-w-xl"))}>
    <div className="sticky top-0 z-30 border-b border-neutral-200 bg-white px-4 py-4 sm:px-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3"><span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-xl "+(production?"bg-[var(--brand-red)] text-white":"bg-red-50 text-red-700")}>{production?<ChefHat size={25} aria-hidden="true"/>:<Package size={22} aria-hidden="true"/>}</span><div className={"min-w-0 "+(production?"border-l-2 border-[#ffcc00] pl-3":"")}><h2 id={titleId} className="alento-ui-title uppercase">{title}</h2><p id={descriptionId} className="mt-1 alento-ui-body text-neutral-600">{description}</p></div></div>
        <button type="button" aria-label="Cerrar modal" disabled={busy} onClick={onClose} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 hover:bg-neutral-200 disabled:opacity-50"><X size={20}/></button>
      </div>
      {error&&<p role="alert" className="mt-2 rounded-lg border border-red-200 bg-red-50 p-2 alento-ui-body text-red-800">{error}</p>}
    </div>
    <div className="p-4 sm:p-5">{children}</div>
  </dialog>;
}

const NOTICE_DURATION=3000;

export function InventoryToast({message,success,onClose}:{message:string;success:boolean;onClose:()=>void}){
  const card=useRef<HTMLDivElement>(null);
  const progress=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const timer=success?window.setTimeout(onClose,NOTICE_DURATION):undefined;
    const animations:Animation[]=[];
    if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      const node=card.current;
      if(node&&typeof node.animate==="function"){
        animations.push(success
          ?node.animate([{opacity:0,transform:"translateY(-8px)",offset:0},{opacity:1,transform:"translateY(0)",offset:0.07},{opacity:1,transform:"translateY(0)",offset:0.92},{opacity:0,transform:"translateY(-6px)",offset:1}],{duration:NOTICE_DURATION,fill:"both",easing:"linear"})
          :node.animate([{opacity:0,transform:"translateY(-8px)"},{opacity:1,transform:"translateY(0)"}],{duration:180,easing:"ease-out"}));
      }
      if(success&&progress.current&&typeof progress.current.animate==="function"){
        animations.push(progress.current.animate([{transform:"scaleX(1)"},{transform:"scaleX(0)"}],{duration:NOTICE_DURATION,fill:"forwards",easing:"linear"}));
      }
    }
    return ()=>{if(timer!==undefined)window.clearTimeout(timer);animations.forEach(animation=>animation.cancel());};
  },[message,success,onClose]);
  const Icon=success?CircleCheck:AlertTriangle;
  return <div ref={card} className={"pointer-events-auto relative overflow-hidden rounded-2xl border bg-white text-neutral-950 shadow-xl "+(success?"border-emerald-100":"border-red-200")}>
    <div className="flex items-start gap-3 p-3.5">
      <div className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-full "+(success?"bg-emerald-50 text-emerald-700":"bg-red-50 text-red-700")}><Icon size={22} aria-hidden="true"/></div>
      <div role={success?"status":"alert"} aria-atomic="true" className="min-w-0 flex-1">
        <p className="alento-ui-status">{success?"Operación exitosa":"No se pudo completar"}</p>
        <p className="mt-0.5 break-words alento-ui-control text-neutral-600">{message}</p>
      </div>
      <button type="button" onClick={onClose} aria-label="Cerrar notificación" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950"><X size={18} aria-hidden="true"/></button>
    </div>
    {success&&<div className="mx-3.5 mb-2 h-1 overflow-hidden rounded-full bg-emerald-100 motion-reduce:hidden" aria-hidden="true"><div ref={progress} className="h-full origin-left rounded-full bg-emerald-500"/></div>}
  </div>;
}

