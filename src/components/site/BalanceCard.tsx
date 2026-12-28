import { useState, type FormEvent } from "react";
import { Plus, RotateCcw, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useWallet } from "@/hooks/use-wallet";
import { formatTL, parseAmount } from "@/lib/money";

const QUICK = [500, 1000, 2000, 5000];

/** Kasa Yönetimi ve Kupon Simülatörü'nün paylaştığı sanal bakiye kartı. */
export function BalanceCard() {
  const { balance, add, reset } = useWallet();
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amount = parseAmount(text);
    if (amount === null) {
      setError("Geçerli bir tutar yazın (örneğin 750).");
      return;
    }
    setError("");
    add(amount);
    setText("");
    toast(`${formatTL(amount)} sanal bakiyeye eklendi`);
  };

  return (
    <section aria-labelledby="bakiye-baslik" className="rounded-2xl border bg-card p-5 sm:p-6">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-center">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Wallet className="size-6" />
          </span>
          <div className="min-w-0">
            <h2 id="bakiye-baslik" className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Sanal Bakiye
            </h2>
            <p data-testid="sanal-bakiye" className="truncate font-display text-4xl font-bold text-primary tabular-nums">
              {formatTL(balance)}
            </p>
            <p className="text-xs text-muted-foreground">Gerçek para değildir; bu tarayıcıda saklanır.</p>
          </div>
        </div>

        <div className="grid gap-3">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Sanal Bakiye Ekle</p>
          <div className="flex flex-wrap gap-2">
            {QUICK.map((q) => (
              <Button
                key={q}
                type="button"
                variant="outline"
                size="sm"
                className="font-mono font-bold tabular-nums"
                onClick={() => {
                  add(q);
                  toast(`${formatTL(q)} sanal bakiyeye eklendi`);
                }}
              >
                +{q.toLocaleString("tr-TR")} TL
              </Button>
            ))}
          </div>
          <form onSubmit={onSubmit} noValidate className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex sm:items-end">
            <div className="grid min-w-0 gap-1.5 sm:w-44">
              <Label htmlFor="ozel-tutar" className="text-xs text-muted-foreground">
                Özel tutar (TL)
              </Label>
              <Input
                id="ozel-tutar"
                inputMode="decimal"
                placeholder="750"
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-invalid={error ? true : undefined}
                className="font-mono tabular-nums"
              />
            </div>
            <Button type="submit" className="self-end font-bold">
              <Plus /> Ekle
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="col-span-2 self-end text-muted-foreground sm:ml-auto"
              disabled={balance === 0}
              onClick={() => {
                reset();
                toast("Sanal bakiye sıfırlandı");
              }}
            >
              <RotateCcw /> Bakiyeyi Sıfırla
            </Button>
          </form>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
