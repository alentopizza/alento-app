import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireStaffSession } from "@/lib/auth";
import { staffAuditActor, writeAuditLog } from "@/lib/auditLog";
import { assertCashDateEditable, CASH_DATE_CLOSED_ERROR, CASH_SESSION_REQUIRED_ERROR, CASH_MOVEMENT_BEFORE_OPEN_ERROR } from "@/lib/cashRegisterLock";
import { reportOperationalIncident } from "@/lib/observability";
import { parseInitialCost } from "@/lib/inventoryCostPolicy";
import { commercialCatalog } from "@/lib/inventoryCommercial";
import { mappedCommercialIds } from "@/lib/inventoryCommercialPolicy";
import { inventoryValuations } from "@/lib/inventoryValuation";
import { stockFinancialSummary } from "@/lib/inventoryStockSummary";
import { inventoryCategoryOptions,reclassifyRecipeLines,type RecipeLine } from "@/lib/inventoryPizzaRecipePolicy";
import { INVENTORY_CATEGORIES, INVENTORY_UNITS, INVENTORY_PAYMENT_METHODS, stockKey, stockQuantity, stockDelta, purchaseAmount, purchaseOptionalText, inventoryEquivalence, inventoryStructureEditable } from "@/lib/inventoryPolicy";

const clean = (v: unknown, max = 160) => typeof v === "string" ? v.trim().slice(0,max) : "";
const fail = (error: string, status = 400) => NextResponse.json({error}, {status});
type Staff = Awaited<ReturnType<typeof requireStaffSession>>;
class InputError extends Error {}
function check<T>(fn: () => T): T { try { return fn(); } catch (e) { throw new InputError(e instanceof Error ? e.message : "Dato inválido."); } }
async function cashPayment(tx: Prisma.TransactionClient, staff: Staff, amount: number, name: string, purchaseId: number, method: string) {
  if (!INVENTORY_PAYMENT_METHODS.some(m => m === method)) throw new InputError("Selecciona el medio de pago.");
  // Mismo bloqueo de sesión que utiliza el cierre de Caja; invalida un cierre calculado antes de esta compra.
  await tx.$executeRaw`LOCK TABLE "CashRegisterSession" IN SHARE ROW EXCLUSIVE MODE`;
  const now = new Date();
  let session;
  try { session = await assertCashDateEditable(now, tx); } catch { throw new InputError("Abre Caja antes de registrar el pago. Si aún no pagaste, registra la compra pendiente."); }
  const expense = await tx.cashExpense.create({data:{category:"Insumos", subcategory:name, amount, occurredAt:now, note:`Compra de inventario #${purchaseId} · ${method}`, source:"INVENTORY_PURCHASE", planningType:"VARIABLE", createdByName:staff.name}});
  await tx.cashRegisterSession.update({where:{id:session.id}, data:{updatedAt:now}});
  await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"CASH_EXPENSE_CREATED",entityType:"CASH_EXPENSE",entityId:expense.id,summary:`Pago de compra de inventario #${purchaseId}`,after:expense,source:"api/inventario"});
  return {cashExpenseId:expense.id,paidAt:now,paymentMethod:method};
}
const stockItems=(tx:Prisma.TransactionClient)=>tx.inventoryItem.findMany({orderBy:{name:"asc"},include:{_count:{select:{movements:true,purchases:true,costBases:true}},beverageLink:{select:{productId:true,active:true}}}});
async function readStock(includeValuation:boolean){
  if(includeValuation){
    try{
      return await prisma.$transaction(async tx=>{
        const items=await stockItems(tx);
        const values=await inventoryValuations(tx,items);
        const valued=items.map(i=>({category:i.category,balance:i.balance.toFixed(3),minimum:i.minimum.toFixed(3),valuation:values.get(i.id)??{averageCost:null,inventoryValue:null}}));
        return {items,values,financialSummary:stockFinancialSummary(valued)};
      },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:20000});
    }catch{
      await reportOperationalIncident({level:"ERROR",category:"INVENTORY",code:"INVENTORY_VALUATION_SUMMARY_FAILED",message:"No fue posible consultar la valoración de existencias.",source:"api/inventario"});
    }
  }
  return {items:await stockItems(prisma),values:null,financialSummary:null};
}
export async function GET(request:NextRequest) {
  let staff: Staff;
  try { staff = await requireStaffSession(["ADMIN","CASHIER"]); } catch(e) { return fail("Sin acceso.",e instanceof Error && e.message==="FORBIDDEN"?403:401); }
  const admin = staff.roles.includes("ADMIN");
  const [stock,purchases,movements,legacyExpenses,pendingPurchases,beverages,recipes,pizzaRecipes,commercial] = await Promise.all([
    readStock(request.nextUrl.searchParams.get("valuation")==="1"),
    prisma.inventoryPurchase.findMany({take:100,orderBy:{id:"desc"},include:{item:{select:{name:true,unit:true}},movement:{select:{voidedAt:true}}}}),
    prisma.inventoryMovement.findMany({take:100,orderBy:{id:"desc"},include:{item:{select:{name:true,unit:true}}}}),
    admin ? prisma.cashExpense.findMany({where:{source:"MANUAL",category:{in:["Insumos","Otros"]},inventoryPurchase:{is:null}},take:100,orderBy:{occurredAt:"desc"},select:{id:true,amount:true,category:true,subcategory:true,note:true,occurredAt:true}}) : Promise.resolve([]),
    prisma.inventoryPurchase.findMany({where:{paidAt:null,movement:{voidedAt:null}},orderBy:{id:"asc"},include:{item:{select:{name:true,unit:true}}}}),
    prisma.product.findMany({where:{OR:[{type:"STANDARD",category:{slug:"bebidas"},active:true},{inventoryBeverageLink:{isNot:null}}]},orderBy:{name:"asc"},select:{id:true,name:true,active:true,inventoryBeverageLink:{select:{itemId:true,active:true,activatedAt:true}}}}),
    prisma.inventoryProductionRecipe.findMany({select:{config:true}}),
    prisma.inventoryPizzaRecipe.findMany({select:{kind:true,lines:true}}),
    commercialCatalog(prisma),
  ]);
  const inputRefs=new Set<number>(),outputRefs=new Set<number>(),commercialRefs=new Set<number>(),flavorRefs=new Set<number>();
  for(const r of recipes){const c=r.config as {inputs?:{itemId:number}[];outputs?:{itemId:number}[]};for(const x of c.inputs??[])inputRefs.add(x.itemId);for(const x of c.outputs??[])outputRefs.add(x.itemId);}
  for(const r of pizzaRecipes)for(const line of r.lines as RecipeLine[]){commercialRefs.add(line.itemId);if(r.kind==="FLAVOR")flavorRefs.add(line.itemId);}
  const activeCommercial=new Set(mappedCommercialIds(commercial.active)),eligibleCommercial=new Set(mappedCommercialIds(commercial.eligible));
  const editableItems=stock.items.map(({_count,beverageLink,...i})=>{
    const usage={beverageLinked:Boolean(beverageLink),productionInput:inputRefs.has(i.id),productionOutput:outputRefs.has(i.id),commercialLinked:commercialRefs.has(i.id),flavorLinked:flavorRefs.has(i.id)};
    const structural=inventoryStructureEditable(Number(i.balance),Boolean(_count.movements||_count.purchases||_count.costBases),usage.beverageLinked||usage.productionInput||usage.productionOutput||usage.commercialLinked||i.autoCommercial);
    return {...i,automaticDiscount:Boolean(beverageLink?.active)||activeCommercial.has(i.id),commercialEligible:eligibleCommercial.has(i.id),canChangeUnit:structural,categoryOptions:inventoryCategoryOptions(i,{...usage,structural}),canRename:!usage.productionOutput,...(stock.values?{valuation:stock.values.get(i.id)}:{})};
  });
  const pending = await prisma.inventoryPurchase.aggregate({where:{paidAt:null,movement:{voidedAt:null}},_sum:{amount:true}});
  let cashPaymentAvailable = true;
  try { await assertCashDateEditable(new Date()); }
  catch (e) {
    if (!(e instanceof Error) || ![CASH_DATE_CLOSED_ERROR,CASH_SESSION_REQUIRED_ERROR,CASH_MOVEMENT_BEFORE_OPEN_ERROR].includes(e.message)) throw e;
    cashPaymentAvailable = false;
  }
  return NextResponse.json({items:editableItems,purchases,movements,legacyExpenses,pendingPurchases,beverages,admin,cashPaymentAvailable,pending:Number(pending._sum.amount??0),financialSummary:stock.financialSummary},{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(request: NextRequest) {
  let staff: Staff;
  try { staff = await requireStaffSession(["ADMIN","CASHIER"]); } catch(e) { return fail("Sin acceso.",e instanceof Error && e.message==="FORBIDDEN"?403:401); }
  let body;
  try { body = await request.json(); } catch { return fail("Solicitud inválida."); }
  if (!body || typeof body !== "object") return fail("Solicitud inválida.");
  const action = clean(body.action);
  const admin = staff.roles.includes("ADMIN");
  try {
    if(action==="CONFIGURE_COMMERCIAL"){
      if(!admin)return fail("Solo administración puede configurar el descuento automático.",403);
      const readIds=(value:unknown)=>{
        if(!Array.isArray(value)||value.length>1000||value.some(id=>typeof id!=="number"||!Number.isSafeInteger(id)||id<=0||id>2147483647)||new Set(value).size!==value.length)throw new InputError("Selección de referencias inválida.");
        return (value as number[]).slice().sort((a,b)=>a-b);
      };
      const selected=readIds(body.itemIds),expected=readIds(body.expectedItemIds);
      await prisma.$transaction(async tx=>{
        await tx.$executeRaw`LOCK TABLE "InventoryPizzaRecipe" IN SHARE ROW EXCLUSIVE MODE`;
        await tx.$executeRaw`LOCK TABLE "InventoryBeverageLink" IN SHARE MODE`;
        const catalog=await commercialCatalog(tx);
        const current=catalog.items.filter(i=>i.autoCommercial).map(i=>i.id).sort((a,b)=>a-b);
        if(JSON.stringify(current)===JSON.stringify(selected))return;
        if(JSON.stringify(current)!==JSON.stringify(expected))throw new InputError("La configuración cambió. Actualiza antes de guardar.");
        const eligible=new Set(mappedCommercialIds(catalog.eligible));
        if(selected.some(id=>!eligible.has(id)))throw new InputError("Selecciona únicamente referencias de bases o acompañantes confirmados y vigentes.");
        const changes=catalog.items.filter(i=>i.autoCommercial!==selected.includes(i.id)).sort((a,b)=>a.id-b.id);
        for(const item of changes)await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id=${item.id} FOR UPDATE`;
        for(const item of changes){
          const active=selected.includes(item.id);
          const updated=await tx.inventoryItem.update({where:{id:item.id},data:{autoCommercial:active}});
          await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_ITEM_UPDATED",entityType:"INVENTORY_ITEM",entityId:item.id,before:{autoCommercial:item.autoCommercial},after:{autoCommercial:updated.autoCommercial},summary:(active?"Descuento comercial activado: ":"Descuento comercial pausado: ")+item.name,source:"api/inventario"});
        }
      },{timeout:30000});
      return NextResponse.json({ok:true});
    }
    if (action==="ACTIVATE_BEVERAGE" || action==="PAUSE_BEVERAGE") {
      if(!admin) return fail("Solo administración puede configurar el descuento automático.",403);
      const productId=Number(body.productId);
      if(!Number.isInteger(productId)||productId<=0) return fail("Producto inválido.");
      await prisma.$transaction(async tx=>{
        await tx.$executeRaw`LOCK TABLE "InventoryBeverageLink" IN SHARE ROW EXCLUSIVE MODE`;
        const previous=await tx.inventoryBeverageLink.findUnique({where:{productId}});
        if(action==="PAUSE_BEVERAGE"){
          if(!previous?.active) return;
          const updated=await tx.inventoryBeverageLink.update({where:{productId},data:{active:false}});
          await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_BEVERAGE_PAUSED",entityType:"INVENTORY_ITEM",entityId:updated.itemId,before:previous,after:updated,source:"api/inventario"});
          return;
        }
        if(previous?.active) return;
        const product=await tx.product.findFirst({where:{id:productId,active:true,type:"STANDARD",category:{slug:"bebidas"}},select:{name:true}});
        if(!product) throw new InputError("Selecciona una bebida activa del menú.");
        const open=await tx.order.count({where:{status:{notIn:["DRAFT","COMPLETED","CANCELED"]}}});
        if(open) throw new InputError("Finaliza o cancela los pedidos abiertos antes de activar un saldo inicial. Así evitamos contabilizar bebidas dos veces.");
        const initial=check(()=>stockQuantity(body.initialQuantity,"unidad",true));
        const minimum=check(()=>stockQuantity(body.minimum??0,"unidad",true));
        const requested=body.itemId==null||body.itemId===""?null:Number(body.itemId);
        if(requested!==null&&(!Number.isInteger(requested)||requested<=0))throw new InputError("Referencia inválida.");
        if(previous&&requested!==previous.itemId) throw new InputError("Reactiva la referencia original para conservar su historial.");
        let item= requested===null
          ? await tx.inventoryItem.create({data:{name:product.name,key:stockKey(product.name),category:"Bebidas",unit:"unidad",minimum}})
          : await tx.inventoryItem.findUnique({where:{id:requested}});
        if(!item||item.category!=="Bebidas"||item.unit!=="unidad")throw new InputError("La referencia debe ser una bebida contada en unidades.");
        if(requested===null) await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_ITEM_CREATED",entityType:"INVENTORY_ITEM",entityId:item.id,after:item,source:"api/inventario"});
        await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id = ${item.id} FOR UPDATE`;
        item=await tx.inventoryItem.findUniqueOrThrow({where:{id:item.id}});
        const owner=await tx.inventoryBeverageLink.findUnique({where:{itemId:item.id}});
        if(owner&&owner.productId!==productId)throw new InputError("La referencia ya está vinculada a otra bebida.");
        const beforeBalance=Number(item.balance);
        const {delta,after}=check(()=>stockDelta("COUNT",beforeBalance,initial));
        const requestKey=clean(body.requestKey,100);
        if(!/^[-a-zA-Z0-9]{16,100}$/.test(requestKey))throw new InputError("Referencia de solicitud inválida.");
        await tx.inventoryItem.update({where:{id:item.id},data:{balance:after,minimum}});
        const movement=await tx.inventoryMovement.create({data:{requestKey,requestHash:createHash("sha256").update(JSON.stringify(body)).digest("hex"),itemId:item.id,kind:"COUNT",quantity:delta,balanceAfter:after,note:"Conteo inicial para activar descuento automático",actorId:staff.userId,actorName:staff.name}});
        const link=await tx.inventoryBeverageLink.upsert({where:{productId},create:{productId,itemId:item.id},update:{active:true,activatedAt:new Date()}});
        await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_MOVEMENT_CREATED",entityType:"INVENTORY_MOVEMENT",entityId:movement.id,before:{balance:item.balance},after:movement,source:"api/inventario"});
        await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_BEVERAGE_ACTIVATED",entityType:"INVENTORY_ITEM",entityId:item.id,before:previous,after:link,source:"api/inventario"});
      });
      return NextResponse.json({ok:true});
    }
    if(action==="EDIT"){
      if(!admin)return fail("Solo administración puede editar insumos.",403);
      const itemId=Number(body.itemId);
      if(!Number.isSafeInteger(itemId)||itemId<=0)return fail("Referencia inválida.");
      const name=clean(body.name,80),category=clean(body.category),unit=clean(body.unit);
      if(!name||!INVENTORY_CATEGORIES.some(c=>c===category)||!INVENTORY_UNITS.some(u=>u===unit))return fail("Completa nombre, categoría y unidad.");
      const minimum=check(()=>stockQuantity(body.minimum,unit,true));
      const gramsPerLiter=unit==="unidad"?null:check(()=>inventoryEquivalence(body.gramsPerLiter));
      await prisma.$transaction(async tx=>{
        await tx.$executeRaw`LOCK TABLE "InventoryProductionRecipe" IN SHARE ROW EXCLUSIVE MODE`;
        await tx.$executeRaw`LOCK TABLE "InventoryPizzaRecipe" IN SHARE ROW EXCLUSIVE MODE`;
        await tx.$executeRaw`LOCK TABLE "InventoryBeverageLink" IN SHARE ROW EXCLUSIVE MODE`;
        await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id=${itemId} FOR UPDATE`;
        const item=await tx.inventoryItem.findUnique({where:{id:itemId},include:{_count:{select:{movements:true,purchases:true,costBases:true}},beverageLink:{select:{productId:true}}}});
        if(!item)throw new InputError("Insumo no encontrado.");
        if(body.expectedUnit!==item.unit||body.expectedName!==item.name||body.expectedCategory!==item.category||String(body.expectedMinimum)!==item.minimum.toString()||String(body.expectedEquivalence??"")!==(item.gramsPerLiter?.toString()??""))throw new InputError("La referencia cambió. Cierra el formulario y actualiza.");
        const recipes=await tx.inventoryProductionRecipe.findMany({select:{config:true}});
        const configs=recipes.map(r=>r.config as {inputs?:{itemId:number;recipeUnit?:string}[];outputs?:{itemId:number}[]});
        const output=configs.some(c=>c.outputs?.some(r=>r.itemId===itemId));
        const pizzaRecipes=await tx.inventoryPizzaRecipe.findMany();
        const linkedRecipes=pizzaRecipes.filter(r=>(r.lines as RecipeLine[]).some(l=>l.itemId===itemId));
        const productionInput=configs.some(c=>c.inputs?.some(r=>r.itemId===itemId));
        const usage={beverageLinked:Boolean(item.beverageLink),productionInput,productionOutput:output,commercialLinked:linkedRecipes.length>0,flavorLinked:linkedRecipes.some(r=>r.kind==="FLAVOR")};
        const structural=inventoryStructureEditable(Number(item.balance),Boolean(item._count.movements||item._count.purchases||item._count.costBases),usage.beverageLinked||usage.productionInput||usage.productionOutput||usage.commercialLinked||item.autoCommercial);
        if(output&&name!==item.name)throw new InputError("El nombre de una preparación vinculada está protegido.");
        if(unit!==item.unit&&!structural)throw new InputError("La unidad está protegida por historial o vinculaciones. Usa una equivalencia sin alterar sus registros.");
        if(!inventoryCategoryOptions(item,{...usage,structural}).includes(category))throw new InputError("La categoría no es compatible con el historial o las vinculaciones de esta referencia. Revisa las recetas, preparaciones o bebidas vinculadas.");
        if(gramsPerLiter===null&&configs.some(c=>c.inputs?.some(r=>r.itemId===itemId&&r.recipeUnit&&r.recipeUnit!==unit)))throw new InputError("La equivalencia está en uso en una receta. No se puede eliminar mientras esté vinculada.");
        const updated=await tx.inventoryItem.update({where:{id:itemId},data:{name,key:stockKey(name),category,unit,minimum,gramsPerLiter}});
        if(category!==item.category){
          for(const recipe of linkedRecipes){
            const lines=reclassifyRecipeLines(recipe.lines as RecipeLine[],itemId,category);
            const saved=await tx.inventoryPizzaRecipe.update({where:{key:recipe.key},data:{lines,revision:{increment:1}}});
            await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_PIZZA_RECIPE_SAVED",entityType:"INVENTORY_PIZZA_RECIPE",entityId:recipe.key,before:recipe,after:saved,summary:"Reclasificación de "+item.name+" · "+item.category+" → "+category,source:"api/inventario"});
          }
        }
        await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_ITEM_UPDATED",entityType:"INVENTORY_ITEM",entityId:itemId,before:item,after:updated,summary:category!==item.category?"Reclasificación · "+item.category+" → "+category:undefined,source:"api/inventario"});
      });
      return NextResponse.json({ok:true});
    }
    if (action==="CREATE") {
      if (!admin) return fail("Solo administración puede crear insumos.",403);
      const name=clean(body.name,80), category=clean(body.category),unit=clean(body.unit);
      if (!name || !INVENTORY_CATEGORIES.some(c=>c===category) || !INVENTORY_UNITS.some(u=>u===unit)) return fail("Completa nombre, categoría y unidad.");
      const minimum=check(()=>stockQuantity(body.minimum??0,unit,true));
      const gramsPerLiter=unit==="unidad"?null:check(()=>inventoryEquivalence(body.gramsPerLiter));
      const item=await prisma.$transaction(async tx=>{
        const created=await tx.inventoryItem.create({data:{name,key:stockKey(name),category,unit,minimum,gramsPerLiter}});
        await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_ITEM_CREATED",entityType:"INVENTORY_ITEM",entityId:created.id,summary:"Insumo creado: "+name,after:created,source:"api/inventario"});
        return created;
      });
      return NextResponse.json({item});
    }
    if (action==="PAY") {
      const id=Number(body.purchaseId);
      if (!Number.isInteger(id)||id<=0) return fail("Compra inválida.");
      await prisma.$transaction(async tx=>{
        await tx.$queryRaw`SELECT id FROM "InventoryPurchase" WHERE id = ${id} FOR UPDATE`;
        const purchase=await tx.inventoryPurchase.findUnique({where:{id},include:{item:true,movement:{select:{voidedAt:true}}}});
        if (!purchase) throw new InputError("Compra no encontrada.");
        if(purchase.movement.voidedAt)throw new InputError("Esta compra fue anulada.");
        if (purchase.paidAt) return;
        const payment=await cashPayment(tx,staff,Number(purchase.amount),purchase.item.name,id,clean(body.method));
        await tx.inventoryPurchase.update({where:{id},data:payment});
        await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_PURCHASE_PAID",entityType:"INVENTORY_PURCHASE",entityId:id,after:payment,source:"api/inventario"});
      });
      return NextResponse.json({ok:true});
    }
    if (!["PURCHASE","COUNT","OUT","INITIAL"].includes(action)) return fail("Acción inválida.");
    if ((action==="COUNT"||action==="INITIAL")&&!admin) return fail("Solo administración puede ajustar conteos.",403);
    const itemId=Number(body.itemId),requestKey=clean(body.requestKey,100);
    if (!Number.isInteger(itemId)||itemId<=0||!/^[-a-zA-Z0-9]{16,100}$/.test(requestKey)) return fail("Referencia inválida.");
    const requestHash = createHash("sha256").update(JSON.stringify(body)).digest("hex");
    await prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id = ${itemId} FOR UPDATE`;
      const existing=await tx.inventoryMovement.findUnique({where:{requestKey}});
      if (existing) {
        if(existing.itemId!==itemId||existing.kind!==action||existing.actorId!==staff.userId||existing.requestHash!==requestHash) throw new InputError("La referencia ya fue utilizada.");
        return;
      }
      const item=await tx.inventoryItem.findUnique({where:{id:itemId}});
      if(!item) throw new InputError("Insumo no encontrado.");
      if(body.expectedUnit!==undefined&&body.expectedUnit!==item.unit)throw new InputError("La unidad cambió. Actualiza el inventario antes de registrar.");
      if(action==="PURCHASE"&&item.category==="Preparaciones")throw new InputError("Las preparaciones ingresan mediante lotes de producción, no compras.");
      const quantity=check(()=>stockQuantity(body.quantity,item.unit,action==="COUNT"));
      const {delta,after}=check(()=>stockDelta(action,Number(item.balance),quantity));
      const initialUnitCost=action==="INITIAL"?check(()=>parseInitialCost(body.unitCost)):null;
      if(action==="INITIAL"&&(body.expectedUnit!==item.unit||String(body.expectedBalance)!==item.balance.toString()))throw new InputError("El saldo o la unidad cambió. Actualiza antes de registrar.");
      if(action==="INITIAL"&&item.category==="Preparaciones")throw new InputError("Las preparaciones ingresan mediante lotes de producción.");
      const note=action==="INITIAL"?("Saldo inicial · "+clean(body.note,470)):clean(body.note,500);
      if (action!=="PURCHASE"&&!note) throw new InputError("Escribe el motivo del movimiento.");
      await tx.inventoryItem.update({where:{id:itemId},data:{balance:after}});
      const movement=await tx.inventoryMovement.create({data:{requestKey,requestHash,itemId,kind:action,quantity:delta,balanceAfter:after,initialUnitCost,note:note||"Recepción de compra",actorId:staff.userId,actorName:staff.name}});
      if(action==="PURCHASE"){
        const amount=check(()=>purchaseAmount(body.amount));
        const supplier=purchaseOptionalText(body.supplier,160),condition=purchaseOptionalText(body.condition,300),invoice=clean(body.invoice);
        const mode=clean(body.mode),method=clean(body.method);
        if(!["CASH","CREDIT","LEGACY"].includes(mode))throw new InputError("Selecciona la forma de pago.");
        const packages=body.packages==null||body.packages===""?null:Number(body.packages);
        if(packages!==null&&(!Number.isInteger(packages)||packages<=0||packages>100000))throw new InputError("Número de empaques inválido.");
        const expiration=clean(body.expiresAt);
        const expiresAt=expiration?new Date(expiration+"T12:00:00-05:00"):null;
        if(expiresAt&&(!/^\d{4}-\d{2}-\d{2}$/.test(expiration)||!Number.isFinite(expiresAt.getTime())||expiresAt.toISOString().slice(0,10)!==expiration))throw new InputError("Fecha de vencimiento inválida.");
        const purchase=await tx.inventoryPurchase.create({data:{itemId,movementId:movement.id,quantity,amount,packages,supplier,condition,invoice:invoice||null,expiresAt}});
        if(mode==="CASH"){
          const payment=await cashPayment(tx,staff,amount,item.name,purchase.id,method);
          await tx.inventoryPurchase.update({where:{id:purchase.id},data:payment});
        }else if(mode==="LEGACY"){
          if(!admin)throw new InputError("Solo administración puede vincular gastos anteriores.");
          const expenseId=Number(body.expenseId);
          if(!Number.isInteger(expenseId)||expenseId<=0)throw new InputError("Selecciona una salida histórica.");
          await tx.$queryRaw`SELECT id FROM "CashExpense" WHERE id = ${expenseId} FOR UPDATE`;
          const expense=await tx.cashExpense.findUnique({where:{id:expenseId},include:{inventoryPurchase:true}});
          if(!expense||expense.inventoryPurchase||expense.source!=="MANUAL"||!["Otros","Insumos"].includes(expense.category)||Number(expense.amount)!==amount)throw new InputError("La salida histórica no está disponible o su valor no coincide.");
          await tx.inventoryPurchase.update({where:{id:purchase.id},data:{cashExpenseId:expense.id,paidAt:expense.occurredAt,paymentMethod:"Salida histórica"}});
        }
        await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_PURCHASE_CREATED",entityType:"INVENTORY_PURCHASE",entityId:purchase.id,summary:"Compra de "+item.name,after:{...await tx.inventoryPurchase.findUnique({where:{id:purchase.id}}),mode},source:"api/inventario"});
      }
      await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_MOVEMENT_CREATED",entityType:"INVENTORY_MOVEMENT",entityId:movement.id,summary:"Movimiento de "+item.name,before:{balance:item.balance},after:movement,source:"api/inventario"});
    });
    return NextResponse.json({ok:true});
  } catch(e) {
    if(e instanceof InputError)return fail(e.message);
    if(e instanceof Prisma.PrismaClientKnownRequestError && e.code==="P2002")return fail("La referencia ya existe. Actualiza el inventario antes de repetir.",409);
    await reportOperationalIncident({level:"ERROR",category:"INVENTORY",code:"INVENTORY_WRITE_FAILED",message:"No fue posible registrar el movimiento de inventario.",source:"api/inventario"});
    return fail("No se pudo guardar. Verifica el historial antes de intentar nuevamente.",500);
  }
}
