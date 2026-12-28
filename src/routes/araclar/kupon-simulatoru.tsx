import { useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Dices, Plus, Save, Shuffle, Trash2, TrendingDown, TrendingUp } from "lucide-react";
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
  impliedProb,
  SIM_TRIALS,
  simulateCoupon,
  summarizeCoupon,
  type CouponMode,
  type CouponPick,
  type SimulationResult,
} from "@/lib/coupon";
import {
  formatOddTR,
  formatPctTR,
  formatSignedTL,
  formatTL,
  parseAmount,
  parseOddText,
  parsePct,
} from "@/lib/money";
import { mulberry32 } from "@/lib/seeded";
import { couponView, STATUS_LABEL, type CouponStatus, type SavedCoupon } from "@/lib/wallet";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/araclar/kupon-simulatoru")({
  head: () =>
    pageHead(
      "Kupon Simülatörü",
      "Kupon satırlarınızı girin; toplam oranı, olası kazancı, birleşik ihtimali ve beklenen değeri görün, 1000 denemelik simülasyon çalıştırın.",
    ),
  component: Page,
});

type Row = { id: string; label: string; odd: string; prob: string };

const MODES: { key: CouponMode; label: string }[] = [
  { key: "kombine", label: "Kombine" },
  { key: "tekli", label: "Tekli" },
];
const STATUSES: CouponStatus[] = ["beklemede", "kazandi", "kaybetti"];
const SOURCE_LABEL: Record<SavedCoupon["source"], string> = {
  alindi: "Kayıt anındaki oran",
  elle: "Elle güncellendi",
  simule: "Simüle edildi",
};

function Stat({ label, value, tone, testId }: { label: string; value: string; tone?: string; testId?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p data-testid={testId} className={cn("truncate font-mono text-lg font-bold tabular-nums text-foreground", tone)}>
        {value}
      </p>
    </div>
  );
}

function CurrentOddInput({ label, value, onCommit }: { label: string; value: number; onCommit: (odd: number) => void }) {
  const [text, setText] = useState(formatOddTR(value));
  const commit = () => {
    const odd = parseOddText(text);
    if (odd === null) setText(formatOddTR(value));
    else if (odd !== value) onCommit(odd);
  };
  return (
    <Input
      aria-label={label}
      inputMode="decimal"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      className="h-9 w-20 text-right font-mono tabular-nums"
    />
  );
}

function SavedCard({ coupon }: { coupon: SavedCoupon }) {
  const { setStatus, remove, setCurrent, simulateCurrent } = useWallet();
  const v = couponView(coupon);
  const changed = v.direction !== "ayni";
  const tone = v.direction === "dustu" ? "text-down" : v.direction === "yukseldi" ? "text-up" : undefined;
  const name = coupon.rows.map((r) => r.label).join(" + ");
  return (
    <li className="grid gap-4 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-foreground">{name}</p>
          <p className="text-xs text-muted-foreground">
            {coupon.mode === "kombine" ? "Kombine" : "Tekli"} · {formatTL(coupon.stake)} ·{" "}
            {new Date(coupon.createdAt).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })} ·{" "}
            {coupon.deducted ? "Sanal bakiyeden düşüldü" : "Bakiyeden düşülmedi"}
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
        <Stat label="Güncel Orana Göre Getiri Farkı" value={formatSignedTL(v.diff)} {...(tone ? { tone } : {})} />
      </div>

      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Güncel oranlar · {SOURCE_LABEL[coupon.source]}
          </p>
          <Button type="button" size="sm" variant="outline" onClick={() => simulateCurrent(coupon.id)}>
            <Shuffle /> Güncel Oranı Simüle Et
          </Button>
        </div>
        <ul className="grid gap-2">
          {coupon.rows.map((r, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 text-sm">
              <span className="truncate text-foreground">{r.label}</span>
              <span className="font-mono text-muted-foreground tabular-nums">{formatOddTR(r.odd)} →</span>
              <CurrentOddInput
                key={r.current}
                label={`${r.label} güncel oran`}
                value={r.current}
                onCommit={(odd) => setCurrent(coupon.id, i, odd)}
              />
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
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
                if (coupon.deducted && s === "kazandi") toast(`${formatTL(v.takenReturn)} sanal bakiyeye işlendi`);
              }}
            >
              {STATUS_LABEL[s]}
            </Button>
          ))}
        </div>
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

