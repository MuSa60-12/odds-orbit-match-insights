import { useMatchExtra, type MatchExtra } from "@/hooks/use-match-extra";
import type { Absent as Player } from "@/lib/match-model";

function Team({ name, value, players }: { name: string; value: string; players: Player[] }) {
  return (
    <div className="min-w-0 rounded-lg border border-border p-2 text-xs">
      <p className="font-bold">{name}</p>
      {value && <p className="text-muted-foreground">Takım değeri {value}</p>}
      {players.length === 0 && <p className="mt-1 text-muted-foreground">Eksik bildirilmemiş</p>}
      <ul className="mt-1 space-y-1">
        {players.map((p) => (
          <li key={p.ad} className="border-t border-border pt-1">
            <p>
              <span className="text-muted-foreground">{p.mevki}</span> <b>{p.ad}</b>
              {p.gol ? <span className="text-brand"> · {p.gol} gol</span> : null}
            </p>
            <p className="text-muted-foreground">{p.neden || "Neden belirtilmemiş"}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Teams = { home: string; away: string };

/** Sakat ve cezalı oyuncular. Veri yoksa ya da alınamazsa bunu kısaca söyler. */
export function AbsencesView({ data, home, away }: Teams & { data: MatchExtra | null }) {
  return (
    <div className="mt-3 space-y-2 text-foreground">
      <p className="text-sm font-bold">Sakat ve cezalılar</p>
      {!data && <p className="text-xs text-muted-foreground">Yükleniyor…</p>}
      {data && !data.bulundu && (
        <p className="text-xs text-muted-foreground">Bu maç için eksik listesi bulunamadı.</p>
      )}
      {data?.bulundu && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Team name={home} value={data.ev_deger ?? ""} players={data.ev ?? []} />
            <Team name={away} value={data.dep_deger ?? ""} players={data.dep ?? []} />
          </div>
          {data.hakem && <p className="text-xs text-muted-foreground">Hakem: {data.hakem}</p>}
        </>
      )}
    </div>
  );
}

export function Absences({ macId, ...teams }: Teams & { macId: number }) {
  return <AbsencesView data={useMatchExtra(macId)} {...teams} />;
}
