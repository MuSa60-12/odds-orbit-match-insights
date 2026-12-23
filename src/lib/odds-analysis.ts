export const MARKETS = [
  { key: "ms1", label: "MS 1", short: "MS 1" },
  { key: "msx", label: "MS X", short: "MS X" },
  { key: "ms2", label: "MS 2", short: "MS 2" },
  { key: "au25", label: "2.5 Alt/Üst", short: "2,5 Üst" },
  { key: "kg", label: "KG Var", short: "KG Var" },
] as const;

export type MarketKey = (typeof MARKETS)[number]["key"];

export function isMarketKey(v: unknown): v is MarketKey {
  return MARKETS.some((m) => m.key === v);
}

export function marketOf(key: MarketKey) {
  return MARKETS.find((m) => m.key === key) ?? MARKETS[0];
}

export type MatchOdds = Record<MarketKey, number>;

/** Analizin hangi oranlara dayanacağı: açılış ya da kapanış. */
export const STAGES = [
  { key: "acilis", label: "Açılış" },
  { key: "kapanis", label: "Kapanış" },
] as const;

export type OddsStage = (typeof STAGES)[number]["key"];

export function isStage(v: unknown): v is OddsStage {
  return STAGES.some((s) => s.key === v);
}

export function stageLabel(stage: OddsStage): string {
  return STAGES.find((s) => s.key === stage)?.label ?? "Açılış";
}

export interface HistoricMatch {
  /** Açılış oranları; au25 = 2,5 Üst oranı */
  odds: MatchOdds;
  /** Kapanış oranları (bilinmiyorsa yok; kapanış analizine girmez) */
  closeOdds?: MatchOdds;
  home: number;
  away: number;
  /** İlk yarı skoru (yoksa İY analizlerine girmez) */
  htHome?: number;
  htAway?: number;
}

/** Maçın seçilen aşamadaki oranları; o aşamanın oranı yoksa undefined. */
export function oddsAt(m: HistoricMatch, stage: OddsStage): MatchOdds | undefined {
  return stage === "kapanis" ? m.closeOdds : m.odds;
}

/** Girilen oranın ± bu kadar yakınındaki oranlar eşleşir. */
export const ODD_TOLERANCE = 0.05;
export const MIN_ODD = 1.01;
export const MAX_ODD = 100;

/** "1.50" ve "1,50" yazımlarını kabul eder; geçersizse null döner. */
export function parseOdd(text: string): number | null {
  const cleaned = text.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < MIN_ODD || n > MAX_ODD) return null;
  return Math.round(n * 100) / 100;
}

const OUTCOMES: { key: string; label: string; market?: MarketKey; hit: (m: HistoricMatch) => boolean }[] = [
  { key: "ms1", label: "MS 1", market: "ms1", hit: (m) => m.home > m.away },
  { key: "msx", label: "MS X", market: "msx", hit: (m) => m.home === m.away },
  { key: "ms2", label: "MS 2", market: "ms2", hit: (m) => m.home < m.away },
  { key: "ust25", label: "2,5 Üst", market: "au25", hit: (m) => m.home + m.away > 2.5 },
  { key: "alt25", label: "2,5 Alt", hit: (m) => m.home + m.away < 2.5 },
  { key: "kgvar", label: "KG Var", market: "kg", hit: (m) => m.home > 0 && m.away > 0 },
];

export interface OutcomeRow {
  key: string;
  label: string;
  hits: number;
  pct: number;
  selected: boolean;
}

export interface OddsAnalysis {
  total: number;
  low: number;
  high: number;
  rows: OutcomeRow[];
}

export function analyzeOdds(
  matches: HistoricMatch[],
  market: MarketKey,
  odd: number,
  stage: OddsStage = "acilis",
): OddsAnalysis {
  const sample = matches.filter((m) => {
    const o = oddsAt(m, stage);
    return o !== undefined && Math.abs(o[market] - odd) <= ODD_TOLERANCE + 1e-9;
  });
  const total = sample.length;
  const rows = OUTCOMES.map((o) => {
    const hits = sample.filter(o.hit).length;
    return {
      key: o.key,
      label: o.label,
      hits,
      pct: total === 0 ? 0 : Math.round((hits / total) * 1000) / 10,
      selected: o.market === market,
    };
  });
  return {
    total,
    low: Math.max(MIN_ODD, Math.round((odd - ODD_TOLERANCE) * 100) / 100),
    high: Math.round((odd + ODD_TOLERANCE) * 100) / 100,
    rows,
  };
}
