import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireStaffSession } from "@/lib/auth";
import { reportOperationalIncident } from "@/lib/observability";
import { TRACE_PAGE_SIZE, traceFilters } from "@/lib/inventoryTracePolicy";

const fail=(error:string,status=400)=>NextResponse.json({error},{status});

type DirectLine={id:number;quantity:number;unitPrice:string;lineTotal:string};
type SaleRow={orderId:number;lastId:number;lastAt:Date;out:string;returned:string;note:string;source:string|null;sequenceNumber:number|null;status:string|null;directTotal:string|null;lines:DirectLine[]|null};
type SaleSummary={orders:number;valuedOrders:number;directTotal:string};

export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  try{await requireStaffSession(["ADMIN","CASHIER"]);}catch(e){return fail("Sin acceso.",e instanceof Error&&e.message==="FORBIDDEN"?403:401);}
  const {id:rawId}=await params;
  const itemId=Number(rawId);
  if(!/^\d+$/.test(rawId)||!Number.isSafeInteger(itemId)||itemId<=0||itemId>2147483647)return fail("Referencia inválida.");
  let filters:ReturnType<typeof traceFilters>;
  try{filters=traceFilters(request.nextUrl.searchParams);}catch(e){return fail(e instanceof Error?e.message:"Filtros inválidos.");}
  const {from,until,view,kind,page}=filters;
  const take=TRACE_PAGE_SIZE;
  const skip=(page-1)*take;
  const interval={...(from?{gte:from}:{}),...(until?{lt:until}:{})};
  const movementWhere={itemId,createdAt:interval};
  const purchaseWhere={itemId,receivedAt:interval};
  // Lectura del mapa capturado por pedido. No se usan nombres, precios del menú actual,
  // ni valores de combos para atribuir ingresos a una bebida. Las líneas son las VIGENTES
  // del pedido, no snapshots monetarios por movimiento.
  const salesCte=Prisma.sql`
    WITH related AS (
      SELECT m."orderId", MAX(m.id) AS "lastId",
        COALESCE(SUM(-m.quantity) FILTER (WHERE m.kind='SALE'),0) AS "out",
        COALESCE(SUM(m.quantity) FILTER (WHERE m.kind='SALE_RETURN'),0) AS returned
      FROM "InventoryMovement" m
      WHERE m."itemId"=${itemId} AND m."orderId" IS NOT NULL
        AND m.kind IN ('SALE','SALE_RETURN')
        ${from?Prisma.sql`AND m."createdAt">=${from}`:Prisma.empty}
        ${until?Prisma.sql`AND m."createdAt"<${until}`:Prisma.empty}
      GROUP BY m."orderId"
    ), direct AS (
      SELECT r."orderId", SUM(oi."lineTotal") AS total,
        jsonb_agg(jsonb_build_object('id',oi.id,'quantity',oi.quantity,
          'unitPrice',oi."unitPrice"::text,'lineTotal',oi."lineTotal"::text) ORDER BY oi.id) AS lines
      FROM related r
      JOIN "InventoryOrderTracking" t ON t."orderId"=r."orderId"
      JOIN "OrderItem" oi ON oi."orderId"=r."orderId"
      WHERE oi.configuration->>'kind'='STANDARD' AND oi.quantity>0
        AND (oi."productId" IS NOT NULL OR jsonb_typeof(oi.configuration->'productId')='number')
        AND t.mapping->>COALESCE(oi."productId"::text,oi.configuration->>'productId')=${String(itemId)}
      GROUP BY r."orderId"
    )`;
  try{
    const result=await prisma.$transaction(async tx=>{
      const item=await tx.inventoryItem.findUnique({where:{id:itemId},select:{id:true,name:true,category:true,unit:true,balance:true,minimum:true,beverageLink:{select:{active:true,activatedAt:true}}}});
      if(!item)return null;
      const [groups,buys,paid,latest,sales]=await Promise.all([
        tx.inventoryMovement.groupBy({by:["kind"],where:movementWhere,_sum:{quantity:true},_count:{_all:true}}),
        tx.inventoryPurchase.aggregate({where:purchaseWhere,_sum:{quantity:true,amount:true},_count:{_all:true}}),
        tx.inventoryPurchase.aggregate({where:{...purchaseWhere,paidAt:{not:null}},_sum:{amount:true}}),
        tx.inventoryPurchase.findFirst({where:{itemId},orderBy:[{receivedAt:"desc"},{id:"desc"}],select:{quantity:true,amount:true,receivedAt:true}}),
        tx.$queryRaw<SaleSummary[]>`${salesCte}
          SELECT COUNT(r."orderId")::int AS orders,
            (COUNT(d."orderId") FILTER (WHERE r."out">0 AND o.status NOT IN ('DRAFT','CANCELED')))::int AS "valuedOrders",
            COALESCE(SUM(d.total) FILTER (WHERE r."out">0 AND o.status NOT IN ('DRAFT','CANCELED')),0)::text AS "directTotal"
          FROM related r LEFT JOIN direct d ON d."orderId"=r."orderId"
          LEFT JOIN "Order" o ON o.id=r."orderId"`
      ]);
      const totalFor=(k:string)=>groups.find(g=>g.kind===k)?._sum.quantity?.toString()??"0";
      const bought=buys._sum.amount??new Prisma.Decimal(0);
      const paidAmount=paid._sum.amount??new Prisma.Decimal(0);
      const summary={
        boughtQuantity:buys._sum.quantity?.toString()??"0", boughtAmount:bought.toString(),
        purchaseCount:buys._count._all, paidAmount:paidAmount.toString(), pendingAmount:bought.minus(paidAmount).toString(),
        salesOut:new Prisma.Decimal(totalFor("SALE")).negated().toString(),
        salesReturned:totalFor("SALE_RETURN"), manualOut:new Prisma.Decimal(totalFor("OUT")).negated().toString(),
        countDelta:totalFor("COUNT"), saleOrders:sales[0]?.orders??0, valuedOrders:sales[0]?.valuedOrders??0,
        directTotal:sales[0]?.directTotal??"0",
        lastCost:latest&&latest.quantity.gt(0)?latest.amount.dividedBy(latest.quantity).toDecimalPlaces(2).toString():null,
        lastCostAt:latest?.receivedAt??null,
      };
      if(view==="PURCHASES"){
        const rows=await tx.inventoryPurchase.findMany({where:purchaseWhere,orderBy:[{receivedAt:"desc"},{id:"desc"}],skip,take,select:{id:true,quantity:true,amount:true,packages:true,supplier:true,condition:true,invoice:true,expiresAt:true,receivedAt:true,paidAt:true,paymentMethod:true,cashExpenseId:true}});
        return {item,summary,view,page,take,total:buys._count._all,rows:rows.map(p=>({...p,unitCost:p.quantity.gt(0)?p.amount.dividedBy(p.quantity).toDecimalPlaces(2).toString():null}))};
      }
      if(view==="SALES"){
        const rows=await tx.$queryRaw<SaleRow[]>`${salesCte}
          SELECT r."orderId",r."lastId",m."createdAt" AS "lastAt",r."out"::text AS "out",
            r.returned::text AS returned,m.note,o.source::text AS source,o."sequenceNumber",o.status::text AS status,
            d.total::text AS "directTotal",d.lines
          FROM related r JOIN "InventoryMovement" m ON m.id=r."lastId"
          LEFT JOIN "Order" o ON o.id=r."orderId" LEFT JOIN direct d ON d."orderId"=r."orderId"
          ORDER BY r."lastId" DESC LIMIT ${take} OFFSET ${skip}`;
        return {item,summary,view,page,take,total:summary.saleOrders,rows};
      }
      const where={...movementWhere,...(kind?{kind}:{})};
      const rows=await tx.inventoryMovement.findMany({where,orderBy:[{createdAt:"desc"},{id:"desc"}],skip,take,select:{id:true,kind:true,quantity:true,balanceAfter:true,note:true,actorName:true,orderId:true,createdAt:true,purchase:{select:{id:true,amount:true,quantity:true,invoice:true,supplier:true}}}});
      const total=groups.filter(g=>!kind||g.kind===kind).reduce((sum,g)=>sum+g._count._all,0);
      return {item,summary,view,page,take,total,rows};
    },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:15000});
    if(!result)return fail("Insumo no encontrado.",404);
    return NextResponse.json(result,{headers:{"Cache-Control":"private, no-store"}});
  }catch(e){
    await reportOperationalIncident({level:"ERROR",category:"INVENTORY",code:"INVENTORY_TRACE_FAILED",message:"No fue posible consultar la ficha del insumo.",source:"api/inventario/trace"});
    return fail("No fue posible consultar la ficha. Intenta actualizar.",500);
  }
}
