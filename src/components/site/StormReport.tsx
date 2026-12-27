export type Grafik = {
  benzer: Yuzde | null;
  lig: Yuzde | null;
};
type Yuzde = {
  mac_sayisi: number;
  ev_yuzde: number;
  beraberlik_yuzde: number;
  deplasman_yuzde: number;
  ust25_yuzde: number;
  kg_var_yuzde: number;
};
type Odds = Record<string, number | string | null> | null | undefined;

const num = (v: number, d = 0) => v.toFixed(d).replace(".", ",");

/** Orandan marjı ayıklanmış olasılık (yüzde); oran eksikse null. */
function implied(odds: Odds, keys: string[]) {
  const inv = keys.map((k) => 1 / Number(odds?.[k]));
  const sum = inv.reduce((a, b) => a + b, 0);
  return inv.every((x) => x > 0 && x < 1) ? inv.map((x) => (100 * x) / sum) : null;
}

/** Storm analizinin görsel özeti: piyasa, benzer maçlar ve lig karşılaştırması. */
export function StormReport({
  grafik,
  opening,
  current,
}: {
  grafik: Grafik;
  opening: Odds;
  current: Odds;
}) {
  const ms = implied(current, ["ms1", "msx", "ms2"]);
  const au = implied(current, ["au25_ust", "au25_alt"]);
  const kg = implied(current, ["kg_var", "kg_yok"]);
  const { benzer: b, lig: l } = grafik;
  const rows: [string, (number | undefined)[]][] = [
    ["MS 1", [ms?.[0], b?.ev_yuzde, l?.ev_yuzde]],
    ["Beraberlik", [ms?.[1], b?.beraberlik_yuzde, l?.beraberlik_yuzde]],
    ["MS 2", [ms?.[2], b?.deplasman_yuzde, l?.deplasman_yuzde]],
    ["2,5 Üst", [au?.[0], b?.ust25_yuzde, l?.ust25_yuzde]],
    ["KG Var", [kg?.[0], b?.kg_var_yuzde, l?.kg_var_yuzde]],
  ];
  const sources = [
    ["Piyasa", "bg-primary"],
    [`Benzer (${b?.mac_sayisi ?? 0})`, "bg-up"],
    ["Lig", "bg-muted-foreground"],
  ] as const;
  const moves = [
    ["1", "ms1"],
    ["X", "msx"],
    ["2", "ms2"],
  ] as const;

  return (
    <div className="mt-3 space-y-3 text-foreground">
      <div className="flex flex-wrap gap-3 text-xs">
        {sources.map(([name, color]) => (
          <span key={name} className="flex items-center gap-1">
            <span className={`size-3 rounded-sm ${color}`} /> {name}
          </span>
        ))}
      </div>
      {rows.map(([label, values]) => (
        <div key={label} className="rounded-lg border border-border p-2">
          <p className="text-xs font-bold">{label}</p>
          {values.map((v, i) => (
            <div key={i} className="mt-1 flex items-center gap-2">
              <div className="h-2 flex-1 rounded bg-muted">
                <div className={`h-2 rounded ${sources[i]![1]}`} style={{ width: `${v ?? 0}%` }} />
              </div>
              <span className="w-10 text-right text-xs tabular-nums">
                {v === undefined ? "–" : `%${num(v)}`}
              </span>
            </div>
          ))}
        </div>
      ))}
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        {moves.map(([label, key]) => {
          const a = Number(opening?.[key]);
          const c = Number(current?.[key]);
          if (!(a > 1 && c > 1)) return null;
          const d = (100 * (c - a)) / a;
          return (
            <div key={key} className="rounded-lg border border-border p-2">
              <p className="text-muted-foreground">{label} oran hareketi</p>
              <p>
                {num(a, 2)} → <b>{num(c, 2)}</b>
              </p>
              <p className={`font-bold ${d < 0 ? "text-down" : "text-up"}`}>
                {d < 0 ? "▼" : "▲"} %{num(Math.abs(d))}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
