import type { Outcome } from "@/lib/football-stats";
import { cn } from "@/lib/utils";

const LABEL: Record<Outcome, string> = { G: "Galibiyet", B: "Beraberlik", M: "Mağlubiyet" };

/** Yeşil G, gri B, kırmızı M rozeti. */
export function FormBadge({ outcome, small }: { outcome: Outcome; small?: boolean }) {
  return (
    <span
      title={LABEL[outcome]}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md font-bold text-background",
        small ? "size-5 text-[10px]" : "size-8 text-sm",
        outcome === "G" && "bg-up",
        outcome === "B" && "bg-muted-foreground",
        outcome === "M" && "bg-down",
      )}
    >
      {outcome}
      <span className="sr-only"> ({LABEL[outcome]})</span>
    </span>
  );
}
