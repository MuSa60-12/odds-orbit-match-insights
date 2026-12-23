import { describe, expect, it } from "vitest";
import { getHistory } from "@/data/history";
import type { HistoricMatch } from "@/lib/odds-analysis";
import { validateOddsSearch } from "@/lib/odds-search";
import { summarizeSimilar } from "@/lib/similar-matches";

const m = (ht: [number, number], ft: [number, number]): HistoricMatch => ({
  odds: { ms1: 2.0, msx: 3.4, ms2: 3.6, au25: 1.8, kg: 1.9 },
  home: ft[0],
  away: ft[1],
  htHome: ht[0],
  htAway: ht[1],
});

describe("Benzer oranlı maçlar - genel sonuçlar", () => {
  const sample = [m([1, 0], [2, 0]), m([0, 0], [1, 1]), m([0, 1], [0, 3]), m([0, 0], [0, 0])];

  it("MS, 2,5 gol, KG ve İY yüzdelerini hesaplar", () => {
    const r = summarizeSimilar(sample, { ms1: 2.0 });
    expect(r.total).toBe(4);
    const pct = (g: string, k: string) => r.groups.find((x) => x.key === g)?.rows.find((x) => x.key === k)?.pct;
    expect(pct("ms", "ms1")).toBe(25);
    expect(pct("ms", "msx")).toBe(50);
    expect(pct("ms", "ms2")).toBe(25);
    expect(pct("gol", "ust25")).toBe(25);
    expect(pct("gol", "alt25")).toBe(75);
    expect(pct("kg", "kgvar")).toBe(25);
    expect(pct("iy", "iyx")).toBe(50);
    expect(r.groups.find((x) => x.key === "ms")?.rows.find((x) => x.top)?.key).toBe("msx");
  });

  it("İY yalnızca ilk yarı skoru bilinen maçlar üzerinden hesaplanır", () => {
    const noHt: HistoricMatch = { odds: { ms1: 2.0, msx: 3.4, ms2: 3.6, au25: 1.8, kg: 1.9 }, home: 1, away: 0 };
    const r = summarizeSimilar([...sample, noHt], { ms1: 2.0 });
    expect(r.total).toBe(5);
    expect(r.htTotal).toBe(4);
    expect(r.groups.find((x) => x.key === "iy")?.total).toBe(4);
  });

  it("örnek veride sonuç üretir ve kapanış seçilebilir", () => {
    const a = summarizeSimilar(getHistory(), { ms1: 2.0, msx: 3.4, ms2: 3.6 }, "acilis");
    const k = summarizeSimilar(getHistory(), { ms1: 2.0, msx: 3.4, ms2: 3.6 }, "kapanis");
    expect(a.total).toBeGreaterThan(0);
    expect(k.total).toBeGreaterThan(0);
  });
});

describe("Ortak arama parametreleri", () => {
  it("geçersiz değerleri atar, geçerlileri yuvarlar", () => {
    expect(validateOddsSearch({ ms1: "1.5", msx: "abc", ms2: 500, asama: "kapanis", mac: "b05" })).toEqual({
      ms1: 1.5,
      asama: "kapanis",
      mac: "b05",
    });
    expect(validateOddsSearch({ asama: "x" })).toEqual({});
  });
});
