"use client";
import { useCallback,useEffect,useState } from "react";
const prefix="alento:inventory:preferences:v1:";
const transient=new Map<string,string>();
// Solo preferencias visuales. No se sincronizan cambios de otras pestañas
// sobre una pantalla activa: podrían sustituir una receta sin guardar.
export function useInventoryPreference(name:string,fallback=""){
  const key=prefix+name;
  const [value,setState]=useState(fallback);
  useEffect(()=>{
    if(transient.has(key)){setState(transient.get(key)??fallback);return;}
    try{setState(window.localStorage.getItem(key)??fallback);}
    catch{setState(fallback);}
  },[key,fallback]);
  const setValue=useCallback((next:string)=>{
    setState(next);
    transient.set(key,next);
    try{window.localStorage.setItem(key,next);transient.delete(key);}
    catch{/* Sin almacenamiento persistente, se conserva la memoria temporal. */}
  },[key]);
  return [value,setValue] as const;
}
