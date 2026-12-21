import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/data/site";

export const Route = createFileRoute("/performans")({
  head: () =>
    pageHead(
      "Gerçek Performans",
      "Oran aralıklarının geçmişte gerçekte ne sıklıkla tuttuğunu şeffaf şekilde inceleyin.",
    ),
  component: Page,
});

// Örnek veriler
const rows = [
  { market: "MS 1", range: "1,50 – 1,80", matches: "14.212", hit: 61.3, implied: 60.6 },
  { market: "MS 1", range: "1,80 – 2,20", matches: "11.875", hit: 48.9, implied: 50.0 },
  { market: "MS X", range: "3,00 – 3,60", matches: "22.640", hit: 28.4, implied: 30.3 },
  { market: "MS 2", range: "2,20 – 3,00", matches: "9.318", hit: 37.2, implied: 38.5 },
  { market: "2,5 Üst", range: "1,60 – 1,90", matches: "18.054", hit: 57.8, implied: 57.1 },
  { market: "KG Var", range: "1,60 – 1,90", matches: "16.490", hit: 55.1, implied: 57.1 },
];

const summary = [
  { value: "192.061", label: "İncelenen maç" },
  { value: "%52,4", label: "Ortalama tutma oranı" },
  { value: "1.014", label: "Kapsanan lig" },
];

const pct = (n: number) => `%${n.toFixed(1).replace(".", ",")}`;

function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Gerçek Performans"
        title="Oranlar ne diyor, sonuçlar ne gösteriyor?"
        description="Her oran aralığının geçmiş maçlarda gerçekte kaç kez tuttuğunu, oranın işaret ettiği olasılıkla yan yana görün."
      >
        <Button asChild size="lg" className="font-bold uppercase tracking-wide">
          <Link to="/oran-analizi">Oran Analizine Başla</Link>
        </Button>
      </PageHeader>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {summary.map((s) => (
            <div key={s.label} className="rounded-xl border bg-card p-6">
              <p className="font-display text-5xl font-bold text-brand">{s.value}</p>
              <p className="mt-1 text-sm text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 overflow-x-auto rounded-2xl border bg-card">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Seçenek</th>
                <th className="px-5 py-3.5 font-semibold">Oran aralığı</th>
                <th className="px-5 py-3.5 font-semibold">Maç sayısı</th>
                <th className="px-5 py-3.5 font-semibold">Oranın olasılığı</th>
                <th className="px-5 py-3.5 font-semibold">Gerçek tutma</th>
                <th className="px-5 py-3.5 font-semibold">Fark</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => {
                const diff = r.hit - r.implied;
                return (
                  <tr key={r.market + r.range} className="hover:bg-accent/50">
                    <td className="px-5 py-3.5 font-bold text-card-foreground">{r.market}</td>
                    <td className="px-5 py-3.5 font-mono tabular-nums">{r.range}</td>
                    <td className="px-5 py-3.5 font-mono tabular-nums">{r.matches}</td>
                    <td className="px-5 py-3.5 font-mono tabular-nums text-muted-foreground">
                      {pct(r.implied)}
                    </td>
                    <td className="px-5 py-3.5 font-mono font-bold tabular-nums text-card-foreground">
                      {pct(r.hit)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={
                          "rounded-md px-2 py-1 font-mono text-xs font-bold tabular-nums " +
                          (diff >= 0 ? "bg-up/15 text-up" : "bg-down/15 text-down")
                        }
                      >
                        {diff >= 0 ? "+" : "−"}
                        {Math.abs(diff).toFixed(1).replace(".", ",")} puan
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
