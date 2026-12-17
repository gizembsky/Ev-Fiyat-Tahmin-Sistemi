import { useApp } from '../store'
import { mn, num } from '../components/charts'

export default function AboutPage() {
  const { perf, meta } = useApp()
  return (
    <div className="about">
      <div className="page-head"><h2>Proje hakkında</h2><p>EBLG463 – Yapay Zeka ve Makine Öğrenimi · Final projesi · Grup 8</p></div>
      <div className="grid2">
        <article className="card"><h3>1 · Problem tanımı</h3><p>Bir evin <b>konumu (il), net metrekaresi ve oda sayısından</b> tahmini piyasa değerini hesaplamak. Hedef değişken sayısal (TL) olduğu için bu bir <b>regresyon</b> problemidir.</p></article>
        <article className="card"><h3>2 · Veri seti</h3><p>Kaynak: ekibin sağladığı <code>home_price.csv</code> (Türkiye konut ilanları, fiyatlar TL). {perf && <>Ham {num(perf.raw_rows)} kayıt, temizlik sonrası {num(perf.clean_rows)} kayıt, {meta?.cities.length} il.</>} Verinin özgün kaynağı ve toplanma tarihi dosyada yer almamaktadır. <b>İlçe bilgisi yoktur</b>, bu yüzden tahmin il düzeyindedir.</p></article>
        <article className="card"><h3>3 · Neden Doğrusal Regresyon?</h3><p>Ders kapsamında istenen algoritmadır; ayrıca sonuç <b>yorumlanabilir</b>dir: her özelliğin fiyata katkısı bir katsayı olarak görülebilir ve tahmin, bu katkıların toplamıdır (Model sayfası). Hızlı eğitilir ve küçük veriyle de çalışır.</p></article>
        <article className="card"><h3>4 · Model ve değerlendirme</h3><p>scikit-learn <code>Pipeline</code> + <code>ColumnTransformer</code>: sayısal özellikler olduğu gibi, il <code>OneHotEncoder</code> ile kodlanır. Veri %80 eğitim / %20 test olarak, ön işlemeden <b>önce</b> ayrılır (veri sızıntısı yok). Ölçütler: MAE, MSE, RMSE, R², 5 katlı çapraz doğrulama ve ortalamayı tahmin eden referans model.</p></article>
      </div>
      {perf && <article className="card"><h3>5 · Veri ön işleme adımları</h3>
        <table><thead><tr><th>Adım</th><th>Elenen kayıt</th><th>Kalan</th></tr></thead><tbody>
          <tr><td>Ham veri</td><td>–</td><td>{num(perf.raw_rows)}</td></tr>
          {perf.cleaning_steps.map(s => <tr key={s.step}><td>{s.step}</td><td>{num(s.removed)}</td><td>{num(s.remaining)}</td></tr>)}</tbody></table>
        <p className="mini">Aykırı değerler (ör. 7,5 milyar TL fiyat, 110.000 m² alan) çıkarılmadan model R² ≈ −0,12 verir; yani ortalamadan bile kötüdür. Tekrar kontrolü ham satırın tüm sütunlarına göre yapılır.</p></article>}
      <div className="grid2">
        <article className="card"><h3>6 · Sonuçların yorumu</h3>{perf && <p>Test R² = {perf.test.r2.toFixed(2).replace('.', ',')}, MAE ≈ {mn(perf.test.mae)}. Model, ortalamayı tahmin etmeye göre belirgin iyidir ama fiyat değişkenliğinin yarısından fazlasını açıklayamaz. Eğitim ve test başarısı yakın olduğu için sorun aşırı öğrenme değil, <b>modelde olmayan bilgidir</b>.</p>}</article>
        <article className="card"><h3>7 · Sınırlılıklar</h3><ul><li>Model yalnızca üç bilgi kullanır: il, net m², oda sayısı. Konum il düzeyinde; mahalle, bina yaşı, manzara, iç kalite yok.</li><li>İstanbul (4 kayıt) ve Ankara (1 kayıt) için tahmin yapılamaz.</li><li>Doğrusal model, pahalı evlerde sistematik olarak düşük tahmin eder ve nadiren negatif sonuç üretir (bu durumda sonuç gösterilmez).</li><li>Tahmin kesin satış fiyatı değildir; geçmiş ilan verisinden öğrenilmiş istatistiksel bir tahmindir.</li></ul></article>
        <article className="card"><h3>8 · İyileştirme önerileri</h3><ul><li>İlçe/mahalle ve zaman bilgisi içeren daha zengin veri.</li><li>Fiyatın logaritması veya ağaç tabanlı modeller (Random Forest, Gradient Boosting) ile doğrusal olmayan ilişkiler.</li><li>Veri setinde bulunan banyo sayısı, bina yaşı ve kat sayısı modele eklenebilir (denemede R² yaklaşık 0,48'e çıktı); proje tanımına sadık kalmak için kullanılmadı.</li></ul></article>
        <article className="card"><h3>9 · Teknolojiler</h3><p>Python, pandas, NumPy, scikit-learn, joblib, FastAPI · React, TypeScript, Vite, d3-geo (harita) · 3D ev: bu proje için yazılmış izometrik tuval (canvas) çizicisi. Harita verisi: alpers/Turkey-Maps-GeoJSON (Apache-2.0).</p></article>
      </div>
    </div>
  )
}
