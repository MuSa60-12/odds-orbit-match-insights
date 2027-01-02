import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { StormPicks } from "@/components/site/StormPicks";
import { cn } from "@/lib/utils";

const API = "https://mac-takip-api.onrender.com";
const KEY = "oranradar.apiKey";
const MIN_LEADER = 200; // bir pazarda lider ilan etmek için motor başına sonuç

type Count = {
  kazandi: number;
  kaybetti: number;
  bahis: number;
  kar: number;
  yuzde: number | null;
};
type Row = {
  tarih: string;
  ev: string;
  dep: string;
  pazar: string;
  secim: string;
  durum: "kazandi" | "kaybetti" | "bekliyor";
};
type Engine = Count & {
  pazarlar: (Count & { pazar: string })[];
  liste: Row[];
  seviyeler?: (Count & { ad: string })[];
  dun?: Count;
};
type Score = { motorlar: Record<string, Engine> };

const ENGINES = [
  ["secim", "Storm seçimleri"],
  ["storm", "Storm"],
  ["gemini", "Gemini (yorumcu)"],
  ["favori", "Favori (kıyas)"],
] as const;
const TABS = ["Seçimler", "Karne", "Lider"] as const;
export type HubTab = (typeof TABS)[number];

const num = (n: number, d = 1) => n.toLocaleString("tr-TR", { maximumFractionDigits: d });
const settled = (c: Count) => c.kazandi + c.kaybetti;
const units = (c: Count) => (c.bahis ? `${c.kar > 0 ? "+" : ""}${num(c.kar, 2)} birim` : "–");
const tone = (c: Count) => (c.kar > 0 ? "text-up" : c.kar < 0 ? "text-down" : "");

