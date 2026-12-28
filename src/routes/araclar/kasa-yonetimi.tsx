import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ShieldCheck, Target, Wallet } from "lucide-react";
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
import { BalanceCard } from "@/components/site/BalanceCard";
import { ToolShell } from "@/components/site/ToolShell";
import { pageHead } from "@/data/site";
import { useWallet } from "@/hooks/use-wallet";
import {
  growthTable,
  isStrategy,
  MAX_STEPS,
  stepsToTarget,
  STRATEGIES,
  suggestStake,
  targetStatus,
  type RiskLevel,
  type StakeRule,
  type StrategyKey,
} from "@/lib/bankroll";
import { formatOddTR, formatPctTR, formatTL, parseAmount, parseOddText, parsePct } from "@/lib/money";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/araclar/kasa-yonetimi")({
  head: () =>
    pageHead(
      "Kasa Yönetimi Hesaplayıcı",
      "Kasanızı ve risk stratejinizi girin; maç başı bahis tutarını, hedef kasaya kalan yolu ve adım adım bileşik büyümeyi görün.",
    ),
  component: Page,
});

const LEVEL: Record<RiskLevel, { label: string; className: string }> = {
  yesil: { label: "Düşük risk", className: "bg-up/15 text-up" },
  sari: { label: "Orta risk", className: "bg-primary/15 text-primary" },
  kirmizi: { label: "Yüksek risk", className: "bg-down/15 text-down" },
};

/** Hedef oran girilmediyse adım tahmininde kullanılan oran. */
const DEFAULT_ODD = 2;

