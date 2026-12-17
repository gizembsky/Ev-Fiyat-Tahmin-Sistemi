# EVA PROJESİ – DEVİR BELGESİ (yeni sohbete/hesaba taşımak için)

## 1. Proje
- **EVA – Türkiye Akıllı Ev Değerleme Sistemi** (EBLG463 Yapay Zeka ve Makine Öğrenimi, final bonus projesi).
- Grup 8 (Noether), 2 kişilik grup, **sunum: 23 Aralık 2026**.
- Algoritma: **Linear Regression**. Veri: `home_price.csv` (Türkiye konut ilanı, TL).
- Hedef: harita → il seç → 3D ev oluştur → gerçek modelle fiyat tahmini → karşılaştırma, veri analizi, model/regresyon sayfaları.
- Kullanıcı Mac kullanıyor (Python 3.14, Node v26, VS Code). Proje klasörü: `Desktop/EVA 2/` içinde yan yana `backend/` ve `frontend/`; sanal ortam `EVA 2/.venv`.

## 2. Durum (aşamalar)
| Aşama | Durum |
|---|---|
| 1 İskelet | ✅ |
| 2 Veri hazırlama (`python -m app.ml.data_prep`) | ✅ 20.326 ham → 18.522 temiz kayıt |
| 3 Model (`python -m app.ml.train`) | ✅ Pipeline + ColumnTransformer, joblib |
| 4 FastAPI | ✅ Kullanıcının makinesinde 9 test geçti (API testi dahil). Sonradan `/api/analysis` eklendi (10 test): **kullanıcı makinesinde henüz doğrulanmadı** |
| 5–7 Arayüz (harita, 3D ev, entegrasyon) | ✅ yazıldı; burada gerçek modelle tarayıcıda test edildi. Harita ilk sürümde kullanıcıda çalıştı. **Son sürüm (EVA-final.zip) kullanıcı makinesinde henüz denenmedi** |
| 8 Uçtan uca test / prova | ⏳ kullanıcının kurulum çıktısı ve ekran görüntüsü bekleniyor |

## 3. Model sonuçları (test seti 3.705 kayıt)
R² 0,484 · MAE ≈ 915 bin TL · RMSE ≈ 1,55 Mn TL · 5-kat CV R² 0,493 ± 0,024 · eğitim R² 0,497 (aşırı öğrenme yok).
Referans (ortalama) model R² ≈ 0. Log-hedef deneyi: R² 0,44, MAE ≈ 812 bin TL (yalnızca raporlanır, dağıtımda ham fiyat modeli).
Katsayılar: m² +17.259 · oda +143.960 · banyo +852.847 · bina yaşı −31.506 · kat −64.303 · kesişim −264.215 · il etkisi (One-Hot, referans il Adana).
Özellikler: il, net m², oda (salon dahil), banyo, bina yaşı (aralık orta noktası), bina kat sayısı.

