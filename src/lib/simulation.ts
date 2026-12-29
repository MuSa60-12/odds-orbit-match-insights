/** Maç simülasyonu: beklenen gollerden Monte Carlo denemeleri ve tek bir örnek maç. */
import { DEFAULT_SHARES, type Scorer } from "@/lib/match-model";

export type Scenario = "normal" | "ev" | "dep";
export type Goal = { minute: number; side: "ev" | "dep"; player?: string };

/** "İlk golü şu atarsa" senaryosunda golün varsayılan dakikası. */
export const FIRST_GOAL_MINUTE = 20;

export type Shares = { ev: number[]; dep: number[] };
const DEFAULTS: Shares = { ev: DEFAULT_SHARES, dep: DEFAULT_SHARES };

/** Dilimin m. dakikadan sonra kalan kısmı. */
const left = (bins: number[], m: number) =>
  bins.map((share, i) => share * Math.min(1, Math.max(0, (15 * (i + 1) - m) / 15)));
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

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

function goalMinute(bins: number[], from: number, random: () => number) {
  const weights = left(bins, from);
  let pick = random() * sum(weights);
  let i = 0;
  while (i < 5 && (pick -= weights[i]!) > 0) i += 1;
  const start = Math.max(from, 15 * i);
  return start + 1 + Math.floor(random() * (15 * (i + 1) - start));
}

/** Golcüyü paylarına göre seçer; kalan pay adsız gol olur. */
function pickScorer(list: Scorer[], random: () => number) {
  let pick = random();
  for (const s of list) if ((pick -= s.weight) <= 0) return s.ad;
  return undefined;
}

/** Tek bir olası maç: goller dakika sırasıyla. */
export function playMatch(
  home: number,
  away: number,
  scenario: Scenario = "normal",
  random: () => number = Math.random,
  shares: Shares = DEFAULTS,
  players: { ev: Scorer[]; dep: Scorer[] } = { ev: [], dep: [] },
): Goal[] {
  const from = scenario === "normal" ? 0 : FIRST_GOAL_MINUTE;
  const goals: Goal[] = scenario === "normal" ? [] : [{ minute: from, side: scenario }];
  for (const [side, lambda] of [
    ["ev", home],
    ["dep", away],
  ] as const) {
    const count = poisson(lambda * sum(left(shares[side], from)), random);
    for (let i = 0; i < count; i++)
      goals.push({ minute: goalMinute(shares[side], from, random), side });
  }
  goals.sort((a, b) => a.minute - b.minute);
  return goals.map((g) => {
    const player = pickScorer(players[g.side], random);
    return player ? { ...g, player } : g;
  });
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
  /** İlk yarı sonucu ve 1,5 üst */
  htHome: number;
  htDraw: number;
  htAway: number;
  htOver15: number;
  scores: { score: string; pct: number }[];
};

export function simulate(
  home: number,
  away: number,
  scenario: Scenario = "normal",
  random: () => number = Math.random,
  trials = 10_000,
  shares: Shares = DEFAULTS,
): Summary {
  const from = scenario === "normal" ? 0 : FIRST_GOAL_MINUTE;
  // İlk ve ikinci yarıya düşen gol beklentisi
  const halves = (lambda: number, bins: number[]) => {
    const rest = left(bins, from);
    return [lambda * sum(rest.slice(0, 3)), lambda * sum(rest.slice(3))] as const;
  };
  const [h1, h2] = halves(home, shares.ev);
  const [a1, a2] = halves(away, shares.dep);
  const count = { home: 0, draw: 0, away: 0, over15: 0, over25: 0, over35: 0, btts: 0 };
  const half = { home: 0, draw: 0, away: 0, over15: 0 };
  const scores = new Map<string, number>();
  for (let i = 0; i < trials; i++) {
    const hh = poisson(h1, random) + (scenario === "ev" ? 1 : 0);
    const ha = poisson(a1, random) + (scenario === "dep" ? 1 : 0);
    const h = hh + poisson(h2, random);
    const a = ha + poisson(a2, random);
    half[hh > ha ? "home" : hh === ha ? "draw" : "away"] += 1;
    if (hh + ha > 1) half.over15 += 1;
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
    htHome: pct(half.home),
    htDraw: pct(half.draw),
    htAway: pct(half.away),
    htOver15: pct(half.over15),
    scores: [...scores]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([score, n]) => ({ score, pct: pct(n) })),
  };
}
