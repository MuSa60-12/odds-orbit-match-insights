import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, Fragment } from "react";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { Absences } from "@/components/site/Absences";
import { StormReport, type Grafik } from "@/components/site/StormReport";
import { useSlip } from "@/hooks/use-slip";
import { MARKETS } from "@/lib/bulletin-picks";
import { couponOdd } from "@/lib/coupon";
import { cn } from "@/lib/utils";

const API = "https://mac-takip-api.onrender.com";
const KEY = "oranradar.apiKey";
const PAGE = 50;

export const Route = createFileRoute("/bulten")({
  head: () => ({ meta: [{ title: "Bülten | OranRadar" }] }),
  component: BultenPage,
});

type Odds = Record<string, number | string | null> | null;
type Match = {
  id: number;
  tarih: string;
  lig_kodu: number | string | null;
  ev: string;
  dep: string;
  skor: [number, number] | null;
  bitti: boolean;
  acilis: Odds;
  kapanis: Odds;
};
type League = { lig_kodu: number | string | null; ad: string | null; ulke: string | null };

async function get<T>(path: string): Promise<T> {
  let key = "";
  try {
    key = localStorage.getItem(KEY) ?? "";
  } catch {
    /* depolama kapalı */
  }
  const res = await fetch(API + path, { headers: { "X-Api-Key": key } });
  if (res.status === 401) throw new Error("Erişim anahtarı eksik ya da hatalı.");
  if (!res.ok) throw new Error(`Sunucu hatası (${res.status})`);
  return (await res.json()) as T;
}

/** Türkiye saatine göre bugünden n gün sonrası, YYYY-AA-GG. */
const day = (n: number) =>
  new Date(Date.now() + n * 86_400_000).toLocaleDateString("en-CA", {
    timeZone: "Europe/Istanbul",
  });

const time = (t: string) =>
  new Date(t).toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  });

const odd = (o: Odds, k: string) => {
  const n = Number(o?.[k]);
  return n > 1
    ? n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "–";
};

const COLUMNS = [
  ["1", "ms1"],
  ["X", "msx"],
  ["2", "ms2"],
  ["2,5 Alt", "au25_alt"],
  ["2,5 Üst", "au25_ust"],
  ["KG Var", "kg_var"],
  ["KG Yok", "kg_yok"],
] as const;

// Tüm oran kutuları aynı boyda: satırda dört kutuluk yer, eksik satır ortalanır.
const ODD_CELL = "grid w-[calc(25%-0.1875rem)]";

// Kapalı kartta zaten görünen oranlar "Diğer oranlar"da tekrar edilmez.
const EXTRA_MARKETS = MARKETS.filter((market) =>
  market.keys.some((k) => !COLUMNS.some(([, shown]) => shown === k)),
);

