"use client";
import { useCallback,useSyncExternalStore } from "react";
const prefix="alento:inventory:preferences:v1:";
const eventName="alento:inventory:preference";
const transient=new Map<string,string>();
// Guarda únicamente preferencias de presentación. Nunca formularios ni cantidades.
export function useInventoryPreference(name:string,fallback=""){
  const key=prefix+name;
  const subscribe=useCallback((notify:()=>void)=>{
    function onStorage(event:StorageEvent){if(event.key===key||event.key===null)notify();}
    function onPreference(event:Event){if((event as CustomEvent<string>).detail===key)notify();}
    window.addEventListener("storage",onStorage);
    window.addEventListener(eventName,onPreference);
    return ()=>{window.removeEventListener("storage",onStorage);window.removeEventListener(eventName,onPreference);};
  },[key]);
  const getSnapshot=useCallback(()=>{
    if(typeof window==="undefined")return fallback;
    if(transient.has(key))return transient.get(key)??fallback;
    try{return window.localStorage.getItem(key)??fallback;}
    catch{return transient.get(key)??fallback;}
  },[key,fallback]);
  const getServerSnapshot=useCallback(()=>fallback,[fallback]);
  const value=useSyncExternalStore(subscribe,getSnapshot,getServerSnapshot);
  const setValue=useCallback((next:string)=>{
    transient.set(key,next);
    try{window.localStorage.setItem(key,next);transient.delete(key);}catch{/* La memoria temporal permite seguir operando. */}
    window.dispatchEvent(new CustomEvent(eventName,{detail:key}));
  },[key]);
  return [value,setValue] as const;
}
