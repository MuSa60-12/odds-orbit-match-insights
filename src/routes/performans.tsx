import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/data/site";
import { cn } from "@/lib/utils";

const API = "https://mac-takip-api.onrender.com";
const KEY = "oranradar.apiKey";

export const Route = createFileRoute("/performans")({
  head: () =>
    pageHead(
      "Performans",
      "Storm, Gemini ve EVREN tahminlerinin gerçek sonuçları: başarı oranı, kâr / zarar ve piyasa favorisiyle kıyas.",
    ),
  component: Page,
});

type Sayac = {
  kazandi: number;
  kaybetti: number;
  bekleyen: number;
  bahis: number;
  kar: number;
  yuzde: number | null;
};
type Tahmin = {
  tarih: string;
  ev: string;
  dep: string;
  pazar: string;
  secim: string;
  oran: number | null;
  durum: "kazandi" | "kaybetti" | "bekliyor";
  skor: [number, number] | null;
};
type Motor = Sayac & {
  son: boolean[];
  pazarlar: (Sayac & { pazar: string })[];
  liste: Tahmin[];
};
type Karne = { motorlar: Record<string, Motor>; min_ornek: number };

const ENGINES = [
  ["secim", "Storm seçimleri", "Listede öne çıkan tek seçim"],
  ["storm", "Storm", "Ana pazarların tümü"],
  ["gemini", "Gemini", "Storm'u görmeden verdiği tahmin"],
  ["evren", "EVREN", "Ortak karar"],
  ["favori", "Favori (kıyas)", "Her pazarda en düşük oranı seçseydik"],
] as const;

const PERIODS = [
  [7, "7 gün"],
  [30, "30 gün"],
  [0, "Tümü"],
] as const;

const num = (n: number, d = 1) => n.toLocaleString("tr-TR", { maximumFractionDigits: d });
const profit = (s: Sayac) => (s.bahis ? `${s.kar > 0 ? "+" : ""}${num(s.kar, 2)} birim` : "–");
const profitTone = (s: Sayac) => (s.kar > 0 ? "text-up" : s.kar < 0 ? "text-down" : "");

