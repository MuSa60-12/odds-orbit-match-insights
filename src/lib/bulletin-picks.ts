/** Bültenden kupon seçimi: pazarlar, piyasa ihtimali ve skorla sonuçlandırma. */

export type Odds = Record<string, number | string | null> | null;
export type BulletinMatch = {
  id: number;
  tarih: string;
  ev: string;
  dep: string;
  skor: [number, number] | null;
  bitti: boolean;
  acilis: Odds;
  kapanis: Odds;
};

export const MARKETS = [
  { name: "Maç Sonucu", keys: ["ms1", "msx", "ms2"], options: ["1", "X", "2"], total: 1 },
  { name: "Çifte Şans", keys: ["cs1x", "cs12", "csx2"], options: ["1-X", "1-2", "X-2"], total: 2 },
  { name: "1,5 Alt/Üst", keys: ["au15_alt", "au15_ust"], options: ["Alt", "Üst"], total: 1 },
  { name: "2,5 Alt/Üst", keys: ["au25_alt", "au25_ust"], options: ["Alt", "Üst"], total: 1 },
  { name: "3,5 Alt/Üst", keys: ["au35_alt", "au35_ust"], options: ["Alt", "Üst"], total: 1 },
  { name: "Karşılıklı Gol", keys: ["kg_var", "kg_yok"], options: ["Var", "Yok"], total: 1 },
] as const;

const oddOf = (odds: Odds, key: string) => {
  const n = Number(odds?.[key]);
  return n > 1 ? n : null;
};

export const currentOdds = (m: BulletinMatch): Odds => m.kapanis ?? m.acilis;
export const oddFor = (m: BulletinMatch, key: string) => oddOf(currentOdds(m), key);

/** Orandan marjı ayıklanmış ihtimal (%). Pazarda eksik oran varsa 100/oran. */
export function marketProb(odds: Odds, key: string): number | null {
  const odd = oddOf(odds, key);
  if (odd === null) return null;
  const market = MARKETS.find((m) => (m.keys as readonly string[]).includes(key));
  const all = market?.keys.map((k) => oddOf(odds, k)) ?? [];
  if (!market || all.some((o) => o === null)) return 100 / odd;
  const sum = all.reduce<number>((a, o) => a + 1 / (o as number), 0);
  return (100 / odd) * Math.min(1, market.total / sum);
}

export function pickLabel(key: string) {
  for (const m of MARKETS) {
    const i = (m.keys as readonly string[]).indexOf(key);
    if (i >= 0) return `${m.name}: ${m.options[i]}`;
  }
  return key;
}

/** Seçim tuttu mu? Bilinmeyen pazarda null. */
export function isHit(key: string, [home, away]: [number, number]): boolean | null {
  const total = home + away;
  const results: Record<string, boolean> = {
    ms1: home > away,
    msx: home === away,
    ms2: home < away,
    cs1x: home >= away,
    cs12: home !== away,
    csx2: home <= away,
    au15_alt: total < 2,
    au15_ust: total > 1,
    au25_alt: total < 3,
    au25_ust: total > 2,
    au35_alt: total < 4,
    au35_ust: total > 3,
    kg_var: home > 0 && away > 0,
    kg_yok: home === 0 || away === 0,
  };
  return results[key] ?? null;
}
