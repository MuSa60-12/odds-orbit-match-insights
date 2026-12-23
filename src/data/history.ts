import type { HistoricMatch } from "@/lib/odds-analysis";

// Örnek geçmiş maç verisi: sabit tohumla üretilir, her açılışta aynıdır.
const COUNT = 3000;
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pois = (l: number, k: number) => (Math.exp(-l) * l ** k) / (FACT[k] ?? 1);

function sample(l: number, r: () => number) {
  const limit = Math.exp(-l);
  let k = 0;
  let p = r();
  while (p > limit) {
    k++;
    p *= r();
  }
  return k;
}

const toOdd = (p: number) => Math.max(1.01, Math.round((0.94 / p) * 100) / 100);

let cache: HistoricMatch[] | undefined;

export function getHistory(): HistoricMatch[] {
  if (cache) return cache;
  const r = mulberry32(20240817);
  const out: HistoricMatch[] = [];
  for (let i = 0; i < COUNT; i++) {
    const lh = 0.45 + r() * 2.3;
    const la = 0.4 + r() * 1.9;
    let p1 = 0;
    let px = 0;
    let p2 = 0;
    let over = 0;
    let both = 0;
    for (let h = 0; h < 10; h++) {
      for (let a = 0; a < 10; a++) {
        const p = pois(lh, h) * pois(la, a);
        if (h > a) p1 += p;
        else if (h === a) px += p;
        else p2 += p;
        if (h + a > 2) over += p;
        if (h > 0 && a > 0) both += p;
      }
    }
    const home = sample(lh, r);
    const away = sample(la, r);
    // İY skoru ayrı bir tohumla üretilir; mevcut örnek veriler değişmez.
    const rh = mulberry32(9000 + i);
    let htHome = 0;
    let htAway = 0;
    for (let g = 0; g < home; g++) if (rh() < 0.45) htHome++;
    for (let g = 0; g < away; g++) if (rh() < 0.45) htAway++;
    const odds = { ms1: toOdd(p1), msx: toOdd(px), ms2: toOdd(p2), au25: toOdd(over), kg: toOdd(both) };
    // Kapanış oranı: açılıştan en çok ±%8 sapar (ayrı tohum; açılış verileri değişmez).
    const rc = mulberry32(31000 + i);
    const drift = (o: number) => Math.max(1.01, Math.round(o * (1 + (rc() - 0.5) * 0.16) * 100) / 100);
    const closeOdds = {
      ms1: drift(odds.ms1),
      msx: drift(odds.msx),
      ms2: drift(odds.ms2),
      au25: drift(odds.au25),
      kg: drift(odds.kg),
    };
    out.push({
      odds,
      closeOdds,
      home,
      away,
      htHome,
      htAway,
    });
  }
  cache = out;
  return out;
}
