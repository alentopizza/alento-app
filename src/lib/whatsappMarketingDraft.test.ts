import { describe, expect, it } from "vitest";
import { parseWhatsAppMarketingDraft } from "./whatsappMarketingDraft";
const valid={name:"recuperar_v1",title:"Recuperación",segment:"Por recuperar",language:"es",headerType:"IMAGE",body:"Hola, {{1}}. ¡Te esperamos!",footer:"",buttonLabel:"Pide ahora",buttonUrl:"https://alentopizza.com/menu"};
describe("borradores comerciales",()=>{
  it("permite la variable nombre y botón oficial",()=>expect(parseWhatsAppMarketingDraft(valid)).toEqual(valid));
  it("rechaza nombres, variables y destinos inválidos",()=>{
    for(const bad of [{name:"No válido"},{body:"Hola {{2}}"},{body:"Hola {{1}"},{segment:"unknown"},{buttonUrl:"https://alentopizza.com.evil.example"},{buttonUrl:"javascript:alert(1)"},{buttonLabel:""}])expect(()=>parseWhatsAppMarketingDraft({...valid,...bad})).toThrow();
  });
});
