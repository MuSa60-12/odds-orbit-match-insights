import {
  Sparkles,
  Activity,
  ArrowLeftRight,
  BarChart3,
  Brain,
  Calculator,
  CalendarDays,
  CircleDot,
  Flag,
  Gem,
  History,
  Layers,
  ListOrdered,
  Radar,
  Radio,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export const BRAND = "OranRadar";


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
    description: "Futbol ve basketbol için branşa özel oran ve istatistik analizleri.",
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
] as const;

export type Category = (typeof categories)[number];
export type CategorySlug = Category["slug"];

export interface Tool {
  slug: string;
  title: string;
  description: string;
  category: CategorySlug;
  icon: LucideIcon;
  featured?: boolean;
}

export const tools: Tool[] = [
  { slug: "oran-analizi-yap", title: "Oran Analizi Yap", description: "Market ve açılış oranını girin, geçmişte hangi sonuçlarla bittiğini görün.", category: "oran-analizi", icon: History, featured: true },
  { slug: "skor-analiz", title: "Skor ve Benzer Maçlar", description: "Bültenden maç seçin ya da oran girin; İY, MS ve İY/MS skor olasılıklarını görün.", category: "oran-analizi", icon: Sparkles, featured: true },
  { slug: "acilis-kapanis", title: "Açılış – Kapanış Karşılaştırma", description: "Açılış ve kapanış oranları arasındaki farkı maç maç inceleyin.", category: "oran-analizi", icon: ArrowLeftRight, featured: true },
  { slug: "oran-radari", title: "Oran Radarı", description: "Oranı hareket eden maçları radar skoru ve anomali filtresiyle tarayın.", category: "oran-analizi", icon: TrendingUp, featured: true },
  { slug: "dusen-oranlar", title: "Düşen Oranlar", description: "Açılıştan bu yana oranı en çok düşen ve yükselen marketler.", category: "oran-analizi", icon: TrendingDown },

  { slug: "degerli-oran-bulucu", title: "Değerli Oran Bulucu", description: "Geçmiş verilere göre olması gerekenden yüksek kalan oranları bulur.", category: "akilli-araclar", icon: Gem, featured: true },
  { slug: "kupon-simulatoru", title: "Kupon Simülatörü", description: "Kuponunuzu geçmiş verilerle sınayın, olası sonuçları görün.", category: "akilli-araclar", icon: Calculator, featured: true },
  { slug: "kasa-yonetimi", title: "Kasa Yönetimi Hesaplayıcı", description: "Bütçenize uygun maç başı tutarı hesaplayın.", category: "akilli-araclar", icon: Wallet },
  { slug: "surpriz-radari", title: "Sürpriz Radarı", description: "Favorinin zorlanabileceği maçları veriyle işaretler.", category: "akilli-araclar", icon: Radar },

  { slug: "futbol-analizi", title: "Futbol Analizi", description: "Lig, takım ve maç bazında futbol oran istatistikleri.", category: "brans-analizleri", icon: CircleDot },
  { slug: "basketbol-analizi", title: "Basketbol Analizi", description: "Handikap ve toplam sayı oranlarının geçmiş performansı.", category: "brans-analizleri", icon: Target },

  { slug: "mac-analizleri", title: "Maç Analizleri", description: "Günün maçları, oran tabloları ve takımların son maçları.", category: "istatistik-maclar", icon: Target },
  { slug: "canli-skorlar", title: "Canlı Skorlar", description: "Devam eden maçların skorları ve anlık oranları.", category: "istatistik-maclar", icon: Radio },
  { slug: "puan-durumlari", title: "Lig Puan Durumları", description: "1.000'den fazla ligin güncel puan tabloları.", category: "istatistik-maclar", icon: ListOrdered },
  { slug: "lig-istatistikleri", title: "Lig İstatistikleri", description: "Liglerin gol ortalaması, 2.5 üst, KG var ve 1-X-2 dağılımı.", category: "istatistik-maclar", icon: Trophy },
  { slug: "takim-istatistikleri", title: "Takım İstatistikleri", description: "Takımların galibiyet oranı, formu ve iç saha / deplasman karnesi.", category: "istatistik-maclar", icon: Flag },
  { slug: "takim-karsilastirma", title: "Takım Karşılaştırma", description: "İki takımı aralarındaki maçlar ve istatistiklerle yan yana görün.", category: "istatistik-maclar", icon: Users },
  { slug: "form-analizi", title: "Form Analizi", description: "Takımların son maçlardaki iç saha ve deplasman formu.", category: "istatistik-maclar", icon: BarChart3, featured: true },

  { slug: "gunun-tahminleri", title: "Günün Tahminleri", description: "Bugünün maçları için veriye dayalı öne çıkan seçimler.", category: "tahminler", icon: CalendarDays },
  { slug: "model-tahminleri", title: "Model Tahminleri", description: "İstatistik modelinin olasılık hesaplarıyla detaylı tahminler.", category: "tahminler", icon: Brain, featured: true },
  { slug: "tahmin-performansi", title: "Performans", description: "Sistemlerin başarı oranları ve son tahmin sonuçları.", category: "tahminler", icon: Activity },


];

/** Henüz yapılmamış araçlar: menü, kart ve aramada "Yakında" etiketi alır. */
export const SOON: ReadonlySet<string> = new Set([
  "degerli-oran-bulucu",
  "surpriz-radari",
  "futbol-analizi",
  "basketbol-analizi",
  "canli-skorlar",
  "gunun-tahminleri",
]);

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

export const formatOdd = (n: number) => n.toFixed(2).replace(".", ",");

export function changePct(m: Pick<Mover, "open" | "current">) {
  return ((m.current - m.open) / m.open) * 100;
}

export const formatPct = (p: number) =>
  `${p > 0 ? "+" : p < 0 ? "−" : ""}%${Math.abs(p).toFixed(1).replace(".", ",")}`;
