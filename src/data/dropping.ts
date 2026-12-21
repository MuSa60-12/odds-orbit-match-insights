import type { DropDay, DropRow } from "@/lib/dropping";
import { MARKETS, type MarketKey } from "@/lib/odds-analysis";
import { mulberry32 } from "@/lib/seeded";

// Örnek veriler: Düşen Oranlar sayfası için maçlar; oranlar sabit tohumla üretilir.
interface Fixture {
  day: DropDay;
  time: string;
  league: string;
  home: string;
  away: string;
  /** Güncel oranı henüz gelmemiş maç */
  noCurrent?: true;
}

export const dropFixtures: Fixture[] = [
  { day: "bugun", time: "15:30", league: "Premier Lig", home: "Liverpool", away: "Aston Villa" },
  { day: "bugun", time: "16:00", league: "1. Lig", home: "Sakaryaspor", away: "Bandırmaspor", noCurrent: true },
  { day: "bugun", time: "17:00", league: "Süper Lig", home: "Beşiktaş", away: "Samsunspor" },
  { day: "bugun", time: "17:15", league: "La Liga", home: "Barcelona", away: "Villarreal" },
  { day: "bugun", time: "17:30", league: "Bundesliga", home: "Bayern Münih", away: "Stuttgart" },
  { day: "bugun", time: "18:00", league: "Premier Lig", home: "Tottenham", away: "Chelsea" },
  { day: "bugun", time: "19:00", league: "Süper Lig", home: "Fenerbahçe", away: "Başakşehir" },
  { day: "bugun", time: "20:00", league: "Süper Lig", home: "Galatasaray", away: "Trabzonspor" },
  { day: "bugun", time: "20:00", league: "Serie A", home: "Napoli", away: "Roma" },
  { day: "bugun", time: "20:30", league: "Bundesliga", home: "Dortmund", away: "Leipzig" },
  { day: "bugun", time: "22:00", league: "Ligue 1", home: "Marsilya", away: "Lille", noCurrent: true },
  { day: "bugun", time: "22:45", league: "Premier Lig", home: "Arsenal", away: "Newcastle" },
  { day: "bugun", time: "22:45", league: "Serie A", home: "Inter", away: "Atalanta" },
  { day: "bugun", time: "23:00", league: "La Liga", home: "Real Madrid", away: "Sevilla" },

  { day: "dun", time: "17:30", league: "Premier Lig", home: "Brighton", away: "Fulham" },
  { day: "dun", time: "19:00", league: "Süper Lig", home: "Konyaspor", away: "Antalyaspor" },
  { day: "dun", time: "19:00", league: "Serie A", home: "Juventus", away: "Milan" },
  { day: "dun", time: "19:30", league: "La Liga", home: "Atletico Madrid", away: "Athletic Bilbao" },
  { day: "dun", time: "20:00", league: "Süper Lig", home: "Göztepe", away: "Kasımpaşa" },
  { day: "dun", time: "20:00", league: "Premier Lig", home: "Manchester City", away: "Manchester United" },
  { day: "dun", time: "20:30", league: "Bundesliga", home: "Freiburg", away: "Mainz" },
  { day: "dun", time: "21:00", league: "Eredivisie", home: "Ajax", away: "Feyenoord" },
  { day: "dun", time: "21:15", league: "Primeira Liga", home: "Benfica", away: "Porto" },
  { day: "dun", time: "21:45", league: "Serie A", home: "Lazio", away: "Torino" },
  { day: "dun", time: "22:00", league: "La Liga", home: "Valencia", away: "Getafe" },
  { day: "dun", time: "22:00", league: "Ligue 1", home: "Lyon", away: "Nantes", noCurrent: true },
];

const OPEN_RANGE: Record<MarketKey, [number, number]> = {
  ms1: [1.4, 3.4],
  msx: [3.1, 4.3],
  ms2: [2.1, 6.4],
  au25: [1.45, 2.3],
  kg: [1.5, 2.2],
};
const MARKETS_PER_MATCH = 3;
const POINTS = 8;
const round2 = (n: number) => Math.round(n * 100) / 100;

let cache: DropRow[] | undefined;

export function getDropRows(): DropRow[] {
  if (cache) return cache;
  const r = mulberry32(51919);
  const out: DropRow[] = [];
  dropFixtures.forEach((f, fi) => {
    if (f.noCurrent) return;
    const keys = MARKETS.map((m) => m.key)
      .map((key) => ({ key, order: r() }))
      .sort((a, b) => a.order - b.order)
      .slice(0, MARKETS_PER_MATCH);
    for (const { key } of keys) {
      const [lo, hi] = OPEN_RANGE[key];
      const open = round2(lo + r() * (hi - lo));
      const sign = r() < 0.62 ? -1 : 1;
      const size = 0.6 + r() ** 2.2 * 26;
      const current = Math.max(1.01, round2(open * (1 + (sign * size) / 100)));
      const series = Array.from({ length: POINTS }, (_, i) => {
        if (i === 0) return open;
        if (i === POINTS - 1) return current;
        const t = i / (POINTS - 1);
        return round2(open + (current - open) * t + (r() - 0.5) * Math.abs(current - open) * 0.5);
      });
      out.push({
        id: `d${fi}-${key}`,
        day: f.day,
        time: f.time,
        league: f.league,
        home: f.home,
        away: f.away,
        market: key,
        open,
        current,
        series,
      });
    }
  });
  cache = out;
  return out;
}
