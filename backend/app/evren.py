"""EVREN orkestratoru: Storm ve Gemini analizlerini birlestirir (ucretsiz katmanlar)."""
from concurrent.futures import ThreadPoolExecutor
import json
import math
from typing import Any, Callable, Dict, List, Optional

try:
    from .saglayicilar import SaglayiciYaniti, gemini_cagir
    from .sizinti import sizinti_kontrol
except ImportError:
    from saglayicilar import SaglayiciYaniti, gemini_cagir
    from sizinti import sizinti_kontrol

EVREN_SURUM = "EVREN v3"
# Ortak karardaki paylar. 117 kayitli tahminde Gemini %59,9 dedi, %50,4 tuttu;
# bu yuzden olasiliga karismaz, yalnizca yorum yazar. Karnesi ayrica tutulmaya devam eder.
AGIRLIK_STORM = 1.0
AGIRLIK_GEMINI = 0.0

EVREN_SISTEM = (
    "Sen futbol maçlarını istatistiksel olarak değerlendiren bir analistsin. "
    "Yalnızca verilen sayılara dayan, sayı uydurma, verilmeyen bilgiyi (sakatlık, kadro, hava) yok say. "
    "Yanıtın yalnızca şu biçimde bir JSON olsun: "
    '{"yorum": "...", "olasiliklar": {"<pazar kodu>": [sayı, ...]}}. '
    "olasiliklar: 'sorulan_pazarlar' listesindeki her pazar için, seçeneklerin verilen sırasıyla, "
    "kendi bağımsız yüzde tahminin (toplam 100). "
    "yorum: Türkçe, en fazla 150 kelime, düz metin; maçın neden böyle göründüğünü ve belirsizlikleri anlat. "
    "Kesin sonuç söyleme, bahis tavsiyesi verme."
)
MOTOR_ADLARI = {"gemini": "Gemini"}


def _gemini_evren(baglam):
    return gemini_cagir(baglam, sistem=EVREN_SISTEM, json_yanit=True, max_token=4096, timeout=45.0)


def gemini_coz(metin, tahmin):
    """Gemini yanitini ayirir: (yorum, {pazar kodu: yuzdeler}). Bozuk kisimlar atlanir;
    JSON olmayan duz metin yorum sayilir."""
    ham = (metin or "").strip()
    if ham.startswith("```"):
        ham = ham.strip("`").removeprefix("json").strip()
    try:
        veri = json.loads(ham)
    except ValueError:
        return ("" if ham.startswith("{") else ham), {}
    if not isinstance(veri, dict):
        return "", {}
    yorum = veri.get("yorum") if isinstance(veri.get("yorum"), str) else ""
    verilen = veri.get("olasiliklar") if isinstance(veri.get("olasiliklar"), dict) else {}
    olas = {}
    for p in tahmin:
        v = verilen.get(p["kod"])
        if not isinstance(v, list) or len(v) != len(p["secenekler"]):
            continue
        if not all(isinstance(x, (int, float)) and math.isfinite(x) and x >= 0 for x in v):
            continue
        toplam = sum(v)
        if toplam > 0:
            olas[p["kod"]] = [100.0 * x / toplam for x in v]
    return yorum.strip(), olas


def ortak_karar(tahmin, gemini):
    """Her pazar icin Storm, Gemini ve EVREN secimi (tahmin karnesine yazilacak bicim)."""
    def sec(adlar, p):
        i = max(range(len(p)), key=lambda k: p[k])
        return {"secim": adlar[i], "olasilik": round(p[i], 1)}

    kararlar = []
    for t in tahmin or []:
        adlar = [x["ad"] for x in t["secenekler"]]
        storm = [x["olasilik"] for x in t["secenekler"]]
        g = gemini.get(t["kod"])
        birlesik = (
            [AGIRLIK_STORM * a + AGIRLIK_GEMINI * b for a, b in zip(storm, g)] if g else storm
        )
        kararlar.append({
            "kod": t["kod"], "pazar": t["pazar"], **sec(adlar, birlesik),
            "storm": sec(adlar, storm), "gemini": sec(adlar, g) if g else None,
        })
    return kararlar


def _varsayilan_saglayicilar() -> Dict[str, Callable[[Dict[str, Any]], SaglayiciYaniti]]:
    return {
        "gemini": _gemini_evren,
    }


