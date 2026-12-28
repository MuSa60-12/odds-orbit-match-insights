import { round2 } from "@/lib/money";

export type StrategyKey = "dusuk" | "orta" | "yuksek" | "sabit" | "kelly";

export const STRATEGIES: { key: StrategyKey; label: string; pct?: number }[] = [
  { key: "dusuk", label: "Düşük Risk (%2)", pct: 2 },
  { key: "orta", label: "Orta Risk (%5)", pct: 5 },
  { key: "yuksek", label: "Yüksek Risk (%10)", pct: 10 },
  { key: "sabit", label: "Sabit Tutar" },
  { key: "kelly", label: "Kelly Kriteri" },
];

export const isStrategy = (v: string): v is StrategyKey => STRATEGIES.some((s) => s.key === v);

export type RiskLevel = "yesil" | "sari" | "kirmizi";

/** Kasanın %2'sine kadar yeşil, %5'ine kadar sarı, üstü kırmızı. */
export function riskLevel(pct: number): RiskLevel {
  if (pct <= 2) return "yesil";
  if (pct <= 5) return "sari";
  return "kirmizi";
}

/** Kelly: (b·p − q) / b, b = oran − 1. Avantaj yoksa 0. Sonuç kasanın yüzdesidir. */
export function kellyPct(odd: number, probPct: number): number {
  const b = odd - 1;
  const p = probPct / 100;
  if (b <= 0 || p <= 0) return 0;
  return Math.max(0, ((b * p - (1 - p)) / b) * 100);
}

/** Her adımda bahis tutarının nasıl belirlendiği. */
export type StakeRule = { kind: "yuzde"; pct: number } | { kind: "sabit"; amount: number };

export const stakeFor = (bankroll: number, rule: StakeRule) =>
  bankroll <= 0
    ? 0
    : round2(rule.kind === "sabit" ? Math.min(rule.amount, bankroll) : (bankroll * Math.min(rule.pct, 100)) / 100);

export type StakeInput = {
  bankroll: number;
  strategy: StrategyKey;
  fixed?: number;
  odd?: number;
  prob?: number;
};

export type StakeSuggestion = {
  stake: number;
  /** Bahsin kasaya oranı (%) */
  pct: number;
  level: RiskLevel;
  /** Bahisten sonra kasada kalan güvenlik payı */
  reserve: number;
  rule: StakeRule;
};

export function suggestStake(input: StakeInput): StakeSuggestion {
  const preset = STRATEGIES.find((s) => s.key === input.strategy)?.pct;
  const rule: StakeRule =
    input.strategy === "sabit"
      ? { kind: "sabit", amount: input.fixed ?? 0 }
      : input.strategy === "kelly"
        ? { kind: "yuzde", pct: input.odd && input.prob ? kellyPct(input.odd, input.prob) : 0 }
        : { kind: "yuzde", pct: preset ?? 0 };
  const stake = stakeFor(input.bankroll, rule);
  const pct = input.bankroll > 0 ? (stake / input.bankroll) * 100 : 0;
  return { stake, pct, level: riskLevel(pct), reserve: round2(Math.max(0, input.bankroll - stake)), rule };
}

export type TargetStatus = {
  remaining: number;
  /** Hedefin yüzde kaçı eksik */
  missingPct: number;
  progressPct: number;
  reached: boolean;
};

export function targetStatus(current: number, target: number): TargetStatus {
  if (target <= 0) return { remaining: 0, missingPct: 0, progressPct: 0, reached: false };
  const remaining = round2(Math.max(0, target - current));
  return {
    remaining,
    missingPct: (remaining / target) * 100,
    progressPct: Math.min(100, Math.max(0, (current / target) * 100)),
    reached: current >= target,
  };
}

export type GrowthRow = { step: number; start: number; stake: number; gain: number; end: number };

export const MAX_STEPS = 60;

/** Her adımın kazandığı varsayımıyla bileşik büyüme tablosu. */
export function growthTable(bankroll: number, rule: StakeRule, odd: number, steps: number): GrowthRow[] {
  const rows: GrowthRow[] = [];
  let start = round2(bankroll);
  for (let step = 1; step <= Math.min(Math.floor(steps), MAX_STEPS); step++) {
    const stake = stakeFor(start, rule);
    const gain = round2(stake * (odd - 1));
    const end = round2(start + gain);
    rows.push({ step, start, stake, gain, end });
    start = end;
  }
  return rows;
}

/** Hedefe ulaşmak için art arda kazanılması gereken adım sayısı; ulaşılamıyorsa null. */
export function stepsToTarget(bankroll: number, target: number, rule: StakeRule, odd: number): number | null {
  if (bankroll >= target) return 0;
  if (bankroll <= 0 || odd <= 1) return null;
  let current = bankroll;
  for (let step = 1; step <= 2000; step++) {
    const gain = stakeFor(current, rule) * (odd - 1);
    if (gain <= 0) return null;
    current += gain;
    if (current >= target - 0.005) return step;
  }
  return null;
}
