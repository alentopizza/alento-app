import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaffSession } from "@/lib/auth";

import { RECIPE, calculatePreparation } from "@/lib/doughRecipe";

function serialize(item: {
  id: number;
  createdAt: Date;
  createdByName: string;
  personalCount: number;
  mediumCount: number;
  largeCount: number;
  extraLargeCount: number;
  totalBalls: number;
  totalWeightGrams: number;
  hydrationPct: unknown;
  adnPct: unknown;
  sugarPct: unknown;
  saltPct: unknown;
  yeastPct: unknown;
  flourGrams: unknown;
  waterGrams: unknown;
  adnGrams: unknown;
  sugarGrams: unknown;
  saltGrams: unknown;
  yeastGrams: unknown;
  inputMode:string;
  productionBatch?: {id:number;reversedAt:Date|null}|null;
}) {
  return {
    id: item.id,
    productionBatchId:item.productionBatch?.id??null,
    productionReversed:Boolean(item.productionBatch?.reversedAt),
    inputMode:item.inputMode,
    createdAt: item.createdAt.toISOString(),
    createdByName: item.createdByName,
    counts: {
      personal: item.personalCount,
      mediana: item.mediumCount,
      grande: item.largeCount,
      extra: item.extraLargeCount,
    },
    totalBalls: item.totalBalls,
    totalWeightGrams: item.totalWeightGrams,
    formula: {
      hydrationPct: Number(item.hydrationPct),
      adnPct: Number(item.adnPct),
      sugarPct: Number(item.sugarPct),
      saltPct: Number(item.saltPct),
      yeastPct: Number(item.yeastPct),
    },
    ingredients: {
      flour: Number(item.flourGrams),
      water: Number(item.waterGrams),
      adn: Number(item.adnGrams),
      sugar: Number(item.sugarGrams),
      salt: Number(item.saltGrams),
      yeast: Number(item.yeastGrams),
    },
  };
}

export async function GET() {
  try {
    await requireStaffSession(["ADMIN", "KITCHEN"]);

    const items = await prisma.doughPreparation.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include:{productionBatch:{select:{id:true,reversedAt:true}}},
    });

    return NextResponse.json({ preparations: items.map(serialize) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }
    if (message === "FORBIDDEN") {
      return NextResponse.json({ error: "Sin permiso." }, { status: 403 });
    }

    console.error("Error loading dough preparations", error);
    return NextResponse.json(
      { error: "No fue posible cargar el historial de preparaciones." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireStaffSession(["ADMIN", "KITCHEN"]);
    const body = await request.json();

    const {
      personal,
      mediana,
      grande,
      extra,
      totalBalls,
      totalWeightGrams,
      inputMode,
      valid,
      flour,
      water,
      adn,
      sugar,
      salt,
      yeast,
    } = calculatePreparation(body ?? {});

    if (!valid) {
      return NextResponse.json(
        { error: "Verifica las cantidades de bolas y que su peso no supere el rendimiento de la harina." },
        { status: 400 },
      );
    }

    const saved = await prisma.doughPreparation.create({
      data: {
        createdById: session.userId,
        createdByName: session.name,
        personalCount: personal,
        mediumCount: mediana,
        largeCount: grande,
        extraLargeCount: extra,
        totalBalls,
        totalWeightGrams,
        inputMode,
        hydrationPct: RECIPE.hydration * 100,
        adnPct: RECIPE.adn * 100,
        sugarPct: RECIPE.sugar * 100,
        saltPct: RECIPE.salt * 100,
        yeastPct: RECIPE.yeast * 100,
        flourGrams: flour,
        waterGrams: water,
        adnGrams: adn,
        sugarGrams: sugar,
        saltGrams: salt,
        yeastGrams: yeast,
      },
    });

    return NextResponse.json(
      { preparation: serialize(saved) },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }
    if (message === "FORBIDDEN") {
      return NextResponse.json({ error: "Sin permiso." }, { status: 403 });
    }

    console.error("Error creating dough preparation", error);
    return NextResponse.json(
      { error: "No fue posible guardar la preparación." },
      { status: 500 },
    );
  }
}


export async function PATCH(request: NextRequest) {
  try {
    await requireStaffSession(["ADMIN", "KITCHEN"]);

    const id = Number(request.nextUrl.searchParams.get("id"));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Preparación inválida." },
        { status: 400 },
      );
    }

    const body = await request.json();
    const {
      personal,
      mediana,
      grande,
      extra,
      totalBalls,
      totalWeightGrams,
      inputMode,
      valid,
      flour,
      water,
      adn,
      sugar,
      salt,
      yeast,
    } = calculatePreparation(body ?? {});

    if (!valid) {
      return NextResponse.json(
        { error: "Verifica las cantidades de bolas y que su peso no supere el rendimiento de la harina." },
        { status: 400 },
      );
    }

    const updated = await prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "DoughPreparation" WHERE id = ${id} FOR UPDATE`;
      if(await tx.inventoryProductionBatch.findUnique({where:{doughPreparationId:id}}))return null;
      return tx.doughPreparation.update({
      where: { id },
      data: {
        personalCount: personal,
        mediumCount: mediana,
        largeCount: grande,
        extraLargeCount: extra,
        totalBalls,
        totalWeightGrams,
        inputMode,
        hydrationPct: RECIPE.hydration * 100,
        adnPct: RECIPE.adn * 100,
        sugarPct: RECIPE.sugar * 100,
        saltPct: RECIPE.salt * 100,
        yeastPct: RECIPE.yeast * 100,
        flourGrams: flour,
        waterGrams: water,
        adnGrams: adn,
        sugarGrams: sugar,
        saltGrams: salt,
        yeastGrams: yeast,
      },
    });

    });
    if(!updated)return NextResponse.json({error:"La preparación ya ingresó a inventario y no se puede editar."},{status:409});
    return NextResponse.json({ preparation: serialize(updated) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }
    if (message === "FORBIDDEN") {
      return NextResponse.json({ error: "Sin permiso." }, { status: 403 });
    }

    const prismaError = error as { code?: string };
    if (prismaError.code === "P2025") {
      return NextResponse.json(
        { error: "La preparación ya no existe." },
        { status: 404 },
      );
    }

    console.error("Error updating dough preparation", error);
    return NextResponse.json(
      { error: "No fue posible actualizar la preparación." },
      { status: 500 },
    );
  }
}

export async function DELETE(){
  try{await requireStaffSession(["ADMIN","KITCHEN"]);}catch(e){return NextResponse.json({error:"Sin acceso."},{status:e instanceof Error&&e.message==="FORBIDDEN"?403:401});}
  return NextResponse.json({error:"El historial de preparaciones se conserva. No se permite eliminar registros."},{status:409});
}
