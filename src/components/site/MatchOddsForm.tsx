import { useState, type FormEvent } from "react";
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
import { StageToggle } from "@/components/site/StageToggle";
import { useTodayMatches } from "@/lib/real-data";
import { parseOdd, stageLabel, type OddsStage } from "@/lib/odds-analysis";
import { ODD_KEYS, ODD_LABELS, stageOf, type OddsSearch } from "@/lib/odds-search";
import { hasAnyOdd } from "@/lib/score-analysis";
import { cn } from "@/lib/utils";

const MANUAL = "elle";

/**
 * Bültenden maç seç ya da oranları elle yaz; Açılış/Kapanış seçilir.
 * Skor Analizi ve Benzer Oranlı Maçlar aynı formu kullanır.
 */
export function MatchOddsForm({
  initial,
  onSubmit,
}: {
  initial: OddsSearch;
  onSubmit: (next: OddsSearch) => void;
}) {
  const [stage, setStage] = useState<OddsStage>(stageOf(initial));
  const fixtures = useTodayMatches();
  const [pick, setPick] = useState(initial.mac ?? MANUAL);
  const selected = fixtures.some((f) => f.id === pick) ? pick : MANUAL;
  const [text, setText] = useState({
    ms1: initial.ms1 === undefined ? "" : initial.ms1.toFixed(2),
    msx: initial.msx === undefined ? "" : initial.msx.toFixed(2),
    ms2: initial.ms2 === undefined ? "" : initial.ms2.toFixed(2),
  });
  const [error, setError] = useState("");

  const fill = (id: string, st: OddsStage) => {
    const f = fixtures.find((x) => x.id === id);
    if (!f) return;
    const o = st === "kapanis" ? f.close : f.open;
    if (!o) return setText({ ms1: "", msx: "", ms2: "" });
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

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: OddsSearch = {};
    for (const k of ODD_KEYS) {
      const raw = text[k].trim();
      if (raw === "") continue;
      const n = parseOdd(raw);
      if (n === null) {
        setError(`${ODD_LABELS[k]} için geçerli bir oran yazın (örneğin 2.10).`);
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
    if (selected !== MANUAL) next.mac = selected;
    onSubmit(next);
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="grid gap-2">
        <Label htmlFor="mac">Maç</Label>
        <Select value={selected} onValueChange={onPick}>
          <SelectTrigger id="mac" className="h-11 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={MANUAL}>Elle oran gir</SelectItem>
            {fixtures.map((f) => (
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
        {ODD_KEYS.map((k) => (
          <div key={k} className="grid gap-2">
            <Label htmlFor={k}>
              {ODD_LABELS[k]} {stageLabel(stage).toLowerCase()}
            </Label>
            <Input
              id={k}
              inputMode="decimal"
              placeholder="—"
              value={text[k]}
              onChange={(e) => setText((t) => ({ ...t, [k]: e.target.value }))}
              aria-invalid={error ? true : undefined}
              aria-describedby="oran-yardim"
              className="h-11 font-mono text-base tabular-nums"
            />
          </div>
        ))}
      </div>

      <Button type="submit" size="lg" className="h-11 font-bold uppercase tracking-wide">
        <Search /> Analiz Et
      </Button>
      <p
        id="oran-yardim"
        role={error ? "alert" : undefined}
        className={cn("text-xs", error ? "text-down" : "text-muted-foreground")}
      >
        {error ||
          (stage === "kapanis"
            ? "Kapanış: maça son dakikalarda kalan oran; başlamamış maçlarda güncel oran kullanılır. Üç oranı da yazmak zorunda değilsiniz."
            : "Üç oranı da yazmak zorunda değilsiniz; yazdıklarınıza yakın açılan maçlar taranır.")}
      </p>
    </form>
  );
}
