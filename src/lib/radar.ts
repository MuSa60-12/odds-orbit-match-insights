import type { MarketKey } from "./odds-analysis";

export type RadarDay = "dun" | "bugun" | "yarin";

export interface RadarMatch {
  id: string;
  day: RadarDay;
  time: string;
  country: string;
  league: string;
  home: string;
  away: string;
  market: MarketKey;
  open: number;
  current: number;
  /** 0–100 arası radar skoru */
  score: number;
}

export const ACTIVE_PCT = 3;
export const ANOMALY_PCT = 12;
export const STRONG_SCORE = 75;

export const movePct = (m: Pick<RadarMatch, "open" | "current">) =>
  ((m.current - m.open) / m.open) * 100;

export const isAnomaly = (m: RadarMatch) => Math.abs(movePct(m)) >= ANOMALY_PCT;

export interface RadarFilters {
  day: RadarDay;
  q?: string;
  country?: string;
  league?: string;
  market?: string;
  onlyAnomaly?: boolean;
}

const norm = (s: string) => s.toLocaleLowerCase("tr").trim();

export function filterRadar(matches: RadarMatch[], f: RadarFilters): RadarMatch[] {
  const q = norm(f.q ?? "");
  return matches
    .filter(
      (m) =>
        m.day === f.day &&
        (!q || norm(m.home).includes(q) || norm(m.away).includes(q)) &&
        (!f.country || m.country === f.country) &&
        (!f.league || m.league === f.league) &&
        (!f.market || m.market === f.market) &&
        (!f.onlyAnomaly || isAnomaly(m)),
    )
    .sort((a, b) => a.time.localeCompare(b.time));
}

export function summarizeRadar(matches: RadarMatch[]) {
  return {
    scanned: matches.length,
    active: matches.filter((m) => Math.abs(movePct(m)) >= ACTIVE_PCT).length,
    strong: matches.filter((m) => m.score >= STRONG_SCORE).length,
    anomaly: matches.filter(isAnomaly).length,
  };
}
