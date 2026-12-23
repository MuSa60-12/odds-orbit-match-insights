import { oddsAt, type HistoricMatch, type OddsStage } from "@/lib/odds-analysis";

export interface ScoreOdds {
  ms1?: number;
  msx?: number;
  ms2?: number;
}

/** Yeterli örnek bulunana kadar oran toleransı sırayla genişletilir. */
export const SCORE_TOLERANCES = [0.05, 0.1, 0.15, 0.2, 0.3, 0.4] as const;
export const MIN_SAMPLE = 30;

export interface ScoreRow {
  key: string;
  label: string;
  hits: number;
  pct: number;
}

export interface ScoreAnalysis {
  /** Benzer oranlı maç sayısı */
  total: number;
  /** İlk yarı skoru bilinen maç sayısı */
  htTotal: number;
  tolerance: number;
  /** MIN_SAMPLE kadar örnek bulundu mu? */
  enough: boolean;
  ht: ScoreRow[];
  ft: ScoreRow[];
  htft: ScoreRow[];
}

const ODD_KEYS = ["ms1", "msx", "ms2"] as const;

const letter = (h: number, a: number) => (h > a ? "1" : h === a ? "X" : "2");

function tally(items: string[], denominator: number, limit: number): ScoreRow[] {
  const counts = new Map<string, number>();
  for (const k of items) counts.set(k, (counts.get(k) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([key, hits]) => ({
      key,
      label: key,
      hits,
      pct: denominator === 0 ? 0 : Math.round((hits / denominator) * 1000) / 10,
    }));
}

export function hasAnyOdd(odds: ScoreOdds): boolean {
  return ODD_KEYS.some((k) => odds[k] !== undefined);
}

export interface SimilarSample {
  /** Girilen oranlara yakın maçlar */
  sample: HistoricMatch[];
  tolerance: number;
  /** MIN_SAMPLE kadar örnek bulundu mu? */
  enough: boolean;
}

/** Girilen oranlara yakın maçları bulur; yeterli örnek çıkana kadar toleransı genişletir. */
export function findSimilar(
  matches: HistoricMatch[],
  odds: ScoreOdds,
  stage: OddsStage = "acilis",
): SimilarSample {
  const active = ODD_KEYS.filter((k) => odds[k] !== undefined);
  const near = (tol: number) =>
    matches.filter((m) => {
      const o = oddsAt(m, stage);
      return o !== undefined && active.every((k) => Math.abs(o[k] - (odds[k] as number)) <= tol + 1e-9);
    });

  let tolerance: number = SCORE_TOLERANCES[0];
  let sample: HistoricMatch[] = [];
  for (const tol of SCORE_TOLERANCES) {
    tolerance = tol;
    sample = near(tol);
    if (sample.length >= MIN_SAMPLE) break;
  }
  return { sample, tolerance, enough: sample.length >= MIN_SAMPLE };
}

export function analyzeScores(
  matches: HistoricMatch[],
  odds: ScoreOdds,
  stage: OddsStage = "acilis",
): ScoreAnalysis {
  const { sample, tolerance, enough } = findSimilar(matches, odds, stage);

  const withHt = sample.filter((m) => m.htHome !== undefined && m.htAway !== undefined);
  return {
    total: sample.length,
    htTotal: withHt.length,
    tolerance,
    enough,
    ht: tally(withHt.map((m) => `${m.htHome}-${m.htAway}`), withHt.length, 6),
    ft: tally(sample.map((m) => `${m.home}-${m.away}`), sample.length, 8),
    htft: tally(
      withHt.map((m) => `${letter(m.htHome as number, m.htAway as number)}/${letter(m.home, m.away)}`),
      withHt.length,
      9,
    ),
  };
}
