import { useEffect, useState } from 'react'
import { getAnalysis, type Analysis } from '../api'
import { HBars, Histogram, Quartiles, Scatter, mn, num } from '../components/charts'
import { useApp } from '../store'

export default function AnalysisPage() {
  const { meta } = useApp()
  const [a, setA] = useState<Analysis | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { getAnalysis().then(setA).catch(e => setErr((e as Error).message)) }, [])
  if (err) return <div className="notice error">{err}</div>
  if (!a || !meta) return <div className="notice">Veri analizi yükleniyor…</div>

  const peak = a.price_hist.counts.indexOf(Math.max(...a.price_hist.counts))
  const room = (v: number) => a.by_rooms.find(r => r.value === v)
  const rooms = a.by_rooms.filter(r => Number.isInteger(r.value) && r.value <= 8)
  const top = a.top_cities
  return (
    <div>
      <div className="page-head"><h2>Veri analizi</h2><p>Aşağıdaki tüm grafikler, temizlenmiş {num(a.rows)} gerçek kayıttan hesaplanır. Sabit ya da örnek değer yoktur.</p></div>
      <div className="kpis">
        <div className="kpi"><small>TEMİZ KAYIT</small><strong>{num(a.rows)}</strong><span>ham veriden temizlik sonrası</span></div>
        <div className="kpi"><small>İL SAYISI</small><strong>{top.length}</strong><span>tahmin yapılabilen il</span></div>
        <div className="kpi"><small>m²–FİYAT KORELASYONU</small><strong>{a.corr_area_price.toFixed(2).replace('.', ',')}</strong><span>Pearson r (orta-güçlü ilişki)</span></div>
        <div className="kpi"><small>EN PAHALI İL (MEDYAN)</small><strong>{mn(top[0].median)}</strong><span>{top[0].name}</span></div>
      </div>
      <div className="grid2">
        <article className="card"><h3>Fiyat dağılımı</h3><p className="sub">Her sütun 500 bin TL aralığı</p>
          <Histogram edges={a.price_hist.edges} counts={a.price_hist.counts} xf={v => (v / 1e6).toString()} xTitle="Fiyat (milyon TL)" yTitle="Kayıt sayısı" label="Fiyat dağılımı" />
          <p className="insight"><b>Sağa çarpık dağılım:</b> en kalabalık aralık {mn(a.price_hist.edges[peak])}–{mn(a.price_hist.edges[peak + 1])}; pahalı evler uzun bir kuyruk oluşturur.</p></article>
        <article className="card"><h3>Net alan ve fiyat</h3><p className="sub">900 kayıtlık rastgele örnek</p>
          <Scatter pts={a.area_price} xd={[0, 500]} yd={[0, 18e6]} xf={v => String(v)} yf={mn} xTitle="Net alan (m²)" yTitle="Fiyat" label="Net alan fiyat" />
          <p className="insight"><b>Alan arttıkça fiyat artıyor</b> (r = {a.corr_area_price.toFixed(2).replace('.', ',')}); ama aynı metrekarede fiyatlar çok farklı — il ve diğer etkenler fark yaratıyor.</p></article>
        <article className="card"><h3>Oda sayısına göre fiyat</h3><p className="sub">Kutu: Q1–Q3 aralığı · çizgi: medyan</p>
          <Quartiles items={rooms.map(r => ({ x: r.value, q1: r.q1, median: r.median, q3: r.q3, n: r.n }))} xTitle="Oda sayısı (salon dahil)" label="Oda sayısına göre fiyat" />
          <p className="insight"><b>Oda arttıkça medyan fiyat artıyor:</b> 3 odada {mn(room(3)?.median ?? 0)}, 5 odada {mn(room(5)?.median ?? 0)}. Kutuların genişliği, aynı oda sayısında fiyat farkının büyük olduğunu gösterir.</p></article>
        <article className="card"><h3>İllere göre medyan fiyat</h3><p className="sub">En yüksek 12 il</p>
          <HBars items={top.slice(0, 12).map(c => ({ label: c.name, value: c.median, sub: `${num(c.rows)} kayıt` }))} label="İllere göre medyan fiyat" />
          <p className="insight"><b>Konum fiyatı belirgin biçimde etkiliyor.</b> En pahalı ile en ucuz il arasında medyan fiyat {(top[0].median / top[top.length - 1].median).toFixed(1).replace('.', ',')} kat fark ediyor.</p></article>
      </div>
      <p className="muted">{a.sample_note}</p>
    </div>
  )
}
