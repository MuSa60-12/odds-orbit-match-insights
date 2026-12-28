/** 2000 → "2.000,00 TL" */
const TL = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatTL = (n: number) => `${TL.format(n)} TL`;
/** -120.5 → "-120,50 TL", 80 → "+80,00 TL" */
export const formatSignedTL = (n: number) => `${n > 0 ? "+" : ""}${formatTL(n)}`;
/** 2.4 → "2,40" */
export const formatOddTR = (n: number) => n.toFixed(2).replace(".", ",");
/** 12.34 → "%12,3" */
export const formatPctTR = (n: number) => `%${n.toFixed(1).replace(".", ",")}`;

export const round2 = (n: number) => Math.round(n * 100) / 100;

export const MAX_AMOUNT = 10_000_000;

/** "2.000", "2000,50" ya da "2000.5" → sayı; geçersiz, sıfır ya da negatifse null. */
export function parseAmount(text: string): number | null {
  let t = text.trim().replace(/\s|TL|₺/gi, "");
  if (!t) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, "");
  t = t.replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n <= 0 || n > MAX_AMOUNT) return null;
  return round2(n);
}

export const MIN_ODD = 1.01;
export const MAX_ODD = 1000;

/** "1,50" ya da "1.50" → 1.5; aralık dışında ya da geçersizse null. */
export function parseOddText(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < MIN_ODD || n > MAX_ODD) return null;
  return round2(n);
}

/** "55" ya da "%55,5" → 55.5; 0 ile 100 arasında değilse null. */
export function parsePct(text: string): number | null {
  const t = text.trim().replace("%", "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n <= 0 || n > 100) return null;
  return n;
}