function Segments<T extends string | number>({
  items,
  value,
  onChange,
}: {
  items: readonly (readonly [T, string])[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-1 rounded-xl bg-card p-1">
      {items.map(([v, label]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={cn(
            "h-11 rounded-lg text-sm font-bold",
            value === v ? "bg-primary text-primary-foreground" : "text-muted-foreground",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function useScore(days: number) {
  const [data, setData] = useState<Score | null>(null);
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
        const body = (await res.json()) as Score;
        if (active) setData(body);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Sunucuya ulaşılamadı.");
      });
    return () => {
      active = false;
    };
  }, [days, retry]);
  return { data, error, reload: () => setRetry((n) => n + 1) };
}

/** Storm seçimleri: dünün özeti ve güven seviyesine göre sonuçlar. */
function Levels({ data }: { data: Engine }) {
  const rows = [
    ...(data.dun ? [["Dünün karnesi", data.dun] as const] : []),
    ...(data.seviyeler ?? []).map(
      (s) => [s.ad === "Güçlü" ? "Güçlü (%70+)" : "Orta (%60–69)", s] as const,
    ),
  ];
  return (
    <ul className="space-y-2">
      {rows.map(([name, c]) => (
        <li key={name} className="rounded-2xl bg-card p-3">
          <p className="flex justify-between font-bold text-foreground">
            <span>{name}</span>
            <span className="text-brand">{c.yuzde === null ? "–" : `%${num(c.yuzde)}`}</span>
          </p>
          <p className="flex justify-between text-xs text-muted-foreground">
            <span>
              {c.kazandi} kazandı · {c.kaybetti} kaybetti
            </span>
            <span className={tone(c)}>{units(c)}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

function EngineRow({ name, data }: { name: string; data: Engine }) {
  return (
    <li className="rounded-2xl bg-card p-3">
      <p className="flex items-center justify-between font-bold text-foreground">
        <span>{name}</span>
        <span className="text-2xl text-brand">
          {data.yuzde === null ? "–" : `%${num(data.yuzde)}`}
        </span>
      </p>
      <p className="flex justify-between text-xs text-muted-foreground">
        <span>
          {data.kazandi} kazandı · {data.kaybetti} kaybetti
        </span>
        <span className={tone(data)}>{units(data)}</span>
      </p>
      <details className="mt-2 text-xs text-foreground">
        <summary className="cursor-pointer font-bold text-brand">Ayrıntı</summary>
        {data.pazarlar.map((p) => (
          <p key={p.pazar} className="mt-1 flex justify-between gap-2">
            <span>{p.pazar}</span>
            <span>
              {p.kazandi}/{settled(p)} · <span className={tone(p)}>{units(p)}</span>
            </span>
          </p>
        ))}
        <p className="mt-3 font-bold">Son tahminler</p>
        {data.liste.slice(0, 15).map((r, i) => (
          <p key={i} className="mt-1 flex justify-between gap-2">
            <span>
              {r.ev} – {r.dep} · {r.pazar}: {r.secim}
            </span>
            <span aria-label={r.durum}>
              {r.durum === "kazandi" ? "✓" : r.durum === "kaybetti" ? "✗" : "…"}
            </span>
          </p>
        ))}
      </details>
    </li>
  );
}

/** Pazar bazında Storm, Gemini ve favori. Yeterli sonuç yoksa lider ilan edilmez. */
function Leaders({ motors }: { motors: Record<string, Engine> }) {
  const find = (engine: string, market: string) =>
    motors[engine]?.pazarlar.find((p) => p.pazar === market);
  const markets = motors["storm"]?.pazarlar.map((p) => p.pazar) ?? [];
  if (!markets.length) return <p className="text-sm text-muted-foreground">Henüz sonuç yok.</p>;
  return (
    <ul className="space-y-2">
      {markets.map((market) => {
        const storm = find("storm", market);
        const gemini = find("gemini", market);
        const favorite = find("favori", market);
        const count = Math.min(storm ? settled(storm) : 0, gemini ? settled(gemini) : 0);
        const yieldOf = (c?: Count) => (c?.bahis ? c.kar / c.bahis : -Infinity);
        const best = yieldOf(storm) >= yieldOf(gemini) ? "Storm" : "Gemini";
        const bestYield = Math.max(yieldOf(storm), yieldOf(gemini));
        const verdict =
          count < MIN_LEADER
            ? "henüz belli değil"
            : bestYield > yieldOf(favorite)
              ? `${best} önde`
              : "favoriyi geçen yok";
        return (
          <li key={market} className="rounded-2xl bg-card p-3 text-xs">
            <p className="flex justify-between gap-2 text-sm font-bold text-foreground">
              <span>{market}</span>
              <span className="font-normal text-muted-foreground">{verdict}</span>
            </p>
            <p className="mt-1 text-muted-foreground">
              {[
                ["Storm", storm],
                ["Gemini", gemini],
                ["Favori", favorite],
              ].map(([label, c]) => {
                const v = c as Count | undefined;
                return (
                  <span key={label as string} className="mr-3">
                    {label as string} {v?.yuzde == null ? "–" : `%${num(v.yuzde)}`}
                  </span>
                );
              })}
            </p>
            <div className="mt-2 h-1.5 rounded-full bg-muted">
              <div
                className="h-1.5 rounded-full bg-primary"
                style={{ width: `${Math.min(100, (100 * count) / MIN_LEADER)}%` }}
              />
            </div>
            <p className="mt-1 text-muted-foreground">
              {count} / {MIN_LEADER} sonuç
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function ScorePanel({ tab }: { tab: "Karne" | "Lider" }) {
  const [days, setDays] = useState(0);
  const { data, error, reload } = useScore(days);
  const main = data?.motorlar["storm"];
  return (
    <div className="space-y-3">
      <Segments
        items={[
          [7, "7 gün"],
          [30, "30 gün"],
          [0, "Tümü"],
        ]}
        value={days}
        onChange={setDays}
      />
      {error && (
        <div className="space-y-2">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="outline" onClick={reload}>
            Tekrar dene
          </Button>
        </div>
      )}
      {!data && !error && <p className="text-sm text-muted-foreground">Karne yükleniyor…</p>}
      {data && tab === "Lider" && <Leaders motors={data.motorlar} />}
      {data && tab === "Karne" && (
        <>
          {main && (
            <dl className="grid grid-cols-3 gap-2">
              {[
                ["Sonuçlanan", String(settled(main)), ""],
                ["İsabet", main.yuzde === null ? "–" : `%${num(main.yuzde)}`, "text-brand"],
                ["Birim", num(main.kar), tone(main)],
              ].map(([label, value, color]) => (
                <div key={label} className="rounded-xl bg-card p-2">
                  <dt className="text-[11px] text-muted-foreground">{label}</dt>
                  <dd className={cn("text-xl font-bold", color)}>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {data.motorlar["secim"] && <Levels data={data.motorlar["secim"]} />}
          <ul className="space-y-2">
            {ENGINES.map(([key, name]) => {
              const engine = data.motorlar[key];
              return engine ? <EngineRow key={key} name={name} data={engine} /> : null;
            })}
          </ul>
          <p className="text-xs text-muted-foreground">
            İsabet tek başına kâr demek değildir; birim her tahmine 1 birimle hesaplanır. Yüzde en
            az 10 sonuçta yazılır.
          </p>
        </>
      )}
    </div>
  );
}

export function StormHub({ initial = "Seçimler" }: { initial?: HubTab }) {
  const [tab, setTab] = useState<HubTab>(initial);
  return (
    <div className="space-y-4">
      <Segments items={TABS.map((t) => [t, t] as const)} value={tab} onChange={setTab} />
      {tab === "Seçimler" ? <StormPicks /> : <ScorePanel tab={tab} />}
    </div>
  );
}