function BultenPage() {
  const [offset, setOffset] = useState(0);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [leagues, setLeagues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [finished, setFinished] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [retry, setRetry] = useState(0);
  const { selections, clear } = useSlip();

  useEffect(() => {
    get<League[]>("/lig-listesi")
      .then((rows) =>
        setLeagues(
          Object.fromEntries(
            rows.map((l) => [
              String(l.lig_kodu),
              [l.ulke, l.ad].filter(Boolean).join(" · ") || `Lig ${l.lig_kodu}`,
            ]),
          ),
        ),
      )
      .catch(() => undefined);
  }, [retry]);

  useEffect(() => {
    let active = true;
    setMatches(null);
    setError("");
    setShown(PAGE);
    get<{ maclar: Match[] }>(`/maclar?bas=${day(offset)}&limit=1000`)
      .then((d) => active && setMatches(d.maclar))
      .catch(
        (e: unknown) =>
          active && setError(e instanceof Error ? e.message : "Sunucuya ulaşılamadı."),
      );
    return () => {
      active = false;
    };
  }, [offset, retry]);

  const league = (m: Match) => leagues[String(m.lig_kodu)] ?? "Lig";
  const q = query.trim().toLocaleLowerCase("tr-TR");
  const list = (matches ?? []).filter(
    (m) =>
      (finished || !m.bitti) &&
      (!q || `${m.ev} ${m.dep} ${league(m)}`.toLocaleLowerCase("tr-TR").includes(q)),
  );

  return (
    <>
      <PageHeader eyebrow="Maçlar" title="Bülten" description="Gerçek maçlar ve iddaa oranları." />
      <section
        className={cn(
          "mx-auto w-full max-w-4xl space-y-3 px-4 py-6 sm:px-6",
          selections.length > 0 && "pb-24",
        )}
      >
        <div className="flex gap-2">
          {["Dün", "Bugün", "Yarın"].map((label, i) => (
            <Button
              key={label}
              variant={offset === i - 1 ? "default" : "outline"}
              onClick={() => {
                setOffset(i - 1);
                setFinished(i === 0);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShown(PAGE);
          }}
          placeholder="Takım veya lig ara"
          aria-label="Takım veya lig ara"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground"
        />
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={finished}
            onChange={(e) => setFinished(e.target.checked)}
          />
          Biten maçları göster
        </label>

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
        {!matches && !error && <p className="text-sm text-muted-foreground">Yükleniyor…</p>}
        {matches && <p className="text-sm text-muted-foreground">{list.length} maç</p>}

        <ul className="space-y-3">
          {list.slice(0, shown).map((m) => (
            <MatchCard key={m.id} match={m} league={league(m)} />
          ))}
        </ul>
        {list.length > shown && (
          <Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>
            Daha fazla göster
          </Button>
        )}
      </section>

      {selections.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 px-3 lg:bottom-4">
          <div className="mx-auto flex max-w-4xl items-center gap-3 rounded-xl border border-primary bg-card p-3 shadow-lg">
            <p className="min-w-0 flex-1 text-sm font-bold text-foreground">
              {selections.length} seçim · toplam oran{" "}
              {couponOdd(
                selections.map((x) => x.odd),
                "kombine",
              ).toLocaleString("tr-TR", { maximumFractionDigits: 2 })}
            </p>
            <Button variant="ghost" size="sm" onClick={clear}>
              Temizle
            </Button>
            <Button asChild size="sm">
              <Link to="/araclar/kupon-simulatoru">Kupona git</Link>
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

function MatchCard({ match: m, league }: { match: Match; league: string }) {
  const odds = m.kapanis ?? m.acilis;
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);

  const [note, setNote] = useState("");
  const [more, setMore] = useState(false);
  const { selections, toggle: pick } = useSlip();
  const chosen = selections.find((x) => x.match.id === m.id)?.key;
  // Kupona yalnız başlamamış maç eklenir
  const open_ = !m.bitti && !m.skor && new Date(m.tarih).getTime() > Date.now();

  const oddButton = (label: string, k: string) => {
    const value = odd(odds, k);
    const active = chosen === k;
    return (
      <button
        key={k}
        type="button"
        disabled={!open_ || value === "–"}
        aria-pressed={active}
        aria-label={`${m.ev} – ${m.dep} ${label} oranını kupona ekle`}
        onClick={() => pick(m, k)}
        className={cn(
          "rounded-md border py-px text-center leading-tight",
          active ? "border-primary bg-primary text-primary-foreground" : "border-border",
        )}
      >
        <span className={cn("block text-[10px]", !active && "text-muted-foreground")}>{label}</span>
        <span className={cn("block text-[13px] font-bold", !active && "text-foreground")}>{value}</span>
      </button>
    );
  };
  const [grafik, setGrafik] = useState<Grafik | null>(null);

  async function toggle() {
    if (open) return setOpen(false);
    setOpen(true);
    setText("İnceleniyor…");
    setNote("");
    setGrafik(null);
    try {
      const d = await get<{ metin: string; yorum?: string; not?: string; grafik?: Grafik }>(
        `/mac/${m.id}/analiz?motor=evren`,
      );
      setText(d.metin.replaceAll("**", ""));
      setNote([d.not, d.yorum].filter(Boolean).join("\n\n").replaceAll("**", ""));
      setGrafik(d.grafik ?? null);
    } catch {
      setText("Bu maç için analiz alınamadı.");
    }
  }

  return (
    <li className="rounded-xl border border-border bg-card p-3">
      <p className="text-xs text-muted-foreground">
        {time(m.tarih)} · {league}
      </p>
      <p className="mt-1 font-bold text-foreground">
        {m.ev} {m.skor ? `${m.skor[0]}-${m.skor[1]}` : "–"} {m.dep}
      </p>
      {odds ? (
        <>
          <p className="mt-2 text-xs text-muted-foreground">
            {!m.kapanis ? "Açılış oranı" : m.bitti ? "Kapanış oranı" : "Güncel oran"}
          </p>
          <div className="mt-1 flex flex-wrap justify-center gap-1">
            {COLUMNS.map(([label, k], i) => (
              <Fragment key={k}>
                {/* telefonda MS 1-X-2 tek başına bir satır */}
                {i === 3 && <div aria-hidden className="-mt-1 h-0 basis-full sm:hidden" />}
                <div className={cn(ODD_CELL, "sm:w-[calc((100%-1.5rem)/7)]")}>
                  {oddButton(label, k)}
                </div>
              </Fragment>
            ))}
          </div>
          {open_ && (
            <>
              <button
                type="button"
                aria-expanded={more}
                onClick={() => setMore(!more)}
                className="mt-2 text-xs font-bold text-brand"
              >
                {more ? "Diğer oranları gizle" : "Diğer oranlar"}
              </button>
              {more &&
                EXTRA_MARKETS.map((market) => (
                  <div key={market.name} className="mt-2">
                    <p className="text-xs text-muted-foreground">{market.name}</p>
                    <div className="mt-1 flex flex-wrap justify-center gap-1">
                      {market.keys.map((k, i) => (
                        <div key={k} className={ODD_CELL}>
                          {oddButton(market.options[i] ?? k, k)}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
            </>
          )}
          <Button
            className="mt-2 w-full font-bold"
            size="sm"
            variant={open ? "default" : "outline"}
            aria-expanded={open}
            onClick={() => void toggle()}
          >
            Analiz
          </Button>
          {open && (
            <Button asChild size="sm" variant="outline" className="mt-2 w-full font-bold">
              <Link to="/simulasyon" search={{ mac: m.id }}>
                Simülasyon
              </Link>
            </Button>
          )}
          {open && <Absences macId={m.id} home={m.ev} away={m.dep} />}
          {open && grafik ? (
            <>
              <StormReport grafik={grafik} opening={m.acilis} current={odds} comment={note} />
              <details className="mt-3 text-sm text-foreground">
                <summary className="cursor-pointer font-bold text-brand">Ayrıntılı rapor</summary>
                <p className="mt-2 whitespace-pre-line">{text}</p>
              </details>
            </>
          ) : (
            open && <p className="mt-3 whitespace-pre-line text-sm text-foreground">{text}</p>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">Oran yok</p>
      )}
    </li>
  );
}
