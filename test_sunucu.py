#!/usr/bin/env python3
"""Sunucu testleri: python3 test_sunucu.py
Geçici bir klasörde, ayrı bir portta çalışır; gerçek siparişlere, ürünlere ve .env'ye dokunmaz."""
import json
import os
import socket
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

KOK = Path(__file__).resolve().parent
MUSTERI = {"ad": "Deneme Kişi", "telefon": "", "adres": "Deneme Mah. No 1", "not": ""}


class SunucuTesti(unittest.TestCase):
    def setUp(self):
        self.gecici = tempfile.TemporaryDirectory()
        self.veri = Path(self.gecici.name) / "veri"
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            self.port = s.getsockname()[1]
        ortam = os.environ | {"MAGAZA_PORT": str(self.port), "MAGAZA_VERI": str(self.veri),
                              "MAGAZA_ENV": str(Path(self.gecici.name) / ".env")}
        self.sunucu = subprocess.Popen([sys.executable, str(KOK / "sunucu.py")], env=ortam,
                                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.cerez = ""
        for _ in range(100):
            try:
                self.istek("GET", "/api/magaza")
                break
            except urllib.error.URLError:
                time.sleep(0.05)

    def tearDown(self):
        self.sunucu.terminate()
        self.sunucu.wait()
        self.gecici.cleanup()

    def istek(self, yontem, yol, govde=None, baslik=True):
        r = urllib.request.Request(f"http://127.0.0.1:{self.port}{yol}", method=yontem,
                                   data=json.dumps(govde).encode() if govde is not None else None)
        if baslik:
            r.add_header("X-Mini-Meadow", "1")
        if self.cerez:
            r.add_header("Cookie", self.cerez)
        try:
            with urllib.request.urlopen(r) as c:
                if c.headers.get("Set-Cookie"):
                    self.cerez = c.headers["Set-Cookie"].split(";")[0]
                return c.status, json.loads(c.read())
        except urllib.error.HTTPError as h:
            with h:
                return h.code, json.loads(h.read())

    def panele_gir(self):
        self.assertEqual(self.istek("POST", "/api/yonetim/kurulum", {"sifre": "deneme-sifresi"})[0], 200)

    def siparis(self, kalemler, **ek):
        return self.istek("POST", "/api/siparis", {"musteri": MUSTERI, "kalemler": kalemler} | ek)

    def stok(self, uid, beden):
        urunler = json.loads((self.veri / "urunler.json").read_text("utf-8"))
        return next(s["adet"] for u in urunler if u["id"] == uid for s in u["stok"] if s["beden"] == beden)

    def test_ornek_urunler_cizimle_uyumlu(self):
        """Python'daki çizim ve desen listeleri cizimler.js ile aynı olmalı."""
        sys.path.insert(0, str(KOK))
        import sunucu
        js = (KOK / "public" / "cizimler.js").read_text("utf-8")
        for liste, ad in ((sunucu.CIZIMLER, "CIZIM_ADLARI"), (sunucu.DESENLER, "DESEN_ADLARI")):
            blok = js.split(f"export const {ad} = {{")[1].split("};")[0]
            self.assertEqual({p.split(":")[0].strip() for p in blok.split(",") if ":" in p}, liste)
        for u in self.istek("GET", "/api/magaza")[1]["urunler"]:
            self.assertIn(u["cizim"], sunucu.CIZIMLER)
            self.assertIn(u["desen"], sunucu.DESENLER)

    def test_siparis_fiyati_sunucuda_hesaplanir(self):
        kod, v = self.siparis([{"urunId": "puantiyeli-yazlik-elbise", "beden": "3-4 yaş", "adet": 2, "birim": 1}])
        self.assertEqual(kod, 201)
        self.assertEqual(v["toplam"], 749.7)  # 2 x 329,90 + 89,90 kargo
        self.assertEqual(self.siparis([{"urunId": "hafif-sisme-mont", "beden": "3-4 yaş", "adet": 2}])[1]["toplam"], 1799.8)

    def test_kupon(self):
        kalem = [{"urunId": "hafif-sisme-mont", "beden": "3-4 yaş", "adet": 1}]  # 899,90
        kod, v = self.siparis(kalem, kupon=" papatya10 ")
        self.assertEqual((kod, v["toplam"]), (201, 899.81))  # 899,90 - 89,99 + 89,90
        self.assertIn("Kupon (PAPATYA10)", v["mesaj"])
        az = [{"urunId": "bebek-beresi", "beden": "0-6 ay", "adet": 1}]
        self.assertEqual(self.siparis(az, kupon="PAPATYA10")[0], 422)  # alt sınırın altında
        self.assertEqual(self.siparis(kalem, kupon="YOKBOYLE")[0], 422)
        self.assertEqual(self.istek("POST", "/api/kupon", {"kod": "papatya10"})[1]["deger"], 10)

    def test_kupon_yonetimi(self):
        yeni = {"kod": "çayır 50", "tur": "tutar", "deger": "50", "altSinir": "", "sonTarih": ""}
        self.assertEqual(self.istek("POST", "/api/yonetim/kupon", yeni)[0], 401)
        self.panele_gir()
        self.assertEqual(self.istek("POST", "/api/yonetim/kupon", yeni), (201, {"kod": "CAYIR50"}))
        self.assertEqual(self.istek("POST", "/api/yonetim/kupon", yeni)[0], 409)
        for bozuk in ({"deger": "inf"}, {"deger": "0"}, {"tur": "yuzde", "deger": "95"}, {"kod": "a!"}, {"sonTarih": "2026-13-40"}):
            self.assertEqual(self.istek("POST", "/api/yonetim/kupon", yeni | {"kod": "BASKA"} | bozuk)[0], 400, bozuk)
        self.istek("POST", "/api/yonetim/kupon", yeni | {"kod": "ESKI", "sonTarih": "2020-01-01"})
        self.assertIn("süresi", self.istek("POST", "/api/kupon", {"kod": "ESKI"})[1]["hata"])
        self.istek("PUT", "/api/yonetim/kupon/CAYIR50", {"aktif": False})
        self.assertEqual(self.istek("POST", "/api/kupon", {"kod": "CAYIR50"})[0], 422)
        self.assertEqual(self.istek("DELETE", "/api/yonetim/kupon/CAYIR50")[0], 200)

    def test_takip_ve_stok(self):
        kalem = {"urunId": "pileli-etek", "beden": "2-3 yaş", "adet": 2}
        v = self.siparis([kalem])[1]
        sor = lambda takip: self.istek("POST", "/api/takip", {"siparisler": [{"no": v["no"], "takip": takip}]})[1]["siparisler"]
        self.assertEqual(sor(v["takip"])[0]["durum"], "yeni")
        self.assertEqual(sor("yanlis"), [])
        self.assertEqual(self.stok("pileli-etek", "2-3 yaş"), 3)
        self.panele_gir()
        self.assertNotIn("takip", self.istek("GET", "/api/yonetim/veri")[1]["siparisler"][0])
        self.istek("PUT", f"/api/yonetim/siparis/{v['no']}", {"durum": "kargoda"})
        self.assertEqual((sor(v["takip"])[0]["durum"], self.stok("pileli-etek", "2-3 yaş")), ("kargoda", 1))
        self.istek("PUT", f"/api/yonetim/siparis/{v['no']}", {"durum": "iptal"})
        self.assertEqual(self.stok("pileli-etek", "2-3 yaş"), 3)

    def test_stok_asimi_ve_guvenlik(self):
        fazla = [{"urunId": "yildizli-tul-elbise", "beden": "2-3 yaş", "adet": 2}]
        self.assertEqual(self.siparis(fazla)[0], 409)
        self.assertEqual(self.istek("POST", "/api/siparis", {}, baslik=False)[0], 403)
        self.assertEqual(self.istek("GET", "/api/yonetim/veri")[0], 401)


if __name__ == "__main__":
    unittest.main()
