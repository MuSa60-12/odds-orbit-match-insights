import { formatShare } from "@/lib/format";

const SIZE = 120;
const STROKE = 11;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;

/** Dairesel yüzde halkası. */
export function Donut({ value, label }: { value: number; label: string }) {
  const filled = (Math.max(0, Math.min(100, value)) / 100) * C;
  return (
    <div
      role="img"
      aria-label={`${label}: ${formatShare(value)}`}
      className="relative size-[120px] shrink-0"
    >
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="size-full -rotate-90" aria-hidden>
        <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" strokeWidth={STROKE} className="stroke-muted" />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${C - filled}`}
          className="stroke-primary"
        />
      </svg>
      <span
        aria-hidden
        className="absolute inset-0 flex items-center justify-center font-display text-2xl font-bold text-card-foreground"
      >
        {formatShare(value)}
      </span>
    </div>
  );
}
