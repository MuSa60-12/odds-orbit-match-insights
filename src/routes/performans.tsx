import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Donut } from "@/components/site/Donut";
import { PageHeader } from "@/components/site/PageHeader";
import { systems } from "@/data/performance";
import { pageHead } from "@/data/site";
import { formatShare } from "@/lib/format";
import { overallPerformance, successRate } from "@/lib/performance";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/performans")({
  head: () =>
    pageHead(
      "Performans",
      "Tüm tahmin sistemlerinin genel başarı oranı, kazandı / kaybetti / bekleyen sayıları ve son 20 tahminin sonuçları.",
    ),
  component: Page,
});

const num = (n: number) => n.toLocaleString("tr-TR");

function Page() {
  const all = overallPerformance(systems);
  const total = all.won + all.lost + all.pending;
  const counters = [
    { label: "Kazandı", value: all.won, tone: "text-up", dot: "bg-up" },
    { label: "Kaybetti", value: all.lost, tone: "text-down", dot: "bg-down" },
    { label: "Bekleyen", value: all.pending, tone: "text-muted-foreground", dot: "bg-muted-foreground" },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Tahminler"
        title="Performans"
        description="Sistemlerimizin geçmiş tahminleri gerçekte nasıl sonuçlandı? Kazananı da kaybedeni de olduğu gibi görün."
      >
        <Button asChild size="lg" className="font-bold uppercase tracking-wide">
          <Link to="/oran-analizi">Oran Analizine Başla</Link>
        </Button>
      </PageHeader>

      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 rounded-2xl border bg-card p-6 shadow-2xl sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center lg:gap-12">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Genel Başarı Oranı
            </h2>
            <p className="mt-1 font-display text-8xl font-bold leading-none text-brand sm:text-9xl">
              {formatShare(all.rate)}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {systems.length} sistem · {num(total)} tahmin
            </p>
          </div>
          <div className="min-w-0">
            <div
              role="img"
              aria-label={`Kazandı ${num(all.won)}, kaybetti ${num(all.lost)}, bekleyen ${num(all.pending)}`}
              className="flex h-3 overflow-hidden rounded-full bg-muted"
            >
              <span className="bg-up" style={{ width: `${(all.won / total) * 100}%` }} />
              <span className="bg-down" style={{ width: `${(all.lost / total) * 100}%` }} />
              <span className="flex-1 bg-muted-foreground/50" />
            </div>
            <dl className="mt-6 grid grid-cols-3 gap-3">
              {counters.map((c) => (
                <div key={c.label} className="min-w-0 rounded-xl border bg-background/40 p-4">
                  <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <span className={cn("size-2 shrink-0 rounded-full", c.dot)} />
                    <span className="truncate">{c.label}</span>
                  </dt>
                  <dd className={cn("mt-1 font-display text-4xl font-bold sm:text-5xl", c.tone)}>
                    {num(c.value)}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              Başarı oranı sonuçlanan tahminler üzerinden hesaplanır; bekleyenler sayılmaz.
            </p>
          </div>
        </div>

        <h2 className="mt-12 font-display text-3xl font-bold text-foreground">Sistemler</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {systems.map((s) => (
            <div key={s.key} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5 rounded-xl border bg-card p-5">
              <Donut value={successRate(s.won, s.lost)} label={`${s.name} başarı oranı`} />
              <div className="min-w-0">
                <h3 className="truncate text-base font-bold text-card-foreground">{s.name}</h3>
                <p className="text-xs text-muted-foreground">{s.description}</p>
                <dl className="mt-3 grid gap-1 text-sm">
                  {[
                    { label: "Kazandı", value: s.won, tone: "text-up" },
                    { label: "Kaybetti", value: s.lost, tone: "text-down" },
                    { label: "Bekleyen", value: s.pending, tone: "text-muted-foreground" },
                  ].map((x) => (
                    <div key={x.label} className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">{x.label}</dt>
                      <dd className={cn("font-mono font-bold tabular-nums", x.tone)}>{num(x.value)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          ))}
        </div>

        <h2 className="mt-12 font-display text-3xl font-bold text-foreground">Son 20 tahmin</h2>
        <p className="mt-1 text-sm text-muted-foreground">Soldan sağa eskiden yeniye; en yeni tahmin sağda.</p>
        <ul className="mt-5 divide-y rounded-2xl border bg-card">
          {systems.map((s) => {
            const hits = s.last.filter(Boolean).length;
            return (
              <li key={s.key} className="grid gap-3 px-5 py-4 lg:grid-cols-[220px_minmax(0,1fr)_auto] lg:items-center">
                <p className="text-sm font-bold text-card-foreground">{s.name}</p>
                <ol aria-label={`${s.name} son 20 tahmin`} className="flex flex-wrap gap-1.5">
                  {s.last.map((win, i) => (
                    <li
                      key={i}
                      className={cn(
                        "flex size-7 items-center justify-center rounded-md",
                        win ? "bg-up/15 text-up" : "bg-down/15 text-down",
                      )}
                    >
                      {win ? <Check className="size-4" strokeWidth={3} /> : <X className="size-4" strokeWidth={3} />}
                      <span className="sr-only">{win ? "Kazandı" : "Kaybetti"}</span>
                    </li>
                  ))}
                </ol>
                <p className="font-mono text-sm tabular-nums text-muted-foreground">
                  <span className="font-bold text-card-foreground">{hits}</span> / {s.last.length} kazandı
                </p>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-xs text-muted-foreground">Sistemler ve sonuçlar örnek veridir.</p>
      </section>
    </>
  );
}
