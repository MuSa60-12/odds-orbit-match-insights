"""Teshis: Mackolik sayfasinin ham halini indirir (okuyucu yazmadan once gormek icin).

Yalnizca asagidaki adresler; yonlendirme de bu listenin disina cikamaz.
"""
import urllib.error
import urllib.parse
import urllib.request

IZINLI = {"arsiv.mackolik.com", "www.mackolik.com", "mackolik.com", "vd.mackolik.com"}
EN_FAZLA = 2_000_000   # bayt
BASLIK = {
    "User-Agent": ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                   "(KHTML, like Gecko) Chrome/128.0 Safari/537.36"),
    "Accept": "text/html,application/xhtml+xml,application/json,*/*;q=0.8",
    "Accept-Language": "tr,en-US;q=0.9,en;q=0.8",
}


def izinli_mi(url):
    try:
        u = urllib.parse.urlsplit(url)
        port = u.port
    except ValueError:
        return False
    return (u.scheme in ("http", "https") and u.hostname in IZINLI
            and port in (None, 80, 443) and "@" not in u.netloc)


class _Yonlendirme(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not izinli_mi(newurl):
            raise urllib.error.HTTPError(newurl, code, "izinsiz yonlendirme", headers, fp)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def indir(url):
    """Metin rapor: ilk satirlar durum bilgisi, ardindan sayfanin kendisi."""
    ac = urllib.request.build_opener(_Yonlendirme)
    try:
        with ac.open(urllib.request.Request(url, headers=BASLIK), timeout=20) as y:
            durum, son, tur = y.status, y.url, y.headers.get("Content-Type", "")
            ham = y.read(EN_FAZLA)
    except urllib.error.HTTPError as e:
        durum, son, tur = e.code, url, e.headers.get("Content-Type", "") if e.headers else ""
        ham = e.read(20_000) if e.fp else b""
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        return f"ADRES: {url}\nHATA: {type(e).__name__}: {str(e)[:200]}\n"
    karakter = tur.split("charset=")[-1].split(";")[0].strip() if "charset=" in tur else "utf-8"
    try:
        govde = ham.decode(karakter, errors="replace")
    except LookupError:
        govde = ham.decode("utf-8", errors="replace")
    return (f"ADRES: {url}\nSON ADRES: {son}\nDURUM: {durum}\nTUR: {tur}\nBOYUT: {len(ham)}\n"
            f"----- SAYFA -----\n{govde}")
