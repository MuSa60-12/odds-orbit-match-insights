import { formatShare } from "@/lib/format";
import { cn } from "@/lib/utils";

/** 1-X-2 dağılımı: sarı ev sahibi, gri beraberlik, kırmızı deplasman. */
export function ResultBar({
  home,
  draw,
  away,
  className,
}: {
  home: number;
  draw: number;
  away: number;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div
        role="img"
        aria-label={`1: ${formatShare(home)}, X: ${formatShare(draw)}, 2: ${formatShare(away)}`}
        className="flex h-2.5 overflow-hidden rounded-full bg-muted"
      >
        <span className="bg-primary" style={{ width: `${home}%` }} />
        <span className="bg-muted-foreground/60" style={{ width: `${draw}%` }} />
        <span className="flex-1 bg-down" />
      </div>
      <div className="mt-1.5 flex justify-between gap-2 font-mono text-[11px] tabular-nums text-muted-foreground">
        <span>1 {formatShare(home)}</span>
        <span>X {formatShare(draw)}</span>
        <span>2 {formatShare(away)}</span>
      </div>
    </div>
  );
}