function Page() {
  const { balance, coupons, save } = useWallet();
  const nextId = useRef(3);
  const [rows, setRows] = useState<Row[]>([
    { id: "r1", label: "", odd: "", prob: "" },
    { id: "r2", label: "", odd: "", prob: "" },
  ]);
  const [stakeText, setStakeText] = useState("100");
  const [mode, setMode] = useState<CouponMode>("kombine");
  const [deduct, setDeduct] = useState(true);
  const [sim, setSim] = useState<SimulationResult | null>(null);
  const [error, setError] = useState("");

  const update = (id: string, patch: Partial<Row>) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    setSim(null);
  };

  const valid = rows.flatMap((r, i) => {
    const odd = parseOddText(r.odd);
    if (odd === null) return [];
    const prob = parsePct(r.prob);
    const pick: CouponPick = prob === null ? { odd } : { odd, prob };
    return [{ label: r.label.trim() || `Seçim ${i + 1}`, pick }];
  });
  const picks = valid.map((x) => x.pick);
  const stake = parseAmount(stakeText);
  const summary = summarizeCoupon(picks, stake ?? 0, mode);
  const ready = picks.length > 0 && stake !== null;

  const check = () => {
    if (picks.length === 0) return "En az bir satıra geçerli bir oran yazın (örneğin 1,85).";
    if (stake === null) return "Geçerli bir kupon tutarı yazın.";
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
      rows: valid.map((x) => ({ label: x.label, odd: x.pick.odd, current: x.pick.odd })),
    });
    if (!ok) {
      setError(`Sanal bakiye yetersiz: ${formatTL(balance)}. Bakiye ekleyin ya da bakiyeden düşmeyi kapatın.`);
      return;
    }
    toast(deduct ? `Kupon kaydedildi, ${formatTL(stake)} sanal bakiyeden düşüldü` : "Kupon kaydedildi");
  };

  return (
    <ToolShell slug="kupon-simulatoru">
      <BalanceCard />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section aria-labelledby="kupon-baslik" className="grid content-start gap-5 rounded-2xl border bg-card p-5 sm:p-6">
          <h2 id="kupon-baslik" className="font-display text-2xl font-bold text-foreground">
            Kupon satırları
          </h2>

          <ul className="grid gap-3">
            {rows.map((r, i) => {
              const odd = parseOddText(r.odd);
              return (
                <li
                  key={r.id}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 rounded-xl bg-surface p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
                >
                  <div className="col-span-3 grid min-w-0 gap-1.5 sm:col-span-1">
                    <Label htmlFor={`${r.id}-etiket`} className="text-xs text-muted-foreground">
                      Maç / Etiket {i + 1}
                    </Label>
                    <Input
                      id={`${r.id}-etiket`}
                      placeholder="Galatasaray – Fenerbahçe MS 1"
                      value={r.label}
                      maxLength={80}
                      onChange={(e) => update(r.id, { label: e.target.value })}
                    />
                  </div>
                  <div className="grid min-w-0 gap-1.5">
                    <Label htmlFor={`${r.id}-oran`} className="text-xs text-muted-foreground">
                      Oran
                    </Label>
                    <Input
                      id={`${r.id}-oran`}
                      inputMode="decimal"
                      placeholder="1,85"
                      value={r.odd}
                      onChange={(e) => update(r.id, { odd: e.target.value })}
                      className="font-mono tabular-nums"
                    />
                  </div>
                  <div className="grid min-w-0 gap-1.5">
                    <Label htmlFor={`${r.id}-ihtimal`} className="text-xs text-muted-foreground">
                      Tutma İhtimali %
                    </Label>
                    <Input
                      id={`${r.id}-ihtimal`}
                      inputMode="decimal"
                      placeholder={odd === null ? "boşsa 100/oran" : impliedProb(odd).toFixed(1).replace(".", ",")}
                      value={r.prob}
                      onChange={(e) => update(r.id, { prob: e.target.value })}
                      className="font-mono tabular-nums"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`${i + 1}. satırı sil`}
                    disabled={rows.length === 1}
                    onClick={() => {
                      setRows((rs) => rs.filter((x) => x.id !== r.id));
                      setSim(null);
                    }}
                  >
                    <Trash2 />
                  </Button>
                </li>
              );
            })}
          </ul>
          <Button
            type="button"
            variant="outline"
            className="justify-self-start"
            disabled={rows.length >= 20}
            onClick={() => setRows((rs) => [...rs, { id: `r${nextId.current++}`, label: "", odd: "", prob: "" }])}
          >
            <Plus /> Satır Ekle
          </Button>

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
              <div role="group" aria-label="Kupon türü" className="grid h-11 grid-cols-2 gap-1 rounded-lg bg-muted p-1">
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
                      mode === m.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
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

        <section aria-labelledby="ozet-baslik" className="grid content-start gap-4 rounded-2xl border bg-card p-5 sm:p-6">
          <h2 id="ozet-baslik" className="font-display text-2xl font-bold text-foreground">
            Kupon özeti
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <Stat testId="toplam-oran" label={mode === "kombine" ? "Toplam Oran" : "Ortalama Oran"} value={picks.length ? formatOddTR(summary.totalOdd) : "–"} />
            <Stat testId="olasi-kazanc" label="Olası Kazanç" value={ready ? formatTL(summary.payout) : "–"} tone="text-primary" />
            <Stat testId="birlesik-ihtimal" label="Birleşik İhtimal" value={picks.length ? formatPctTR(summary.combinedProb) : "–"} />
            <Stat
              testId="ev"
              label="EV (Beklenen Değer)"
              value={ready ? formatSignedTL(summary.ev) : "–"}
              {...(ready && summary.ev !== 0 ? { tone: summary.ev > 0 ? "text-up" : "text-down" } : {})}
            />
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-surface p-3">
            <Label htmlFor="bakiyeden-dus" className="min-w-0 leading-snug">
              Kupona Sanal Bakiyeden Düş
            </Label>
            <Switch id="bakiyeden-dus" checked={deduct} onCheckedChange={setDeduct} />
          </div>

          <div className="grid gap-2">
            <Button type="button" variant="outline" size="lg" className="font-bold" onClick={onSimulate}>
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
                <Stat label="Kâr eden deneme" value={`${sim.profitable} (${formatPctTR(sim.profitableRate)})`} />
                <Stat
                  label="Ortalama kâr / zarar"
                  value={formatSignedTL(sim.avgProfit)}
                  {...(sim.avgProfit !== 0 ? { tone: sim.avgProfit > 0 ? "text-up" : "text-down" } : {})}
                />
                <Stat label="En iyi sonuç" value={formatSignedTL(sim.best)} />
                <Stat label="En kötü sonuç" value={formatSignedTL(sim.worst)} />
              </div>
            </div>
          )}
        </section>
      </div>

      <section aria-labelledby="kayitli-baslik" className="grid gap-4">
        <h2 id="kayitli-baslik" className="font-display text-3xl font-bold text-foreground">
          Kayıtlı kuponlar
        </h2>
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
