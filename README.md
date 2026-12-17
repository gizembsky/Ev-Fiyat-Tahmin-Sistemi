# EVA – Türkiye Akıllı Ev Değerleme Sistemi
EBLG463 – Yapay Zeka ve Makine Öğrenimi final projesi · Algoritma: **Linear Regression**

## Çalıştırma (Mac)
**Terminal 1 – API**
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python -m unittest discover -s tests -v      # 10 test
uvicorn app.main:app --port 8000
```
**Terminal 2 – Arayüz**
```bash
cd frontend
npm install
mkdir -p public
curl -L https://github.com/alpers/Turkey-Maps-GeoJSON/raw/master/tr-cities.json -o public/turkey.geojson
npm run dev          # http://localhost:5173
```
Model (`backend/artifacts/model.joblib`) hazır gelir. Yeniden eğitmek için: `python -m app.ml.data_prep && python -m app.ml.train`.

## Sayfalar
Harita · Ev Oluştur (3D + tahmin) · Karşılaştır · Veri Analizi · Model & Regresyon · Proje Hakkında

## Veri ve model
- Veri: `home_price.csv` (20.326 ham → 19.137 temiz kayıt, TL). Özgün kaynak ve toplanma tarihi dosyada yok; **sunumdan önce teyit edilmeli.**
- İlçe sütunu yok → tahmin il düzeyinde. 41 ilde tahmin yapılır; İstanbul (4 kayıt) ve Ankara (1 kayıt) dahil 12 ilde kayıt yetersizdir.
- Özellikler (yalnızca 3): **il** (One-Hot), **net m²**, **oda sayısı** (salon dahil). Banyo, bina yaşı ve kat sayısı kullanılmaz.
- Test (3.828 kayıt): R² 0,46 · MAE ≈ 986 bin TL · RMSE ≈ 1,63 Mn TL · 5-kat CV R² 0,42 ± 0,02.
- Denklem: Fiyat = −618.826 + 19.805·m² + 313.933·oda + il etkisi (referans il Adana).

## 3D ev
Bu projeye özel yazılmış izometrik tuval (canvas) çizicisidir (`frontend/src/house3d`). Sürükle = döndür, tekerlek = yakınlaştır, oda üzerine gel = alan bilgisi. Oda planı m² ve oda sayısına göre değişir. Çizim temsilidir (banyo sayısı yalnızca görsel).

## Sınırlılıklar
Konum yalnızca il; mahalle/kalite/manzara yok. Doğrusal model pahalı evleri düşük tahmin eder; negatif sonuç üretirse API sonuç göstermez (HTTP 409).

## Kaynaklar
scikit-learn, pandas, NumPy, joblib, FastAPI, React, Vite, d3-geo. Harita: alpers/Turkey-Maps-GeoJSON (Apache-2.0).
