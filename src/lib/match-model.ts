/** Takım istatistikleri, eksikler ve kadrodan simülasyon girdileri. */

export type TeamStats = {
  mac: number;
  gol: number;
  sut: number;
  isabetli_sut: number;
  topla_oynama: number;
  korner: number;
  gol_dakikalari: number[];
};
export type Absent = {
  ad: string;
  mevki: string;
  no: number | null;
  gol: number | null;
  neden: string;
};
export type SquadPlayer = {
  ad: string;
  mevki: string;
  mac: number;
  gol: number;
  asist: number;
  dk: number;
};
export type Scorer = { ad: string; weight: number; goals: number; doubtful: boolean };

/** 15 dakikalık dilimlerin genel gol payları (ikinci yarıda daha çok gol olur). */
export const DEFAULT_SHARES = [0.13, 0.15, 0.17, 0.17, 0.17, 0.21];
/** Takım dağılımı az golle yanıltır; bu kadar golde yarı yarıya güvenilir. */
const PRIOR_GOALS = 20;

export function goalShares(stats: TeamStats | null | undefined): number[] {
  const bins = stats?.gol_dakikalari ?? [];
  const total = bins.reduce((a, b) => a + b, 0);
  if (bins.length !== 6 || total === 0) return DEFAULT_SHARES;
  const trust = total / (total + PRIOR_GOALS);
  return DEFAULT_SHARES.map((d, i) => trust * (bins[i]! / total) + (1 - trust) * d);
}

const fold = (name: string) =>
  name
    .replace(/ı/g, "i")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);

/** "O. Marmoush" ile "Omar Marmoush" aynı oyuncu mu? */
export function samePlayer(short: string, full: string) {
  const a = fold(short);
  const b = fold(full);
  if (a.length === 0 || b.length === 0) return false;
  const initial = a.length > 1 && a[0]!.length === 1 ? a[0] : null;
  const rest = initial ? a.slice(1) : a;
  return rest.every((part) => b.includes(part)) && (!initial || b[0]!.startsWith(initial));
}

const onlyDoubtful = (p: Absent) => p.neden.trim() === "Şüpheli";
/** Oynama ihtimali: yok ise 0, yalnızca şüpheli ise yarım. */
function availability(player: SquadPlayer, absent: Absent[]) {
  const hit = absent.find((a) => samePlayer(a.ad, player.ad));
  return hit ? (onlyDoubtful(hit) ? 0.5 : 0) : 1;
}

/** Gol adlarının dağıtılmadığı pay: kendi kalesine ve kadro dışı goller. */
const OTHER = 0.08;
const MIN_TEAM_GOALS = 4;

export function scorers(squad: SquadPlayer[] = [], absent: Absent[] = []): Scorer[] {
  const list = squad.filter((p) => p.gol > 0).map((p) => ({ p, free: availability(p, absent) }));
  if (list.reduce((a, x) => a + x.p.gol, 0) < MIN_TEAM_GOALS) return [];
  const sum = list.reduce((a, x) => a + x.p.gol * x.free, 0);
  if (sum === 0) return [];
  return list
    .filter((x) => x.free > 0)
    .map((x) => ({
      ad: x.p.ad,
      goals: x.p.gol,
      doubtful: x.free < 1,
      weight: ((1 - OTHER) * x.p.gol * x.free) / sum,
    }))
    .sort((a, b) => b.weight - a.weight);
}

/** Oyuncunun maçta en az bir gol atma ihtimali (%). */
export const anytime = (lambda: number, weight: number) => 100 * (1 - Math.exp(-lambda * weight));

/**
 * Eksik golcülerin takımın beklenen golüne etkisi (çarpan). Yerine oynayanlar payın
 * yarısını karşılar; etki en çok %20. Ölçülmüş değil, açıkça bir varsayımdır.
 */
export function absenceFactor(squad: SquadPlayer[] = [], absent: Absent[] = []) {
  const total = squad.reduce((a, p) => a + p.gol, 0);
  if (total < MIN_TEAM_GOALS) return 1;
  const missing = squad.reduce((a, p) => a + p.gol * (1 - availability(p, absent)), 0);
  return 1 - Math.min(0.2, (0.5 * missing) / total);
}

/** Poisson: en çok k olma ihtimali. */
function atMost(k: number, mean: number) {
  let term = Math.exp(-mean);
  let sum = term;
  for (let i = 1; i <= k; i++) {
    term *= mean / i;
    sum += term;
  }
  return sum;
}

/** Sezon korner ortalamalarından toplam korner beklentisi; rakibin etkisi hesaba katılmaz. */
export function corners(home: number, away: number) {
  const total = home + away;
  return {
    total,
    over: [8.5, 9.5, 10.5].map((line) => ({
      line,
      pct: 100 * (1 - atMost(Math.floor(line), total)),
    })),
  };
}
