import { useState } from "react";
import { useLeagueStats, useStandings } from "@/lib/real-data";

const field = "w-full rounded-md border border-border bg-background px-3 py-2 text-foreground";

export function StandingsPanel() {
  const { data, error } = useLeagueStats();
  const [query, setQuery] = useState("");
  const [kod, setKod] = useState("");
  const q = query.trim().toLocaleLowerCase("tr-TR");
  const leagues = (data?.ligler ?? []).filter(
    (l) => !q || `${l.country} ${l.league}`.toLocaleLowerCase("tr-TR").includes(q),
  );
  const table = useStandings(kod);

  return (
    <div className="space-y-3">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Ülke veya lig ara"
        aria-label="Ülke veya lig ara"
        className={field}
      />
      <select value={kod} onChange={(e) => setKod(e.target.value)} aria-label="Lig" className={field}>
        <option value="">{data ? `Lig seçin (${leagues.length})` : "Yükleniyor…"}</option>
        {leagues.map((l) => (
          <option key={l.kod} value={l.kod}>
            {l.country ? `${l.country} · ` : ""}
            {l.league}
          </option>
        ))}
      </select>
      {(error || table.error) && <p className="text-sm text-destructive">{error ?? table.error}</p>}
      {kod && !table.data && !table.error && (
        <p className="text-sm text-muted-foreground">Yükleniyor…</p>
      )}
      {table.data && (
        <>
          <p className="text-sm text-muted-foreground">
            {table.data.sezon ? `Sezon ${table.data.sezon}` : "Son 12 ay"}
            {table.data.tablo.length === 0 && " · bu ligde henüz biten maç yok"}
          </p>
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-sm text-foreground">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  {["#", "Takım", "O", "G", "B", "M", "Av", "P"].map((h) => (
                    <th key={h} className="px-1.5 py-2 text-left">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.data.tablo.map((t, i) => (
                  <tr key={`${t.takim}-${i}`} className="border-t border-border">
                    {[i + 1, t.takim, t.o, t.g, t.b, t.m, t.a - t.y, t.p].map((v, j) => (
                      <td key={j} className="px-1.5 py-2">
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
