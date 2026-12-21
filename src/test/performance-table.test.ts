import { describe, expect, it } from "vitest";
import { systems } from "@/data/performance";
import { parseStored, removeItem, toggleItem, type TableItem } from "@/lib/analysis-table";
import { overallPerformance, successRate } from "@/lib/performance";

describe("Performans", () => {
  it("başarı oranını sonuçlanan tahminler üzerinden hesaplar", () => {
    expect(successRate(2, 1)).toBe(66.7);
    expect(successRate(0, 0)).toBe(0);
    expect(overallPerformance([{ won: 3, lost: 1, pending: 5 }, { won: 1, lost: 3, pending: 0 }])).toEqual({
      won: 4, lost: 4, pending: 5, rate: 50,
    });
  });

  it("örnek sistemlerin genel başarı oranı %66,6'dır ve her biri son 20 tahmini içerir", () => {
    expect(overallPerformance(systems).rate).toBe(66.6);
    expect(systems.every((s) => s.last.length === 20)).toBe(true);
  });
});

describe("Analiz Masam", () => {
  const a: TableItem = { id: "a", home: "A", away: "B", league: "L", time: "20:00", market: "MS 1", open: 2, current: 1.8 };
  const b: TableItem = { ...a, id: "b", market: "MS 2" };

  it("seçimi ekler, tekrar basınca çıkarır", () => {
    expect(toggleItem([], a)).toEqual([a]);
    expect(toggleItem([a], b)).toEqual([a, b]);
    expect(toggleItem([a, b], a)).toEqual([b]);
    expect(removeItem([a, b], "b")).toEqual([a]);
  });

  it("kayıtlı seçimleri geri okur; bozuk veya yinelenen kayıtları atar", () => {
    expect(parseStored(JSON.stringify([a, b]))).toEqual([a, b]);
    expect(parseStored(JSON.stringify([a, a, { id: "x" }, null]))).toEqual([a]);
    expect(parseStored("bozuk{")).toEqual([]);
    expect(parseStored(null)).toEqual([]);
  });
});
