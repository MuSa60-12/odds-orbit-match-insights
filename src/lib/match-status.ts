/** Bültende maçın durumu. Skor, maç bitmiş sayılınca (başlangıçtan 120 dk sonra) yazılır. */
export type MatchStatus = "baslamadi" | "devam" | "bitti";

export function matchStatus(
  m: { tarih: string; bitti: boolean; skor: unknown },
  now: number,
): MatchStatus {
  if (m.bitti || m.skor) return "bitti";
  return new Date(m.tarih).getTime() > now ? "baslamadi" : "devam";
}

export const STATUS_TABS: readonly (readonly [MatchStatus, string])[] = [
  ["baslamadi", "Başlamamış"],
  ["devam", "Devam eden"],
  ["bitti", "Biten"],
];
