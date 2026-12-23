import { STAGES, type OddsStage } from "@/lib/odds-analysis";
import { cn } from "@/lib/utils";

/** Açılış / Kapanış oran türü seçici. */
export function StageToggle({
  value,
  onChange,
  className,
}: {
  value: OddsStage;
  onChange: (v: OddsStage) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label="Oran türü" className={cn("inline-flex rounded-lg border bg-muted p-1", className)}>
      {STAGES.map((s) => (
        <button
          key={s.key}
          type="button"
          aria-pressed={value === s.key}
          onClick={() => onChange(s.key)}
          className={cn(
            "h-9 min-w-24 flex-1 rounded-md px-4 text-sm font-bold transition-colors",
            value === s.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
