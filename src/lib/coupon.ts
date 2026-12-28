import { round2 } from "@/lib/money";

export type CouponMode = "tekli" | "kombine";

export type CouponPick = {
  odd: number;
  /** Tahmini tutma ihtimali (%); verilmezse oranın zımni ihtimali kullanılır. */
  prob?: number;
};

/** Oranın zımni ihtimali: 100 / oran. */
export const impliedProb = (odd: number) => 100 / odd;

export const probOf = (pick: CouponPick) => pick.prob ?? impliedProb(pick.odd);

/** Kombinede oranların çarpımı; teklide (tutar eşit bölünür) oranların ortalaması. */
export function couponOdd(odds: number[], mode: CouponMode): number {
  if (odds.length === 0) return 0;
  return mode === "kombine"
    ? odds.reduce((a, b) => a * b, 1)
    : odds.reduce((a, b) => a + b, 0) / odds.length;
}

export type CouponSummary = {
  totalOdd: number;
  /** Bütün seçimler tutarsa ödenecek tutar */
  payout: number;
  /** Bütün seçimlerin birlikte tutma ihtimali (%) */
  combinedProb: number;
  /** Beklenen değer: beklenen ödeme − kupon tutarı */
  ev: number;
};

export function summarizeCoupon(picks: CouponPick[], stake: number, mode: CouponMode): CouponSummary {
  if (picks.length === 0) return { totalOdd: 0, payout: 0, combinedProb: 0, ev: 0 };
  const totalOdd = couponOdd(picks.map((p) => p.odd), mode);
  const all = picks.reduce((a, p) => a * (probOf(p) / 100), 1);
  const expected =
    mode === "kombine"
      ? all * stake * totalOdd
      : picks.reduce((a, p) => a + (probOf(p) / 100) * (stake / picks.length) * p.odd, 0);
  return {
    totalOdd,
    payout: round2(stake * totalOdd),
    combinedProb: all * 100,
    ev: round2(expected - stake),
  };
}

export type SimulationResult = {
  trials: number;
  /** Kâr eden deneme sayısı */
  profitable: number;
  profitableRate: number;
  avgReturn: number;
  avgProfit: number;
  best: number;
  worst: number;
};

export const SIM_TRIALS = 1000;

/** Monte Carlo: her denemede her seçim kendi ihtimaliyle tutar ya da tutmaz. */
export function simulateCoupon(
  picks: CouponPick[],
  stake: number,
  mode: CouponMode,
  rng: () => number,
  trials = SIM_TRIALS,
): SimulationResult {
  let profitable = 0;
  let total = 0;
  let best = -Infinity;
  let worst = Infinity;
  const comboOdd = couponOdd(picks.map((p) => p.odd), "kombine");
  const each = picks.length ? stake / picks.length : 0;
  for (let i = 0; i < trials; i++) {
    let ret = 0;
    let allHit = picks.length > 0;
    for (const p of picks) {
      const hit = rng() * 100 < probOf(p);
      if (!hit) allHit = false;
      else if (mode === "tekli") ret += each * p.odd;
    }
    if (mode === "kombine" && allHit) ret = stake * comboOdd;
    const profit = ret - stake;
    if (profit > 0) profitable++;
    total += ret;
    if (profit > best) best = profit;
    if (profit < worst) worst = profit;
  }
  const avgReturn = trials ? total / trials : 0;
  return {
    trials,
    profitable,
    profitableRate: trials ? (profitable / trials) * 100 : 0,
    avgReturn: round2(avgReturn),
    avgProfit: round2(avgReturn - stake),
    best: round2(trials ? best : 0),
    worst: round2(trials ? worst : 0),
  };
}
