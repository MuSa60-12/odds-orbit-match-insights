import type { HistoricMatch, OddsStage } from "@/lib/odds-analysis";
import { findSimilar, type ScoreOdds, type ScoreRow } from "@/lib/score-analysis";

export interface SummaryGroup {
  key: string;
  title: string;
  /** Yüzdelerin paydası */
  total: number;
  rows: (ScoreRow & { top: boolean })[];
}

export interface SimilarSummary {
  total: number;
  htTotal: number;
  tolerance: number;
  enough: boolean;
  groups: SummaryGroup[];
}

const letter = (h: number, a: number) => (h > a ? "1" : h === a ? "X" : "2");

function group(
  key: string,
  title: string,
  items: { key: string; label: string; hit: (m: HistoricMatch) => boolean }[],
  from: HistoricMatch[],
): SummaryGroup {
  const total = from.length;
  const counted = items.map((it) => {
    const hits = from.filter(it.hit).length;
    return { key: it.key, label: it.label, hits, pct: total === 0 ? 0 : Math.round((hits / total) * 1000) / 10 };
  });
  const max = Math.max(...counted.map((r) => r.hits));
  return { key, title, total, rows: counted.map((r) => ({ ...r, top: total > 0 && r.hits === max })) };
}

/** Benzer oranlı maçların genel sonuç özeti: MS, 2,5 gol, KG ve İY. */
export function summarizeSimilar(
  matches: HistoricMatch[],
  odds: ScoreOdds,
  stage: OddsStage = "acilis",
): SimilarSummary {
  const { sample, tolerance, enough } = findSimilar(matches, odds, stage);
  const withHt = sample.filter((m) => m.htHome !== undefined && m.htAway !== undefined);
  const ht = (m: HistoricMatch) => letter(m.htHome as number, m.htAway as number);
  return {
    total: sample.length,
    htTotal: withHt.length,
    tolerance,
    enough,
    groups: [
      group("ms", "Maç Sonucu", [
        { key: "ms1", label: "MS 1", hit: (m) => m.home > m.away },
        { key: "msx", label: "MS X", hit: (m) => m.home === m.away },
        { key: "ms2", label: "MS 2", hit: (m) => m.home < m.away },
      ], sample),
      group("gol", "Toplam Gol", [
        { key: "alt25", label: "2,5 Alt", hit: (m) => m.home + m.away < 2.5 },
        { key: "ust25", label: "2,5 Üst", hit: (m) => m.home + m.away > 2.5 },
      ], sample),
      group("kg", "Karşılıklı Gol", [
        { key: "kgvar", label: "KG Var", hit: (m) => m.home > 0 && m.away > 0 },
        { key: "kgyok", label: "KG Yok", hit: (m) => m.home === 0 || m.away === 0 },
      ], sample),
      group("iy", "İlk Yarı Sonucu", [
        { key: "iy1", label: "İY 1", hit: (m) => ht(m) === "1" },
        { key: "iyx", label: "İY X", hit: (m) => ht(m) === "X" },
        { key: "iy2", label: "İY 2", hit: (m) => ht(m) === "2" },
      ], withHt),
    ],
  };
}
