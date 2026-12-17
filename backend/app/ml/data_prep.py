"""Aşama 2 — Veri inceleme ve temizleme. Çalıştır: python -m app.ml.data_prep"""
import json
import pandas as pd

from app.ml import config as C
from app.utils.text import normalize_city


def prepare() -> tuple[pd.DataFrame, dict]:
    raw = pd.read_csv(C.RAW_CSV)
    names = json.loads(C.CITY_NAMES.read_text(encoding="utf-8"))
    rep: dict = {"raw_rows": int(len(raw)), "steps": []}

    def step(label: str, before: int, after: int):
        rep["steps"].append({"step": label, "removed": before - after, "remaining": after})

    # Tekrar kontrolü ham satırın TÜM sütunlarına göre yapılır: yalnızca 3 sütunu aynı olan farklı ilanlar silinmez.
    n = len(raw); raw = raw.drop_duplicates(); dup_removed = n - len(raw)
    df = pd.DataFrame({
        "net_m2": raw["Net_Metrekare"], "rooms": raw["Oda_Sayısı"],
        "city": raw["Şehir"].map(normalize_city), "price": raw["Fiyat"],
    })
    rep["missing_before"] = {k: int(v) for k, v in df.isna().sum().items()}

    rep["steps"].append({"step": "Tekrarlayan ilanlar (tüm sütunlar aynı)", "removed": dup_removed, "remaining": len(df)})
    n = len(df); df = df.dropna(); step("Eksik değer içeren kayıtlar", n, len(df))
    n = len(df); df = df[df.net_m2.between(*C.AREA_RANGE)]; step(f"Net alan {C.AREA_RANGE[0]}–{C.AREA_RANGE[1]} m² dışı", n, len(df))
    n = len(df); df = df[df.rooms.between(*C.ROOM_RANGE)]; step(f"Oda sayısı {C.ROOM_RANGE[0]}–{C.ROOM_RANGE[1]} dışı", n, len(df))
    lo, hi = df.price.quantile(C.PRICE_QUANTILES[0]), df.price.quantile(C.PRICE_QUANTILES[1])
    n = len(df); df = df[df.price.between(lo, hi)]; step(f"Fiyat %1–%99 dışı ({lo:,.0f}–{hi:,.0f} TL)", n, len(df))
    counts = df.city.value_counts()
    ok = counts[counts >= C.MIN_CITY_ROWS].index
    rep["unsupported_cities"] = {names.get(c, c): int(counts[c]) for c in counts.index if c not in ok}
    n = len(df); df = df[df.city.isin(ok)]; step(f"Kaydı {C.MIN_CITY_ROWS}'dan az olan iller", n, len(df))

    df = df.reset_index(drop=True)
    rep["clean_rows"] = int(len(df))
    rep["supported_cities"] = {names.get(c, c): int(counts[c]) for c in ok}
    rep["ranges"] = {k: [float(df[k].min()), float(df[k].max())] for k in ["net_m2", "rooms", "price"]}
    rep["median_price"] = float(df.price.median())
    rep["mean_price"] = float(df.price.mean())
    rep["currency"] = "TL"
    rep["notes"] = ["Veri setinde ilçe sütunu yok; ilçe bazlı tahmin desteklenmez.",
                    "Model yalnızca il, net m² ve oda sayısını kullanır (banyo, bina yaşı ve kat sayısı kullanılmaz)."]
    return df, rep


if __name__ == "__main__":
    df, rep = prepare()
    C.CLEAN_CSV.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(C.CLEAN_CSV, index=False)
    C.DATA_REPORT.write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Ham: {rep['raw_rows']}  →  Temiz: {rep['clean_rows']}")
    for s in rep["steps"]:
        print(f"  {s['step']:<55} -{s['removed']:>5}  kalan {s['remaining']}")
    print("Desteklenen il:", len(rep["supported_cities"]), "| desteklenmeyen:", len(rep["unsupported_cities"]))
    print("Desteklenmeyen:", rep["unsupported_cities"])
