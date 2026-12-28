from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.simulasyon import karisim, pencereler, piyasa_golleri


class SimulasyonTest(unittest.TestCase):
    def test_favori_daha_cok_gol_bekler(self):
        ev, dep = piyasa_golleri({"ms1": 1.4, "msx": 4.5, "ms2": 7.0, "au25_ust": 1.7, "au25_alt": 2.0})
        self.assertGreater(ev, dep * 2)
        self.assertIsNone(piyasa_golleri({"ms1": 1.4}))

    def test_karisim_ve_formsuz_pencere(self):
        self.assertEqual(karisim(None, None), None)
        self.assertAlmostEqual(karisim((2.0, 1.0), (1.0, 1.0))[0], 12 / 7)
        out = pencereler({"ms1": 2, "msx": 3.2, "ms2": 3.5}, [], "a", "b")
        self.assertEqual([x["n"] for x in out], [5, 10, 15, 20])
        self.assertFalse(out[0]["form"])


if __name__ == "__main__":
    unittest.main()
