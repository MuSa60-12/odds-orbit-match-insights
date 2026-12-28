import { describe, expect, it } from "vitest";
import { playMatch, simulate } from "@/lib/simulation";
import { mulberry32 } from "@/lib/seeded";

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
