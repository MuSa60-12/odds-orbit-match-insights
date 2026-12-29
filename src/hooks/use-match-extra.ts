import { useEffect, useState } from "react";
import type { Absent, SquadPlayer, TeamStats } from "@/lib/match-model";

const API = "https://mac-takip-api.onrender.com";
const KEY = "oranradar.apiKey";

export type MatchExtra = {
  bulundu: boolean;
  ev?: Absent[];
  dep?: Absent[];
  hakem?: string | null;
  ev_deger?: string | null;
  dep_deger?: string | null;
  istatistik?: { ev: TeamStats | null; dep: TeamStats | null };
  kadro?: { ev: SquadPlayer[]; dep: SquadPlayer[] };
};

/** Maçkolik ek verisi (eksikler, takım istatistikleri, kadro). Yüklenirken null. */
export function useMatchExtra(macId: number | undefined): MatchExtra | null {
  const [data, setData] = useState<MatchExtra | null>(null);

  useEffect(() => {
    if (!macId) return;
    let active = true;
    setData(null);
    let key = "";
    try {
      key = localStorage.getItem(KEY) ?? "";
    } catch {
      /* depolama kapalı */
    }
    fetch(`${API}/mac/${macId}/eksikler`, { headers: { "X-Api-Key": key } })
      .then((res) => (res.ok ? (res.json() as Promise<MatchExtra>) : { bulundu: false }))
      .then((body) => active && setData(body))
      .catch(() => active && setData({ bulundu: false }));
    return () => {
      active = false;
    };
  }, [macId]);

  return data;
}
