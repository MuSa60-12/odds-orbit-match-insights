// Örnek bülten: Skor Analizi'nde "Bülten'den maç seç" listesini denemek için.
// Gerçek bülten verisi API'den gelecek; oranlar örnektir.
export interface Fixture {
  id: string;
  time: string;
  league: string;
  home: string;
  away: string;
  ms1: number;
  msx: number;
  ms2: number;
  /** Kapanış (maç başlamadıysa güncel) oranlar */
  close: { ms1: number; msx: number; ms2: number };
}

export const bultenMatches: Fixture[] = [
  { id: "b01", time: "16:00", league: "1. Lig", home: "Sakaryaspor", away: "Bandırmaspor", ms1: 2.3, msx: 3.1, ms2: 2.95, close: { ms1: 2.25, msx: 3.1, ms2: 3.05 } },
  { id: "b02", time: "17:00", league: "Süper Lig", home: "Beşiktaş", away: "Samsunspor", ms1: 2.0, msx: 3.4, ms2: 3.6, close: { ms1: 1.95, msx: 3.4, ms2: 3.75 } },
  { id: "b03", time: "18:30", league: "Championship", home: "Leeds", away: "Sunderland", ms1: 1.85, msx: 3.6, ms2: 4.0, close: { ms1: 1.8, msx: 3.6, ms2: 4.2 } },
  { id: "b04", time: "19:00", league: "Süper Lig", home: "Fenerbahçe", away: "Başakşehir", ms1: 1.6, msx: 3.9, ms2: 5.2, close: { ms1: 1.55, msx: 4.0, ms2: 5.6 } },
  { id: "b05", time: "20:00", league: "Süper Lig", home: "Galatasaray", away: "Trabzonspor", ms1: 1.95, msx: 3.5, ms2: 3.8, close: { ms1: 1.85, msx: 3.6, ms2: 4.1 } },
  { id: "b06", time: "20:30", league: "Bundesliga", home: "Dortmund", away: "Leipzig", ms1: 2.3, msx: 3.6, ms2: 2.9, close: { ms1: 2.4, msx: 3.6, ms2: 2.8 } },
  { id: "b07", time: "22:00", league: "Ligue 1", home: "Marsilya", away: "Lille", ms1: 2.45, msx: 3.4, ms2: 2.85, close: { ms1: 2.4, msx: 3.4, ms2: 2.9 } },
  { id: "b08", time: "22:45", league: "Premier Lig", home: "Arsenal", away: "Newcastle", ms1: 1.7, msx: 3.9, ms2: 4.2, close: { ms1: 1.65, msx: 3.9, ms2: 4.5 } },
  { id: "b09", time: "22:45", league: "Serie A", home: "Inter", away: "Atalanta", ms1: 1.75, msx: 3.9, ms2: 4.4, close: { ms1: 1.8, msx: 3.8, ms2: 4.3 } },
  { id: "b10", time: "23:00", league: "La Liga", home: "Real Madrid", away: "Sevilla", ms1: 1.3, msx: 5.5, ms2: 9.0, close: { ms1: 1.28, msx: 5.75, ms2: 9.5 } },
];
