import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatOdd, formatPct } from "@/data/site";
import { useMoves, type Move } from "@/lib/real-data";

const LABEL = { ms1: "MS 1", msx: "MS X", ms2: "MS 2", au25: "2,5 Üst", kg: "KG Var" };
const DAYS = [
  ["dun", "Dün"],
  ["bugun", "Bugün"],
  ["yarin", "Yarın"],
] as const;

export function OpenCloseList() {
  const { rows, note } = useMoves();
  const [day, setDay] = useState<Move["day"]>("bugun");
  const [shown, setShown] = useState(30);
  const matches = new Map<string, Move[]>();
  for (const r of rows.filter((r) => r.day === day)) {
    const id = r.id.split("-")[0]!;
    matches.set(id, [...(matches.get(id) ?? []), r]);
  }
  const list = [...matches.values()];

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {DAYS.map(([k, label]) => (
          <Button key={k} variant={day === k ? "default" : "outline"} onClick={() => setDay(k)}>
            {label}
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {note || `${list.length} maç · ilk görülen → son kayıtlı oran`}
      </p>
      {list.slice(0, shown).map((m) => (
        <div key={m[0]!.id} className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">
            {m[0]!.time} · {m[0]!.country} · {m[0]!.league}
          </p>
          <p className="font-bold text-foreground">
            {m[0]!.home} – {m[0]!.away}
          </p>
          {m.map((r) => (
            <p key={r.id} className="mt-1 flex justify-between text-sm text-foreground">
              <span>{LABEL[r.market]}</span>
              <span className="font-mono">
                {formatOdd(r.open)} → {formatOdd(r.current)}{" "}
                <span className={r.current < r.open ? "text-down" : "text-up"}>
                  {formatPct(((r.current - r.open) / r.open) * 100)}
                </span>
              </span>
            </p>
          ))}
        </div>
      ))}
      {list.length > shown && (
        <Button variant="outline" onClick={() => setShown(shown + 30)}>
          Daha fazla göster
        </Button>
      )}
    </div>
  );
}
