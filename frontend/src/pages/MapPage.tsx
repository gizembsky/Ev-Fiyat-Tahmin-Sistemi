import TurkeyMap from '../components/TurkeyMap'
import { go, useApp } from '../store'
import { fmtInt, fmtMn } from '../utils'

export default function MapPage() {
  const { meta, houseA, setHouseA } = useApp()
  if (!meta) return null
  const city = meta.cities.find(c => c.id === houseA.city) ?? null
  return (
    <div className="two-col">
      <section className="card">
        <h2>İl seçin</h2>
        <p className="hint">Renk, ilin veri setindeki <b>medyan konut fiyatını</b> gösterir. Turuncu illerde yeterli kayıt olmadığından tahmin yapılmaz.</p>
        <TurkeyMap cities={meta.cities} unsupported={meta.unsupported} selectedId={houseA.city} onSelect={id => setHouseA({ ...houseA, city: id })} />
      </section>
      <aside className="card side">
        {city && <>
          <small className="eyebrow">SEÇİLİ İL</small>
          <h2>{city.name}</h2>
          <div className="stat-grid">
            <div><b>{fmtInt(city.rows)}</b><span>kayıt</span></div>
            <div><b>{fmtMn(city.median_price)}</b><span>medyan fiyat</span></div>
            <div><b>{fmtMn(city.mean_price)}</b><span>ortalama</span></div>
          </div>
          {city.rows < 100 && <p className="warnbox">Bu ilde yalnızca {city.rows} kayıt var; tahminin güvenilirliği düşüktür.</p>}
          <button className="primary" onClick={() => go('ev')}>Bu ilde evimi oluştur →</button>
        </>}
        <ul className="notes">{meta.notes.map(n => <li key={n}>{n}</li>)}
          <li>İstanbul ve Ankara dahil {Object.keys(meta.unsupported).length} ilde kayıt yetersiz olduğundan tahmin yapılmaz; harita kapsamı ile modelin tahmin kapsamı aynı şey değildir.</li></ul>
      </aside>
    </div>
  )
}
