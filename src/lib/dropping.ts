import type { MarketKey } from "./odds-analysis";

export type DropDay = "bugun" | "dun";
export type DropDirection = "dusen" | "yukselen";

export interface DropRow {
  id: string;
  day: DropDay;
  time: string;
  league: string;
  home: string;
  away: string;
  market: MarketKey;
  open: number;
  current: number;
  /** Açılıştan güncele oran seyri */
  series: number[];
}

export const DROP_THRESHOLDS = [5, 10, 20] as const;

export const dropPct = (r: Pick<DropRow, "open" | "current">) => ((r.current - r.open) / r.open) * 100;

export interface DropFilters {
  day: DropDay;
  direction?: DropDirection;
  /** Değişimin mutlak değeri bu yüzdeden büyük olanlar */
  threshold?: number;
  market?: string;
}

export function filterDrops(rows: DropRow[], f: DropFilters): DropRow[] {
  return rows
    .filter((r) => {
      const p = dropPct(r);
      return (
        r.day === f.day &&
        (f.direction !== "dusen" || p < 0) &&
        (f.direction !== "yukselen" || p > 0) &&
        (f.threshold === undefined || Math.abs(p) > f.threshold) &&
        (!f.market || r.market === f.market)
      );
    })
    .sort((a, b) => {
      const pa = dropPct(a);
      const pb = dropPct(b);
      if (f.direction === "yukselen") return pb - pa;
      if (f.direction === "dusen") return pa - pb;
      return Math.abs(pb) - Math.abs(pa);
    });
}

export function summarizeDrops(rows: DropRow[]) {
  const total = rows.length;
  const share = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 1000) / 10);
  const dropped = rows.filter((r) => dropPct(r) < 0);
  const hardest = [...dropped].sort((a, b) => dropPct(a) - dropPct(b))[0];
  return {
    matches: new Set(rows.map((r) => `${r.home}|${r.away}`)).size,
    droppedPct: share(dropped.length),
    risingPct: share(rows.filter((r) => dropPct(r) > 0).length),
    hardest,
  };
}
