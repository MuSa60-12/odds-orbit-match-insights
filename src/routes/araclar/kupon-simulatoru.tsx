import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Dices, RefreshCw, Save, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { BalanceCard } from "@/components/site/BalanceCard";
import { ToolShell } from "@/components/site/ToolShell";
import { pageHead } from "@/data/site";
import { useWallet } from "@/hooks/use-wallet";
import {
  currentOdds,
  marketProb,
  MARKETS,
  oddFor,
  pickLabel,
  type BulletinMatch,
} from "@/lib/bulletin-picks";
import {
  SIM_TRIALS,
  simulateCoupon,
  summarizeCoupon,
  type CouponMode,
  type CouponPick,
  type SimulationResult,
} from "@/lib/coupon";
import { formatOddTR, formatPctTR, formatSignedTL, formatTL, parseAmount } from "@/lib/money";
import { mulberry32 } from "@/lib/seeded";
import { couponView, STATUS_LABEL, type CouponStatus, type SavedCoupon } from "@/lib/wallet";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/araclar/kupon-simulatoru")({
  head: () =>
    pageHead(
      "Kupon Simülatörü",
      "Bültenden maç seçerek kupon yapın; toplam oranı, olası kazancı, birleşik ihtimali ve beklenen değeri görün, 1000 denemelik simülasyon çalıştırın.",
    ),
  component: Page,
});

const API = "https://mac-takip-api.onrender.com";
const KEY = "oranradar.apiKey";

type Selection = {
  match: BulletinMatch;
  key: string;
  odd: number;
  prob: number;
};

/** Türkiye saatine göre bugünden n gün sonrası, YYYY-AA-GG. */
const day = (time: number) =>
  new Date(time).toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });

