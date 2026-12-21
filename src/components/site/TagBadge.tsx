import { Crown } from "lucide-react";
import type { Tag } from "@/data/site";
import { cn } from "@/lib/utils";

export function TagBadge({ tag, className }: { tag: Tag; className?: string }) {
  const vip = tag === "VIP";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider",
        vip ? "bg-primary text-primary-foreground" : "bg-up/15 text-up",
        className,
      )}
    >
      {vip && <Crown className="size-3" />}
      {tag}
    </span>
  );
}
