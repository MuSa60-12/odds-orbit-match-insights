import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDownRight, ArrowUpRight, ClipboardList, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { changePct, formatOdd, formatPct } from "@/data/site";
import { useAnalysisTable } from "@/hooks/use-analysis-table";
import { cn } from "@/lib/utils";

/** Üst menüdeki Analiz Masam butonu ve kayıtlı seçimleri gösteren çekmece. */
export function AnalysisTable() {
  const [open, setOpen] = useState(false);
  const { items, remove, clear } = useAnalysisTable();
  const count = items.length;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Analiz Masam, ${count} seçim`}
          className="relative gap-1.5 px-2 font-semibold"
        >
          <ClipboardList />
          <span className="hidden sm:inline xl:hidden 2xl:inline">Analiz Masam</span>
          <span
            aria-hidden
            className={cn(
              "flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[11px] font-bold tabular-nums",
              count > 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
            )}
          >
            {count}
          </span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b p-5">
          <SheetTitle className="font-display text-3xl uppercase">Analiz Masam</SheetTitle>
          <SheetDescription>
            {count > 0
              ? `${count} kayıtlı seçim. Bu tarayıcıda saklanır, sayfa yenilense de silinmez.`
              : "Tablolardaki + MASA butonuyla seçim ekleyin."}
          </SheetDescription>
        </SheetHeader>

        {count === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-primary/12 text-brand">
              <ClipboardList className="size-6" />
            </span>
            <p className="text-sm text-muted-foreground">Masanız şu an boş.</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild size="sm" onClick={() => setOpen(false)}>
                <Link to="/araclar/dusen-oranlar">Düşen Oranlar</Link>
              </Button>
              <Button asChild size="sm" variant="outline" onClick={() => setOpen(false)}>
                <Link to="/araclar/oran-radari">Oran Radarı</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y overflow-y-auto">
              {items.map((it) => {
                const pct = changePct(it);
                const up = pct > 0;
                return (
                  <li key={it.id} className="grid gap-3 p-5">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">
                          {it.home} – {it.away}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {it.league} · {it.time} · <span className="font-semibold text-brand">{it.market}</span>
                        </p>
                      </div>
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-1 font-mono text-xs font-bold tabular-nums",
                          up ? "bg-up/15 text-up" : "bg-down/15 text-down",
                        )}
                      >
                        {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                        {formatPct(pct)}
                      </span>
                    </div>
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                      <p className="font-mono text-sm tabular-nums">
                        <span className="text-muted-foreground">Açılış {formatOdd(it.open)}</span>
                        <span className="mx-1.5 text-muted-foreground">→</span>
                        <span className="font-bold text-foreground">Güncel {formatOdd(it.current)}</span>
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => remove(it.id)}
                        aria-label={`${it.home} – ${it.away} ${it.market} listeden çıkar`}
                        className="font-semibold"
                      >
                        <Trash2 /> Listeden Çıkar
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="border-t p-4">
              <Button type="button" variant="ghost" className="w-full font-semibold" onClick={clear}>
                Tümünü temizle
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
