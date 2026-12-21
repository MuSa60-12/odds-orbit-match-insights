import { Link } from "@tanstack/react-router";
import { Check, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { plans } from "@/data/site";
import { cn } from "@/lib/utils";

export function Pricing() {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {plans.map((p) => (
        <div
          key={p.name}
          className={cn(
            "relative flex flex-col rounded-2xl border bg-card p-7",
            p.popular && "border-primary shadow-glow md:-translate-y-2",
          )}
        >
          {p.popular && (
            <span className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-primary px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-foreground">
              <Crown className="size-3" /> En Popüler
            </span>
          )}
          <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-card-foreground">
            {p.name}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">{p.note}</p>
          <p className="mt-6 flex items-baseline gap-1.5">
            <span className="font-display text-5xl font-bold text-card-foreground">₺{p.price}</span>
            <span className="text-sm text-muted-foreground">{p.period}</span>
          </p>
          <ul className="mt-6 flex-1 space-y-3">
            {p.features.map((f) => (
              <li key={f} className="flex items-start gap-2.5 text-sm text-card-foreground">
                <Check className="mt-0.5 size-4 shrink-0 text-brand" />
                {f}
              </li>
            ))}
          </ul>
          <Button
            asChild
            size="lg"
            variant={p.popular ? "default" : "outline"}
            className="mt-8 w-full font-bold uppercase tracking-wide"
          >
            <Link to="/kayit">{p.name} VIP Ol</Link>
          </Button>
        </div>
      ))}
    </div>
  );
}
