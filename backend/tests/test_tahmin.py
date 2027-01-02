from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.tahmin import favori, karne, tuttu, TR

SIMDI = datetime(2026, 12, 28, 12, tzinfo=timezone.utc)


def satir(saat_once, motor="storm", skor=(2, 1), oran=1.5, kod="ms", no=0):
    return {"motor": motor, "kod": kod, "pazar": "Maç Sonucu", "secim": "A", "secim_no": no,
            "oran": oran, "tarih": SIMDI - timedelta(hours=saat_once), "ev_ad": "A", "dep_ad": "B",
            "skor_ev": skor[0], "skor_dep": skor[1], "iy_ev": None, "iy_dep": None}


class TahminTest(unittest.TestCase):
    def test_pazar_sonuclari(self):
        self.assertTrue(tuttu("ms", 1, 1, 1))
        self.assertTrue(tuttu("au25", 0, 2, 1))
        self.assertTrue(tuttu("au25", 1, 1, 1))
        self.assertTrue(tuttu("kg", 1, 3, 0))
        self.assertTrue(tuttu("iyau15", 0, 3, 3, 1, 1))
        self.assertIsNone(tuttu("iyau15", 0, 3, 3))

    def test_karne_sayilari(self):
        k = karne([
            satir(100, skor=(None, None)),  # skor hic gelmedi: sayilmaz
            satir(5), satir(4, skor=(0, 1)),
            satir(1),                       # henuz oynaniyor
        ], SIMDI)["storm"]
        self.assertEqual((k["kazandi"], k["kaybetti"], k["bekleyen"]), (1, 1, 1))
        self.assertEqual((k["kar"], k["yuzde"], k["son"]), (-0.5, None, [True, False]))
        self.assertIsNone(k["liste"][0]["skor"])

    def test_seviye_ve_dun(self):
        guclu = dict(satir(26), olasilik=72)
        orta = dict(satir(5, skor=(0, 1)), olasilik=60)
        k = karne([guclu, orta], SIMDI)["storm"]
        g, o = k["seviyeler"]
        self.assertEqual((g["kazandi"], o["kaybetti"]), (1, 1))
        dunku = sum(
            r["tarih"].astimezone(TR).date() == (SIMDI.astimezone(TR) - timedelta(days=1)).date()
            for r in (guclu, orta))
        self.assertEqual(k["dun"]["kazandi"] + k["dun"]["kaybetti"], dunku)

    def test_favori(self):
        self.assertEqual(favori([2.0, 4.0, 4.0]), (0, 50.0))
        self.assertIsNone(favori([1.8, None]))


if __name__ == "__main__":
    unittest.main()
