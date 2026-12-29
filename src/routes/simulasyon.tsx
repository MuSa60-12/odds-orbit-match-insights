import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { AbsencesView } from "@/components/site/Absences";
import { PageHeader } from "@/components/site/PageHeader";
import { FormSection, type FormBilgisi } from "@/components/site/StormReport";
import { useMatchExtra, type MatchExtra } from "@/hooks/use-match-extra";
import {
  absenceFactor,
  anytime,
  corners,
  goalShares,
  scorers,
  type Scorer,
} from "@/lib/match-model";
import { pageHead } from "@/data/site";
import { playMatch, simulate, type Goal, type Scenario } from "@/lib/simulation";
import { cn } from "@/lib/utils";

const API = "https://mac-takip-api.onrender.com";
const KEY = "oranradar.apiKey";

export const Route = createFileRoute("/simulasyon")({
  validateSearch: (search: Record<string, unknown>): { mac?: number } => {
    const mac = Number(search["mac"]);
    return Number.isInteger(mac) && mac > 0 ? { mac } : {};
  },
  head: () =>
    pageHead("Maç Simülasyonu", "Storm ile maçı sanal olarak oynatın ve olasılıkları görün."),
  component: Page,
});

type Window = {
  n: number;
  ev: number;
  dep: number;
  form: boolean;
  ev_mac: number;
  dep_mac: number;
};
type Data = {
  ev: string;
  dep: string;
  tarih: string;
  pencereler: Window[];
  form?: FormBilgisi;
};

const num = (n: number, d = 0) => n.toLocaleString("tr-TR", { maximumFractionDigits: d });

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="flex justify-between gap-3 text-sm">
        <span className="min-w-0 truncate">{label}</span>
        <b className="tabular-nums">%{num(value, 1)}</b>
      </p>
      <div className="h-2 rounded-full bg-muted">
        <div className="h-2 rounded-full bg-primary" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

