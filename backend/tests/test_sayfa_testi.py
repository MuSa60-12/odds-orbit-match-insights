from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.sayfa_testi import izinli_mi


class SayfaTestiTest(unittest.TestCase):
    def test_yalniz_mackolik(self):
        self.assertTrue(izinli_mi("https://arsiv.mackolik.com/Takim/1"))
        self.assertTrue(izinli_mi("https://www.mackolik.com/mac/x/y"))
        for url in ("https://ornek.com/", "http://127.0.0.1/", "file:///etc/passwd",
                    "https://arsiv.mackolik.com.ornek.com/", "https://a@arsiv.mackolik.com/",
                    "https://arsiv.mackolik.com:8080/", "https://arsiv.mackolik.com:abc/"):
            self.assertFalse(izinli_mi(url), url)


if __name__ == "__main__":
    unittest.main()
