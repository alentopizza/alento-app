export const ACTIVATION_NOTE="Conteo inicial para activar descuento automático";
export const bogotaDate=(value:Date)=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bogota",year:"numeric",month:"2-digit",day:"2-digit"}).format(value);
export type VoidCandidate={id:number;kind:string;note:string;createdAt:Date;voidedAt:Date|null;orderId:number|null;productionBatchId:number|null;reversalOfId:number|null};
export type OpenSession={id:number;openedAt:Date};
export function voidBlock(m:VoidCandidate,latestId:number|null,session:OpenSession|null,now:Date,basis:{lastMovementId:number|null;createdAt:Date}|null){
 if(m.voidedAt)return "Movimiento ya anulado.";
 if(!["PURCHASE","COUNT","OUT","INITIAL"].includes(m.kind)||m.orderId!==null||m.productionBatchId!==null||m.reversalOfId!==null||m.note===ACTIVATION_NOTE)return "Este movimiento se corrige desde su operación de origen.";
 if(bogotaDate(m.createdAt)!==bogotaDate(now)||m.createdAt>now)return "Solo se pueden anular movimientos del día actual.";
 if(!session||m.createdAt<session.openedAt)return "El movimiento debe pertenecer a la sesión de Caja abierta.";
 if(m.id!==latestId)return "Hay movimientos posteriores en esta referencia.";
 if(basis&&((basis.lastMovementId??0)>=m.id||basis.createdAt>m.createdAt))return "Hay una valoración posterior a este movimiento.";
 return null;
}
