"""Aşama 3 — Linear Regression eğitimi. Çalıştır: python -m app.ml.train"""
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.dummy import DummyRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import KFold, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

from app.ml import config as C

SEED = 42


def build_pipeline() -> Pipeline:
    pre = ColumnTransformer([
        ("num", "passthrough", C.NUMERIC),
        ("city", OneHotEncoder(drop="first", handle_unknown="error"), C.CATEGORICAL),
    ])
    return Pipeline([("prep", pre), ("reg", LinearRegression())])


def scores(y, p) -> dict:
    mse = mean_squared_error(y, p)
    return {"mae": float(mean_absolute_error(y, p)), "mse": float(mse),
            "rmse": float(np.sqrt(mse)), "r2": float(r2_score(y, p))}


def main():
    df = pd.read_csv(C.CLEAN_CSV)
    X, y = df[C.NUMERIC + C.CATEGORICAL], df[C.TARGET]
    # Bölme ön işlemeden ÖNCE yapılır; OneHotEncoder yalnızca eğitim kısmında öğrenir (sızıntı yok).
    Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=SEED)

    model = build_pipeline().fit(Xtr, ytr)
    ptr, pte = model.predict(Xtr), model.predict(Xte)

    cv = cross_validate(build_pipeline(), Xtr, ytr, cv=KFold(5, shuffle=True, random_state=SEED),
                        scoring=("r2", "neg_mean_absolute_error"))
    # Referans (baseline) modeller
    base_mean = DummyRegressor(strategy="mean").fit(Xtr, ytr)
    base_med = DummyRegressor(strategy="median").fit(Xtr, ytr)
    # Deney: log-fiyat hedefi (dağıtıma alınmaz; yalnızca raporlanır)
    logm = TransformedTargetRegressor(regressor=build_pipeline(), func=np.log, inverse_func=np.exp).fit(Xtr, ytr)

    names = model.named_steps["prep"].get_feature_names_out()
    coefs = dict(zip(names, model.named_steps["reg"].coef_.tolist()))
    num_coef = {k.replace("num__", ""): v for k, v in coefs.items() if k.startswith("num__")}
    city_coef = {k.replace("city__city_", ""): v for k, v in coefs.items() if k.startswith("city__")}

    res = (yte.values - pte)
    hist, edges = np.histogram(np.clip(res, -8e6, 8e6), bins=36)
    sample = Xte.assign(actual=yte, predicted=pte).sample(600, random_state=SEED)
    metrics = {
        "algorithm": "Linear Regression (OLS)", "random_state": SEED, "test_size": 0.2,
        "train_rows": int(len(Xtr)), "test_rows": int(len(Xte)), "n_features": int(len(names)),
        "test": scores(yte, pte), "train": scores(ytr, ptr),
        "cross_validation": {"folds": 5, "r2_mean": float(cv["test_r2"].mean()), "r2_std": float(cv["test_r2"].std()),
                             "mae_mean": float(-cv["test_neg_mean_absolute_error"].mean())},
        "baseline_mean": scores(yte, base_mean.predict(Xte)), "baseline_median": scores(yte, base_med.predict(Xte)),
        "experiment_log_target": scores(yte, logm.predict(Xte)),
        "intercept": float(model.named_steps["reg"].intercept_),
        "coefficients": num_coef, "city_coefficients": city_coef,
        "reference_city": sorted(df.city.unique())[0],
        "city_mean_price": df.groupby("city").price.agg(["mean", "median", "count"]).round(0).to_dict("index"),
        "residual_hist": {"counts": hist.tolist(), "edges": [round(float(e)) for e in edges]},
        "test_sample": [{"actual": round(float(r.actual)), "predicted": round(float(r.predicted)), "net_m2": float(r.net_m2)}
                        for r in sample.itertuples()],
        "negative_predictions_test": int((pte <= 0).sum()),
    }
    joblib.dump(model, C.MODEL_PATH)
    C.METRICS_PATH.write_text(json.dumps(metrics, ensure_ascii=False, indent=1), encoding="utf-8")

    t, b = metrics["test"], metrics["baseline_mean"]
    print(f"Eğitim {metrics['train_rows']} | Test {metrics['test_rows']} | Özellik {metrics['n_features']}")
    print(f"TEST   R²={t['r2']:.3f}  MAE={t['mae']:,.0f}  RMSE={t['rmse']:,.0f}")
    print(f"TRAIN  R²={metrics['train']['r2']:.3f}  MAE={metrics['train']['mae']:,.0f}")
    print(f"5-kat CV R²={metrics['cross_validation']['r2_mean']:.3f} ± {metrics['cross_validation']['r2_std']:.3f}")
    print(f"Baseline(ortalama) R²={b['r2']:.3f}  MAE={b['mae']:,.0f}")
    print(f"Deney log-hedef R²={metrics['experiment_log_target']['r2']:.3f}  MAE={metrics['experiment_log_target']['mae']:,.0f}")
    print("Sayısal katsayılar:", {k: round(v) for k, v in num_coef.items()}, "| kesişim:", round(metrics["intercept"]))
    print("Test'te negatif tahmin:", metrics["negative_predictions_test"], "/", len(yte))


if __name__ == "__main__":
    main()
