import type { SystemRecord } from "@/lib/performance";

// Örnek veriler: sistemlerin kazandı / kaybetti / bekleyen sayıları ve son 20 sonucu.
const results = (s: string) => s.split("").map((c) => c === "1");

export const systems: SystemRecord[] = [
  { key: "futbol", name: "Futbol Tahminleri", description: "Maç sonucu ve gol marketleri", won: 412, lost: 188, pending: 14, last: results("11011101101110110111") },
  { key: "akilli", name: "Akıllı Seçim", description: "Değerli oran modelinin seçimleri", won: 268, lost: 112, pending: 9, last: results("11101101111011011101") },
  { key: "toto", name: "Spor Toto", description: "Haftalık kolon önerileri", won: 121, lost: 89, pending: 6, last: results("10110010110101101001") },
  { key: "canli", name: "Canlı Bahisler", description: "Maç içi oran hareketleri", won: 236, lost: 144, pending: 11, last: results("10111001101101011011") },
  { key: "gunluk", name: "Günlük Listeler", description: "Her gün yayınlanan seçim listeleri", won: 187, lost: 83, pending: 8, last: results("11011110110111010111") },
  { key: "basketbol", name: "Basketbol Tahminleri", description: "Handikap ve toplam sayı", won: 108, lost: 52, pending: 5, last: results("11010111101101110110") },
];
