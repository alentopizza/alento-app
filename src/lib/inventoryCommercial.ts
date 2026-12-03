import type { Prisma } from "@prisma/client";
import { commercialRecipeMapping } from "@/lib/inventoryCommercialPolicy";
type Tx=Prisma.TransactionClient;
// Misma selección para configuración, indicador y captura de pedidos.
export async function commercialCatalog(tx:Tx){
 const [recipes,items,sizes,sides]=await Promise.all([
  tx.inventoryPizzaRecipe.findMany({where:{confirmed:true,kind:{in:["BASE","SIDE"]}},select:{kind:true,sizeId:true,targetId:true,confirmed:true,lines:true}}),
  tx.inventoryItem.findMany({select:{id:true,name:true,category:true,unit:true,autoCommercial:true,beverageLink:{select:{productId:true}}}}),
  tx.pizzaSize.findMany({where:{active:true},select:{id:true}}),
  tx.product.findMany({where:{active:true,type:"STANDARD",category:{slug:"antojos",active:true},variants:{none:{active:true}}},select:{id:true}})
 ]);
 const sizeIds=new Set(sizes.map(s=>s.id)),sideIds=new Set(sides.map(s=>s.id));
 return {items,eligible:commercialRecipeMapping(recipes,items,sizeIds,sideIds,false),active:commercialRecipeMapping(recipes,items,sizeIds,sideIds)};
}
