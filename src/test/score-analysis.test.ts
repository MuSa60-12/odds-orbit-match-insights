import { describe, expect, it } from "vitest";
import { getHistory } from "@/data/history";
import { analyzeScores, hasAnyOdd, MIN_SAMPLE } from "@/lib/score-analysis";
import type { HistoricMatch } from "@/lib/odds-analysis";

const m = (ms1: number, msx: number, ms2: number, ht: [number, number], ft: [number, number]): HistoricMatch => ({
  odds: { ms1, msx, ms2, au25: 1.8, kg: 1.9 },
  home: ft[0],
  away: ft[1],
  htHome: ht[0],
  htAway: ht[1],
});

describe("Skor analizi", () => {
  const sample = [
    m(2.0, 3.4, 3.6, [1, 0], [2, 0]),
    m(2.02, 3.4, 3.6, [0, 0], [1, 1]),
    m(2.0, 3.42, 3.58, [1, 0], [2, 0]),
    m(2.01, 3.4, 3.6, [0, 1], [1, 2]),
    m(1.5, 4, 6, [1, 0], [3, 0]),
  ];

  it("yalnızca girilen oranlara yakın maçları sayar ve skor yüzdelerini hesaplar", () => {
    const r = analyzeScores(sample, { ms1: 2.0, msx: 3.4, ms2: 3.6 });
    expect(r.total).toBe(4);
    // Yeterli örnek yok: en geniş tolerans kullanılır ve uyarı için enough=false döner.
    expect(r.tolerance).toBe(0.4);
    expect(r.enough).toBe(false);
    expect(r.ft[0]).toMatchObject({ key: "2-0", hits: 2, pct: 50 });
    expect(r.ht[0]).toMatchObject({ key: "1-0", hits: 2, pct: 50 });
    expect(r.htft[0]).toMatchObject({ key: "1/1", hits: 2, pct: 50 });
  });

  it("kapanış seçilince kapanış oranlarıyla eşleştirir", () => {
    const closing: HistoricMatch[] = [
      { ...m(2.5, 3.4, 3.6, [1, 0], [2, 0]), closeOdds: { ms1: 2.0, msx: 3.4, ms2: 3.6, au25: 1.8, kg: 1.9 } },
      m(2.0, 3.4, 3.6, [0, 0], [0, 0]),
    ];
    expect(analyzeScores(closing, { ms1: 2.0 }, "acilis").total).toBe(1);
    const r = analyzeScores(closing, { ms1: 2.0 }, "kapanis");
    expect(r.total).toBe(1);
    expect(r.ft[0]?.key).toBe("2-0");
  });

  it("tek bir oranla da analiz eder", () => {
    expect(analyzeScores(sample, { ms1: 2.0 }).total).toBe(4);
    expect(hasAnyOdd({})).toBe(false);
    expect(hasAnyOdd({ msx: 3.4 })).toBe(true);
  });

  it("örnek bulunana kadar toleransı genişletir", () => {
    const r = analyzeScores(getHistory(), { ms1: 2.0, msx: 3.4, ms2: 3.6 });
    expect(r.total).toBeGreaterThanOrEqual(MIN_SAMPLE);
    expect(r.tolerance).toBeGreaterThan(0.05);
    expect(r.htft.reduce((t, x) => t + x.hits, 0)).toBeLessThanOrEqual(r.htTotal);
  });
});
