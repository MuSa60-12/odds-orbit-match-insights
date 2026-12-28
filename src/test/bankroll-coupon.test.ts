import { describe, expect, it } from "vitest";
import { isHit, marketProb } from "@/lib/bulletin-picks";
import {
  growthTable,
  kellyPct,
  riskLevel,
  stepsToTarget,
  suggestStake,
  targetStatus,
} from "@/lib/bankroll";
import { couponOdd, impliedProb, simulateCoupon, summarizeCoupon } from "@/lib/coupon";
import { parseAmount } from "@/lib/money";
import { mulberry32 } from "@/lib/seeded";
import {
  addBalance,
  applyMatches,
  couponView,
  deleteCoupon,
  parseWallet,
  saveCoupon,
  setCouponStatus,
  type SavedCoupon,
} from "@/lib/wallet";

describe("kasa yönetimi", () => {
  it("risk stratejileri kasanın %2, %5 ve %10'unu önerir", () => {
    expect(suggestStake({ bankroll: 2000, strategy: "dusuk" })).toMatchObject({
      stake: 40,
      reserve: 1960,
      level: "yesil",
    });
    expect(suggestStake({ bankroll: 2000, strategy: "orta" })).toMatchObject({
      stake: 100,
      level: "sari",
    });
    expect(suggestStake({ bankroll: 2000, strategy: "yuksek" })).toMatchObject({
      stake: 200,
      level: "kirmizi",
    });
  });

  it("sabit tutar kasayı aşamaz", () => {
    expect(suggestStake({ bankroll: 2000, strategy: "sabit", fixed: 150 }).stake).toBe(150);
    expect(suggestStake({ bankroll: 100, strategy: "sabit", fixed: 150 }).stake).toBe(100);
  });

  it("Kelly: 2,00 oran ve %55 ihtimalde kasanın %10'u; avantaj yoksa 0", () => {
    expect(kellyPct(2, 55)).toBeCloseTo(10);
    expect(kellyPct(2, 45)).toBe(0);
    expect(suggestStake({ bankroll: 1000, strategy: "kelly", odd: 2, prob: 55 }).stake).toBe(100);
    expect(riskLevel(2)).toBe("yesil");
  });

  it("2.000 TL kasadan 4.500 TL hedefe kalan tutar ve eksik yüzde", () => {
    const t = targetStatus(2000, 4500);
    expect(t.remaining).toBe(2500);
    expect(t.missingPct).toBeCloseTo(55.56, 1);
    expect(t.progressPct).toBeCloseTo(44.44, 1);
    expect(targetStatus(5000, 4500).reached).toBe(true);
  });

  it("bileşik büyüme tablosu her adımda yeni kasadan devam eder", () => {
    const rows = growthTable(1000, { kind: "yuzde", pct: 10 }, 1.5, 2);
    expect(rows).toEqual([
      { step: 1, start: 1000, stake: 100, gain: 50, end: 1050 },
      { step: 2, start: 1050, stake: 105, gain: 52.5, end: 1102.5 },
    ]);
    expect(stepsToTarget(1000, 1100, { kind: "yuzde", pct: 10 }, 1.5)).toBe(2);
    expect(stepsToTarget(1000, 1200, { kind: "sabit", amount: 100 }, 2)).toBe(2);
    expect(stepsToTarget(1000, 1200, { kind: "yuzde", pct: 0 }, 2)).toBeNull();
  });

  it("tutar yazımı: binlik nokta ve ondalık virgül", () => {
    expect(parseAmount("2.000")).toBe(2000);
    expect(parseAmount("1.250,50")).toBe(1250.5);
    expect(parseAmount("750")).toBe(750);
    expect(parseAmount("-5")).toBeNull();
  });
});

describe("kupon simülatörü", () => {
  it("ihtimal boşsa 100/oran kullanılır", () => {
    expect(impliedProb(2)).toBe(50);
    const s = summarizeCoupon([{ odd: 2 }, { odd: 1.5 }], 100, "kombine");
    expect(s.totalOdd).toBe(3);
    expect(s.payout).toBe(300);
    expect(s.combinedProb).toBeCloseTo(33.33, 1);
    expect(s.ev).toBeCloseTo(0);
  });

  it("verilen ihtimalle EV hesaplanır", () => {
    expect(summarizeCoupon([{ odd: 2, prob: 60 }], 100, "kombine").ev).toBe(20);
    // Tekli: 100 TL iki seçime 50'şer bölünür
    const s = summarizeCoupon(
      [
        { odd: 2, prob: 60 },
        { odd: 3, prob: 30 },
      ],
      100,
      "tekli",
    );
    expect(s.payout).toBe(250);
    expect(s.ev).toBe(5);
    expect(couponOdd([2, 3], "tekli")).toBe(2.5);
  });

  it("1000 denemelik simülasyon ihtimale yakın sonuç verir", () => {
    const r = simulateCoupon([{ odd: 2, prob: 60 }], 100, "kombine", mulberry32(7));
    expect(r.trials).toBe(1000);
    expect(r.profitableRate).toBeGreaterThan(54);
    expect(r.profitableRate).toBeLessThan(66);
    expect(r.best).toBe(100);
    expect(r.worst).toBe(-100);
  });
});

