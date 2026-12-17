"""Model + doğrulama katmanı. Fiyat her zaman gerçek eğitilmiş modelden gelir; hiçbir yerde uydurma değer yoktur."""
import json
import joblib
import numpy as np
import pandas as pd

from app.ml import config as C
from app.utils.text import normalize_city


class ValidationError(ValueError):
    """Girdi desteklenmiyor (il veya aralık dışı)."""


class ModelLimitError(RuntimeError):
    """Model bu girdi için anlamlı bir fiyat üretemedi (ör. negatif sonuç)."""


class Predictor:
    def __init__(self):
        if not C.MODEL_PATH.exists():
            raise FileNotFoundError(f"Model bulunamadı: {C.MODEL_PATH}. Önce 'python -m app.ml.train' çalıştırın.")
        self.model = joblib.load(C.MODEL_PATH)
        self.metrics = json.loads(C.METRICS_PATH.read_text(encoding="utf-8"))
        self.report = json.loads(C.DATA_REPORT.read_text(encoding="utf-8"))
        names = json.loads(C.CITY_NAMES.read_text(encoding="utf-8"))
        self.names = names
        self.supported = set(self.metrics["city_mean_price"].keys())
        self.ranges = self.report["ranges"]

    # --- doğrulama ---------------------------------------------------------
    def validate(self, h: dict) -> dict:
        city = normalize_city(h["city"])
        if city not in self.supported:
            nm = self.names.get(city, h["city"])
            raise ValidationError(f"'{nm}' için yeterli kayıt yok; bu il için tahmin yapılmıyor.")
        checks = [("net_m2", "Net alan", "m²"), ("rooms", "Oda sayısı", "")]
        for key, label, unit in checks:
            lo, hi = self.ranges[key]
            if not (lo <= h[key] <= hi):
                raise ValidationError(f"{label} {lo:g}–{hi:g} {unit} aralığında olmalı (verilen: {h[key]:g}).".replace("  ", " "))
        return {"city": city, "net_m2": h["net_m2"], "rooms": h["rooms"]}

    # --- tahmin ------------------------------------------------------------
    def predict(self, house: dict) -> dict:
        h = self.validate(house)
        X = pd.DataFrame([{k: h[k] for k in C.NUMERIC + C.CATEGORICAL}])
        price = float(self.model.predict(X)[0])
        if price <= 0:
            raise ModelLimitError("Bu özellik birleşimi için model anlamlı (pozitif) bir fiyat üretemedi; sonuç gösterilmiyor.")
        co = self.metrics["coefficients"]
        city_effect = self.metrics["city_coefficients"].get(h["city"], 0.0)  # referans il için 0
        parts = {k: co[k] * h[k] for k in C.NUMERIC}
        return {
            "price": round(price), "currency": "TL", "price_per_m2": round(price / h["net_m2"]),
            "city": self.names.get(h["city"], h["city"]), "input": h,
            "city_median_price": self.metrics["city_mean_price"][h["city"]]["median"],
            "breakdown": {"intercept": self.metrics["intercept"], "city_effect": city_effect, **parts},
            "disclaimer": "Bu değer kesin satış fiyatı değildir; geçmiş ilan verilerinden öğrenilmiş istatistiksel bir tahmindir.",
        }

    def compare(self, a: dict, b: dict) -> dict:
        ra, rb = self.predict(a), self.predict(b)
        return {"a": ra, "b": rb, "diff": {
            "price": rb["price"] - ra["price"], "price_per_m2": rb["price_per_m2"] - ra["price_per_m2"],
            "net_m2": b["net_m2"] - a["net_m2"], "rooms": b["rooms"] - a["rooms"]}}

    # --- meta / analiz -----------------------------------------------------
    def meta(self) -> dict:
        cities = [{"id": c, "name": self.names.get(c, c), "rows": int(v["count"]),
                   "mean_price": v["mean"], "median_price": v["median"]}
                  for c, v in self.metrics["city_mean_price"].items()]
        return {"cities": sorted(cities, key=lambda c: c["name"]), "unsupported": self.report["unsupported_cities"],
                "ranges": self.ranges, "notes": self.report["notes"], "currency": "TL"}

    def performance(self) -> dict:
        m = self.metrics
        keep = ["algorithm", "train_rows", "test_rows", "n_features", "test", "train", "cross_validation",
                "baseline_mean", "baseline_median", "experiment_log_target", "residual_hist", "test_sample",
                "negative_predictions_test"]
        return {**{k: m[k] for k in keep}, "cleaning_steps": self.report["steps"], "raw_rows": self.report["raw_rows"],
                "clean_rows": self.report["clean_rows"]}

    def regression(self) -> dict:
        m = self.metrics
        return {"intercept": m["intercept"], "coefficients": m["coefficients"],
                "city_coefficients": {self.names.get(k, k): v for k, v in m["city_coefficients"].items()},
                "reference_city": self.names.get(m["reference_city"], m["reference_city"]),
                "equation": "Fiyat = b0 + b1·Net m² + b2·Oda sayısı + (il etkisi)",
                "sample_is_real_test_data": True, "test_sample": m["test_sample"]}

    def analysis(self) -> dict:
        """Veri analizi sayfası için grafik verileri — hepsi temizlenmiş gerçek veriden hesaplanır."""
        if not C.CLEAN_CSV.exists():
            raise FileNotFoundError("Temiz veri yok: önce 'python -m app.ml.data_prep' çalıştırın.")
        if getattr(self, "_analysis", None) is None:
            df = pd.read_csv(C.CLEAN_CSV)
            edges = np.arange(0, 18_500_001, 500_000)
            h, _ = np.histogram(df.price, bins=edges)
            def grp(col, vals):
                out = []
                for v in vals:
                    x = df[df[col] == v].price
                    if len(x) >= 30:
                        out.append({"value": float(v), "n": int(len(x)), "mean": float(x.mean()),
                                    "q1": float(x.quantile(.25)), "median": float(x.median()), "q3": float(x.quantile(.75))})
                return out
            smp = df.sample(900, random_state=7)
            self._analysis = {
                "rows": int(len(df)), "currency": "TL",
                "price_hist": {"edges": edges.tolist(), "counts": h.tolist()},
                "area_price": [[float(a), float(p)] for a, p in zip(smp.net_m2, smp.price)],
                "corr_area_price": float(df.net_m2.corr(df.price)),
                "by_rooms": grp("rooms", sorted(df.rooms.unique())),
                "top_cities": sorted(({"name": self.names.get(c, c), "median": v["median"], "rows": int(v["count"])}
                                      for c, v in self.metrics["city_mean_price"].items()), key=lambda x: -x["median"]),
                "sample_note": "Dağılım grafiği 900 kayıtlık rastgele örnektir; diğer istatistikler tüm temiz veriden hesaplanır.",
            }
        return self._analysis
