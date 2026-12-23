import { useMemo, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/site/PageHeader";
import { StageToggle } from "@/components/site/StageToggle";
import { bultenMatches } from "@/data/bulten";
import { getHistory } from "@/data/history";
import { formatOdd, pageHead } from "@/data/site";
import { isStage, MAX_ODD, MIN_ODD, parseOdd, stageLabel, type OddsStage } from "@/lib/odds-analysis";
import { analyzeScores, hasAnyOdd, type ScoreOdds, type ScoreRow } from "@/lib/score-analysis";
import { cn } from "@/lib/utils";

type Search = { ms1?: number; msx?: number; ms2?: number; mac?: string; asama?: string };

const MANUAL = "elle";
const KEYS = ["ms1", "msx", "ms2"] as const;
const LABELS = { ms1: "MS 1", msx: "MS X", ms2: "MS 2" } as const;

function validOdd(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n >= MIN_ODD && n <= MAX_ODD ? Math.round(n * 100) / 100 : undefined;
}

export const Route = createFileRoute("/araclar/skor-analiz")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const out: Search = {};
    for (const k of KEYS) {
      const n = validOdd(s[k]);
      if (n !== undefined) out[k] = n;
    }
    if (typeof s["mac"] === "string") out.mac = s["mac"];
    if (isStage(s["asama"])) out.asama = s["asama"];
    return out;
  },
  head: () =>
    pageHead(
      "Skor Analizi",
      "Bültenden bir maç seçin ya da oranları elle girin; benzer oranlı geçmiş maçlarda İY, MS ve İY/MS skor olasılıklarını görün.",
    ),
  component: Page,
});

const pctText = (n: number) => `%${n.toFixed(1).replace(".", ",")}`;