function EngineCard({
  name,
  note,
  data,
  min,
}: {
  name: string;
  note: string;
  data: Motor;
  min: number;
}) {
  const settled = data.kazandi + data.kaybetti;
  return (
    <div className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-bold text-card-foreground">{name}</h2>
          <p className="text-xs text-muted-foreground">{note}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-4xl font-bold text-brand">
            {data.yuzde === null ? "–" : `%${num(data.yuzde)}`}
          </p>
          {data.yuzde === null && (
            <p className="text-xs text-muted-foreground">
              {settled}/{min} sonuç
            </p>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center text-xs">
        {[
          ["Kazandı", data.kazandi, "text-up"],
          ["Kaybetti", data.kaybetti, "text-down"],
          ["Bekleyen", data.bekleyen, "text-muted-foreground"],
        ].map(([label, value, tone]) => (
          <div key={label} className="rounded-md border border-border py-1">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={cn("text-lg font-bold tabular-nums", tone)}>{value}</dd>
          </div>
        ))}
      </dl>

      <p className="flex justify-between gap-3 text-sm">
        <span className="text-muted-foreground">Her tahmine 1 birim</span>
        <b className={cn("tabular-nums", profitTone(data))}>{profit(data)}</b>
      </p>

      {data.son.length > 0 && (
        <ol aria-label={`${name} son sonuçlar, eskiden yeniye`} className="flex flex-wrap gap-1">
          {data.son.map((won, i) => (
            <li
              key={i}
              className={cn(
                "flex size-5 items-center justify-center rounded",
                won ? "bg-up/15 text-up" : "bg-down/15 text-down",
              )}
            >
              {won ? <Check className="size-3" /> : <X className="size-3" />}
              <span className="sr-only">{won ? "Kazandı" : "Kaybetti"}</span>
            </li>
          ))}
        </ol>
      )}

      {data.pazarlar.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer font-bold text-brand">Pazarlara göre</summary>
          <table className="mt-2 w-full tabular-nums">
            <thead className="text-muted-foreground">
              <tr>
                <th className="text-left font-normal">Pazar</th>
                <th className="text-right font-normal">K / Kb</th>
                <th className="text-right font-normal">Başarı</th>
                <th className="text-right font-normal">Kâr</th>
              </tr>
            </thead>
            <tbody>
              {data.pazarlar.map((p) => (
                <tr key={p.pazar}>
                  <td>{p.pazar}</td>
                  <td className="text-right">
                    {p.kazandi} / {p.kaybetti}
                  </td>
                  <td className="text-right">{p.yuzde === null ? "–" : `%${num(p.yuzde)}`}</td>
                  <td className={cn("text-right", profitTone(p))}>
                    {p.bahis ? num(p.kar, 2) : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}

      {data.liste.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer font-bold text-brand">Son tahminler</summary>
          <ul className="mt-2 space-y-2">
            {data.liste.map((t, i) => (
              <li key={i} className="border-t border-border pt-1">
                <p className="text-muted-foreground">
                  {new Date(t.tarih).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" })} ·{" "}
                  {t.ev} {t.skor ? `${t.skor[0]}-${t.skor[1]}` : "–"} {t.dep}
                </p>
                <p className="flex justify-between gap-2">
                  <span>
                    {t.pazar}: <b>{t.secim}</b>
                    {t.oran ? ` · ${num(t.oran, 2)}` : ""}
                  </span>
                  <b
                    className={
                      t.durum === "kazandi"
                        ? "text-up"
                        : t.durum === "kaybetti"
                          ? "text-down"
                          : "text-muted-foreground"
                    }
                  >
                    {t.durum === "kazandi"
                      ? "Tuttu"
                      : t.durum === "kaybetti"
                        ? "Tutmadı"
                        : "Bekliyor"}
                  </b>
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Page() {
  const [days, setDays] = useState(0);
  const [data, setData] = useState<Karne | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    let key = "";
    try {
      key = localStorage.getItem(KEY) ?? "";
    } catch {
      /* depolama kapalı */
    }
    fetch(`${API}/tahmin/karne?gun=${days}`, { headers: { "X-Api-Key": key } })
      .then(async (res) => {
        if (res.status === 401) throw new Error("Erişim anahtarı eksik ya da hatalı.");
        if (!res.ok) throw new Error(`Sunucu hatası (${res.status})`);
        const body = (await res.json()) as Karne;
        if (active) setData(body);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Sunucuya ulaşılamadı.");
      });
    return () => {
      active = false;
    };
  }, [days, retry]);

  return (
    <>
      <PageHeader
        eyebrow="Tahminler"
        title="Performans"
        description="Maç başlamadan kaydedilen tahminler gerçekte nasıl sonuçlandı? Kazananı da kaybedeni de olduğu gibi görün."
      />

      <section className="mx-auto w-full max-w-4xl space-y-4 px-4 py-6 sm:px-6">
        <div className="flex gap-2">
          {PERIODS.map(([value, label]) => (
            <Button
              key={value}
              variant={days === value ? "default" : "outline"}
              aria-pressed={days === value}
              onClick={() => setDays(value)}
            >
              {label}
            </Button>
          ))}
        </div>

        {error && (
          <div className="space-y-2">
            <p className="text-sm text-destructive">{error}</p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setRetry((n) => n + 1)}>
                Tekrar dene
              </Button>
              <Button asChild variant="outline">
                <Link to="/veri">Anahtar gir</Link>
              </Button>
            </div>
          </div>
        )}
        {!data && !error && <p className="text-sm text-muted-foreground">Yükleniyor…</p>}

        {data && (
          <div className="grid gap-4 sm:grid-cols-2">
            {ENGINES.map(([key, name, note]) => {
              const engine = data.motorlar[key];
              return engine ? (
                <EngineCard key={key} name={name} note={note} data={engine} min={data.min_ornek} />
              ) : null;
            })}
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Başarı oranı yalnız sonuçlanan tahminlerden hesaplanır. Skoru 3 gün içinde gelmeyen maçlar
          sayılmaz. İstatistiksel kayıttır; geçmiş sonuç geleceği garanti etmez.
        </p>
      </section>
    </>
  );
}
