"""Mackolik'ten mac ek verisi: sakat/cezalilar, hakem, takim degeri, takim
istatistikleri (korner, sut, gol dakikalari) ve kadro (gol, asist, sure).

Akis: arsiv mac sayfasi (takim degeri + yeni sitedeki mac kimligi) -> yeni
sitedeki mac sayfasi (eksik oyuncular, hakem). Ayristirma sayfa yapisina baglidir;
yapi degisirse bos sonuc doner, analiz etkilenmez.
"""
import html
import json
import re
import unicodedata

ARSIV = "https://arsiv.mackolik.com/Match/Default.aspx?id={}"
YENI = "https://www.mackolik.com/mac/{}/{}"
ISTATISTIK = ("https://arsiv.mackolik.com/AjaxHandlers/TeamHandler.aspx"
              "?command=teamtabs&id={}&seasonName={}&type=2")
KADRO = "https://arsiv.mackolik.com/Team/SquadData.aspx?id={}&season={}&sort=&dir="
SURUM = 2   # onbellekteki eski bicim yeniden cekilir
DILIMLER = ("1 / 15", "16 / 30", "31 / 45", "46 / 60", "61 / 75", "76 / 90")
MEVKI = {"K", "D", "O", "F"}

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
    kimlik = re.findall(
        r'class="[a-z-]*block-team-name"[^>]*href="[^"]*/Takim/(\d+)/', sayfa or "")
    sezon = re.search(r"(\d{4}(?:/\d{4})?)\s*@", sayfa or "")
    ev_id, dep_id = iki(kimlik)
    return {"ev_id": ev_id, "dep_id": dep_id, "sezon": sezon.group(1) if sezon else None,
            "yeni_id": m.group(1) if m else None, "ev": ev, "dep": dep,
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


def _sayi(x):
    try:
        return float(str(x).replace(",", "."))
    except ValueError:
        return None


def istatistik_coz(sayfa):
    """Takim istatistik sekmesi: mac basi ortalamalar ve atilan gollerin dakika dagilimi."""
    metin = _metin(sayfa)
    degerler = re.search(r"Kor\./M\s+((?:\d+(?:,\d+)?\s+){9}\d+(?:,\d+)?)", metin)
    if not degerler:
        return None
    d = [_sayi(x) for x in degerler.group(1).split()]
    dilim = []
    for ad in DILIMLER:
        m = re.search(re.escape(ad) + r"\s*%\s*\d+\s*(\d+) gol", metin)
        dilim.append(int(m.group(1)) if m else 0)
    return {"mac": int(d[0]), "gol": d[1], "sut": d[2], "isabetli_sut": d[3],
            "topla_oynama": d[4], "korner": d[9], "gol_dakikalari": dilim}


def kadro_coz(metin):
    """Kadro JSON'u. Oyuncu dizisi: 0 forma, 2 ad, 5 mac, 6 asist, 8 sure, 9 gol."""
    try:
        veri = json.loads((metin or "").lstrip("\ufeff").strip())
        sonuc = []
        for grup in veri["s"]:
            for o in grup["s"]:
                sayi = lambda i: int(o[i]) if str(o[i]).isdigit() else 0
                if not sayi(5):
                    continue
                sonuc.append({"ad": str(o[2]), "mevki": grup["p"] if grup["p"] in MEVKI else "",
                              "mac": sayi(5), "asist": sayi(6), "dk": sayi(8), "gol": sayi(9)})
        return sonuc
    except (ValueError, KeyError, TypeError, IndexError):
        return []


def getir(mac_id, cek):
    """cek(url) -> (durum, metin). Donus: kaydedilecek sozluk."""
    durum, sayfa = cek(ARSIV.format(int(mac_id)))
    if durum != 200:
        return {"hata": f"arsiv sayfasi {durum}"}
    a = arsiv_coz(sayfa)
    veri = {"surum": SURUM, "ev_deger": a["ev_deger"], "dep_deger": a["dep_deger"],
            "ev": [], "dep": [], "hakem": None, "bulundu": False,
            "istatistik": {"ev": None, "dep": None}, "kadro": {"ev": [], "dep": []}}
    if a["sezon"]:
        for taraf in ("ev", "dep"):
            kimlik = a[taraf + "_id"]
            if not kimlik:
                continue
            durum, sayfa = cek(ISTATISTIK.format(kimlik, a["sezon"]))
            if durum == 200:
                veri["istatistik"][taraf] = istatistik_coz(sayfa)
            durum, sayfa = cek(KADRO.format(kimlik, a["sezon"]))
            if durum == 200:
                veri["kadro"][taraf] = kadro_coz(sayfa)
    if a["yeni_id"]:
        ad = f"{slug(a['ev'])}-vs-{slug(a['dep'])}" if a["ev"] and a["dep"] else "mac"
        durum, sayfa = cek(YENI.format(ad, a["yeni_id"]))
        if durum == 200:
            veri.update(yeni_coz(sayfa, a["ev"]))
        else:
            veri["hata"] = f"yeni site {durum}"
    return veri
