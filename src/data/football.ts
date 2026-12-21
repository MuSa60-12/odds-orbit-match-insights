import { teamStats, type FMatch, type TeamStats } from "@/lib/football-stats";
import { mulberry32, poisson } from "@/lib/seeded";

// Örnek veriler: ligler, takımlar ve sabit tohumla üretilen maç sonuçları.
type TeamDef = readonly [name: string, rating: number];

interface LeagueDef {
  name: string;
  country: string;
  /** Ligin gol eğilimi (1 = ortalama) */
  goals: number;
  teams: readonly TeamDef[];
}

export const LEAGUES: readonly LeagueDef[] = [
  { name: "Süper Lig", country: "Türkiye", goals: 1.05, teams: [["Galatasaray", 9.2], ["Fenerbahçe", 9.0], ["Beşiktaş", 8.0], ["Trabzonspor", 7.6], ["Başakşehir", 7.0], ["Samsunspor", 6.8], ["Göztepe", 6.4], ["Kasımpaşa", 5.8], ["Konyaspor", 5.6], ["Antalyaspor", 5.4]] },
  { name: "1. Lig", country: "Türkiye", goals: 0.93, teams: [["Sakaryaspor", 6.5], ["Sivasspor", 6.3], ["Bandırmaspor", 6.2], ["Erzurumspor", 6.0], ["Boluspor", 5.6], ["Manisa FK", 5.4]] },
  { name: "Premier Lig", country: "İngiltere", goals: 1.1, teams: [["Arsenal", 9.3], ["Liverpool", 9.2], ["Manchester City", 9.1], ["Chelsea", 8.3], ["Newcastle", 8.0], ["Tottenham", 7.8], ["Aston Villa", 7.8], ["Manchester United", 7.5], ["Brighton", 7.2], ["Fulham", 6.6]] },
  { name: "Championship", country: "İngiltere", goals: 0.98, teams: [["Leeds", 7.0], ["Sunderland", 6.6], ["Middlesbrough", 6.4], ["Coventry", 6.3], ["Norwich", 6.2], ["Watford", 6.0]] },
  { name: "La Liga", country: "İspanya", goals: 0.97, teams: [["Real Madrid", 9.4], ["Barcelona", 9.4], ["Atletico Madrid", 8.6], ["Athletic Bilbao", 7.8], ["Villarreal", 7.7], ["Sevilla", 6.8], ["Valencia", 6.5], ["Getafe", 6.0]] },
  { name: "Serie A", country: "İtalya", goals: 0.95, teams: [["Inter", 9.1], ["Napoli", 8.8], ["Juventus", 8.4], ["Milan", 8.2], ["Atalanta", 8.2], ["Roma", 7.8], ["Lazio", 7.6], ["Torino", 6.4]] },
  { name: "Bundesliga", country: "Almanya", goals: 1.2, teams: [["Bayern Münih", 9.5], ["Leverkusen", 8.7], ["Dortmund", 8.4], ["Leipzig", 8.2], ["Stuttgart", 7.6], ["Frankfurt", 7.5], ["Freiburg", 7.0], ["Mainz", 6.6]] },
  { name: "Ligue 1", country: "Fransa", goals: 1.0, teams: [["PSG", 9.5], ["Marsilya", 8.0], ["Monaco", 8.0], ["Lille", 7.7], ["Lyon", 7.5], ["Nice", 7.2], ["Rennes", 6.8], ["Nantes", 6.0]] },
  { name: "Eredivisie", country: "Hollanda", goals: 1.22, teams: [["PSV", 8.6], ["Feyenoord", 8.3], ["Ajax", 8.2], ["AZ Alkmaar", 7.4], ["Twente", 7.2], ["Utrecht", 6.8]] },
  { name: "Primeira Liga", country: "Portekiz", goals: 0.99, teams: [["Sporting", 8.7], ["Benfica", 8.6], ["Porto", 8.5], ["Braga", 7.4], ["Guimaraes", 6.6], ["Famalicao", 6.0]] },
  { name: "Pro Lig", country: "Belçika", goals: 1.12, teams: [["Club Brugge", 8.0], ["Union SG", 7.8], ["Genk", 7.6], ["Anderlecht", 7.5], ["Gent", 7.0], ["Antwerp", 7.0]] },
  { name: "Premiership", country: "İskoçya", goals: 1.08, teams: [["Celtic", 8.4], ["Rangers", 8.0], ["Hearts", 6.6], ["Aberdeen", 6.4], ["Hibernian", 6.2], ["Motherwell", 5.8]] },
];

const TR: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
export const slugify = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşü]/g, (c) => TR[c] ?? c)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const WEEK = 7 * 24 * 60 * 60 * 1000;
const LAST_ROUND = Date.UTC(2026, 11, 19);

function roundRobin(n: number): [number, number][][] {
  const idx = Array.from({ length: n }, (_, i) => i);
  const out: [number, number][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs: [number, number][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = idx[i] ?? 0;
      const b = idx[n - 1 - i] ?? 0;
      pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    out.push(pairs);
    const last = idx.pop();
    if (last !== undefined) idx.splice(1, 0, last);
  }
  return out;
}

let matchCache: FMatch[] | undefined;

export function getMatches(): FMatch[] {
  if (matchCache) return matchCache;
  const out: FMatch[] = [];
  LEAGUES.forEach((lg, li) => {
    const r = mulberry32(7000 + li * 131);
    const first = roundRobin(lg.teams.length);
    const rounds = [...first, ...first.map((rd) => rd.map(([h, a]): [number, number] => [a, h]))];
    rounds.forEach((rd, ri) => {
      const date = new Date(LAST_ROUND - (rounds.length - 1 - ri) * WEEK).toISOString().slice(0, 10);
      for (const [h, a] of rd) {
        const home = lg.teams[h];
        const away = lg.teams[a];
        if (!home || !away) continue;
        const ratio = (home[1] / away[1]) ** 1.2;
        out.push({
          id: `${li}-${ri}-${h}-${a}`,
          league: lg.name,
          date,
          home: home[0],
          away: away[0],
          hg: poisson(Math.min(4, 1.4 * lg.goals * ratio), r),
          ag: poisson(Math.min(4, (1.1 * lg.goals) / ratio), r),
        });
      }
    });
  });
  matchCache = out;
  return out;
}

export interface Team {
  slug: string;
  name: string;
  league: string;
  country: string;
  stats: TeamStats;
}

let teamCache: Team[] | undefined;

export function getTeams(): Team[] {
  if (teamCache) return teamCache;
  const matches = getMatches();
  teamCache = LEAGUES.flatMap((lg) =>
    lg.teams.map(([name]) => ({
      slug: slugify(name),
      name,
      league: lg.name,
      country: lg.country,
      stats: teamStats(matches, name),
    })),
  );
  return teamCache;
}

export function getTeam(slug: string): Team | undefined {
  return getTeams().find((t) => t.slug === slug);
}
