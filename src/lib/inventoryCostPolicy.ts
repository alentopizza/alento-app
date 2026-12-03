// Cantidades en milésimas y cálculo de costo con doce decimales de COP; base inicial de ocho decimales.
export type CostBasis = {balance:string;unitCost:string};
export type CostMovement = {kind:string;quantity:string;balanceAfter:string;orderId:number|null;purchaseAmount:string|null;initialUnitCost?:string|null;productionAmount?:string|null;productionRestoreCost?:string|null};
const Q=BigInt(1000), C=BigInt(100000000), INTERNAL=BigInt(10000);
function scaled(value:string,places:number):bigint {
  const match=/^(-?)(\d+)(?:\.(\d+))?$/.exec(value);
  if(!match || (match[3]??"").length>places)throw new Error("Decimal de inventario inválido.");
  return BigInt(match[1]+match[2]+(match[3]??"").padEnd(places,"0"));
}
function format(n:bigint,places:number){
  const sign=n<BigInt(0)?"-":"";const s=(n<BigInt(0)?-n:n).toString().padStart(places+1,"0");
  return sign+s.slice(0,-places)+"."+s.slice(-places);
}
function div(n:bigint,d:bigint){return (n+d/BigInt(2))/d;}
export function parseInitialCost(value:unknown){
  if(typeof value!=="string"||!/^\d{1,10}(?:\.\d{1,8})?$/.test(value))throw new Error("Ingresa un costo positivo por unidad base, con hasta 8 decimales.");
  const cost=scaled(value,8);
  if(cost<=BigInt(0)||cost>BigInt(9999999999)*C)throw new Error("Costo fuera del rango permitido.");
  return format(cost,8);
}
type Lot={quantity:bigint;cost:bigint|null};
export function calculateInventoryCost(basis:CostBasis|null,movements:Iterable<CostMovement>,currentBalance:string){
  let balance=basis?scaled(basis.balance,3):BigInt(0);
  let avg:bigint|null=basis?scaled(basis.unitCost,8)*INTERNAL:null;
  const sales=new Map<number,Lot[]>();
  for(const m of movements){
    const delta=scaled(m.quantity,3), after=scaled(m.balanceAfter,3), before=balance;
    if(before+delta!==after){avg=null;sales.clear();balance=after;continue;}
    if(m.kind==="SALE"&&delta<BigInt(0)&&m.orderId!=null){
      const lots=sales.get(m.orderId)??[];
      lots.push({quantity:-delta,cost:before>=-delta?avg:null});sales.set(m.orderId,lots);
    }
    let returnedCost:bigint|null=null;
    if(m.kind==="SALE_RETURN"&&delta>BigInt(0)&&m.orderId!=null){
      const lots=sales.get(m.orderId)??[];
      let remaining=delta, sum=BigInt(0), known=true;
      // Reintegra las últimas salidas aún no reintegradas del mismo pedido.
      while(remaining>BigInt(0)&&lots.length){
        const lot=lots[lots.length-1];const take=lot.quantity<remaining?lot.quantity:remaining;
        if(lot.cost===null)known=false;else sum+=take*lot.cost;
        lot.quantity-=take;remaining-=take;if(lot.quantity===BigInt(0))lots.pop();
      }
      if(known&&remaining===BigInt(0))returnedCost=div(sum,delta);
      if(!lots.length)sales.delete(m.orderId);
    }
    if(after<=BigInt(0)){avg=null;}
    else if(m.kind==="PRODUCTION_REVERSAL"||m.kind==="MANUAL_REVERSAL"){avg=m.productionRestoreCost==null?null:scaled(m.productionRestoreCost,12);}
    else if(m.kind==="INITIAL"&&delta>BigInt(0)){
      const incoming=m.initialUnitCost==null?null:scaled(m.initialUnitCost,8)*INTERNAL;
      if(incoming===null||incoming<=BigInt(0))avg=null;
      else if(before<=BigInt(0))avg=incoming;
      else if(avg!==null)avg=div(before*avg+delta*incoming,after);
    }
    else if((m.kind==="PURCHASE"||m.kind==="PRODUCTION_IN")&&delta>BigInt(0)){
      const value=m.kind==="PURCHASE"?m.purchaseAmount:m.productionAmount;
      const amount=value==null?BigInt(0):scaled(value,2)*BigInt(1000000)*INTERNAL;
      if(amount<=BigInt(0))avg=null;
      else if(before<=BigInt(0))avg=div(amount*Q,delta);
      else if(avg!==null)avg=div(before*avg+amount*Q,after);
    }else if(m.kind==="SALE_RETURN"&&delta>BigInt(0)){
      if(returnedCost===null)avg=null;
      else if(before<=BigInt(0))avg=returnedCost;
      else if(avg!==null)avg=div(before*avg+delta*returnedCost,after);
    }else if(delta>BigInt(0)||!["COUNT","OUT","SALE","PRODUCTION_OUT"].includes(m.kind)){
      // Un aumento de conteo no demuestra costo; requiere nueva valoración administrativa.
      avg=null;
    }
    balance=after;
  }
  const actual=scaled(currentBalance,3);
  if(actual!==balance)avg=null;
  if(actual<=BigInt(0))return {averageCost:null,inventoryValue:actual===BigInt(0)?"0.00":null};
  if(avg===null||avg<=BigInt(0))return {averageCost:null,inventoryValue:null};
  return {averageCost:format(avg,12),inventoryValue:format(div(actual*avg,Q*BigInt(1000000)*INTERNAL),2)};
}
