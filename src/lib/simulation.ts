/** Maç simülasyonu: beklenen gollerden Monte Carlo denemeleri ve tek bir örnek maç. */

export type Scenario = "normal" | "ev" | "dep";
export type Goal = { minute: number; side: "ev" | "dep" };

/** "İlk golü şu atarsa" senaryosunda golün varsayılan dakikası. */
export const FIRST_GOAL_MINUTE = 20;
/** Gollerin ilk yarıya düşen payı (ikinci yarıda daha çok gol olur). */
const FIRST_HALF = 0.45;

/** Maçın m. dakikadan sonraki kısmına düşen gol payı. */
const remaining = (m: number) =>
  m <= 45 ? 1 - (FIRST_HALF * m) / 45 : ((1 - FIRST_HALF) * (90 - m)) / 45;

function poisson(lambda: number, random: () => number) {
  const limit = Math.exp(-lambda);
  let k = 0;
  let p = random();
  while (p > limit) {
    k += 1;
    p *= random();
  }
  return k;
}

function goalMinute(from: number, random: () => number) {
  const firstShare = from < 45 ? remaining(from) - (1 - FIRST_HALF) : 0;
  if (random() * remaining(from) < firstShare) return from + 1 + Math.floor(random() * (45 - from));
  const start = Math.max(from, 45);
  return start + 1 + Math.floor(random() * (90 - start));
}

/** Tek bir olası maç: goller dakika sırasıyla. */
export function playMatch(
  home: number,
  away: number,
  scenario: Scenario = "normal",
  random: () => number = Math.random,
): Goal[] {
  const from = scenario === "normal" ? 0 : FIRST_GOAL_MINUTE;
  const goals: Goal[] = scenario === "normal" ? [] : [{ minute: from, side: scenario }];
  for (const [side, lambda] of [
    ["ev", home],
    ["dep", away],
  ] as const) {
    const count = poisson(lambda * remaining(from), random);
    for (let i = 0; i < count; i++) goals.push({ minute: goalMinute(from, random), side });
  }
  return goals.sort((a, b) => a.minute - b.minute);
}

export type Summary = {
  trials: number;
  home: number;
  draw: number;
  away: number;
  over15: number;
  over25: number;
  over35: number;
  btts: number;
  scores: { score: string; pct: number }[];
};

export function simulate(
  home: number,
  away: number,
  scenario: Scenario = "normal",
  random: () => number = Math.random,
  trials = 10_000,
): Summary {
  const share = scenario === "normal" ? 1 : remaining(FIRST_GOAL_MINUTE);
  const count = { home: 0, draw: 0, away: 0, over15: 0, over25: 0, over35: 0, btts: 0 };
  const scores = new Map<string, number>();
  for (let i = 0; i < trials; i++) {
    const h = poisson(home * share, random) + (scenario === "ev" ? 1 : 0);
    const a = poisson(away * share, random) + (scenario === "dep" ? 1 : 0);
    count[h > a ? "home" : h === a ? "draw" : "away"] += 1;
    if (h + a > 1) count.over15 += 1;
    if (h + a > 2) count.over25 += 1;
    if (h + a > 3) count.over35 += 1;
    if (h > 0 && a > 0) count.btts += 1;
    scores.set(`${h}-${a}`, (scores.get(`${h}-${a}`) ?? 0) + 1);
  }
  const pct = (n: number) => (100 * n) / trials;
  return {
    trials,
    home: pct(count.home),
    draw: pct(count.draw),
    away: pct(count.away),
    over15: pct(count.over15),
    over25: pct(count.over25),
    over35: pct(count.over35),
    btts: pct(count.btts),
    scores: [...scores]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([score, n]) => ({ score, pct: pct(n) })),
  };
}
