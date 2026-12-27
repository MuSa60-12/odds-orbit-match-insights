import { useEffect, useState } from "react";
import type { LeagueStats, MatchStats } from "@/lib/football-stats";
import type { HistoricMatch, OddsStage } from "@/lib/odds-analysis";

const API = "https://mac-takip-api.onrender.com";
const KEY = "oranradar.apiKey";

async function get<T>(path: string): Promise<T> {
  let key = "";
  try {
    key = localStorage.getItem(KEY) ?? "";
  } catch {
    /* depolama kapalı */
  }
  const res = await fetch(API + path, { headers: { "X-Api-Key": key } });
  if (res.status === 401)
    throw new Error("Erişim anahtarı eksik ya da hatalı. Veri sayfasından yeniden girin.");
  if (!res.ok) throw new Error(`Sunucu hatası (${res.status})`);
  return (await res.json()) as T;
}

type Row = (number | null)[];
export type OddsQuery = Partial<Record<"ms1" | "msx" | "ms2" | "au25" | "kg", number>>;

function toMatch(row: Row, stage: OddsStage): HistoricMatch {
  const [ms1, msx, ms2, au25, kg, home, away, htHome, htAway] = row.map((v) => v ?? NaN);
  const odds = { ms1: ms1!, msx: msx!, ms2: ms2!, au25: au25!, kg: kg! };
  return {
    odds,
    ...(stage === "kapanis" ? { closeOdds: odds } : {}),
    home: home!,
    away: away!,
    ...(Number.isNaN(htHome) || Number.isNaN(htAway) ? {} : { htHome: htHome!, htAway: htAway! }),
  };
}

/** Arşivden girilen oranlara yakın gerçek maçlar. query null ise istek atılmaz. */
export function useHistory(query: OddsQuery | null, stage: OddsStage) {
  const path = query
    ? `/benzer?${new URLSearchParams({
        asama: stage,
        ...Object.fromEntries(Object.entries(query).map(([k, v]) => [k, String(v)])),
      }).toString()}`
    : "";
  const [state, setState] = useState<{ path: string; data?: HistoricMatch[]; error?: string }>({
    path: "",
  });

  useEffect(() => {
    if (!path) return;
    let active = true;
    get<{ maclar: Row[] }>(path)
      .then((d) => active && setState({ path, data: d.maclar.map((r) => toMatch(r, stage)) }))
      .catch(
        (e: unknown) =>
          active &&
          setState({ path, error: e instanceof Error ? e.message : "Sunucuya ulaşılamadı." }),
      );
    return () => {
      active = false;
    };
  }, [path, stage]);

  const current = state.path === path ? state : { path };
  return {
    data: current.data,
    error: current.error,
    loading: path !== "" && !current.data && !current.error,
  };
}

export interface Fixture {
  id: string;
  time: string;
  home: string;
  away: string;
  open?: { ms1: number; msx: number; ms2: number } | undefined;
  close?: { ms1: number; msx: number; ms2: number } | undefined;
}

type ApiMatch = {
  id: number;
  tarih: string;
  ev: string;
  dep: string;
  bitti: boolean;
  acilis: Record<string, unknown> | null;
  kapanis: Record<string, unknown> | null;
};

const three = (o: Record<string, unknown> | null) => {
  const [ms1, msx, ms2] = ["ms1", "msx", "ms2"].map((k) => Number(o?.[k]));
  return ms1! > 1 && msx! > 1 && ms2! > 1 ? { ms1: ms1!, msx: msx!, ms2: ms2! } : undefined;
};

/** Bugünün bitmemiş, MS oranı olan maçları. */
export function useTodayMatches(): Fixture[] {
  const [list, setList] = useState<Fixture[]>([]);
  useEffect(() => {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
    get<{ maclar: ApiMatch[] }>(`/maclar?bas=${today}&limit=1000`)
      .then((d) =>
        setList(
          d.maclar
            .filter((m) => !m.bitti)
            .map((m) => ({
              id: String(m.id),
              time: new Date(m.tarih).toLocaleTimeString("tr-TR", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Europe/Istanbul",
              }),
              home: m.ev,
              away: m.dep,
              open: three(m.acilis),
              close: three(m.kapanis ?? m.acilis),
            }))
            .filter((f) => f.open || f.close),
        ),
      )
      .catch(() => undefined);
  }, []);
  return list;
}

export interface Summary {
  mac: number;
  acilis: number;
  lig: number;
  ilk_yil: number | null;
  hareketler: {
    id: number;
    ev: string;
    dep: string;
    lig: string | null;
    tarih: string;
    pazar: string;
    ilk: number;
    son: number;
  }[];
}

/** Ana sayfanın sayıları ve oran hareketleri. */
export function useSummary() {
  const [state, setState] = useState<{ data?: Summary; error?: string }>({});
  useEffect(() => {
    let active = true;
    get<Summary>("/ozet")
      .then((data) => active && setState({ data }))
      .catch(
        (e: unknown) =>
          active && setState({ error: e instanceof Error ? e.message : "Sunucuya ulaşılamadı." }),
      );
    return () => {
      active = false;
    };
  }, []);
  return state;
}

