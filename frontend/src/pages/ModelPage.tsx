import { useEffect, useMemo, useState } from 'react'
import { getRegression, predict, type Regression } from '../api'
import { HBars, Histogram, Scatter, mn, num } from '../components/charts'
import { useApp } from '../store'

const NAMES: Record<string, string> = { net_m2: 'Net alan (m²)', rooms: 'Oda sayısı' }
const signed = (v: number) => (v < 0 ? '− ' : '+ ') + num(Math.abs(v))
const r2s = (v: number) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2).replace('.', ',')

export default function ModelPage() {
  const { meta, perf, houseA } = useApp()
  const [reg, setReg] = useState<Regression | null>(null)
  const [line, setLine] = useState<[number, number][]>([])
  const [m2, setM2] = useState(houseA.net_m2)
  const [pt, setPt] = useState<{ price: number; per: number } | null>(null)
  const [ptErr, setPtErr] = useState<string | null>(null)
  useEffect(() => { getRegression().then(setReg).catch(() => setReg(null)) }, [])

  // Regresyon doğrusu: seçili ilde, diğer özellikler sabitken modelin m²'ye verdiği gerçek cevaplar (API'den)
  useEffect(() => {
    if (!meta) return
    const [lo, hi] = meta.ranges.net_m2, xs = Array.from({ length: 14 }, (_, i) => Math.round(lo + ((hi - lo) * i) / 13))
    let live = true
    Promise.allSettled(xs.map(x => predict({ ...houseA, net_m2: x }))).then(rs => {
      if (!live) return
      setLine(rs.flatMap((r, i) => (r.status === 'fulfilled' ? [[xs[i], r.value.price] as [number, number]] : [])))
    })
    return () => { live = false }
  }, [meta, houseA.city, houseA.rooms])
  useEffect(() => {
    let live = true; const t = setTimeout(() => {
      predict({ ...houseA, net_m2: m2 }).then(r => { if (live) { setPt({ price: r.price, per: r.price_per_m2 }); setPtErr(null) } })
        .catch(e => { if (live) { setPt(null); setPtErr((e as Error).message) } })
    }, 200)
    return () => { live = false; clearTimeout(t) }
  }, [m2, houseA.city, houseA.rooms])

  const sample = perf?.test_sample ?? []
  const seg = useMemo<[number, number, number][]>(() => sample.slice(0, 60).map(s => [s.actual, s.predicted, s.actual]), [sample])
  if (!perf || !meta) return <div className="notice">Model bilgileri yükleniyor…</div>
  const t = perf.test, cityName = meta.cities.find(c => c.id === houseA.city)?.name ?? houseA.city
  const cities = reg ? Object.entries(reg.city_coefficients).sort((a, b) => b[1] - a[1]) : []

  return (
    <div>
      <div className="page-head"><h2>Model performansı ve regresyon simülasyonu</h2><p>Tüm değerler eğitilmiş modelden ve ayrılmış test verisinden gelir; test verisi eğitim sırasında modele gösterilmemiştir.</p></div>
      <div className="kpis six">
        <div className="kpi"><small>TEST R²</small><strong>{r2s(t.r2)}</strong><span>değişkenliğin ~%{Math.round(t.r2 * 100)}'ini açıklar</span></div>
        <div className="kpi"><small>MAE</small><strong>{mn(t.mae)}</strong><span>ortalama mutlak hata</span></div>
        <div className="kpi"><small>RMSE</small><strong>{mn(t.rmse)}</strong><span>büyük hataları daha çok cezalandırır</span></div>
        <div className="kpi"><small>ÇAPRAZ DOĞRULAMA R²</small><strong>{r2s(perf.cross_validation.r2_mean)}</strong><span>{perf.cross_validation.folds} kat · ± {r2s(perf.cross_validation.r2_std)}</span></div>
        <div className="kpi"><small>EĞİTİM KAYDI</small><strong>{num(perf.train_rows)}</strong><span>%80</span></div>
        <div className="kpi"><small>TEST KAYDI</small><strong>{num(perf.test_rows)}</strong><span>%20 · eğitimde görülmedi</span></div>
      </div>

      <div className="grid2">
        <article className="card"><h3>Regresyon doğrusu — m² değişince model ne diyor?</h3>
          <p className="sub">Çizgi: {cityName} ilinde, diğer özellikler sabitken modelin API'den dönen tahminleri · noktalar: tüm illerden gerçek test kayıtları</p>
          <Scatter pts={sample.map(s => [s.net_m2, s.actual] as [number, number])} line={line} mark={pt ? [m2, pt.price] : null}
            xd={[0, 500]} yd={[0, 18e6]} xf={v => String(v)} yf={mn} xTitle="Net alan (m²)" yTitle="Fiyat" label="Regresyon doğrusu" />
          <label className="field"><span>Net alan<b>{m2} m²</b></span><input type="range" min={meta.ranges.net_m2[0]} max={meta.ranges.net_m2[1]} value={m2} onChange={e => setM2(Number(e.target.value))} /></label>
          {pt && <p className="insight"><b>{m2} m² → {num(pt.price)} TL</b> ({num(pt.per)} TL/m²). Sabit tutulanlar: {cityName}, {houseA.rooms - 1}+1.</p>}
          {ptErr && <p className="insight bad">{ptErr}</p>}
        </article>
        <article className="card"><h3>Gerçek ve tahmin edilen fiyat</h3>
          <p className="sub">600 gerçek test kaydı · dikey çizgiler: ilk 60 kaydın hata (residual) mesafesi</p>
          <Scatter pts={sample.map(s => [s.actual, s.predicted] as [number, number])} seg={seg} diag zero xd={[0, 18e6]} yd={[-2e6, 18e6]} xf={mn} yf={mn} xTitle="Gerçek fiyat" yTitle="Modelin tahmini" label="Gerçek ve tahmin" />
          <p className="insight"><b>Noktalar kesikli çizgiye ne kadar yakınsa tahmin o kadar iyi.</b> Pahalı evlerde model sistematik olarak düşük tahmin ediyor; test setinde {perf.negative_predictions_test} kayıt için negatif fiyat üretti.</p></article>
        <article className="card"><h3>Hata dağılımı</h3><p className="sub">Hata = gerçek − tahmin · {num(perf.test_rows)} test kaydı</p>
          <Histogram edges={perf.residual_hist.edges} counts={perf.residual_hist.counts} xf={mn} xTitle="Hata (TL)" yTitle="Kayıt sayısı" label="Hata dağılımı" color="#7aa2ff" />
          <p className="insight"><b>Hatalar sıfır etrafında toplanıyor</b> ama sağ kuyruk uzun: pahalı evler olduğundan düşük tahmin ediliyor.</p></article>
        <article className="card"><h3>Referans modelle karşılaştırma</h3><p className="sub">Referans: her eve eğitim verisinin ortalama fiyatını söyleyen model · test MAE</p>
          <HBars items={[{ label: 'Referans', value: perf.baseline_mean.mae }, { label: 'Regresyon', value: t.mae }]} label="MAE karşılaştırması" active="Regresyon" />
          <p className="insight"><b>Regresyon, ortalamayı tahmin etmeye göre MAE'yi %{Math.round((1 - t.mae / perf.baseline_mean.mae) * 100)} azaltıyor</b> (R²: {r2s(perf.baseline_mean.r2)} → {r2s(t.r2)}). Eğitim R² = {r2s(perf.train.r2)}, test R² = {r2s(t.r2)}: aşırı öğrenme yok.</p></article>
      </div>

      {reg && <div className="grid2">
        <article className="card"><h3>Regresyon denklemi</h3>
          <p className="sub">Doğrusal Regresyon her özelliğe bir katsayı öğrenir ve hepsini toplar</p>
          <div className="equation">Fiyat = {num(reg.intercept)}{Object.entries(reg.coefficients).map(([k, v]) => <span key={k}> {signed(v)}·<i>{NAMES[k]}</i></span>)} + <i>il etkisi</i></div>
          <table><thead><tr><th>Özellik</th><th>Katsayı</th><th>Anlamı</th></tr></thead><tbody>
            {Object.entries(reg.coefficients).map(([k, v]) => <tr key={k}><td>{NAMES[k]}</td><td className={v < 0 ? 'neg' : ''}>{signed(v)} TL</td><td>1 birim artınca fiyat {v < 0 ? 'azalır' : 'artar'}</td></tr>)}</tbody></table>
          <p className="mini">Sabit terim (b₀) negatif çıkabilir: tek başına bir anlamı yoktur, yalnızca doğrunun başlangıç noktasıdır. Oda katsayısı, aynı metrekarede oda sayısı bir artınca modelin eklediği tutardır; oda ve alan birlikte arttığı için neden-sonuç olarak okunmamalıdır.</p></article>
        <article className="card"><h3>İl, modele nasıl giriyor?</h3>
          <p className="sub">One-Hot Encoding: her il 0/1 sütunu olur; seçili ilin sütunu 1, diğerleri 0'dır. Referans il: {reg.reference_city}</p>
          <p className="muted small">İl etkisi, referans ile fark olarak öğrenilir. En yüksek ve en düşük 5 il:</p>
          <table><tbody>{[...cities.slice(0, 5), ...cities.slice(-5)].map(([n, v]) => <tr key={n}><td>{n}</td><td className={v < 0 ? 'neg' : ''}>{signed(v)} TL</td></tr>)}</tbody></table>
          <p className="insight"><b>Deney:</b> hedef fiyatın logaritması alınınca R² = {r2s(perf.experiment_log_target.r2)}, MAE = {mn(perf.experiment_log_target.mae)} çıkıyor. MAE daha iyi, R² biraz düşük: iki yaklaşım benzer sonuç veriyor. Sistemde yorumlaması kolay olduğu için ham fiyat modeli kullanıldı.</p></article>
      </div>}
    </div>
  )
}
