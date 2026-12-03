import { INVENTORY_CATEGORIES } from "./inventoryPolicy";
export const RECIPE_SECTIONS=["PREP","BASE","FLAVOR","CRUST","SIDE","MODIFIER","DIRECT"] as const;
export type RecipeSection=typeof RECIPE_SECTIONS[number];
export function recipeSection(value:string):RecipeSection{
  return RECIPE_SECTIONS.find(section=>section===value)??"PREP";
}
export function stockCategory(value:string):string{
  return INVENTORY_CATEGORIES.find(category=>category===value)??"";
}
// Solo se elige entre referencias activas y compatibles del catálogo vigente.
export function preferredOption<T extends {id:number}>(options:readonly T[],id:string):T|undefined{
  return options.find(option=>String(option.id)===id)??options[0];
}
