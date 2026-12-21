import type { RadarMatch } from "@/lib/radar";

// Örnek veriler: Oran Radarı filtrelerini denemek için 25 maç.
export const radarMatches: RadarMatch[] = [
  { id: "r01", day: "dun", time: "19:00", country: "Türkiye", league: "Süper Lig", home: "Kayserispor", away: "Antalyaspor", market: "ms1", open: 2.4, current: 2.05, score: 82 },
  { id: "r02", day: "dun", time: "20:00", country: "Türkiye", league: "Süper Lig", home: "Konyaspor", away: "Rizespor", market: "msx", open: 3.3, current: 3.4, score: 34 },
  { id: "r03", day: "dun", time: "17:30", country: "İngiltere", league: "Premier Lig", home: "Brighton", away: "Fulham", market: "au25", open: 1.8, current: 1.72, score: 48 },
  { id: "r04", day: "dun", time: "22:00", country: "İspanya", league: "La Liga", home: "Valencia", away: "Getafe", market: "kg", open: 2.05, current: 2.35, score: 79 },
  { id: "r05", day: "dun", time: "21:45", country: "İtalya", league: "Serie A", home: "Lazio", away: "Torino", market: "ms1", open: 1.75, current: 1.7, score: 29 },
  { id: "r06", day: "dun", time: "20:30", country: "Almanya", league: "Bundesliga", home: "Freiburg", away: "Mainz", market: "ms2", open: 3.6, current: 2.95, score: 91 },
  { id: "r07", day: "dun", time: "22:00", country: "Fransa", league: "Ligue 1", home: "Lyon", away: "Nantes", market: "au25", open: 1.65, current: 1.6, score: 31 },

  { id: "r08", day: "bugun", time: "17:00", country: "Türkiye", league: "Süper Lig", home: "Beşiktaş", away: "Samsunspor", market: "ms2", open: 3.6, current: 3.25, score: 68 },
  { id: "r09", day: "bugun", time: "19:00", country: "Türkiye", league: "Süper Lig", home: "Fenerbahçe", away: "Başakşehir", market: "msx", open: 3.9, current: 4.45, score: 77 },
  { id: "r10", day: "bugun", time: "20:00", country: "Türkiye", league: "Süper Lig", home: "Galatasaray", away: "Trabzonspor", market: "ms1", open: 1.95, current: 1.62, score: 94 },
  { id: "r11", day: "bugun", time: "16:00", country: "Türkiye", league: "1. Lig", home: "Sakaryaspor", away: "Bandırmaspor", market: "kg", open: 1.9, current: 1.86, score: 22 },
  { id: "r12", day: "bugun", time: "22:45", country: "İngiltere", league: "Premier Lig", home: "Arsenal", away: "Newcastle", market: "ms2", open: 4.2, current: 5.1, score: 88 },
  { id: "r13", day: "bugun", time: "18:30", country: "İngiltere", league: "Championship", home: "Leeds", away: "Sunderland", market: "ms1", open: 1.85, current: 1.8, score: 27 },
  { id: "r14", day: "bugun", time: "23:00", country: "İspanya", league: "La Liga", home: "Real Madrid", away: "Sevilla", market: "au25", open: 1.7, current: 1.48, score: 85 },
  { id: "r15", day: "bugun", time: "22:45", country: "İtalya", league: "Serie A", home: "Inter", away: "Atalanta", market: "kg", open: 1.85, current: 1.66, score: 78 },
  { id: "r16", day: "bugun", time: "20:30", country: "Almanya", league: "Bundesliga", home: "Dortmund", away: "Leipzig", market: "ms1", open: 2.3, current: 2.52, score: 61 },
  { id: "r17", day: "bugun", time: "22:00", country: "Fransa", league: "Ligue 1", home: "Marsilya", away: "Lille", market: "msx", open: 3.4, current: 3.45, score: 18 },

  { id: "r18", day: "yarin", time: "14:30", country: "Türkiye", league: "Süper Lig", home: "Göztepe", away: "Alanyaspor", market: "ms1", open: 2.1, current: 1.98, score: 52 },
  { id: "r19", day: "yarin", time: "20:00", country: "Türkiye", league: "Süper Lig", home: "Sivasspor", away: "Kasımpaşa", market: "au25", open: 1.95, current: 2.2, score: 73 },
  { id: "r20", day: "yarin", time: "15:30", country: "İngiltere", league: "Premier Lig", home: "Liverpool", away: "Aston Villa", market: "ms1", open: 1.55, current: 1.5, score: 36 },
  { id: "r21", day: "yarin", time: "18:00", country: "İngiltere", league: "Premier Lig", home: "Tottenham", away: "Chelsea", market: "kg", open: 1.6, current: 1.44, score: 70 },
  { id: "r22", day: "yarin", time: "17:15", country: "İspanya", league: "La Liga", home: "Barcelona", away: "Villarreal", market: "ms2", open: 6.5, current: 7.8, score: 89 },
  { id: "r23", day: "yarin", time: "20:00", country: "İtalya", league: "Serie A", home: "Napoli", away: "Roma", market: "msx", open: 3.3, current: 3.05, score: 58 },
  { id: "r24", day: "yarin", time: "17:30", country: "Almanya", league: "Bundesliga", home: "Bayern Münih", away: "Stuttgart", market: "au25", open: 1.4, current: 1.38, score: 15 },
  { id: "r25", day: "yarin", time: "21:00", country: "Fransa", league: "Ligue 1", home: "Monaco", away: "Rennes", market: "ms1", open: 1.9, current: 1.64, score: 83 },
];
