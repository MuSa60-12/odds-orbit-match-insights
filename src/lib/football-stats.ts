export interface FMatch {
  id: string;
  league: string;
  /** yyyy-aa-gg */
  date: string;
  home: string;
  away: string;
  hg: number;
  ag: number;
}

export interface MatchStats {
  matches: number;
  goalsAvg: number;
  homeGoalsAvg: number;
  awayGoalsAvg: number;
  overPct: number;
  bttsPct: number;
  homePct: number;
  drawPct: number;
  awayPct: number;
}

export interface LeagueStats extends MatchStats {
  league: string;
}

const pct = (n: number, total: number) => (total === 0 ? 0 : Math.round((n / total) * 1000) / 10);
const avg = (n: number, total: number) => (total === 0 ? 0 : Math.round((n / total) * 100) / 100);
const count = <T,>(list: T[], test: (x: T) => boolean) => list.filter(test).length;
const sum = <T,>(list: T[], pick: (x: T) => number) => list.reduce((s, x) => s + pick(x), 0);

export function statsOf(matches: FMatch[]): MatchStats {
  const n = matches.length;
  const hg = sum(matches, (m) => m.hg);
  const ag = sum(matches, (m) => m.ag);
  return {
    matches: n,
    goalsAvg: avg(hg + ag, n),
    homeGoalsAvg: avg(hg, n),
    awayGoalsAvg: avg(ag, n),
    overPct: pct(count(matches, (m) => m.hg + m.ag > 2.5), n),
    bttsPct: pct(count(matches, (m) => m.hg > 0 && m.ag > 0), n),
    homePct: pct(count(matches, (m) => m.hg > m.ag), n),
    drawPct: pct(count(matches, (m) => m.hg === m.ag), n),
    awayPct: pct(count(matches, (m) => m.hg < m.ag), n),
  };
}

export function leagueStats(matches: FMatch[]): LeagueStats[] {
  const groups = new Map<string, FMatch[]>();
  for (const m of matches) {
    const list = groups.get(m.league);
    if (list) list.push(m);
    else groups.set(m.league, [m]);
  }
  return [...groups].map(([league, list]) => ({ league, ...statsOf(list) }));
}

export const LEAGUE_SORT_KEYS = ["lig", "mac", "gol", "ust", "kg", "ev"] as const;
export type LeagueSortKey = (typeof LEAGUE_SORT_KEYS)[number];

const SORT_VALUE: Record<Exclude<LeagueSortKey, "lig">, (l: LeagueStats) => number> = {
  mac: (l) => l.matches,
  gol: (l) => l.goalsAvg,
  ust: (l) => l.overPct,
  kg: (l) => l.bttsPct,
  ev: (l) => l.homePct,
};

export function sortLeagues(list: LeagueStats[], key: LeagueSortKey, dir: "asc" | "desc") {
  const sign = dir === "asc" ? 1 : -1;
  return [...list].sort((a, b) => {
    const diff =
      key === "lig" ? a.league.localeCompare(b.league, "tr") : SORT_VALUE[key](a) - SORT_VALUE[key](b);
    return diff === 0 ? a.league.localeCompare(b.league, "tr") : diff * sign;
  });
}

export type Outcome = "G" | "B" | "M";

export interface SideStats {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  winPct: number;
  goalsAvg: number;
}

export interface TeamMatch {
  id: string;
  date: string;
  opponent: string;
  atHome: boolean;
  gf: number;
  ga: number;
  outcome: Outcome;
}

export interface TeamStats {
  total: SideStats;
  home: SideStats;
  away: SideStats;
  /** En yeni maç başta */
  last5: Outcome[];
  /** En yeni maç başta */
  recent: TeamMatch[];
}

function side(list: TeamMatch[]): SideStats {
  const gf = sum(list, (m) => m.gf);
  const won = count(list, (m) => m.outcome === "G");
  return {
    played: list.length,
    won,
    drawn: count(list, (m) => m.outcome === "B"),
    lost: count(list, (m) => m.outcome === "M"),
    gf,
    ga: sum(list, (m) => m.ga),
    winPct: pct(won, list.length),
    goalsAvg: avg(gf, list.length),
  };
}

export function teamStats(matches: FMatch[], team: string, recentCount = 8): TeamStats {
  const played: TeamMatch[] = matches
    .filter((m) => m.home === team || m.away === team)
    .map((m) => {
      const atHome = m.home === team;
      const gf = atHome ? m.hg : m.ag;
      const ga = atHome ? m.ag : m.hg;
      const outcome: Outcome = gf > ga ? "G" : gf === ga ? "B" : "M";
      return { id: m.id, date: m.date, opponent: atHome ? m.away : m.home, atHome, gf, ga, outcome };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  return {
    total: side(played),
    home: side(played.filter((m) => m.atHome)),
    away: side(played.filter((m) => !m.atHome)),
    last5: played.slice(0, 5).map((m) => m.outcome),
    recent: played.slice(0, recentCount),
  };
}
