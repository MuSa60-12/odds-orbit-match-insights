import {
  Activity,
  Archive,
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Brain,
  Calculator,
  CalendarDays,
  CircleDot,
  Flag,
  Gem,
  Grid3x3,
  History,
  Info,
  Layers,
  Library,
  ListOrdered,
  Radar,
  Radio,
  Shield,
  Target,
  Ticket,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";

export const BRAND = "OranRadar";

export type Tag = "Ücretsiz" | "VIP";

export const categories = [
  {
    slug: "oran-analizi",
    path: "/oran-analizi",
    title: "Oran Analizi",
    description:
      "Bir oranın geçmişte kaç kez tuttuğunu, açılıştan kapanışa nasıl hareket ettiğini saniyeler içinde görün.",
  },
  {
    slug: "akilli-araclar",
    path: "/akilli-araclar",
    title: "Akıllı Araçlar",
    description:
      "Değerli oranları bulan, kuponunuzu sınayan ve kasanızı yöneten hesaplama araçları.",
  },
  {
    slug: "brans-analizleri",
    path: "/brans-analizleri",
    title: "Branş Analizleri",
    description: "Futbol, basketbol, tenis ve voleybol için branşa özel oran ve istatistik analizleri.",
  },
  {
    slug: "istatistik-maclar",
    path: "/istatistik-maclar",
    title: "İstatistik & Maçlar",
    description: "Canlı skorlar, puan durumları, takım karşılaştırmaları ve form grafikleri tek yerde.",
  },
  {
    slug: "tahminler",
    path: "/tahminler",
    title: "Tahminler",
    description: "Veriye dayalı günlük tahminler ve geçmiş başarı oranlarıyla şeffaf performans takibi.",
  },
  {
    slug: "spor-toto",
    path: "/spor-toto",
    title: "Spor Toto",
    description: "Haftalık program, kolon analizi ve geçmiş hafta sonuçlarıyla Spor Toto rehberiniz.",
  },
  {
    slug: "kesfet",
    path: "/kesfet",
    title: "Keşfet",
    description: "Rehberler, terimler sözlüğü ve sık sorulan sorularla platformu daha iyi tanıyın.",
  },
] as const;

export type Category = (typeof categories)[number];
export type CategorySlug = Category["slug"];

export interface Tool {
  slug: string;
  title: string;
  description: string;
  tag: Tag;
  category: CategorySlug;
  icon: LucideIcon;
  featured?: boolean;
}

export const tools: Tool[] = [
  { slug: "oran-analizi-yap", title: "Oran Analizi Yap", description: "Market ve açılış oranını girin, geçmişte hangi sonuçlarla bittiğini görün.", tag: "Ücretsiz", category: "oran-analizi", icon: History, featured: true },
  { slug: "acilis-kapanis", title: "Açılış – Kapanış Karşılaştırma", description: "Açılış ve kapanış oranları arasındaki farkı maç maç inceleyin.", tag: "Ücretsiz", category: "oran-analizi", icon: ArrowLeftRight, featured: true },
  { slug: "oran-radari", title: "Oran Radarı", description: "Oranı hareket eden maçları radar skoru ve anomali filtresiyle tarayın.", tag: "Ücretsiz", category: "oran-analizi", icon: TrendingUp, featured: true },
  { slug: "dusen-oranlar", title: "Düşen Oranlar", description: "Açılıştan bu yana oranı en çok düşen ve yükselen marketler.", tag: "Ücretsiz", category: "oran-analizi", icon: TrendingDown },
  { slug: "benzer-oranli-maclar", title: "Benzer Oranlı Maçlar", description: "Aynı oran kombinasyonuna sahip geçmiş maçların sonuç dağılımı.", tag: "VIP", category: "oran-analizi", icon: Layers },

  { slug: "degerli-oran-bulucu", title: "Değerli Oran Bulucu", description: "Geçmiş verilere göre olması gerekenden yüksek kalan oranları bulur.", tag: "VIP", category: "akilli-araclar", icon: Gem, featured: true },
  { slug: "kupon-simulatoru", title: "Kupon Simülatörü", description: "Kuponunuzu geçmiş verilerle sınayın, olası sonuçları görün.", tag: "Ücretsiz", category: "akilli-araclar", icon: Calculator, featured: true },
  { slug: "kasa-yonetimi", title: "Kasa Yönetimi Hesaplayıcı", description: "Bütçenize uygun maç başı tutarı hesaplayın.", tag: "Ücretsiz", category: "akilli-araclar", icon: Wallet },
  { slug: "surpriz-radari", title: "Sürpriz Radarı", description: "Favorinin zorlanabileceği maçları veriyle işaretler.", tag: "VIP", category: "akilli-araclar", icon: Radar },

  { slug: "futbol-analizi", title: "Futbol Analizi", description: "Lig, takım ve maç bazında futbol oran istatistikleri.", tag: "Ücretsiz", category: "brans-analizleri", icon: CircleDot },
  { slug: "basketbol-analizi", title: "Basketbol Analizi", description: "Handikap ve toplam sayı oranlarının geçmiş performansı.", tag: "Ücretsiz", category: "brans-analizleri", icon: Target },
  { slug: "tenis-analizi", title: "Tenis Analizi", description: "Zemin ve turnuva bazında oyuncu oran analizleri.", tag: "VIP", category: "brans-analizleri", icon: Zap },
  { slug: "voleybol-analizi", title: "Voleybol Analizi", description: "Set bahisleri ve maç sonucu oranlarında geçmiş veriler.", tag: "VIP", category: "brans-analizleri", icon: Shield },

  { slug: "canli-skorlar", title: "Canlı Skorlar", description: "Devam eden maçların skorları ve anlık oranları.", tag: "Ücretsiz", category: "istatistik-maclar", icon: Radio },
  { slug: "puan-durumlari", title: "Lig Puan Durumları", description: "1.000'den fazla ligin güncel puan tabloları.", tag: "Ücretsiz", category: "istatistik-maclar", icon: ListOrdered },
  { slug: "lig-istatistikleri", title: "Lig İstatistikleri", description: "Liglerin gol ortalaması, 2.5 üst, KG var ve 1-X-2 dağılımı.", tag: "Ücretsiz", category: "istatistik-maclar", icon: Trophy },
  { slug: "takim-istatistikleri", title: "Takım İstatistikleri", description: "Takımların galibiyet oranı, formu ve iç saha / deplasman karnesi.", tag: "Ücretsiz", category: "istatistik-maclar", icon: Flag },
  { slug: "takim-karsilastirma", title: "Takım Karşılaştırma", description: "İki takımı aralarındaki maçlar ve istatistiklerle yan yana görün.", tag: "Ücretsiz", category: "istatistik-maclar", icon: Users },
  { slug: "form-analizi", title: "Form Analizi", description: "Takımların son maçlardaki iç saha ve deplasman formu.", tag: "VIP", category: "istatistik-maclar", icon: BarChart3, featured: true },

  { slug: "gunun-tahminleri", title: "Günün Tahminleri", description: "Bugünün maçları için veriye dayalı öne çıkan seçimler.", tag: "Ücretsiz", category: "tahminler", icon: CalendarDays },
  { slug: "model-tahminleri", title: "Model Tahminleri", description: "İstatistik modelinin olasılık hesaplarıyla detaylı tahminler.", tag: "VIP", category: "tahminler", icon: Brain, featured: true },
  { slug: "tahmin-performansi", title: "Tahmin Performansı", description: "Geçmiş tahminlerin tutma oranlarını şeffaf şekilde inceleyin.", tag: "Ücretsiz", category: "tahminler", icon: Activity },

  { slug: "spor-toto-programi", title: "Spor Toto Programı", description: "Haftanın 15 maçı ve oynanma yüzdeleri.", tag: "Ücretsiz", category: "spor-toto", icon: Ticket },
  { slug: "kolon-analizi", title: "Kolon Analizi", description: "Kolonlarınızı geçmiş hafta verileriyle karşılaştırın.", tag: "VIP", category: "spor-toto", icon: Grid3x3, featured: true },
  { slug: "gecmis-sonuclar", title: "Geçmiş Sonuçlar", description: "Önceki haftaların sonuçları ve ikramiye dağılımları.", tag: "Ücretsiz", category: "spor-toto", icon: Archive },

  { slug: "rehberler", title: "Blog & Rehberler", description: "Oran okuma ve veri analizi üzerine adım adım yazılar.", tag: "Ücretsiz", category: "kesfet", icon: BookOpen },
  { slug: "sozluk", title: "Terimler Sözlüğü", description: "Handikap, alt/üst, açılış oranı ve diğer terimlerin anlamları.", tag: "Ücretsiz", category: "kesfet", icon: Library },
  { slug: "sss", title: "Sık Sorulan Sorular", description: "Üyelik, veriler ve araçlar hakkında merak edilenler.", tag: "Ücretsiz", category: "kesfet", icon: Info },
];

export const featuredTools = tools.filter((t) => t.featured);

export function getTool(slug: string): Tool | undefined {
  return tools.find((t) => t.slug === slug);
}

export function getCategory(slug: CategorySlug): Category {
  return categories.find((c) => c.slug === slug) ?? categories[0];
}

export function toolsOf(slug: CategorySlug): Tool[] {
  return tools.filter((t) => t.category === slug);
}

export function categoryHead(slug: CategorySlug) {
  const c = getCategory(slug);
  const title = `${c.title} | ${BRAND}`;
  return {
    meta: [
      { title },
      { name: "description", content: c.description },
      { property: "og:title", content: title },
      { property: "og:description", content: c.description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}

export function pageHead(title: string, description: string) {
  const full = `${title} | ${BRAND}`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}

export interface Mover {
  id: string;
  home: string;
  away: string;
  league: string;
  time: string;
  market: string;
  open: number;
  current: number;
}

// Örnek veriler
export const initialMovers: Mover[] = [
  { id: "m1", home: "Galatasaray", away: "Trabzonspor", league: "Süper Lig", time: "20:00", market: "MS 1", open: 1.95, current: 1.62 },
  { id: "m2", home: "Arsenal", away: "Newcastle", league: "Premier Lig", time: "22:45", market: "MS 2", open: 4.2, current: 5.1 },
  { id: "m3", home: "Real Madrid", away: "Sevilla", league: "La Liga", time: "23:00", market: "2,5 Üst", open: 1.7, current: 1.48 },
  { id: "m4", home: "Fenerbahçe", away: "Başakşehir", league: "Süper Lig", time: "19:00", market: "MS X", open: 3.9, current: 4.45 },
  { id: "m5", home: "Inter", away: "Atalanta", league: "Serie A", time: "22:45", market: "KG Var", open: 1.85, current: 1.66 },
  { id: "m6", home: "Dortmund", away: "Leipzig", league: "Bundesliga", time: "20:30", market: "MS 1", open: 2.3, current: 2.52 },
  { id: "m7", home: "Beşiktaş", away: "Samsunspor", league: "Süper Lig", time: "17:00", market: "MS 2", open: 3.6, current: 3.25 },
];

export const formatOdd = (n: number) => n.toFixed(2).replace(".", ",");

export function changePct(m: Pick<Mover, "open" | "current">) {
  return ((m.current - m.open) / m.open) * 100;
}

export const formatPct = (p: number) =>
  `${p > 0 ? "+" : p < 0 ? "−" : ""}%${Math.abs(p).toFixed(1).replace(".", ",")}`;

export const stats = [
  { value: "192.061+", label: "Maç" },
  { value: "130.293+", label: "Açılış Oranı" },
  { value: "1.014+", label: "Lig" },
  { value: "2024+", label: "Veri Geçmişi" },
] as const;

// Örnek paketler ve fiyatlar
export const plans = [
  {
    name: "Aylık",
    price: "249",
    period: "/ ay",
    note: "Denemek isteyenler için",
    features: ["Tüm VIP analiz araçları", "Oran hareketi bildirimleri", "Günlük model tahminleri", "Reklamsız kullanım"],
    popular: false,
  },
  {
    name: "3 Aylık",
    price: "599",
    period: "/ 3 ay",
    note: "En çok tercih edilen",
    features: ["Aylık paketteki her şey", "Değerli Oran Bulucu", "Kolon Analizi ve Sürpriz Radarı", "Öncelikli destek"],
    popular: true,
  },
  {
    name: "Yıllık",
    price: "1.999",
    period: "/ yıl",
    note: "En avantajlı fiyat",
    features: ["3 Aylık paketteki her şey", "Sınırsız geçmiş veri sorgusu", "Veri dışa aktarma", "Yeni araçlara erken erişim"],
    popular: false,
  },
] as const;
