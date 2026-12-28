import { z } from "zod";
import { isHit } from "@/lib/bulletin-picks";
import { couponOdd } from "@/lib/coupon";
import { MAX_AMOUNT, round2 } from "@/lib/money";

const statusSchema = z.enum(["beklemede", "kazandi", "kaybetti"]);
export type CouponStatus = z.infer<typeof statusSchema>;

export const STATUS_LABEL: Record<CouponStatus, string> = {
  beklemede: "Beklemede",
  kazandi: "Kazandı",
  kaybetti: "Kaybetti",
};

const savedCouponSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  mode: z.enum(["tekli", "kombine"]),
  stake: z.number().positive(),
  /** Tutar kaydedilirken sanal bakiyeden düşüldü mü */
  deducted: z.boolean(),
  status: statusSchema,
  /** Güncel oranın kaynağı; "elle" ve "simule" yalnızca eski kayıtlarda bulunur */
  source: z.enum(["alindi", "bulten", "elle", "simule"]),
  /** Sonuçlanan bülten kuponunda ödenen tutar */
  payout: z.number().nonnegative().optional(),
  rows: z
    .array(
      z.object({
        label: z.string(),
        odd: z.number().positive(),
        current: z.number().positive(),
        /** Bülten seçimi: maç, pazar anahtarı, başlama saati ve biten maçın skoru */
        matchId: z.number().optional(),
        key: z.string().optional(),
        date: z.string().optional(),
        score: z.tuple([z.number(), z.number()]).optional(),
      }),
    )
    .min(1),
});
export type SavedCoupon = z.infer<typeof savedCouponSchema>;

export type WalletState = { balance: number; coupons: SavedCoupon[] };
export const EMPTY_WALLET: WalletState = { balance: 0, coupons: [] };

/** Tarayıcı hafızasındaki metni güvenle okur; bozuk kayıtları atar. */
export function parseWallet(raw: string | null): WalletState {
  if (!raw) return EMPTY_WALLET;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_WALLET;
  }
  if (typeof data !== "object" || data === null) return EMPTY_WALLET;
  const rec = data as Record<string, unknown>;
  const balance = rec["balance"];
  const list = Array.isArray(rec["coupons"]) ? rec["coupons"] : [];
  const coupons: SavedCoupon[] = [];
  for (const entry of list) {
    const parsed = savedCouponSchema.safeParse(entry);
    if (parsed.success && !coupons.some((c) => c.id === parsed.data.id)) coupons.push(parsed.data);
  }
  return {
    balance:
      typeof balance === "number" && Number.isFinite(balance) && balance > 0
        ? round2(Math.min(balance, MAX_AMOUNT))
        : 0,
    coupons,
  };
}

export const addBalance = (s: WalletState, amount: number): WalletState =>
  Number.isFinite(amount) && amount > 0
    ? { ...s, balance: round2(Math.min(MAX_AMOUNT, s.balance + amount)) }
    : s;

export const resetBalance = (s: WalletState): WalletState => ({ ...s, balance: 0 });

export type CouponView = {
  takenOdd: number;
  takenReturn: number;
  currentOdd: number;
  currentReturn: number;
  changePct: number;
  /** Güncel orana göre tahmini getiri farkı (TL) */
  diff: number;
  direction: "dustu" | "yukseldi" | "ayni";
};

export function couponView(c: SavedCoupon): CouponView {
  const takenOdd = couponOdd(
    c.rows.map((r) => r.odd),
    c.mode,
  );
  const currentOdd = couponOdd(
    c.rows.map((r) => r.current),
    c.mode,
  );
  const takenReturn = round2(c.stake * takenOdd);
  const currentReturn = round2(c.stake * currentOdd);
  const diff = round2(currentReturn - takenReturn);
  return {
    takenOdd,
    takenReturn,
    currentOdd,
    currentReturn,
    changePct: takenOdd > 0 ? ((currentOdd - takenOdd) / takenOdd) * 100 : 0,
    diff,
    direction: diff < 0 ? "dustu" : diff > 0 ? "yukseldi" : "ayni",
  };
}

/** Kuponu kaydeder; bakiyeden düşülecekse ve bakiye yetmiyorsa null döner. */
export function saveCoupon(s: WalletState, coupon: SavedCoupon): WalletState | null {
  if (coupon.deducted && s.balance < coupon.stake) return null;
  return {
    balance: coupon.deducted ? round2(s.balance - coupon.stake) : s.balance,
    coupons: [coupon, ...s.coupons],
  };
}

/** Bakiyeden düşülmüş kupon kazanınca alındığı orandaki getirisi bakiyeye işlenir. */
const credit = (c: SavedCoupon, status: CouponStatus) =>
  c.deducted && status === "kazandi" ? (c.payout ?? couponView(c).takenReturn) : 0;

export function setCouponStatus(s: WalletState, id: string, status: CouponStatus): WalletState {
  const c = s.coupons.find((x) => x.id === id);
  if (!c || c.status === status) return s;
  return {
    balance: round2(Math.max(0, s.balance + credit(c, status) - credit(c, c.status))),
    coupons: s.coupons.map((x) => (x.id === id ? { ...x, status } : x)),
  };
}

/** Bekleyen ve bakiyeden düşülmüş kupon silinirse tutarı iade edilir. */
export function deleteCoupon(s: WalletState, id: string): WalletState {
  const c = s.coupons.find((x) => x.id === id);
  if (!c) return s;
  const refund = c.deducted && c.status === "beklemede" ? c.stake : 0;
  return {
    balance: round2(Math.min(MAX_AMOUNT, s.balance + refund)),
    coupons: s.coupons.filter((x) => x.id !== id),
  };
}

export type MatchUpdate = {
  /** Güncel oran (pazar anahtarına göre); yoksa null */
  odd: (key: string) => number | null;
  /** Yalnızca biten maçta dolu */
  score: [number, number] | null;
};

/**
 * Bekleyen kuponlara bültendeki güncel oranı ve skoru işler. Sonuç belli olunca kuponu
 * kapatır: kombinede bir seçim yatarsa kaybeder; teklide yalnız tutan seçimler ödenir.
 */
export function applyMatches(s: WalletState, matches: Map<number, MatchUpdate>): WalletState {
  let balance = s.balance;
  const coupons = s.coupons.map((c) => {
    if (c.status !== "beklemede" || c.rows.every((r) => r.matchId === undefined)) return c;
    const rows = c.rows.map((r) => {
      const m = r.matchId === undefined ? undefined : matches.get(r.matchId);
      if (!m || !r.key) return r;
      const score = m.score ?? r.score;
      return { ...r, current: m.odd(r.key) ?? r.current, ...(score ? { score } : {}) };
    });
    const hits = rows.map((r) => (r.key && r.score ? isHit(r.key, r.score) : null));
    const lost = c.mode === "kombine" && hits.includes(false);
    const done = lost || hits.every((h) => h !== null);
    const next: SavedCoupon = { ...c, rows, source: "bulten" };
    if (!done) return next;
    const each = c.stake / rows.length;
    const payout = lost
      ? 0
      : round2(
          c.mode === "kombine"
            ? couponView(c).takenReturn
            : rows.reduce((a, r, i) => a + (hits[i] ? each * r.odd : 0), 0),
        );
    if (c.deducted) balance = round2(Math.min(MAX_AMOUNT, balance + payout));
    return { ...next, payout, status: payout > 0 ? ("kazandi" as const) : ("kaybetti" as const) };
  });
  return { balance, coupons };
}
