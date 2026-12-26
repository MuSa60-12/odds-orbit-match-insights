import { describe, expect, it } from "vitest";
import type { TeamMatch } from "@/lib/real-data";
import { summarizeTeam, teamResult } from "@/lib/team-detail";

const match = (
  evde: boolean,
  skor_ev: number,
  skor_dep: number,
  iy: [number, number] | null = null,
): TeamMatch => ({
  tarih: "2026-12-01",
  evde,
  ev_ad: "A",
  dep_ad: "B",
  skor_ev,
  skor_dep,
  iy_ev: iy ? iy[0] : null,
  iy_dep: iy ? iy[1] : null,
  lig: null,
});

describe("takım özeti", () => {
  const list = [
    match(true, 3, 1, [1, 0]), // G, iç saha
    match(false, 2, 0, [0, 0]), // M, deplasman
    match(false, 1, 1), // B, ilk yarı skoru yok
    match(true, 0, 0, [0, 0]), // B
  ];

  it("sonucu takımın tarafından okur", () => {
    expect(list.map(teamResult)).toEqual(["G", "M", "B", "B"]);
  });

  it("galibiyet, gol ve çizgi oranlarını hesaplar", () => {
    const s = summarizeTeam(list);
    expect([s.won, s.drawn, s.lost]).toEqual([1, 2, 1]);
    expect(s.winPct).toBe(25);
    expect(s.forAvg).toBe(1);
    expect(s.againstAvg).toBe(1);
    expect(s.goalsAvg).toBe(2);
    expect(s.over25).toEqual({ count: 1, of: 4, pct: 25 });
    expect(s.over15.count).toBe(3);
    expect(s.btts.count).toBe(2);
    expect(s.cleanSheet.count).toBe(1);
    expect(s.failedToScore.count).toBe(2);
  });

  it("ilk yarı oranlarında yalnız ilk yarı skoru olan maçları sayar", () => {
    const s = summarizeTeam(list);
    expect(s.htLead).toEqual({ count: 1, of: 3, pct: 33.3 });
    expect(s.htOver05).toEqual({ count: 1, of: 3, pct: 33.3 });
  });

  it("maç yokken yüzde üretmez", () => {
    const s = summarizeTeam([]);
    expect(s.winPct).toBeNull();
    expect(s.goalsAvg).toBeNull();
    expect(s.over25).toEqual({ count: 0, of: 0, pct: null });
  });
});
