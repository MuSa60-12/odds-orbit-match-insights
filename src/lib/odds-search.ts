import { isStage, MAX_ODD, MIN_ODD, type OddsStage } from "@/lib/odds-analysis";
import type { ScoreOdds } from "@/lib/score-analysis";

export const ODD_KEYS = ["ms1", "msx", "ms2"] as const;
export const ODD_LABELS = { ms1: "MS 1", msx: "MS X", ms2: "MS 2" } as const;

/** Maç seçimi + oran türü + oranlar; bağlantıda taşınır, sonuç paylaşılabilir. */
export interface OddsSearch {
  ms1?: number;
  msx?: number;
  ms2?: number;
  mac?: string;
  asama?: string;
}

function validOdd(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n >= MIN_ODD && n <= MAX_ODD ? Math.round(n * 100) / 100 : undefined;
}

export function validateOddsSearch(s: Record<string, unknown>): OddsSearch {
  const out: OddsSearch = {};
  for (const k of ODD_KEYS) {
    const n = validOdd(s[k]);
    if (n !== undefined) out[k] = n;
  }
  if (typeof s["mac"] === "string") out.mac = s["mac"];
  if (isStage(s["asama"])) out.asama = s["asama"];
  return out;
}

export function oddsOf(search: OddsSearch): ScoreOdds {
  const o: ScoreOdds = {};
  for (const k of ODD_KEYS) if (search[k] !== undefined) o[k] = search[k];
  return o;
}

export function stageOf(search: OddsSearch): OddsStage {
  return isStage(search.asama) ? search.asama : "acilis";
}
