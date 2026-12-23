import { describe, expect, it } from "vitest";
import { radarMatches } from "@/data/radar";
import { getHistory } from "@/data/history";
import { analyzeOdds, parseOdd, type HistoricMatch } from "@/lib/odds-analysis";
import { filterRadar, summarizeRadar } from "@/lib/radar";

const match = (ms1: number, home: number, away: number): HistoricMatch => ({
  odds: { ms1, msx: 3.5, ms2: 5, au25: 1.8, kg: 1.9 },
  home,
  away,
});

describe("Oran analizi", () => {
  const sample = [match(1.5, 2, 0), match(1.52, 1, 1), match(1.46, 3, 1), match(1.55, 0, 1), match(1.7, 4, 0)];

  it("yalnızca girilen orana yakın açılan maçları tarar ve yüzdeleri hesaplar", () => {
    const r = analyzeOdds(sample, "ms1", 1.5);
    expect(r.total).toBe(4);
    const pct = (key: string) => r.rows.find((x) => x.key === key)?.pct;
    expect(pct("ms1")).toBe(50);
    expect(pct("msx")).toBe(25);
    expect(pct("ms2")).toBe(25);
    expect(pct("ust25")).toBe(25);
    expect(pct("kgvar")).toBe(50);
    expect(r.rows.find((x) => x.selected)?.key).toBe("ms1");
  });

  it("kapanış seçilince kapanış oranlarına bakar; kapanışı olmayan maçı almaz", () => {
    const withClose = [
      { ...match(1.5, 2, 0), closeOdds: { ms1: 1.8, msx: 3.5, ms2: 5, au25: 1.8, kg: 1.9 } },
      { ...match(1.8, 0, 0), closeOdds: { ms1: 1.5, msx: 3.5, ms2: 5, au25: 1.8, kg: 1.9 } },
      match(1.5, 1, 0),
    ];
    expect(analyzeOdds(withClose, "ms1", 1.5, "acilis").total).toBe(2);
    const k = analyzeOdds(withClose, "ms1", 1.5, "kapanis");
    expect(k.total).toBe(1);
    expect(k.rows.find((x) => x.key === "msx")?.pct).toBe(100);
  });

  it("virgüllü ve noktalı oranı kabul eder, geçersizi reddeder", () => {
    expect(parseOdd("1.50")).toBe(1.5);
    expect(parseOdd("1,50")).toBe(1.5);
    expect(parseOdd("abc")).toBeNull();
    expect(parseOdd("0.9")).toBeNull();
  });

  it("örnek veride MS 1 1,50 için maç bulur", () => {
    expect(analyzeOdds(getHistory(), "ms1", 1.5).total).toBeGreaterThan(20);
  });
});

describe("Oran radarı", () => {
  it("25 örnek maç içerir", () => {
    expect(radarMatches).toHaveLength(25);
  });

  it("gün, takım, ülke, market ve anomali filtrelerini uygular", () => {
    expect(filterRadar(radarMatches, { day: "bugun" })).toHaveLength(10);
    expect(filterRadar(radarMatches, { day: "bugun", q: "galata" }).map((m) => m.id)).toEqual(["r10"]);
    expect(filterRadar(radarMatches, { day: "bugun", country: "Türkiye" })).toHaveLength(4);
    expect(filterRadar(radarMatches, { day: "bugun", country: "Türkiye", league: "1. Lig" })).toHaveLength(1);
    expect(filterRadar(radarMatches, { day: "yarin", market: "ms1" })).toHaveLength(3);
    expect(filterRadar(radarMatches, { day: "bugun", onlyAnomaly: true }).map((m) => m.id)).toEqual([
      "r09", "r10", "r12", "r14",
    ]);
  });

  it("özet sayaçlarını hesaplar", () => {
    const today = radarMatches.filter((m) => m.day === "bugun");
    expect(summarizeRadar(today)).toEqual({ scanned: 10, active: 7, strong: 5, anomaly: 4 });
  });
});