describe("sanal bakiye", () => {
  const coupon: SavedCoupon = {
    id: "k1",
    createdAt: "2026-12-28T09:00:00.000Z",
    mode: "kombine",
    stake: 100,
    deducted: true,
    status: "beklemede",
    source: "alindi",
    rows: [{ label: "A", odd: 2.4, current: 2.4 }],
  };

  it("kaydedilen kuponun tutarı bakiyeden düşer; bakiye yetmezse kaydedilmez", () => {
    const s = addBalance({ balance: 0, coupons: [] }, 500);
    expect(saveCoupon(s, coupon)?.balance).toBe(400);
    expect(saveCoupon({ balance: 50, coupons: [] }, coupon)).toBeNull();
    expect(saveCoupon({ balance: 50, coupons: [] }, { ...coupon, deducted: false })?.balance).toBe(
      50,
    );
  });

  it("kazanan kuponun getirisi bakiyeye işlenir, geri alınınca düşer", () => {
    const saved = saveCoupon({ balance: 500, coupons: [] }, coupon)!;
    const won = setCouponStatus(saved, "k1", "kazandi");
    expect(won.balance).toBe(640);
    expect(setCouponStatus(won, "k1", "kaybetti").balance).toBe(400);
    expect(setCouponStatus(saved, "k1", "kaybetti").balance).toBe(400);
  });

  it("bekleyen kupon silinince tutarı iade edilir", () => {
    const saved = saveCoupon({ balance: 500, coupons: [] }, coupon)!;
    expect(deleteCoupon(saved, "k1")).toEqual({ balance: 500, coupons: [] });
    expect(deleteCoupon(setCouponStatus(saved, "k1", "kaybetti"), "k1").balance).toBe(400);
  });

  it("güncel oran düşünce getiri farkı eksiye döner", () => {
    const v = couponView({ ...coupon, rows: [{ label: "A", odd: 2.4, current: 2.1 }] });
    expect(v.takenReturn).toBe(240);
    expect(v.diff).toBe(-30);
    expect(v.changePct).toBeCloseTo(-12.5);
    expect(v.direction).toBe("dustu");
  });

  it("bozuk kayıt boş bakiye olarak okunur", () => {
    expect(parseWallet("{oops")).toEqual({ balance: 0, coupons: [] });
    expect(
      parseWallet(JSON.stringify({ balance: 300, coupons: [coupon, { id: 1 }] })).coupons,
    ).toHaveLength(1);
  });
});

describe("bülten kuponu", () => {
  const row = (matchId: number, key: string) => ({ label: key, odd: 2, current: 2, matchId, key });
  const coupon = (mode: "tekli" | "kombine"): SavedCoupon => ({
    id: mode,
    createdAt: "2026-12-28T09:00:00.000Z",
    mode,
    stake: 100,
    deducted: true,
    status: "beklemede",
    source: "alindi",
    rows: [row(1, "ms1"), row(2, "au25_ust")],
  });
  const match = (score: [number, number] | null) => ({ odd: () => 1.8, score });

  it("piyasa ihtimali marjdan arındırılır ve skorla seçim belirlenir", () => {
    expect(marketProb({ kg_var: 1.8, kg_yok: 1.8 }, "kg_var")).toBeCloseTo(50);
    expect(isHit("au25_ust", [2, 1])).toBe(true);
    expect(isHit("csx2", [2, 1])).toBe(false);
  });

  it("sonuç gelmeden güncel oran yazılır, kupon beklemede kalır", () => {
    const s = applyMatches(
      { balance: 0, coupons: [coupon("kombine")] },
      new Map([[1, match(null)]]),
    );
    expect(s.coupons[0]!.rows[0]!.current).toBe(1.8);
    expect(s.coupons[0]!.status).toBe("beklemede");
  });

  it("kombine tek yanlışta yatar; tekli yalnız tutan seçimi öder, iki kez ödemez", () => {
    const results = new Map([
      [1, match([1, 0])],
      [2, match([1, 0])],
    ]);
    const lost = applyMatches({ balance: 0, coupons: [coupon("kombine")] }, results);
    expect([lost.balance, lost.coupons[0]!.status]).toEqual([0, "kaybetti"]);
    const single = applyMatches({ balance: 0, coupons: [coupon("tekli")] }, results);
    expect([single.balance, single.coupons[0]!.payout]).toEqual([100, 100]);
    expect(applyMatches(single, results).balance).toBe(100);
    expect(parseWallet(JSON.stringify(single)).coupons).toHaveLength(1);
  });
});
