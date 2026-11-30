/** Land-area units. Original entries are always retained; acres are a normalised value for filtering/sorting. */
export const AREA_UNITS = ["acres", "hectares", "sq_ft", "sq_yd", "sq_m", "kanal", "marla"] as const;
export type AreaUnit = (typeof AREA_UNITS)[number];

export const AREA_UNIT_LABEL: Record<AreaUnit, string> = {
  acres: "acres",
  hectares: "hectares",
  sq_ft: "sq ft",
  sq_yd: "sq yd",
  sq_m: "m²",
  kanal: "kanal",
  marla: "marla",
};

const SQ_FT_PER_ACRE = 43_560;
/** Pakistan revenue measure: 1 marla = 272.25 sq ft, 1 kanal = 20 marla (5,445 sq ft). Some housing schemes use 225 sq ft marlas — enter those in sq ft. */
const SQ_FT: Record<AreaUnit, number> = {
  acres: SQ_FT_PER_ACRE,
  hectares: 107_639.104,
  sq_ft: 1,
  sq_yd: 9,
  sq_m: 10.7639104,
  kanal: 5_445,
  marla: 272.25,
};

export function toAcres(value: number, unit: AreaUnit) {
  if (!Number.isFinite(value) || value <= 0) throw new Error("Area must be a positive number");
  return (value * SQ_FT[unit]) / SQ_FT_PER_ACRE;
}

export function convertArea(value: number, from: AreaUnit, to: AreaUnit) {
  return (value * SQ_FT[from]) / SQ_FT[to];
}

export const sqmToAcres = (sqm: number) => sqm / 4046.8564224;
export const formatArea = (value: number, unit: AreaUnit) =>
  `${value.toLocaleString("en-PK", { maximumFractionDigits: 2 })} ${AREA_UNIT_LABEL[unit]}`;
