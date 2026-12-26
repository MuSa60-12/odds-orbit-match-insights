import type { TeamMatch } from "@/lib/real-data";

export type TeamResult = "G" | "B" | "M";

/** Bir oranın payı, paydası ve yüzdesi; payda 0 ise yüzde yoktur. */
export interface Rate {
  count: number;
  of: number;
  pct: number | null;
}

export interface TeamSummary {
  matches: number;
  won: number;
  drawn: number;
  lost: number;
  winPct: number | null;
  /** Maç başına toplam, atılan ve yenilen gol */
  goalsAvg: number | null;
  forAvg: number | null;
  againstAvg: number | null;
  over15: Rate;
  over25: Rate;
  btts: Rate;
  cleanSheet: Rate;
  failedToScore: Rate;
  /** İlk yarı satırları yalnızca ilk yarı skoru kayıtlı maçları sayar */
  htLead: Rate;
  htOver05: Rate;
}

/** [attığı, yediği] */
export function teamGoals(m: TeamMatch): [number, number] {
  return m.evde ? [m.skor_ev, m.skor_dep] : [m.skor_dep, m.skor_ev];
}

export function teamResult(m: TeamMatch): TeamResult {
  const [f, a] = teamGoals(m);
  return f > a ? "G" : f < a ? "M" : "B";
}

const round = (n: number, digits: number) => Math.round(n * 10 ** digits) / 10 ** digits;

function rate(list: TeamMatch[], test: (m: TeamMatch) => boolean): Rate {
  const count = list.filter(test).length;
  return { count, of: list.length, pct: list.length ? round((100 * count) / list.length, 1) : null };
}

export function summarizeTeam(list: TeamMatch[]): TeamSummary {
  const n = list.length;
  const gf = list.reduce((s, m) => s + teamGoals(m)[0], 0);
  const ga = list.reduce((s, m) => s + teamGoals(m)[1], 0);
  const avg = (total: number) => (n ? round(total / n, 2) : null);
  const won = rate(list, (m) => teamResult(m) === "G");
  const ht = list.filter((m) => m.iy_ev !== null && m.iy_dep !== null);
  const htGoals = (m: TeamMatch): [number, number] =>
    m.evde ? [m.iy_ev ?? 0, m.iy_dep ?? 0] : [m.iy_dep ?? 0, m.iy_ev ?? 0];
  return {
    matches: n,
    won: won.count,
    drawn: list.filter((m) => teamResult(m) === "B").length,
    lost: list.filter((m) => teamResult(m) === "M").length,
    winPct: won.pct,
    goalsAvg: avg(gf + ga),
    forAvg: avg(gf),
    againstAvg: avg(ga),
    over15: rate(list, (m) => m.skor_ev + m.skor_dep > 1.5),
    over25: rate(list, (m) => m.skor_ev + m.skor_dep > 2.5),
    btts: rate(list, (m) => m.skor_ev > 0 && m.skor_dep > 0),
    cleanSheet: rate(list, (m) => teamGoals(m)[1] === 0),
    failedToScore: rate(list, (m) => teamGoals(m)[0] === 0),
    htLead: rate(ht, (m) => htGoals(m)[0] > htGoals(m)[1]),
    htOver05: rate(ht, (m) => htGoals(m)[0] + htGoals(m)[1] > 0),
  };
}
