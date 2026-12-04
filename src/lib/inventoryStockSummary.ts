import { Prisma } from "@prisma/client";
export type StockValuation={averageCost:string|null;inventoryValue:string|null;referenceCost?:string|null};
export type ValuedStock={category:string;balance:string;minimum:string;valuation:StockValuation};
type Bucket={value:Prisma.Decimal;positive:number;valued:number;negative:number};
const bucket=():Bucket=>({value:new Prisma.Decimal(0),positive:0,valued:0,negative:0});
function add(b:Bucket,i:ValuedStock){
  const balance=new Prisma.Decimal(i.balance);
  if(balance.lt(0)){b.negative++;return;}
  if(balance.isZero())return;
  b.positive++;
  if(i.valuation.inventoryValue!==null){b.valued++;b.value=b.value.plus(i.valuation.inventoryValue);}
}
function output(b:Bucket){
  return {value:b.positive>0&&b.valued===0?null:b.value.toFixed(2),positive:b.positive,valued:b.valued,unvalued:b.positive-b.valued,negative:b.negative};
}
export function stockFinancialSummary(items:ValuedStock[]){
  const total=bucket(),categories=new Map<string,Bucket>();
  let restock=new Prisma.Decimal(0),restockKnown=0,restockUnknown=0,empty=0,low=0;
  for(const i of items){
    add(total,i);
    const group=categories.get(i.category)??bucket();add(group,i);categories.set(i.category,group);
    const balance=new Prisma.Decimal(i.balance),minimum=new Prisma.Decimal(i.minimum);
    if(balance.lte(0))empty++;
    else if(balance.lte(minimum))low++;
    if(balance.lt(minimum)){
      if(i.valuation.averageCost===null)restockUnknown++;
      else{restockKnown++;restock=restock.plus(minimum.minus(balance).times(i.valuation.averageCost));}
    }
  }
  return {...output(total),coverage:total.positive?total.valued/total.positive*100:null,empty,low,
    restock:restockUnknown>0&&restockKnown===0?null:restock.toFixed(2),restockKnown,restockUnknown,
    categories:Array.from(categories,([category,b])=>({category,...output(b)}))};
}
export type StockFinancialSummary=ReturnType<typeof stockFinancialSummary>;