/** Tek örnek maç: dakika akar, goller sırayla tabelaya düşer. */
function Scene({ data, goals }: { data: Data; goals: Goal[] | null }) {
  const [minute, setMinute] = useState(0);

  useEffect(() => {
    if (!goals) return setMinute(0);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return setMinute(90);
    setMinute(0);
    const timer = setInterval(() => {
      setMinute((m) => {
        if (m >= 89) clearInterval(timer);
        return Math.min(90, m + 1);
      });
    }, 130);
    return () => clearInterval(timer);
  }, [goals]);

  const seen = (goals ?? []).filter((g) => g.minute <= minute);
  const score = (side: Goal["side"]) => seen.filter((g) => g.side === side).length;
  const last = seen[seen.length - 1];
  const celebrating = last !== undefined && minute < 90 && minute - last.minute < 5;

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4 text-center">
      <img
        src="/storm/storm-maskot.jpg"
        alt="Storm"
        className={cn(
          "mx-auto size-28 rounded-full object-cover ring-2 ring-primary",
          celebrating && "motion-safe:animate-bounce",
        )}
      />
      <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
        {!goals ? "Karşılaşma" : minute >= 90 ? "Maç sonu" : `${minute}. dakika`}
      </p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <p className="min-w-0 font-bold text-card-foreground">{data.ev}</p>
        <p className="font-display text-4xl font-bold tabular-nums text-brand" aria-live="polite">
          {goals ? `${score("ev")} - ${score("dep")}` : "VS"}
        </p>
        <p className="min-w-0 font-bold text-card-foreground">{data.dep}</p>
      </div>
      <div className="h-1 rounded-full bg-muted">
        <div className="h-1 rounded-full bg-primary" style={{ width: `${(minute / 90) * 100}%` }} />
      </div>
      {celebrating && <p className="font-display text-2xl font-bold text-up">GOL!</p>}
      <ul className="space-y-1 text-sm">
        {seen.map((g, i) => (
          <li key={i} className={g.side === "ev" ? "text-left" : "text-right"}>
            {g.minute}' ⚽ {g.player ?? (g.side === "ev" ? data.ev : data.dep)}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Players({ name, lambda, list }: { name: string; lambda: number; list: Scorer[] }) {
  return (
    <div className="min-w-0 rounded-lg border border-border p-2 text-xs">
      <p className="truncate font-bold">{name}</p>
      {list.length === 0 && <p className="mt-1 text-muted-foreground">Yeterli gol verisi yok</p>}
      <ul className="mt-1 space-y-1">
        {list.slice(0, 5).map((s) => (
          <li key={s.ad} className="flex justify-between gap-2 border-t border-border pt-1">
            <span className="min-w-0">
              {s.ad}
              <span className="block text-muted-foreground">
                {s.goals} gol{s.doubtful ? " · şüpheli" : ""}
              </span>
            </span>
            <b className="tabular-nums">%{num(anytime(lambda, s.weight))}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

const MINUTES = ["1-15", "16-30", "31-45", "46-60", "61-75", "76-90"];

/** Korner, şut ve gol dakikaları: Maçkolik sezon ortalamaları. */
function SeasonStats({ data, extra }: { data: Data; extra: MatchExtra }) {
  const home = extra.istatistik?.ev;
  const away = extra.istatistik?.dep;
  if (!home || !away) return null;
  const corner = corners(home.korner, away.korner);
  const rows: [string, number, number][] = [
    ["Korner", home.korner, away.korner],
    ["Şut", home.sut, away.sut],
    ["İsabetli şut", home.isabetli_sut, away.isabetli_sut],
    ["Gol", home.gol, away.gol],
    ["Topla oynama %", home.topla_oynama, away.topla_oynama],
  ];
  const shares = [goalShares(home), goalShares(away)] as const;
  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4 text-sm">
      <p className="font-bold">Korner ve şut beklentisi</p>
      <table className="w-full tabular-nums">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th className="text-left font-normal">{data.ev}</th>
            <th className="font-normal">Maç başı</th>
            <th className="text-right font-normal">{data.dep}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, a, b]) => (
            <tr key={label} className="border-t border-border">
              <td className="font-bold">{num(a, 1)}</td>
              <td className="text-center text-muted-foreground">{label}</td>
              <td className="text-right font-bold">{num(b, 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>Toplam korner beklentisi: {num(corner.total, 1)}</p>
      {corner.over.map((o) => (
        <Bar key={o.line} label={`${num(o.line, 1)} üstü korner`} value={o.pct} />
      ))}
      <p className="pt-2 font-bold">Gol dakikaları</p>
      <table className="w-full text-center text-xs tabular-nums">
        <thead className="text-muted-foreground">
          <tr>
            <th className="font-normal">Takım</th>
            {MINUTES.map((m) => (
              <th key={m} className="font-normal">
                {m}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[data.ev, data.dep].map((name, i) => (
            <tr key={name} className="border-t border-border">
              <td className="max-w-20 truncate text-left">{name}</td>
              {shares[i]!.map((s, j) => (
                <td key={j}>%{num(100 * s)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-muted-foreground">
        Takımların sezon ortalamalarıdır ({home.mac} / {away.mac} maç); rakibin etkisi hesaba
        katılmaz.
      </p>
    </div>
  );
}

function Simulator({ data, extra }: { data: Data; extra: MatchExtra | null }) {
  const [size, setSize] = useState(
    data.pencereler.find((w) => w.n === 10)?.n ?? data.pencereler[0]!.n,
  );
  const [scenario, setScenario] = useState<Scenario>("normal");
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [useAbsences, setUseAbsences] = useState(true);
  const win = data.pencereler.find((w) => w.n === size) ?? data.pencereler[0]!;
  const model = useMemo(() => {
    const squad = extra?.kadro;
    const shares = {
      ev: goalShares(extra?.istatistik?.ev),
      dep: goalShares(extra?.istatistik?.dep),
    };
    const factor = {
      ev: absenceFactor(squad?.ev, extra?.ev),
      dep: absenceFactor(squad?.dep, extra?.dep),
    };
    return {
      shares,
      factor,
      players: { ev: scorers(squad?.ev, extra?.ev), dep: scorers(squad?.dep, extra?.dep) },
    };
  }, [extra]);
  const home = win.ev * (useAbsences ? model.factor.ev : 1);
  const away = win.dep * (useAbsences ? model.factor.dep : 1);
  const affected = model.factor.ev < 1 || model.factor.dep < 1;
  const result = useMemo(
    () => simulate(home, away, scenario, Math.random, 10_000, model.shares),
    [home, away, scenario, model],
  );
  // Ek veri sonradan gelirse sahne sıfırlanır
  useEffect(() => setGoals(null), [extra]);

  const scenarios: [Scenario, string][] = [
    ["normal", "Normal"],
    ["ev", `İlk gol ${data.ev}`],
    ["dep", `İlk gol ${data.dep}`],
  ];

  return (
    <>
      <div className="space-y-2">
        <p className="text-sm font-bold">Form için son maç sayısı</p>
        <div className="grid grid-cols-4 gap-2">
          {data.pencereler.map((w) => (
            <Button
              key={w.n}
              variant={size === w.n ? "default" : "outline"}
              aria-pressed={size === w.n}
              onClick={() => {
                setSize(w.n);
                setGoals(null);
              }}
            >
              {w.n}
            </Button>
          ))}
        </div>
        <p className="text-sm font-bold">Senaryo</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {scenarios.map(([value, label]) => (
            <Button
              key={value}
              variant={scenario === value ? "default" : "outline"}
              aria-pressed={scenario === value}
              className="h-auto whitespace-normal"
              onClick={() => {
                setScenario(value);
                setGoals(null);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      {affected && (
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={useAbsences}
            onChange={(e) => {
              setUseAbsences(e.target.checked);
              setGoals(null);
            }}
            className="mt-1 size-4 accent-[var(--primary)]"
          />
          <span>
            Eksik golcülerin etkisini hesaba kat (beklenen gol: {data.ev} %
            {num(100 * (model.factor.ev - 1))}, {data.dep} %{num(100 * (model.factor.dep - 1))}).
            Varsayımdır, ölçülmedi.
          </span>
        </label>
      )}

      <Scene data={data} goals={goals} />
      <Button
        className="w-full font-bold"
        onClick={() =>
          setGoals(playMatch(home, away, scenario, Math.random, model.shares, model.players))
        }
      >
        {goals ? "Yeniden oynat" : "Maçı oynat"}
      </Button>
      <p className="text-xs text-muted-foreground">
        Sahnedeki maç olası sonuçlardan yalnız biridir. Tahmin, aşağıdaki denemelerin toplamıdır.
      </p>

      <div className="space-y-2 rounded-xl border border-border bg-card p-4">
        <p className="font-bold">{num(result.trials)} denemenin sonucu</p>
        <Bar label={`${data.ev} kazanır`} value={result.home} />
        <Bar label="Beraberlik" value={result.draw} />
        <Bar label={`${data.dep} kazanır`} value={result.away} />
        <Bar label="1,5 Üst" value={result.over15} />
        <Bar label="2,5 Üst" value={result.over25} />
        <Bar label="3,5 Üst" value={result.over35} />
        <Bar label="Karşılıklı gol var" value={result.btts} />
        <p className="pt-2 text-sm font-bold">İlk yarı</p>
        <Bar label={`İlk yarı ${data.ev}`} value={result.htHome} />
        <Bar label="İlk yarı beraberlik" value={result.htDraw} />
        <Bar label={`İlk yarı ${data.dep}`} value={result.htAway} />
        <Bar label="İlk yarı 1,5 Üst" value={result.htOver15} />
        <p className="pt-2 text-sm font-bold">En olası skorlar</p>
        <div className="grid grid-cols-5 gap-2 text-center">
          {result.scores.map((s) => (
            <div key={s.score} className="rounded-md border border-border py-1">
              <p className="font-bold tabular-nums">{s.score}</p>
              <p className="text-xs text-muted-foreground">%{num(s.pct)}</p>
            </div>
          ))}
        </div>
      </div>

      {(model.players.ev.length > 0 || model.players.dep.length > 0) && (
        <div className="space-y-2">
          <p className="text-sm font-bold">Gol atma ihtimali</p>
          <div className="grid grid-cols-2 gap-2">
            <Players name={data.ev} lambda={home} list={model.players.ev} />
            <Players name={data.dep} lambda={away} list={model.players.dep} />
          </div>
        </div>
      )}
      {!extra && <p className="text-sm text-muted-foreground">Takım ve oyuncu verisi alınıyor…</p>}
      {extra && <SeasonStats data={data} extra={extra} />}
      {data.form && <FormSection form={data.form} />}

      <p className="text-xs text-muted-foreground">
        Beklenen gol: {data.ev} {num(home, 2)} · {data.dep} {num(away, 2)}.{" "}
        {win.form
          ? `Oranlar ve form (${win.ev_mac} / ${win.dep_mac} maç) kullanıldı.`
          : "Yeterli form yok; yalnız oranlar kullanıldı."}{" "}
        Aralarındaki maçlar bilgi içindir, hesaba girmez. Gol adları sezon gol paylarından seçilir;
        ilk 11 bilinmez. Senaryoda ilk gol 20. dakikada sayılır.
      </p>
    </>
  );
}

function Page() {
  const { mac } = Route.useSearch();
  const extra = useMatchExtra(mac);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!mac) return;
    let active = true;
    setData(null);
    setError("");
    let key = "";
    try {
      key = localStorage.getItem(KEY) ?? "";
    } catch {
      /* depolama kapalı */
    }
    fetch(`${API}/mac/${mac}/simulasyon`, { headers: { "X-Api-Key": key } })
      .then(async (res) => {
        if (res.status === 401) throw new Error("Erişim anahtarı eksik ya da hatalı.");
        if (res.status === 422) throw new Error("Bu maç için yeterli oran ve form verisi yok.");
        if (!res.ok) throw new Error(`Sunucu hatası (${res.status})`);
        const body = (await res.json()) as Data;
        if (active) setData(body);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Sunucuya ulaşılamadı.");
      });
    return () => {
      active = false;
    };
  }, [mac]);

  return (
    <>
      <PageHeader
        eyebrow="Storm"
        title="Maç Simülasyonu"
        description="Maçı sanal olarak oynatın."
      />
      <section className="mx-auto w-full max-w-2xl space-y-4 px-4 py-6 sm:px-6">
        {!mac && <p className="text-sm">Bültenden bir maç seçip Simülasyon'a basın.</p>}
        {mac && !data && !error && <p className="text-sm text-muted-foreground">Hazırlanıyor…</p>}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {data && <Simulator key={mac} data={data} extra={extra} />}
        {data && <AbsencesView data={extra} home={data.ev} away={data.dep} />}
        <Button asChild variant="outline">
          <Link to="/bulten">Bültene dön</Link>
        </Button>
      </section>
    </>
  );
}
