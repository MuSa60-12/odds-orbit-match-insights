export interface SystemRecord {
  key: string;
  name: string;
  description: string;
  won: number;
  lost: number;
  pending: number;
  /** Son 20 tahmin, eskiden yeniye; true = kazandı */
  last: boolean[];
}

/** Başarı oranı: sonuçlanan tahminler içinde kazananların yüzdesi (bekleyenler sayılmaz). */
export function successRate(won: number, lost: number) {
  const settled = won + lost;
  return settled === 0 ? 0 : Math.round((won / settled) * 1000) / 10;
}

export function overallPerformance(systems: Pick<SystemRecord, "won" | "lost" | "pending">[]) {
  const won = systems.reduce((s, x) => s + x.won, 0);
  const lost = systems.reduce((s, x) => s + x.lost, 0);
  const pending = systems.reduce((s, x) => s + x.pending, 0);
  return { won, lost, pending, rate: successRate(won, lost) };
}