## 4. Önemli kararlar ve bulgular
- **İlçe sütunu veri setinde yok** → ilçe seçimi/tahmini desteklenmez, uydurulmadı.
- **İstanbul (4 kayıt) ve Ankara (1 kayıt) dahil 12 ilde < 30 kayıt** → tahmin yapılmaz (API 422). 41 il destekli. Haritada: 81 il · 41 tahmin destekli · 12 yetersiz veri · 28 veri yok.
- "Oda sayısı" **salon dahil toplam oda** (4 → 3+1; medyan 135 m²). Arayüzde "3+1" gösterilir.
- Ham veride aykırı değerler (7,5 milyar TL fiyat, 110.000 m²) var. Temizlenmeden model R² ≈ −0,12. Temizlik: 20–500 m², oda 1–8, fiyat %1–%99, tekrarlar, eksikler.
- **3D ev Three.js ile DEĞİL, kendi izometrik canvas çizicisiyle** yapıldı (`frontend/src/house3d/`), çünkü geliştirme ortamında internet/Three.js yoktu ve test edilemezdi. İstenirse Three.js'e geçilebilir (kullanıcının makinesinde npm çalışıyor).
- Tahmin animasyonu API cevabına bağlı; yalnızca görsel olarak en az 0,9 sn gösterilir (`BuildPage.tsx` → `MIN_SCAN_MS`). Fiyat her zaman gerçek API'den gelir.
- Model negatif fiyat üretirse API sonuç göstermez (HTTP 409).
- Veri setinin **özgün kaynağı ve toplanma tarihi bilinmiyor** (arkadaşından teyit edilmeli; README ve "Proje Hakkında" sayfasında belirtildi).
- Harita verisi: alpers/Turkey-Maps-GeoJSON (`tr-cities.json`, Apache-2.0); `frontend/public/turkey.geojson` olarak indirilir (zip'te YOK).

## 5. Dosya yapısı
```
EVA/
  README.md  HANDOFF.md
  backend/
    requirements.txt            (sabit sürüm YOK: Python 3.14'te pydantic-core derlenemiyordu)
    app/main.py  api/routes.py  schemas/house.py  services/predictor.py  utils/text.py
    app/ml/config.py data_prep.py train.py
    data/raw/home_price.csv city_names.json   data/processed/clean.csv
    artifacts/model.joblib metrics.json data_report.json
    tests/test_predictor.py test_api.py
  frontend/ (Vite + React + TS, harici grafik/3D kütüphanesi yok; yalnızca d3-geo)
    src/App.tsx store.tsx api.ts utils.ts styles.css
    src/pages/ MapPage BuildPage ComparePage AnalysisPage ModelPage AboutPage
    src/components/ TurkeyMap House3D HouseControls charts
    src/house3d/ layout.ts scene.ts
```
API: `GET /api/health /meta /performance /regression /analysis` · `POST /api/predict /compare`.

## 6. Çalıştırma (Mac, komutları TEK TEK yapıştır)
```
cd ~/Desktop/"EVA 2"/backend
source ../.venv/bin/activate
python -m unittest discover -s tests -v      # sonunda OK, "skipped" olmamalı
uvicorn app.main:app --port 8000
```
İkinci terminal:
```
cd ~/Desktop/"EVA 2"/frontend
npm install
mkdir -p public
curl -L https://github.com/alpers/Turkey-Maps-GeoJSON/raw/master/tr-cities.json -o public/turkey.geojson
npm run dev        # http://localhost:5173
```
Karşılaşılan tuzaklar: Mac'te `python` yok, `python3` var · komutlar birbirine yapışınca (`devcd`) hata verir · `vite: command not found` = `npm install` yapılmamış · API kodu güncellenince uvicorn yeniden başlatılmalı.

## 7. Kalan işler
1. Kullanıcı EVA-final.zip'i kurup test çıktısı (`OK`) ve ekran görüntülerini paylaşacak; çıkan hataları düzeltmek.
2. Gerçek harita ile tüm sayfaları gezmek, mobil/dar ekran kontrolü.
3. İstenirse 3D evi Three.js'e taşımak (opsiyonel).
4. Sunum akışı/provası: hangi sayfa hangi slayta, hocanın olası soruları (R² neden 0,48, İstanbul neden yok, banyo katsayısı neden büyük, aşırı öğrenme yok mu).
5. Veri kaynağını arkadaşından öğrenip README'ye yazmak.
6. Kullanıcıya sorulan anlama soruları cevaplanmadı: (a) bina yaşı 5→15 olunca fiyat ne olur (−31.506 × 10 ≈ −315 bin TL), (b) "Referans modelle karşılaştırma" grafiği ne anlatıyor.

## 8. Önceki, alternatif arayüz (isteğe bağlı)
Arkadaşından gelen `housing-price-prediction-system-main.zip` içinde eski, tek sayfalık statik arayüz (`arayuz/dist`) ve notebook vardı. Üzerine "Veri analizi" bölümü eklendi (`housing-price-prediction-system-guncel.zip`). Eski modelin R²'si −0,12'ydi (ham veri). Yeni EVA projesi bunun yerine geçer.

## 9. Yeni sohbete yapıştırılacak başlangıç mesajı
"EVA ev fiyatı tahmin projesine devam ediyoruz (EBLG463 final, sunum 23 Aralık 2026). Ekteki EVA-final.zip projedir, HANDOFF.md devir belgesidir. Önce HANDOFF.md'yi oku. Aşama 8'deyiz: son sürümü Mac'imde kurup test edeceğim; çıkan hataları birlikte düzeltelim ve sunum akışını hazırlayalım. Konuşma tarzım: adım adım, kısa, komutları tek tek ver; anladığımı varsaymadan kontrol sorusu sor."


## GÜNCELLEME (10 Aralık 2026)
- Model sadeleştirildi: yalnızca **il + net m² + oda sayısı** (hoca başlığı: "m², oda sayısı ve konuma göre"). Banyo, bina yaşı, kat sayısı kaldırıldı.
- Tekrar kontrolü artık ham satırın tüm sütunlarına göre: 20.326 → 19.137 temiz kayıt.
- Test R² 0,46 · MAE ≈ 986 bin TL · RMSE ≈ 1,63 Mn · CV R² 0,42 ± 0,02 · eğitim R² 0,43. Katsayılar: m² +19.805 · oda +313.933 · kesişim −618.826.
- Ev Oluştur: oda seçimi düğmelerle; sonuç sol sütunda evin altında + sağ panelde özet; sonuç gelince sayfa sonuca kayar.
- Sonuç ekranı: olası aralık (± test MAE), sade cümle, il medyanı kıyası, "fiyat nasıl oluştu" şelale grafiği.
- requirements.txt sabit sürümleri kaldırıldı (Python 3.14 için).
- Kullanıcı Mac'te: proje ~/Desktop/EVA, sanal ortam ~/Desktop/EVA/.venv.
