export const SIZES = {
  personal: 190,
  mediana: 345,
  grande: 610,
  extra: 790,
} as const;

export const RECIPE = {
  hydration: 0.58,
  adn: 0.05,
  sugar: 0.02,
  salt: 0.01,
  yeast: 0.005,
};

export const FACTOR =
  1 +
  RECIPE.hydration +
  RECIPE.adn +
  RECIPE.sugar +
  RECIPE.salt +
  RECIPE.yeast;

function normalizeCount(value: unknown) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.floor(parsed));
}

export function calculatePreparation(body: Record<string, unknown>) {
  const personal = normalizeCount(body.personal);
  const mediana = normalizeCount(body.mediana);
  const grande = normalizeCount(body.grande);
  const extra = normalizeCount(body.extra);

  const totalBalls = personal + mediana + grande + extra;
  const totalWeightGrams =
    personal * SIZES.personal +
    mediana * SIZES.mediana +
    grande * SIZES.grande +
    extra * SIZES.extra;

  const inputMode=body.inputMode==="FLOUR"?"FLOUR":"COUNTS";
  const supplied=typeof body.flourGrams==="number"||typeof body.flourGrams==="string"?Number(body.flourGrams):NaN;
  const flourValid=Number.isFinite(supplied)&&supplied>0&&supplied<=1e9&&Math.abs(supplied*1000-Math.round(supplied*1000))<0.0001;
  const flour=inputMode==="FLOUR"?(flourValid?supplied:0):totalWeightGrams/FACTOR;
  const theoreticalWeightGrams=flour*FACTOR;
  const valid=totalBalls>0&&Number.isSafeInteger(totalBalls)&&Number.isSafeInteger(totalWeightGrams)&&totalWeightGrams<=1e9&&(inputMode==="COUNTS"||flourValid&&totalWeightGrams<=theoreticalWeightGrams+0.0001);
  const water = flour * RECIPE.hydration;
  const adn = flour * RECIPE.adn;
  const sugar = flour * RECIPE.sugar;
  const salt = flour * RECIPE.salt;
  const yeast = flour * RECIPE.yeast;

  return {
    personal,
    mediana,
    grande,
    extra,
    totalBalls,
    totalWeightGrams,
    inputMode,
    theoreticalWeightGrams,
    valid,
    flour,
    water,
    adn,
    sugar,
    salt,
    yeast,
  };
}

