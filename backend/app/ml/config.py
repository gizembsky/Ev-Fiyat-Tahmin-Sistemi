from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]          # backend/
RAW_CSV = ROOT / "data" / "raw" / "home_price.csv"
CITY_NAMES = ROOT / "data" / "raw" / "city_names.json"
CLEAN_CSV = ROOT / "data" / "processed" / "clean.csv"
DATA_REPORT = ROOT / "artifacts" / "data_report.json"
MODEL_PATH = ROOT / "artifacts" / "model.joblib"
METRICS_PATH = ROOT / "artifacts" / "metrics.json"

# Modele giren özellikler (arayüzün gerçekten ayarlayabildikleri)
NUMERIC = ["net_m2", "rooms"]          # hoca yönergesi: m², oda sayısı ve konum (il)
CATEGORICAL = ["city"]
TARGET = "price"

# Temizlik eşikleri (data_prep.py bunların her birinin kaç kaydı elediğini raporlar)
AREA_RANGE = (20, 500)
ROOM_RANGE = (1, 8)
PRICE_QUANTILES = (0.01, 0.99)
MIN_CITY_ROWS = 30     # bundan az kaydı olan il için tahmin YAPILMAZ

