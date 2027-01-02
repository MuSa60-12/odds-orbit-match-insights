import { describe, expect, it } from "vitest";
import { matchStatus } from "./match-status";

const now = Date.parse("2027-01-02T13:38:00+03:00");
const m = (tarih: string, bitti = false, skor: [number, number] | null = null) => ({
  tarih,
  bitti,
  skor,
});

describe("matchStatus", () => {
  it("başlama saatine göre ayırır", () => {
    expect(matchStatus(m("2027-01-02T15:30:00+03:00"), now)).toBe("baslamadi");
    expect(matchStatus(m("2027-01-02T13:00:00+03:00"), now)).toBe("devam");
  });
  it("biten maç ayrı kalır", () => {
    expect(matchStatus(m("2027-01-02T11:00:00+03:00", true), now)).toBe("bitti");
    expect(matchStatus(m("2027-01-02T11:00:00+03:00", false, [1, 0]), now)).toBe("bitti");
  });
});