def evren_analiz(
    baglam: Dict[str, Any],
    storm_fn: Callable[[Dict[str, Any]], str],
    *,
    saglayicilar: Optional[Dict[str, Callable[[Dict[str, Any]], SaglayiciYaniti]]] = None,
    kati_sizinti: bool = False,
) -> Dict[str, Any]:
    """Sizinti kontrolunden gecirilmis baglam uzerinde Storm + Gemini calistirir.

    Dis saglayicilarin tumu (su an yalnizca Gemini) anahtarsizsa veya hata verirse guvenli sekilde Storm tabanli
    fallback analizi uretir.
    """
    temiz_baglam, temizlenen = sizinti_kontrol(baglam, engelle=kati_sizinti)
    storm_metni = storm_fn(temiz_baglam)

    cagiricilar = saglayicilar if saglayicilar is not None else _varsayilan_saglayicilar()
    sonuclar: Dict[str, SaglayiciYaniti] = {}
    tahmin = temiz_baglam.get("pazar_tahmini") or []
    # Gemini, Storm'un sonucunu gormeden kendi tahminini yapar
    girdi = {k: v for k, v in temiz_baglam.items() if k != "pazar_tahmini"}
    girdi["sorulan_pazarlar"] = [
        {"kod": t["kod"], "pazar": t["pazar"], "secenekler": [x["ad"] for x in t["secenekler"]]}
        for t in tahmin
    ]
    if cagiricilar:
        with ThreadPoolExecutor(max_workers=len(cagiricilar)) as havuz:
            isler = {ad: havuz.submit(fn, girdi) for ad, fn in cagiricilar.items()}
            for ad, is_ in isler.items():
                try:
                    sonuclar[ad] = is_.result()
                except Exception as e:
                    sonuclar[ad] = SaglayiciYaniti(
                        saglayici=ad,
                        model="-",
                        basarili=False,
                        hata=f"{type(e).__name__}: {e}"[:180],
                        fallback=True,
                    )

    yorum, gemini_olas = "", {}
    g = sonuclar.get("gemini")
    if g and g.basarili and g.metin:
        yorum, gemini_olas = gemini_coz(g.metin, tahmin)
        if yorum or gemini_olas:
            g.metin = yorum or "Yazılı yorum yok."
        else:  # okunamayan yanit basarisiz sayilir
            g.basarili, g.metin, g.hata, g.fallback = False, "", "yanit okunamadi", True
    kararlar = ortak_karar(tahmin, gemini_olas)

    aktif = [ad for ad, y in sonuclar.items() if y.basarili and y.metin]
    yedek_kalan = [ad for ad, y in sonuclar.items() if not (y.basarili and y.metin)]

    katilimci_ozet: Dict[str, Dict[str, Any]] = {
        "storm": {"saglayici": "storm", "model": "Storm v1", "basarili": True, "fallback": False, "hata": None}
    }
    for ad, y in sonuclar.items():
        katilimci_ozet[ad] = y.sozluk()

    if not aktif:
        durum_satiri = (
            "**EVREN Durumu**\n"
            "Harici yapay zeka sağlayıcılarına ulaşılamadı veya API anahtarı tanımlı değil; "
            "Storm istatistik tabanı ile güvenli yedek (fallback) analiz döndürüldü."
        )
        birlesik_metin = f"{durum_satiri}\n\n{storm_metni}"
        return {
            "metin": birlesik_metin,
            "model": f"{EVREN_SURUM} (storm fallback)",
            "motor": "evren",
            "onbellek": False,
            "fallback": True,
            "kararlar": kararlar,
            "yorum": "",
            "storm_metni": storm_metni,
            "katilimcilar": katilimci_ozet,
            "sizinti": {
                "durum": "temizlendi" if temizlenen else "temiz",
                "temizlenen_alanlar": temizlenen,
            },
        }

    katilan_adlar = ["Storm"] + [MOTOR_ADLARI.get(ad, ad) for ad in aktif]
    bolumler: List[str] = [
        "**EVREN Sentezi**\n"
        + f"Katılan motorlar: {', '.join(katilan_adlar)}. Olasılıklar Storm'dan; Gemini yalnızca yorum ekler."
        + (f" Yedeklenen (erişilemeyen): {', '.join(MOTOR_ADLARI.get(ad, ad) for ad in yedek_kalan)}." if yedek_kalan else "")
    ]
    for ad in aktif:
        y = sonuclar[ad]
        baslik = MOTOR_ADLARI.get(ad, ad)
        bolumler.append(f"**{baslik} ({y.model})**\n{y.metin}")
    bolumler.append(f"**Storm İstatistik Tabanı**\n{storm_metni}")

    return {
        "metin": "\n\n".join(bolumler),
        "model": f"{EVREN_SURUM} ({'+'.join(['storm'] + aktif)})",
        "motor": "evren",
        "onbellek": False,
        "fallback": False,
        "kararlar": kararlar,
        "yorum": yorum,
        "storm_metni": storm_metni,
        "katilimcilar": katilimci_ozet,
        "sizinti": {
            "durum": "temizlendi" if temizlenen else "temiz",
            "temizlenen_alanlar": temizlenen,
        },
    }