const clock = (t: string) =>
  new Date(t).toLocaleString("tr-TR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  });

async function fetchDay(date: string): Promise<BulletinMatch[]> {
  let key = "";
  try {
    key = localStorage.getItem(KEY) ?? "";
  } catch {
    /* depolama kapalı */
  }
  const res = await fetch(`${API}/maclar?bas=${date}&limit=1000`, {
    headers: { "X-Api-Key": key },
  });
  if (res.status === 401) throw new Error("Erişim anahtarı eksik ya da hatalı.");
  if (!res.ok) throw new Error(`Sunucu hatası (${res.status})`);
  return ((await res.json()) as { maclar: BulletinMatch[] }).maclar;
}

const MODES: { key: CouponMode; label: string }[] = [
  { key: "kombine", label: "Kombine" },
  { key: "tekli", label: "Tekli" },
];
const STATUSES: CouponStatus[] = ["beklemede", "kazandi", "kaybetti"];
const SOURCE_LABEL: Record<SavedCoupon["source"], string> = {
  alindi: "Kayıt anındaki oran",
  bulten: "Bültenden güncellendi",
  elle: "Elle güncellendi",
  simule: "Simüle edildi",
};

function Stat({
  label,
  value,
  tone,
  testId,
}: {
  label: string;
  value: string;
  tone?: string;
  testId?: string;
}) {
  return (
    <div className="min-w-0 rounded-xl bg-surface p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        data-testid={testId}
        className={cn("truncate font-mono text-lg font-bold tabular-nums text-foreground", tone)}
      >
        {value}
      </p>
    </div>
  );
}

function SavedCard({ coupon }: { coupon: SavedCoupon }) {
  const { setStatus, remove } = useWallet();
  // Bülten kuponu maç skoruyla kendiliğinden sonuçlanır; elle durum yalnız eski kayıtlarda.
  const automatic = coupon.rows.some((r) => r.matchId !== undefined);
  const v = couponView(coupon);
  const changed = v.direction !== "ayni";
  const tone =
    v.direction === "dustu" ? "text-down" : v.direction === "yukseldi" ? "text-up" : undefined;
  const name = coupon.rows.map((r) => r.label).join(" + ");
  return (
    <li className="grid gap-4 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-foreground">{name}</p>
          <p className="text-xs text-muted-foreground">
            {coupon.mode === "kombine" ? "Kombine" : "Tekli"} · {formatTL(coupon.stake)} ·{" "}
            {new Date(coupon.createdAt).toLocaleString("tr-TR", {
              dateStyle: "short",
              timeStyle: "short",
            })}{" "}
            · {coupon.deducted ? "Sanal bakiyeden düşüldü" : "Bakiyeden düşülmedi"}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide",
            v.direction === "dustu" && "bg-down/15 text-down",
            v.direction === "yukseldi" && "bg-up/15 text-up",
            v.direction === "ayni" && "bg-muted text-muted-foreground",
          )}
        >
          {v.direction === "dustu" ? (
            <>
              <TrendingDown className="size-3.5" /> Oran Düştü
            </>
          ) : v.direction === "yukseldi" ? (
            <>
              <TrendingUp className="size-3.5" /> Oran Yükseldi
            </>
          ) : (
            "Oran Aynı"
          )}
          {changed && ` ${formatPctTR(Math.abs(v.changePct))}`}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Alındığındaki Oran" value={formatOddTR(v.takenOdd)} />
        <Stat label="Alındığındaki Tahmini Getiri" value={formatTL(v.takenReturn)} />
        <Stat label="Şu Anki Oran" value={formatOddTR(v.currentOdd)} {...(tone ? { tone } : {})} />
        <Stat
          label="Güncel Orana Göre Getiri Farkı"
          value={formatSignedTL(v.diff)}
          {...(tone ? { tone } : {})}
        />
      </div>

      <div className="grid gap-2">
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Güncel oranlar · {SOURCE_LABEL[coupon.source]}
        </p>
        <ul className="grid gap-2">
          {coupon.rows.map((r, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
              <span className="min-w-0 text-foreground">
                {r.label}
                {r.score && (
                  <b className="ml-2 font-mono tabular-nums">
                    {r.score[0]}-{r.score[1]}
                  </b>
                )}
              </span>
              <span className="font-mono text-muted-foreground tabular-nums">
                {formatOddTR(r.odd)} → <b className="text-foreground">{formatOddTR(r.current)}</b>
              </span>
            </li>
          ))}
        </ul>
        {coupon.payout !== undefined && (
          <p className="text-sm font-bold text-foreground">Ödenen: {formatTL(coupon.payout)}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        {automatic ? (
          <span
            className={cn(
              "text-sm font-bold",
              coupon.status === "kazandi" && "text-up",
              coupon.status === "kaybetti" && "text-down",
              coupon.status === "beklemede" && "text-muted-foreground",
            )}
          >
            {STATUS_LABEL[coupon.status]}
          </span>
        ) : (
          <div role="group" aria-label={`${name} durumu`} className="flex flex-wrap gap-1.5">
            {STATUSES.map((s) => (
              <Button
                key={s}
                type="button"
                size="sm"
                variant={coupon.status === s ? "default" : "outline"}
                aria-pressed={coupon.status === s}
                onClick={() => {
                  if (coupon.status === s) return;
                  setStatus(coupon.id, s);
                  if (coupon.deducted && s === "kazandi")
                    toast(`${formatTL(v.takenReturn)} sanal bakiyeye işlendi`);
                }}
              >
                {STATUS_LABEL[s]}
              </Button>
            ))}
          </div>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="text-muted-foreground"
          aria-label={`${name} kuponunu sil`}
          onClick={() => {
            remove(coupon.id);
            toast(
              coupon.deducted && coupon.status === "beklemede"
                ? `Kupon silindi, ${formatTL(coupon.stake)} bakiyeye iade edildi`
                : "Kupon silindi",
            );
          }}
        >
          <Trash2 /> Sil
        </Button>
      </div>
    </li>
  );
}

function BulletinPicker({
  selections,
  onToggle,
}: {
  selections: Selection[];
  onToggle: (match: BulletinMatch, key: string) => void;
}) {
  const [offset, setOffset] = useState(0);
  const [matches, setMatches] = useState<BulletinMatch[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [retry, setRetry] = useState(0);
  const [shown, setShown] = useState(15);

  useEffect(() => {
    let active = true;
    setMatches(null);
    setError("");
    setShown(15);
    fetchDay(day(Date.now() + offset * 86_400_000))
      .then((list) => active && setMatches(list))
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Sunucuya ulaşılamadı.");
      });
    return () => {
      active = false;
    };
  }, [offset, retry]);

  const q = query.trim().toLocaleLowerCase("tr-TR");
  // Yalnız henüz başlamamış ve maç sonucu oranı olan maçlar
  const list = (matches ?? []).filter(
    (m) =>
      new Date(m.tarih).getTime() > Date.now() &&
      oddFor(m, "ms1") !== null &&
      (!q || `${m.ev} ${m.dep}`.toLocaleLowerCase("tr-TR").includes(q)),
  );

  return (
    <div className="grid gap-3">
      <div className="flex gap-2">
        {["Bugün", "Yarın"].map((label, i) => (
          <Button
            key={label}
            type="button"
            variant={offset === i ? "default" : "outline"}
            aria-pressed={offset === i}
            onClick={() => setOffset(i)}
          >
            {label}
          </Button>
        ))}
      </div>
      <Input
        aria-label="Takım ara"
        placeholder="Takım ara"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setShown(15);
        }}
      />
      {error && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-destructive">{error}</p>
          <Button type="button" size="sm" variant="outline" onClick={() => setRetry((n) => n + 1)}>
            Tekrar dene
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/veri">Anahtar gir</Link>
          </Button>
        </div>
      )}
      {!matches && !error && <p className="text-sm text-muted-foreground">Bülten yükleniyor…</p>}
      {matches && list.length === 0 && (
        <p className="text-sm text-muted-foreground">Başlamamış maç bulunamadı.</p>
      )}
      <ul className="grid gap-2">
        {list.slice(0, shown).map((m) => {
          const chosen = selections.find((x) => x.match.id === m.id);
          const open = openId === m.id;
          return (
            <li key={m.id} className="rounded-xl bg-surface p-3">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : m.id)}
                className="w-full text-left"
              >
                <span className="block text-xs text-muted-foreground">{clock(m.tarih)}</span>
                <span className="block font-bold text-foreground">
                  {m.ev} – {m.dep}
                </span>
                {chosen && (
                  <span className="block text-xs font-bold text-primary">
                    {pickLabel(chosen.key)} · {formatOddTR(chosen.odd)}
                  </span>
                )}
              </button>
              {open && (
                <div className="mt-3 grid gap-2">
                  {MARKETS.map((market) => {
                    const items = market.keys.flatMap((key, i) => {
                      const odd = oddFor(m, key);
                      return odd === null ? [] : [{ key, odd, option: market.options[i] }];
                    });
                    if (items.length === 0) return null;
                    return (
                      <div key={market.name}>
                        <p className="text-xs text-muted-foreground">{market.name}</p>
                        <div className="mt-1 grid grid-cols-3 gap-2">
                          {items.map((o) => (
                            <Button
                              key={o.key}
                              type="button"
                              size="sm"
                              variant={chosen?.key === o.key ? "default" : "outline"}
                              aria-pressed={chosen?.key === o.key}
                              aria-label={`${m.ev} – ${m.dep} ${market.name} ${o.option}`}
                              onClick={() => onToggle(m, o.key)}
                              className="justify-between font-mono tabular-nums"
                            >
                              <span>{o.option}</span>
                              <span>{formatOddTR(o.odd)}</span>
                            </Button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {list.length > shown && (
        <Button type="button" variant="outline" onClick={() => setShown((n) => n + 15)}>
          Daha fazla maç
        </Button>
      )}
    </div>
  );
}

function Page() {
  const { balance, coupons, save, update } = useWallet();
  const [selections, setSelections] = useState<Selection[]>([]);
  const [stakeText, setStakeText] = useState("100");
  const [mode, setMode] = useState<CouponMode>("kombine");
  const [deduct, setDeduct] = useState(true);
  const [sim, setSim] = useState<SimulationResult | null>(null);
  const [error, setError] = useState("");
  const [refreshNote, setRefreshNote] = useState("");

  // Aynı maçtan tek seçim: aynı düğme kaldırır, başka düğme değiştirir.
  const toggle = (match: BulletinMatch, key: string) => {
    const odd = oddFor(match, key);
    if (odd === null) return;
    const prob = marketProb(currentOdds(match), key) ?? 100 / odd;
    setSelections((list) => {
      const rest = list.filter((x) => x.match.id !== match.id);
      const same = list.some((x) => x.match.id === match.id && x.key === key);
      if (same) return rest;
      return rest.length >= 20 ? list : [...rest, { match, key, odd, prob }];
    });
    setSim(null);
    setError("");
  };

  // Bekleyen kuponların maç günlerini bültenden okur: güncel oran ve biten maçın skoru.
  const pendingDays = [
    ...new Set(
      coupons
        .filter((c) => c.status === "beklemede")
        .flatMap((c) => c.rows)
        .flatMap((r) => (r.date ? [day(new Date(r.date).getTime())] : [])),
    ),
  ]
    .sort()
    .join(",");

  const refresh = useCallback(async () => {
    if (!pendingDays) return;
    setRefreshNote("Güncelleniyor…");
    try {
      const lists = await Promise.all(pendingDays.split(",").map(fetchDay));
      update(
        new Map(
          lists
            .flat()
            .map((m) => [
              m.id,
              { odd: (key: string) => oddFor(m, key), score: m.bitti ? m.skor : null },
            ]),
        ),
      );
      setRefreshNote("");
    } catch (e) {
      setRefreshNote(e instanceof Error ? e.message : "Sunucuya ulaşılamadı.");
    }
    // update her çizimde yeni işlevdir; yalnız maç günleri değişince yenilenir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingDays]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const picks: CouponPick[] = selections.map((x) => ({ odd: x.odd, prob: x.prob }));
  const stake = parseAmount(stakeText);
  const summary = summarizeCoupon(picks, stake ?? 0, mode);
  const ready = picks.length > 0 && stake !== null;

  const check = () => {
    if (picks.length === 0) return "Bültenden en az bir seçim ekleyin.";
    if (stake === null) return "Geçerli bir kupon tutarı yazın.";
    if (selections.some((x) => new Date(x.match.tarih).getTime() <= Date.now()))
      return "Seçtiğiniz maçlardan biri başladı; onu kuponden çıkarın.";
    return "";
  };

  const onSimulate = () => {
    const problem = check();
    setError(problem);
    if (problem || stake === null) return;
    setSim(simulateCoupon(picks, stake, mode, mulberry32(Date.now() % 2_147_483_647)));
  };

  const onSave = () => {
    const problem = check();
    setError(problem);
    if (problem || stake === null) return;
    const ok = save({
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      mode,
      stake,
      deducted: deduct,
      status: "beklemede",
      source: "alindi",
      rows: selections.map((x) => ({
        label: `${x.match.ev} – ${x.match.dep} · ${pickLabel(x.key)}`,
        odd: x.odd,
        current: x.odd,
        matchId: x.match.id,
        key: x.key,
        date: x.match.tarih,
      })),
    });
    if (!ok) {
      setError(
        `Sanal bakiye yetersiz: ${formatTL(balance)}. Bakiye ekleyin ya da bakiyeden düşmeyi kapatın.`,
      );
      return;
    }
    setSelections([]);
    setSim(null);
    toast(
      deduct ? `Kupon kaydedildi, ${formatTL(stake)} sanal bakiyeden düşüldü` : "Kupon kaydedildi",
    );
  };

  return (
    <ToolShell slug="kupon-simulatoru">
      <BalanceCard />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="kupon-baslik"
          className="grid content-start gap-5 rounded-2xl border bg-card p-5 sm:p-6"
        >
          <h2 id="kupon-baslik" className="font-display text-2xl font-bold text-foreground">
            Bültenden seç
          </h2>
          <BulletinPicker selections={selections} onToggle={toggle} />

          <div className="grid gap-2 border-t pt-5">
            <h3 className="text-sm font-bold text-foreground">Kuponum ({selections.length})</h3>
            {selections.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Bir maça dokunup oranı seçin; kupona eklenir.
              </p>
            )}
            <ul className="grid gap-2">
              {selections.map((x) => (
                <li
                  key={x.match.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 rounded-xl bg-surface p-3 text-sm"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-foreground">
                      {x.match.ev} – {x.match.dep}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {pickLabel(x.key)} · piyasa ihtimali {formatPctTR(x.prob)}
                    </span>
                  </span>
                  <b className="font-mono tabular-nums text-foreground">{formatOddTR(x.odd)}</b>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`${x.match.ev} – ${x.match.dep} seçimini çıkar`}
                    onClick={() => toggle(x.match, x.key)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-4 border-t pt-5 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="kupon-tutari">Kupon Tutarı (TL)</Label>
              <Input
                id="kupon-tutari"
                inputMode="decimal"
                value={stakeText}
                onChange={(e) => {
                  setStakeText(e.target.value);
                  setSim(null);
                }}
                className="h-11 font-mono text-base tabular-nums"
              />
            </div>
            <div className="grid gap-1.5">
              <span className="text-sm font-medium text-foreground">Kupon türü</span>
              <div
                role="group"
                aria-label="Kupon türü"
                className="grid h-11 grid-cols-2 gap-1 rounded-lg bg-muted p-1"
              >
                {MODES.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    aria-pressed={mode === m.key}
                    onClick={() => {
                      setMode(m.key);
                      setSim(null);
                    }}
                    className={cn(
                      "rounded-md text-sm font-bold transition-colors",
                      mode === m.key
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {mode === "tekli" && (
            <p className="text-xs text-muted-foreground">
              Teklide kupon tutarı seçimlere eşit bölünür; her seçim ayrı bir bahistir.
            </p>
          )}
        </section>

        <section
          aria-labelledby="ozet-baslik"
          className="grid content-start gap-4 rounded-2xl border bg-card p-5 sm:p-6"
        >
          <h2 id="ozet-baslik" className="font-display text-2xl font-bold text-foreground">
            Kupon özeti
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <Stat
              testId="toplam-oran"
              label={mode === "kombine" ? "Toplam Oran" : "Ortalama Oran"}
              value={picks.length ? formatOddTR(summary.totalOdd) : "–"}
            />
            <Stat
              testId="olasi-kazanc"
              label="Olası Kazanç"
              value={ready ? formatTL(summary.payout) : "–"}
              tone="text-primary"
            />
            <Stat
              testId="birlesik-ihtimal"
              label="Birleşik İhtimal"
              value={picks.length ? formatPctTR(summary.combinedProb) : "–"}
            />
            <Stat
              testId="ev"
              label="EV (Beklenen Değer)"
              value={ready ? formatSignedTL(summary.ev) : "–"}
              {...(ready && summary.ev !== 0
                ? { tone: summary.ev > 0 ? "text-up" : "text-down" }
                : {})}
            />
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-surface p-3">
            <Label htmlFor="bakiyeden-dus" className="min-w-0 leading-snug">
              Kupona Sanal Bakiyeden Düş
            </Label>
            <Switch id="bakiyeden-dus" checked={deduct} onCheckedChange={setDeduct} />
          </div>

          <div className="grid gap-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="font-bold"
              onClick={onSimulate}
            >
              <Dices /> Simüle Et ({SIM_TRIALS} Deneme)
            </Button>
            <Button type="button" size="lg" className="font-bold" onClick={onSave}>
              <Save /> Kuponu Kaydet (Güncel Oran Takibi)
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          {sim && (
            <div aria-live="polite" className="grid gap-3 border-t pt-4">
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                Monte Carlo özeti · {sim.trials} deneme
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Stat
                  label="Kâr eden deneme"
                  value={`${sim.profitable} (${formatPctTR(sim.profitableRate)})`}
                />
                <Stat
                  label="Ortalama kâr / zarar"
                  value={formatSignedTL(sim.avgProfit)}
                  {...(sim.avgProfit !== 0
                    ? { tone: sim.avgProfit > 0 ? "text-up" : "text-down" }
                    : {})}
                />
                <Stat label="En iyi sonuç" value={formatSignedTL(sim.best)} />
                <Stat label="En kötü sonuç" value={formatSignedTL(sim.worst)} />
              </div>
            </div>
          )}
        </section>
      </div>

      <section aria-labelledby="kayitli-baslik" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="kayitli-baslik" className="font-display text-3xl font-bold text-foreground">
            Kayıtlı kuponlar
          </h2>
          {pendingDays && (
            <Button type="button" variant="outline" onClick={() => void refresh()}>
              <RefreshCw /> Oran ve sonuçları yenile
            </Button>
          )}
        </div>
        {refreshNote && <p className="text-sm text-muted-foreground">{refreshNote}</p>}
        {coupons.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            Henüz kayıtlı kupon yok. Kuponu kaydedin; alındığı oranı ve güncel oranı burada izleyin.
          </p>
        ) : (
          <ul className="grid gap-4">
            {coupons.map((c) => (
              <SavedCard key={c.id} coupon={c} />
            ))}
          </ul>
        )}
      </section>
    </ToolShell>
  );
}