function Field({
  id,
  label,
  hint,
  ...props
}: { id: string; label: string; hint?: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} inputMode="decimal" className="h-11 font-mono text-base tabular-nums" {...props} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function TargetBar({
  label,
  current,
  target,
  rule,
  odd,
}: {
  label: string;
  current: number;
  target: number;
  rule: StakeRule;
  odd: number;
}) {
  const t = targetStatus(current, target);
  const steps = stepsToTarget(current, target, rule, odd);
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <span className="font-semibold text-foreground">
          {label}: <span className="font-mono tabular-nums">{formatTL(target)}</span>
        </span>
        <span className="font-mono text-muted-foreground tabular-nums">
          {formatTL(current)} → {formatTL(target)}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={`${label} ilerlemesi`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(t.progressPct)}
        className="h-3 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${t.progressPct}%` }} />
      </div>
      {t.reached ? (
        <p className="text-sm font-semibold text-up">Hedefe ulaşıldı.</p>
      ) : (
        <dl className="grid grid-cols-3 gap-3 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Hedefe kalan</dt>
            <dd className="font-mono font-bold text-foreground tabular-nums">{formatTL(t.remaining)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Eksik</dt>
            <dd className="font-mono font-bold text-foreground tabular-nums">{formatPctTR(t.missingPct)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Tahmini adım</dt>
            <dd className="font-mono font-bold text-foreground tabular-nums">
              {steps === null ? "–" : `${steps} adım`}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}

function Page() {
  const { balance } = useWallet();
  const [kasa, setKasa] = useState("");
  const [hedefAlt, setHedefAlt] = useState("");
  const [hedefUst, setHedefUst] = useState("");
  const [strategy, setStrategy] = useState<StrategyKey>("dusuk");
  const [sabit, setSabit] = useState("");
  const [kellyOran, setKellyOran] = useState("");
  const [kellyIhtimal, setKellyIhtimal] = useState("");
  const [hedefOran, setHedefOran] = useState("");
  const [kademe, setKademe] = useState("");

  const bankroll = parseAmount(kasa);
  const low = parseAmount(hedefAlt);
  const high = parseAmount(hedefUst);
  const fixed = parseAmount(sabit);
  const kOdd = parseOddText(kellyOran);
  const kProb = parsePct(kellyIhtimal);
  const targetOdd = parseOddText(hedefOran);
  const stepCount = /^\d+$/.test(kademe.trim()) ? Math.min(Number(kademe), MAX_STEPS) : 0;

  const suggestion = suggestStake({
    bankroll: bankroll ?? 0,
    strategy,
    ...(fixed !== null ? { fixed } : {}),
    ...(kOdd !== null ? { odd: kOdd } : {}),
    ...(kProb !== null ? { prob: kProb } : {}),
  });
  const growthOdd = targetOdd ?? (strategy === "kelly" ? kOdd : null) ?? DEFAULT_ODD;
  const level = LEVEL[suggestion.level];
  const kellyIncomplete = strategy === "kelly" && (kOdd === null || kProb === null);
  const noEdge = strategy === "kelly" && !kellyIncomplete && suggestion.stake === 0;
  const table =
    bankroll !== null && targetOdd !== null && stepCount > 0
      ? growthTable(bankroll, suggestion.rule, targetOdd, stepCount)
      : [];
  const targets = [
    ...(low !== null ? [{ label: high !== null ? "Hedef alt sınır" : "Hedef başlangıç kasası", value: low }] : []),
    ...(high !== null && (low === null || high > low) ? [{ label: "Hedef üst sınır", value: high }] : []),
  ];

  return (
    <ToolShell slug="kasa-yonetimi">
      <BalanceCard />

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="girdi-baslik" className="grid content-start gap-5 rounded-2xl border bg-card p-5 sm:p-6">
          <h2 id="girdi-baslik" className="font-display text-2xl font-bold text-foreground">
            Kasa bilgileri
          </h2>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
            <Field
              id="kasa"
              label="Mevcut Kasa Tutarı (TL)"
              placeholder="2.000"
              value={kasa}
              onChange={(e) => setKasa(e.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={balance <= 0}
              onClick={() => setKasa(String(balance).replace(".", ","))}
            >
              <Wallet /> Sanal Bakiyeyi Kullan
            </Button>
          </div>

          <fieldset className="grid gap-3">
            <legend className="mb-1.5 text-sm font-medium text-foreground">Hedef Başlangıç Kasası (TL)</legend>
            <div className="grid grid-cols-2 gap-3">
              <Field
                id="hedef-alt"
                label="Alt sınır"
                placeholder="4.500"
                value={hedefAlt}
                onChange={(e) => setHedefAlt(e.target.value)}
              />
              <Field
                id="hedef-ust"
                label="Üst sınır (isteğe bağlı)"
                placeholder="5.000"
                value={hedefUst}
                onChange={(e) => setHedefUst(e.target.value)}
              />
            </div>
          </fieldset>

          <div className="grid gap-1.5">
            <Label htmlFor="strateji">Risk Stratejisi</Label>
            <Select value={strategy} onValueChange={(v) => isStrategy(v) && setStrategy(v)}>
              <SelectTrigger id="strateji" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STRATEGIES.map((s) => (
                  <SelectItem key={s.key} value={s.key}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {strategy === "sabit" && (
            <Field
              id="sabit"
              label="Sabit Bahis Tutarı (TL)"
              placeholder="100"
              value={sabit}
              onChange={(e) => setSabit(e.target.value)}
            />
          )}
          {strategy === "kelly" && (
            <div className="grid grid-cols-2 gap-3">
              <Field
                id="kelly-oran"
                label="Oran"
                placeholder="2,10"
                value={kellyOran}
                onChange={(e) => setKellyOran(e.target.value)}
              />
              <Field
                id="kelly-ihtimal"
                label="Tahmini Kazanma İhtimali %"
                placeholder="55"
                value={kellyIhtimal}
                onChange={(e) => setKellyIhtimal(e.target.value)}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 border-t pt-5">
            <Field
              id="hedef-oran"
              label="Hedef Oran (isteğe bağlı)"
              placeholder="1,12"
              value={hedefOran}
              onChange={(e) => setHedefOran(e.target.value)}
            />
            <Field
              id="kademe"
              label="Kademe / Adım Sayısı"
              inputMode="numeric"
              placeholder="10"
              value={kademe}
              onChange={(e) => setKademe(e.target.value)}
              hint={`En çok ${MAX_STEPS} adım`}
            />
          </div>
        </section>

        <div className="grid content-start gap-6">
          <section aria-labelledby="oneri-baslik" className="grid gap-4 rounded-2xl border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="oneri-baslik" className="font-display text-2xl font-bold text-foreground">
                Önerilen bahis
              </h2>
              {bankroll !== null && suggestion.stake > 0 && (
                <span
                  data-testid="risk-rozeti"
                  className={cn("rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide", level.className)}
                >
                  {level.label}
                </span>
              )}
            </div>
            {bankroll === null ? (
              <p className="text-sm text-muted-foreground">Hesaplamak için mevcut kasa tutarını yazın.</p>
            ) : (
              <>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                    Maç başı / tekil bahis tutarı
                  </p>
                  <p data-testid="onerilen-tutar" className="font-display text-5xl font-bold text-primary tabular-nums">
                    {formatTL(suggestion.stake)}
                  </p>
                  <p className="text-sm text-muted-foreground">Kasanın {formatPctTR(suggestion.pct)} kadarı</p>
                </div>
                <div className="flex items-center gap-3 rounded-xl bg-surface p-3">
                  <ShieldCheck className="size-5 shrink-0 text-up" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Kalan güvenlik payı</p>
                    <p data-testid="guvenlik-payi" className="font-mono font-bold text-foreground tabular-nums">
                      {formatTL(suggestion.reserve)}
                    </p>
                  </div>
                </div>
                {strategy === "sabit" && fixed === null && (
                  <p className="text-sm text-muted-foreground">Sabit bahis tutarını yazın.</p>
                )}
                {strategy === "sabit" && fixed !== null && fixed > bankroll && (
                  <p className="text-sm text-down">Sabit tutar kasadan büyük; bahis kasa ile sınırlandı.</p>
                )}
                {kellyIncomplete && (
                  <p className="text-sm text-muted-foreground">Kelly için oranı ve kazanma ihtimalini yazın.</p>
                )}
                {noEdge && (
                  <p className="text-sm text-down">
                    Bu oran ve ihtimalde avantaj yok; Kelly bahis önermiyor.
                  </p>
                )}
              </>
            )}
          </section>

          <section aria-labelledby="hedef-baslik" className="grid gap-5 rounded-2xl border bg-card p-5 sm:p-6">
            <h2 id="hedef-baslik" className="flex items-center gap-2 font-display text-2xl font-bold text-foreground">
              <Target className="size-5 text-primary" /> Hedef başlangıç kasası
            </h2>
            {bankroll === null || targets.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                İlerlemeyi görmek için mevcut kasayı ve hedef tutarı yazın.
              </p>
            ) : (
              <>
                {targets.map((t) => (
                  <TargetBar
                    key={t.label}
                    label={t.label}
                    current={bankroll}
                    target={t.value}
                    rule={suggestion.rule}
                    odd={growthOdd}
                  />
                ))}
                <p className="text-xs text-muted-foreground">
                  Tahmini adım: önerilen tutarla {formatOddTR(growthOdd)} orandan art arda kazanılan bahis sayısı
                  {targetOdd === null && strategy !== "kelly" ? " (hedef oran girilmediği için 2,00 varsayıldı)" : ""}.
                </p>
              </>
            )}
          </section>
        </div>
      </div>

      {table.length > 0 && targetOdd !== null && (
        <section aria-labelledby="tablo-baslik" className="rounded-2xl border bg-card p-5 sm:p-6">
          <h2 id="tablo-baslik" className="font-display text-2xl font-bold text-foreground">
            Bileşik Büyüme / Adım Tablosu
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Her adımda önerilen tutarla {formatOddTR(targetOdd)} orandan oynanıp kazanıldığı varsayılır.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[34rem] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th scope="col" className="py-2 pr-3 font-semibold">Adım</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Başlangıç Kasası</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Bahis</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Kazanç</th>
                  <th scope="col" className="py-2 text-right font-semibold">Yeni Kasa</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums">
                {table.map((r) => (
                  <tr key={r.step} className="border-b border-border/50 last:border-0">
                    <td className="py-2 pr-3 font-bold text-foreground">{r.step}</td>
                    <td className="py-2 pr-3 text-right text-muted-foreground">{formatTL(r.start)}</td>
                    <td className="py-2 pr-3 text-right text-muted-foreground">{formatTL(r.stake)}</td>
                    <td className="py-2 pr-3 text-right text-up">+{formatTL(r.gain)}</td>
                    <td className="py-2 text-right font-bold text-primary">{formatTL(r.end)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </ToolShell>
  );
}
