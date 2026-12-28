from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.gecmis_testi import aday_agirliklar, birlestir, degerlendir, ornekler


def tahmin(piyasa, form):
    return [{"kod": "au25", "pazar": "2,5 Alt/Üst", "secenekler": [{}, {}],
             "bilesenler": {"piyasa": (0.5, piyasa), "form": (0.2, form)}}]


class GecmisTestiTest(unittest.TestCase):
    def test_agirliklar_toplami_bir(self):
        for w in aday_agirliklar():
            self.assertAlmostEqual(sum(w.values()), 1)
            self.assertGreaterEqual(w["piyasa"], 0.3)

    def test_form_dogruysa_agirligi_artar(self):
        # form hep dogru tarafi gosteriyor, piyasa ters
        maclar = [ornekler(tahmin([40, 60], [80, 20]), 2, 1) for _ in range(20)]
        s = degerlendir(maclar)
        self.assertEqual(s["sinama_mac"], 6)
        self.assertEqual(s["secenekler"][1]["agirlik"]["form"], 0.4)
        self.assertTrue(s["oneri"])
        self.assertEqual(s["secenekler"][2]["isabet"], 0.0)

    def test_sinyalsiz_piyasaya_duser(self):
        o = ornekler(tahmin([40, 60], [80, 20]), 0, 0)[0]
        self.assertEqual(o["gercek"], 1)
        self.assertEqual(birlestir(o["bil"], {"piyasa": 0, "benzer": 1, "form": 0, "h2h": 0}), [0.4, 0.6])


if __name__ == "__main__":
    unittest.main()
