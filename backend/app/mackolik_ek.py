"""Mackolik'ten mac ek verisi: sakat/cezalilar, hakem, takim degeri.

Akis: arsiv mac sayfasi (takim degeri + yeni sitedeki mac kimligi) -> yeni
sitedeki mac sayfasi (eksik oyuncular, hakem). Ayristirma sayfa yapisina baglidir;
yapi degisirse bos sonuc doner, analiz etkilenmez.
"""
import html
import re
import unicodedata

ARSIV = "https://arsiv.mackolik.com/Match/Default.aspx?id={}"
YENI = "https://www.mackolik.com/mac/{}/{}"

_KIMLIK = re.compile(r"www\.mackolik\.com/(?:forum|mac/[^\"'<> ]+)/([a-z0-9]{20,32})")
_ETIKET = re.compile(r"<[^>]+>")


def _metin(x):
    return " ".join(html.unescape(_ETIKET.sub(" ", x or "")).split())


def slug(ad):
    ad = (ad or "").replace("ı", "i").replace("İ", "I")
    ad = unicodedata.normalize("NFKD", ad).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", ad).strip("-")


def arsiv_coz(sayfa):
    """{yeni_id, ev, dep, ev_deger, dep_deger}; bulunamayan alan None."""
    m = _KIMLIK.search(sayfa or "")
    adlar = [_metin(a) for a in re.findall(
        r'class="(?:left|right)-block-team-name"[^>]*>(.*?)</a>', sayfa or "", re.S)]
    degerler = [_metin(a) for a in re.findall(
        r"Takım Değeri\s*:\s*</div>\s*<span[^>]*>(.*?)</span>", sayfa or "", re.S)]
    baslik = re.search(r"<title>\s*(.*?)\s*\(\d", sayfa or "", re.S)
    if baslik and " - " in baslik.group(1):
        adlar = html.unescape(baslik.group(1)).split(" - ", 1)
    iki = lambda x: (x + [None, None])[:2]
    ev, dep = iki(adlar)
    ev_d, dep_d = iki(degerler)
    return {"yeni_id": m.group(1) if m else None, "ev": ev, "dep": dep,
            "ev_deger": ev_d, "dep_deger": dep_d}


def _oyuncular(blok):
    sonuc = {}
    for parca in blok.split('class="widget-sidelined-players__item"')[1:]:
        ad = re.search(r'widget-sidelined-players__name"[^>]*?title="([^"]+)"', parca)
        if not ad:
            continue
        ad = html.unescape(ad.group(1)).strip()
        mevki = re.search(r'widget-sidelined-players__position"[^>]*>(.*?)</abbr>', parca, re.S)
        sayilar = [_metin(x) for x in re.findall(
            r'widget-sidelined-players__number"[^>]*>(.*?)</div>', parca, re.S)]
        neden = [_metin(x) for x in re.findall(
            r'widget-sidelined-players__value"[^>]*>(.*?)</span>', parca, re.S)]
        sayi = lambda i: int(sayilar[i]) if len(sayilar) > i and sayilar[i].isdigit() else None
        x = sonuc.setdefault(ad, {
            "ad": ad, "mevki": _metin(mevki.group(1)) if mevki else "",
            "no": sayi(0), "gol": sayi(1), "neden": []})
        x["neden"] += [n for n in neden if n and n not in x["neden"]]
    for x in sonuc.values():
        x["neden"] = ", ".join(x["neden"])
    return list(sonuc.values())


def yeni_coz(sayfa, ev_ad=None):
    """{ev: [...], dep: [...], hakem, bulundu}. bulundu=False: sayfada eksik listesi yok."""
    sayfa = sayfa or ""
    takim = {kimlik: s for s, kimlik in re.findall(
        r"/takim/([^/\"']+)/[^/\"']+/([a-z0-9]{20,32})", sayfa)}
    bloklar = sayfa.split("widget-sidelined-players__header-crest")[1:]
    taraf = {"ev": [], "dep": []}
    for i, blok in enumerate(bloklar[:2]):
        kimlik = re.search(r"/teams/([a-z0-9]+)", blok)
        ad = takim.get(kimlik.group(1)) if kimlik else None
        anahtar = "ev" if i == 0 else "dep"
        # tek liste varsa takim adindan hangi taraf oldugu anlasilir
        if len(bloklar) == 1 and ad and ev_ad:
            ilk = slug(ev_ad)
            anahtar = "ev" if ad in ilk or ilk in ad else "dep"
        taraf[anahtar] = _oyuncular(blok)
    hakem = re.search(
        r'p0c-match-officials__official-list-item.*?</li>', sayfa, re.S)
    hakem = _metin("<li " + hakem.group(0)) if hakem else ""
    hakem = re.sub(r'^.*?">\s*', "", hakem).replace("Orta Hakem", "").strip()
    return {"ev": taraf["ev"], "dep": taraf["dep"], "hakem": hakem or None,
            "bulundu": bool(bloklar)}


def getir(mac_id, cek):
    """cek(url) -> (durum, metin). Donus: kaydedilecek sozluk."""
    durum, sayfa = cek(ARSIV.format(int(mac_id)))
    if durum != 200:
        return {"hata": f"arsiv sayfasi {durum}"}
    a = arsiv_coz(sayfa)
    veri = {"ev_deger": a["ev_deger"], "dep_deger": a["dep_deger"],
            "ev": [], "dep": [], "hakem": None, "bulundu": False}
    if a["yeni_id"]:
        ad = f"{slug(a['ev'])}-vs-{slug(a['dep'])}" if a["ev"] and a["dep"] else "mac"
        durum, sayfa = cek(YENI.format(ad, a["yeni_id"]))
        if durum == 200:
            veri.update(yeni_coz(sayfa, a["ev"]))
        else:
            veri["hata"] = f"yeni site {durum}"
    return veri
