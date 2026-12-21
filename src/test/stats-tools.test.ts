import { describe, expect, it } from "vitest";
import { getDropRows } from "@/data/dropping";
import { getMatches, getTeam, getTeams, LEAGUES } from "@/data/football";
import { filterDrops, summarizeDrops, type DropRow } from "@/lib/dropping";
import { leagueStats, sortLeagues, statsOf, teamStats, type FMatch } from "@/lib/football-stats";

const fm = (id: string, date: string, home: string, away: string, hg: number, ag: number, league = "L1"): FMatch => ({
  id, league, date, home, away, hg, ag,
});
const sample = [
  fm("1", "2026-01-01", "A", "B", 2, 1),
  fm("2", "2026-01-08", "B", "A", 0, 0),
  fm("3", "2026-01-15", "A", "C", 3, 2),
  fm("4", "2026-01-15", "D", "E", 0, 1, "L2"),
];

describe("Lig istatistikleri", () => {
  it("gol ortalaması, 2.5 üst, KG var ve 1-X-2 dağılımını hesaplar", () => {
    const l1 = leagueStats(sample).find((l) => l.league === "L1");
    expect(l1).toMatchObject({
      matches: 3, goalsAvg: 2.67, overPct: 66.7, bttsPct: 66.7, homePct: 66.7, drawPct: 33.3, awayPct: 0,
    });
  });

  it("seçilen sütuna ve yöne göre sıralar", () => {
    const list = leagueStats(sample);
    expect(sortLeagues(list, "gol", "desc").map((l) => l.league)).toEqual(["L1", "L2"]);
    expect(sortLeagues(list, "gol", "asc").map((l) => l.league)).toEqual(["L2", "L1"]);
    expect(sortLeagues(list, "lig", "desc").map((l) => l.league)).toEqual(["L2", "L1"]);
  });

  it("örnek veride 12 lig ve her lig için maç vardır", () => {
    const list = leagueStats(getMatches());
    expect(list).toHaveLength(LEAGUES.length);
    expect(list).toHaveLength(12);
    const overall = statsOf(getMatches());
    expect(overall.goalsAvg).toBeGreaterThan(2.2);
    expect(overall.goalsAvg).toBeLessThan(3.4);
    expect(overall.homePct).toBeGreaterThan(overall.awayPct);
  });
});

describe("Takım istatistikleri", () => {
  it("galibiyet oranı, son maç rozetleri ve iç saha / deplasman ayrımını hesaplar", () => {
    const a = teamStats(sample, "A");
    expect(a.total).toMatchObject({ played: 3, won: 2, drawn: 1, lost: 0, gf: 5, ga: 3, winPct: 66.7 });
    expect(a.home).toMatchObject({ played: 2, won: 2, gf: 5, ga: 3, winPct: 100 });
    expect(a.away).toMatchObject({ played: 1, drawn: 1, winPct: 0 });
    expect(a.last5).toEqual(["G", "B", "G"]);
    expect(a.recent[0]).toMatchObject({ opponent: "C", atHome: true, gf: 3, ga: 2 });
    expect(teamStats(sample, "B").last5).toEqual(["B", "M"]);
  });

  it("her örnek takımın benzersiz adresi ve en az 5 maçı vardır", () => {
    const teams = getTeams();
    expect(new Set(teams.map((t) => t.slug)).size).toBe(teams.length);
    expect(teams.every((t) => t.stats.last5.length === 5)).toBe(true);
    expect(getTeam("galatasaray")?.name).toBe("Galatasaray");
    expect(getTeam("bayern-munih")?.league).toBe("Bundesliga");
  });
});

describe("Düşen oranlar", () => {
  const row = (id: string, day: DropRow["day"], home: string, market: DropRow["market"], open: number, current: number): DropRow => ({
    id, day, time: "20:00", league: "L", home, away: "Z", market, open, current, series: [open, current],
  });
  const rows = [
    row("r1", "bugun", "A", "ms1", 2, 1.5),
    row("r2", "bugun", "B", "ms2", 3, 3.3),
    row("r3", "bugun", "C", "au25", 1.8, 1.72),
    row("r4", "dun", "A", "ms1", 2, 1.9),
    row("r5", "bugun", "A", "kg", 2, 1.88),
  ];
  const ids = (list: DropRow[]) => list.map((r) => r.id);

  it("gün, yön, eşik ve market filtrelerini uygular", () => {
    expect(ids(filterDrops(rows, { day: "bugun", direction: "dusen" }))).toEqual(["r1", "r5", "r3"]);
    expect(ids(filterDrops(rows, { day: "bugun", direction: "yukselen" }))).toEqual(["r2"]);
    expect(ids(filterDrops(rows, { day: "bugun", direction: "dusen", threshold: 5 }))).toEqual(["r1", "r5"]);
    expect(ids(filterDrops(rows, { day: "bugun", threshold: 5 }))).toEqual(["r1", "r2", "r5"]);
    expect(ids(filterDrops(rows, { day: "bugun", threshold: 20 }))).toEqual(["r1"]);
    expect(ids(filterDrops(rows, { day: "bugun", market: "ms1" }))).toEqual(["r1"]);
    expect(ids(filterDrops(rows, { day: "dun" }))).toEqual(["r4"]);
  });

  it("özet kutularını hesaplar", () => {
    const s = summarizeDrops(rows.filter((r) => r.day === "bugun"));
    expect(s).toMatchObject({ matches: 3, droppedPct: 75, risingPct: 25 });
    expect(s.hardest?.id).toBe("r1");
  });

  it("örnek veride her hızlı filtre için sonuç vardır", () => {
    const data = getDropRows();
    for (const day of ["bugun", "dun"] as const) {
      expect(filterDrops(data, { day, direction: "dusen", threshold: 20 }).length).toBeGreaterThan(0);
      expect(filterDrops(data, { day, direction: "yukselen", threshold: 10 }).length).toBeGreaterThan(0);
      for (const market of ["ms1", "msx", "ms2", "au25", "kg"]) {
        expect(filterDrops(data, { day, market }).length).toBeGreaterThan(0);
      }
    }
  });
});
