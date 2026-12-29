import { describe, expect, it } from "vitest";
import { playMatch, simulate } from "@/lib/simulation";
import { mulberry32 } from "@/lib/seeded";
import {
  absenceFactor,
  corners,
  goalShares,
  samePlayer,
  scorers,
  type Absent,
} from "@/lib/match-model";

describe("maç simülasyonu", () => {
  it("güçlü takım daha çok kazanır ve yüzdeler toplanır", () => {
    const s = simulate(2.2, 0.7, "normal", mulberry32(1));
    expect(s.home).toBeGreaterThan(65);
    expect(s.home + s.draw + s.away).toBeCloseTo(100);
    expect(s.scores).toHaveLength(5);
  });

  it("ilk gol senaryosu golü korur ve sonrasını sıralı üretir", () => {
    const random = mulberry32(7);
    for (let i = 0; i < 200; i++) {
      const goals = playMatch(1.5, 1.5, "dep", random);
      expect(goals[0]).toEqual({ minute: 20, side: "dep" });
      expect(goals.every((g) => g.minute >= 20 && g.minute <= 90)).toBe(true);
      expect([...goals].sort((a, b) => a.minute - b.minute)).toEqual(goals);
    }
    expect(simulate(1.5, 1.5, "ev", mulberry32(2)).home).toBeGreaterThan(
      simulate(1.5, 1.5, "normal", mulberry32(2)).home,
    );
  });
});

describe("takım ve oyuncu verisi", () => {
  const player = (ad: string, gol: number) => ({ ad, gol, mevki: "F", mac: 10, asist: 0, dk: 900 });
  const out = (ad: string, neden: string): Absent => ({ ad, neden, mevki: "F", no: 1, gol: 0 });
  const squad = [player("Omar Marmoush", 6), player("Dominic Solanke", 4), player("Savio", 2)];

  it("kısa adlar kadroyla eşleşir", () => {
    expect(samePlayer("O. Marmoush", "Omar Marmoush")).toBe(true);
    expect(samePlayer("Savio", "Savio")).toBe(true);
    expect(samePlayer("D. Marmoush", "Omar Marmoush")).toBe(false);
  });

  it("eksik golcü listeden çıkar ve beklenen golü sınırlı düşürür", () => {
    const absent = [out("O. Marmoush", "Diz Sakatlığı")];
    expect(scorers(squad, absent).map((s) => s.ad)).toEqual(["Dominic Solanke", "Savio"]);
    expect(absenceFactor(squad, absent)).toBeCloseTo(0.8);
    expect(absenceFactor(squad, [out("O. Marmoush", "Şüpheli")])).toBeCloseTo(0.875);
    expect(absenceFactor(squad, [])).toBe(1);
  });

  it("gol dakikaları dağılımı toplamı korur ve gole ad verir", () => {
    const stats = { gol_dakikalari: [0, 0, 0, 0, 0, 40] } as Parameters<typeof goalShares>[0];
    const shares = goalShares(stats);
    expect(shares.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(shares[5]).toBeGreaterThan(0.6);
    const goals = playMatch(
      5,
      0,
      "normal",
      mulberry32(3),
      { ev: shares, dep: shares },
      {
        ev: scorers(squad),
        dep: [],
      },
    );
    expect(goals.some((g) => g.player)).toBe(true);
    expect(corners(5, 5).over[0]!.pct).toBeGreaterThan(corners(3, 3).over[0]!.pct);
  });
});