function ScoreCard({ title, rows, total }: { title: string; rows: ScoreRow[]; total: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-2xl">
      <div className="border-b px-5 py-4">
        <h3 className="font-display text-2xl font-bold text-card-foreground">{title}</h3>
      </div>
      {rows.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted-foreground">Veri yok.</p>
      ) : (
        <ul className="divide-y">
          {rows.map((r, i) => (
            <li
              key={r.key}
              className={cn(
                "grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3 px-5 py-3",
                i === 0 && "bg-primary/8",
              )}
            >
              <span className="font-mono text-sm font-bold tabular-nums text-card-foreground">{r.label}</span>
              <div
                role="progressbar"
                aria-label={`${r.label} gerçekleşme oranı`}
                aria-valuenow={r.pct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2.5 overflow-hidden rounded-full bg-muted"
              >
                <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, r.pct * 2)}%` }} />
              </div>
              <div className="w-20 text-right">
                <span className="font-mono text-sm font-bold tabular-nums text-card-foreground">{pctText(r.pct)}</span>
                <span className="block text-[11px] text-muted-foreground">
                  {r.hits} / {total}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const active: ScoreOdds = useMemo(() => {
    const o: ScoreOdds = {};
    for (const k of KEYS) if (search[k] !== undefined) o[k] = search[k];
    return o;
  }, [search]);
  const fixture = bultenMatches.find((f) => f.id === search.mac);
  const activeStage: OddsStage = isStage(search.asama) ? search.asama : "acilis";
  const stageName = stageLabel(activeStage);

  const [stage, setStage] = useState<OddsStage>(activeStage);
  const [pick, setPick] = useState(fixture ? fixture.id : MANUAL);
  const [text, setText] = useState({
    ms1: search.ms1 === undefined ? "" : search.ms1.toFixed(2),
    msx: search.msx === undefined ? "" : search.msx.toFixed(2),
    ms2: search.ms2 === undefined ? "" : search.ms2.toFixed(2),
  });
  const [error, setError] = useState("");

  const result = useMemo(() => (hasAnyOdd(active) ? analyzeScores(getHistory(), active, activeStage) : null), [active, activeStage]);

  const fill = (id: string, st: OddsStage) => {
    const f = bultenMatches.find((x) => x.id === id);
    if (!f) return;
    const o = st === "kapanis" ? f.close : f;
    setText({ ms1: o.ms1.toFixed(2), msx: o.msx.toFixed(2), ms2: o.ms2.toFixed(2) });
  };

  const onPick = (id: string) => {
    setPick(id);
    fill(id, stage);
  };

  const onStage = (st: OddsStage) => {
    setStage(st);
    if (pick !== MANUAL) fill(pick, st);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next: Search = {};
    for (const k of KEYS) {
      const raw = text[k].trim();
      if (raw === "") continue;
      const n = parseOdd(raw);
      if (n === null) {
        setError(`${LABELS[k]} için geçerli bir oran yazın (örneğin 2.10).`);
        return;
      }
      next[k] = n;
    }
    if (!hasAnyOdd(next)) {
      setError("En az bir oran yazın ya da bültenden bir maç seçin.");
      return;
    }
    setError("");
    next.asama = stage;
    if (pick !== MANUAL) next.mac = pick;
    void navigate({ to: ".", search: next });
  };

  return (
    <>
      <PageHeader
        eyebrow="Oran Analizi"
        title="Skor Analizi"
        description="Bültenden bir maç seçin ya da oranları elle yazın. Benzer oranla açılan geçmiş maçlarda İY, MS ve İY/MS skorlarının dağılımını görün."
      />

      <section className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
        <form onSubmit={onSubmit} noValidate className="grid gap-4 rounded-2xl border bg-card p-5 sm:p-6">
          <div className="grid gap-2">
            <Label htmlFor="mac">Maç</Label>
            <Select value={pick} onValueChange={onPick}>
              <SelectTrigger id="mac" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={MANUAL}>Elle oran gir</SelectItem>
                {bultenMatches.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.time} · {f.home} – {f.away}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label>Oran türü</Label>
            <StageToggle value={stage} onChange={onStage} className="w-full sm:w-72" />
          </div>

          <div className="grid grid-cols-3 gap-3">
            {KEYS.map((k) => (
              <div key={k} className="grid gap-2">
                <Label htmlFor={k}>
                  {LABELS[k]} {stageLabel(stage).toLowerCase()}
                </Label>
                <Input
                  id={k}
                  inputMode="decimal"
                  placeholder="—"
                  value={text[k]}
                  onChange={(e) => setText((t) => ({ ...t, [k]: e.target.value }))}
                  aria-invalid={error ? true : undefined}
                  aria-describedby="skor-yardim"
                  className="h-11 font-mono text-base tabular-nums"
                />
              </div>
            ))}
          </div>

          <Button type="submit" size="lg" className="h-11 font-bold uppercase tracking-wide">
            <Search /> Analiz Et
          </Button>
          <p
            id="skor-yardim"
            role={error ? "alert" : undefined}
            className={cn("text-xs", error ? "text-down" : "text-muted-foreground")}
          >
            {error ||
              (stage === "kapanis"
                ? "Kapanış: maça son dakikalarda kalan oran; başlamamış maçlarda güncel oran kullanılır. Üç oranı da yazmak zorunda değilsiniz."
                : "Üç oranı da yazmak zorunda değilsiniz; yazdıklarınıza yakın açılan maçlar taranır.")}
          </p>
        </form>

        <div aria-live="polite" className="mt-8 grid gap-5">
          {result && (
            <>
              <div className="rounded-2xl border bg-card px-5 py-4 sm:px-6">
                <h2 className="font-display text-3xl font-bold text-card-foreground">
                  {fixture ? `${fixture.home} – ${fixture.away}` : "Girilen oranlar"}
                </h2>
                <p className="mt-1 font-mono text-sm text-brand">
                  {stageName}: {KEYS.filter((k) => active[k] !== undefined)
                    .map((k) => `${LABELS[k]} ${formatOdd(active[k] as number)}`)
                    .join("  ·  ")}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {stageName} oranı ±{result.tolerance.toFixed(2).replace(".", ",")} yakınında olan{" "}
                  <span className="font-semibold text-card-foreground">
                    {result.total.toLocaleString("tr-TR")} örnek maç
                  </span>{" "}
                  bulundu.
                  {!result.enough && result.total > 0 && " Örnek sayısı az; sonuçları dikkatle yorumlayın."}
                </p>
              </div>

              {result.total === 0 ? (
                <p className="rounded-2xl border bg-card px-5 py-10 text-center text-sm text-muted-foreground">
                  Bu oranlarla açılmış örnek maç yok. Oranları değiştirip tekrar deneyin.
                </p>
              ) : (
                <>
                  <ScoreCard title="İlk Yarı Skoru" rows={result.ht} total={result.htTotal} />
                  <ScoreCard title="Maç Sonu Skoru" rows={result.ft} total={result.total} />
                  <ScoreCard title="İY / MS" rows={result.htft} total={result.htTotal} />
                </>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