export interface Move {
  id: string;
  day: "dun" | "bugun" | "yarin";
  time: string;
  country: string;
  league: string;
  home: string;
  away: string;
  market: "ms1" | "msx" | "ms2" | "au25" | "kg";
  open: number;
  current: number;
}

type ApiMove = {
  id: number;
  gun: Move["day"];
  saat: string;
  ulke: string;
  lig: string;
  ev: string;
  dep: string;
  pazarlar: Partial<Record<Move["market"], [number, number]>>;
};

/** Her maç ve pazar için ilk görülen → son kayıtlı oran. */
export function useMoves() {
  const [state, setState] = useState<{ rows: Move[]; note: string }>({
    rows: [],
    note: "Yükleniyor…",
  });
  useEffect(() => {
    let active = true;
    get<{ maclar: ApiMove[] }>("/hareketler")
      .then((d) => {
        const rows = d.maclar.flatMap((m) =>
          Object.entries(m.pazarlar).map(([market, [open, current]]) => ({
            id: `${m.id}-${market}`,
            day: m.gun,
            time: m.saat,
            country: m.ulke,
            league: m.lig,
            home: m.ev,
            away: m.dep,
            market: market as Move["market"],
            open,
            current,
          })),
        );
        if (active) setState({ rows, note: "" });
      })
      .catch(
        (e: unknown) =>
          active &&
          setState({ rows: [], note: e instanceof Error ? e.message : "Sunucuya ulaşılamadı." }),
      );
    return () => {
      active = false;
    };
  }, []);
  return state;
}

export interface LeagueSummary {
  genel: MatchStats | null;
  ligler: (LeagueStats & { kod: string; country: string })[];
}

/** Son 12 ayın lig istatistikleri. */
export function useLeagueStats() {
  const [state, setState] = useState<{ data?: LeagueSummary; error?: string }>({});
  useEffect(() => {
    let active = true;
    get<LeagueSummary>("/lig-istatistik")
      .then((data) => active && setState({ data }))
      .catch(
        (e: unknown) =>
          active && setState({ error: e instanceof Error ? e.message : "Sunucuya ulaşılamadı." }),
      );
    return () => {
      active = false;
    };
  }, []);
  return state;
}

export interface Standings {
  sezon: string | number | null;
  tablo: { takim: string; o: number; g: number; b: number; m: number; a: number; y: number; p: number }[];
}

/** Seçilen ligin puan tablosu. */
export function useStandings(kod: string) {
  const [state, setState] = useState<{ kod: string; data?: Standings; error?: string }>({ kod: "" });
  useEffect(() => {
    if (!kod) return;
    let active = true;
    get<Standings>(`/puan?kod=${encodeURIComponent(kod)}`)
      .then((data) => active && setState({ kod, data }))
      .catch(
        (e: unknown) =>
          active &&
          setState({ kod, error: e instanceof Error ? e.message : "Sunucuya ulaşılamadı." }),
      );
    return () => {
      active = false;
    };
  }, [kod]);
  return state.kod === kod ? state : { kod };
}

export interface LeagueDetail {
  cizgiler: { ad: string; yuzde: number }[];
  skorlar: { skor: string; adet: number; yuzde: number }[];
  favori: { mac: number; yuzde: number };
}

/** Seçilen ligin ayrıntıları. */
export function useLeagueDetail(kod: string) {
  const [state, setState] = useState<{ kod: string; data?: LeagueDetail; error?: string }>({
    kod: "",
  });
  useEffect(() => {
    if (!kod) return;
    let active = true;
    get<LeagueDetail>(`/lig-detay?kod=${encodeURIComponent(kod)}`)
      .then((data) => active && setState({ kod, data }))
      .catch(
        (e: unknown) =>
          active &&
          setState({ kod, error: e instanceof Error ? e.message : "Sunucuya ulaşılamadı." }),
      );
    return () => {
      active = false;
    };
  }, [kod]);
  return state.kod === kod ? state : { kod };
}

export interface TeamRow {
  id: number;
  ad: string;
  mac: number;
}

export interface TeamMatch {
  id?: number;
  tarih: string;
  evde: boolean;
  ev_ad: string;
  dep_ad: string;
  skor_ev: number;
  skor_dep: number;
  iy_ev: number | null;
  iy_dep: number | null;
  lig: string | null;
}

/** path boşsa istek atılmaz. */
export function useApi<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path: "" });
  useEffect(() => {
    if (!path) return;
    let active = true;
    get<T>(path)
      .then((data) => active && setState({ path, data }))
      .catch(
        (e: unknown) =>
          active &&
          setState({ path, error: e instanceof Error ? e.message : "Sunucuya ulaşılamadı." }),
      );
    return () => {
      active = false;
    };
  }, [path]);
  return state.path === path ? state : { path };
}
