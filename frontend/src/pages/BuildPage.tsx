import { useEffect, useRef, useState } from 'react'
import { getRegression, predict, type Prediction, type Regression } from '../api'
import HouseControls from '../components/HouseControls'
import House3D from '../components/House3D'
import { roomLabel } from '../house3d/layout'
import { go, useApp } from '../store'
import { fmtInt, fmtMilyon, fmtTL, locative } from '../utils'

const MIN_SCAN_MS = 900   // yalnızca görsel: tarama animasyonu API çok hızlı dönse bile fark edilsin. Fiyat her zaman API'den gelir.

function CountUp({ value }: { value: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    const t0 = performance.now(); let raf = 0
    const f = (t: number) => { const p = Math.min(1, (t - t0) / 1100); setV(Math.round(value * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(f) }
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf)
  }, [value])
  return <>{fmtTL(v)}</>
}

/** Fiyatın adım adım oluşumu (şelale grafiği). Her adım, regresyon denklemindeki bir terimdir. */
function Waterfall({ res }: { res: Prediction }) {
  const b = res.breakdown, i = res.input
  const steps = [
    { icon: '📐', title: `Alan: ${i.net_m2} m²`, how: `${i.net_m2} m² × ${fmtInt(b.net_m2 / i.net_m2)} TL`, v: b.net_m2 },
    { icon: '🚪', title: `Oda: ${roomLabel(i.rooms)}`, how: `${i.rooms} oda × ${fmtInt(b.rooms / i.rooms)} TL`, v: b.rooms },
    { icon: '📍', title: `Konum: ${res.city}`, how: b.city_effect === 0 ? 'referans il (etkisi 0)' : `${res.city} ilinin fiyat etkisi`, v: b.city_effect },
    { icon: '⚙️', title: 'Modelin sabit terimi', how: 'denklemin başlangıç değeri (b₀)', v: b.intercept },
  ]
  let run = 0
  const rows = steps.map(s => { const from = run; run += s.v; return { ...s, from, to: run } })
  const lo = Math.min(0, ...rows.map(r => Math.min(r.from, r.to))), hi = Math.max(res.price, ...rows.map(r => Math.max(r.from, r.to)))
  const pct = (x: number) => ((x - lo) / (hi - lo)) * 100
  return (
    <div className="wf">
      {rows.map(r => (
        <div className="wf-row" key={r.title}>
          <div className="wf-label"><span className="wf-icon">{r.icon}</span><div><b>{r.title}</b><small>{r.how}</small></div></div>
          <div className="wf-track"><div className={`wf-bar ${r.v < 0 ? 'neg' : 'pos'}`} style={{ left: `${pct(Math.min(r.from, r.to))}%`, width: `${Math.max(0.6, Math.abs(pct(r.to) - pct(r.from)))}%` }} /></div>
          <div className={`wf-val ${r.v < 0 ? 'neg' : 'pos'}`}>{r.v < 0 ? '−' : '+'}{fmtInt(Math.abs(r.v))} TL</div>
        </div>
      ))}
      <div className="wf-row total">
        <div className="wf-label"><span className="wf-icon">🏠</span><div><b>Tahmini değer</b><small>yukarıdakilerin toplamı</small></div></div>
        <div className="wf-track"><div className="wf-bar sum" style={{ left: `${pct(0)}%`, width: `${pct(res.price) - pct(0)}%` }} /></div>
        <div className="wf-val">{fmtTL(res.price)}</div>
      </div>
    </div>
  )
}

export default function BuildPage() {
  const { meta, houseA: h, setHouseA, perf, setHouseB } = useApp()
  const [phase, setPhase] = useState<'idle' | 'running' | 'done' | 'error'>('idle')
  const [got, setGot] = useState(false)
  const [res, setRes] = useState<Prediction | null>(null)
  const [snap, setSnap] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const resultRef = useRef<HTMLElement>(null)
  const [reg, setReg] = useState<Regression | null>(null)
  useEffect(() => { getRegression().then(setReg).catch(() => setReg(null)) }, [])
  const alive = useRef(true); useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  // Sonuç gelince ekranı sonuca kaydır: rakamlar her zaman görünür olsun.
  useEffect(() => { if (phase === 'done') resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [phase])
  if (!meta) return null

  const run = async () => {
    setPhase('running'); setGot(false); setErr(null); const t0 = performance.now()
    try {
      const r = await predict(h)
      if (!alive.current) return
      setGot(true)
      await new Promise(ok => setTimeout(ok, Math.max(0, MIN_SCAN_MS - (performance.now() - t0))))
      if (!alive.current) return
      setRes(r); setSnap(JSON.stringify(h)); setPhase('done')
    } catch (e) { if (alive.current) { setErr((e as Error).message); setPhase('error') } }
  }
  const stale = phase === 'done' && snap !== JSON.stringify(h)
  const city = meta.cities.find(c => c.id === h.city)
  const steps = [
    { t: 'Ev özellikleri modele gönderildi', done: phase !== 'idle' },
    { t: 'Doğrusal regresyon modeli çalışıyor', done: got },
    { t: 'Sonuç hazırlanıyor', done: phase === 'done' },
  ]
  const mae = perf?.test.mae ?? 0
  const ratio = res ? res.price / res.city_median_price : 1
  const diffPct = Math.round(Math.abs(ratio - 1) * 100)
  // Öneriler: modelin katsayılarından hesaplanır (doğrusal model olduğu için değişim tam olarak katsayı kadardır).
  const tips: { icon: string; title: string; v: number; note: string }[] = []
  if (res) {
    const perM2 = res.breakdown.net_m2 / res.input.net_m2, perRoom = res.input.rooms ? res.breakdown.rooms / res.input.rooms : 0
    tips.push({ icon: '📐', title: '10 m² daha büyük olsaydı', v: perM2 * 10, note: `her 1 m² ≈ ${fmtInt(perM2)} TL` })
    if (res.input.rooms < meta.ranges.rooms[1]) tips.push({ icon: '🚪', title: `${roomLabel(res.input.rooms + 1)} olsaydı`, v: perRoom, note: 'aynı metrekarede bir oda fazla' })
    if (reg) {
      const all = { ...reg.city_coefficients, [reg.reference_city]: 0 }
      const [best, eff] = Object.entries(all).sort((a, b) => b[1] - a[1])[0]
      if (best !== res.city) tips.push({ icon: '📍', title: `Aynı ev ${locative(best)} olsaydı`, v: eff - res.breakdown.city_effect, note: `≈ ${fmtMilyon(res.price + eff - res.breakdown.city_effect)} · en yüksek il etkisi` })
    }
  }

  return (
    <div className="build">
      <div className="build-main">
      <section className="card stage">
        <div className="stage-head"><div><small className="eyebrow">{city?.name ?? h.city}</small><h2>{roomLabel(h.rooms)} · {h.net_m2} m² daire</h2></div>
          <span className="chip">Çizim temsilidir</span></div>
        <House3D area={h.net_m2} rooms={h.rooms} scanning={phase === 'running'} height={480} />
      </section>

      {phase === 'done' && res && (
        <section ref={resultRef} className={`card result-card ${stale ? 'stale' : ''}`}>
          {stale && <div className="notice">Ev özellikleri değişti; bu sonuç önceki seçimler içindir. Yeniden hesaplayın.</div>}

          <div className="hero">
            <div className="hero-main">
              <small className="eyebrow">TAHMİNİ PİYASA DEĞERİ</small>
              <div className="price"><CountUp value={res.price} /></div>
              {mae > 0 && <div className="range-line"><span>Olası aralık</span>
                <b>{fmtMilyon(Math.max(0, res.price - mae))} – {fmtMilyon(res.price + mae)}</b></div>}
              <p className="plain">
                {locative(res.city)} tipik bir ev <b>{fmtMilyon(res.city_median_price)}</b>.
                {' '}Bu ev ondan {diffPct < 3 ? <b>hemen hemen aynı fiyatta</b> : <><b>%{diffPct} {ratio > 1 ? 'daha pahalı' : 'daha ucuz'}</b></>}.
              </p>
            </div>
          </div>

          <h3 className="tips-title">Ne değişirse fiyat nasıl değişir?</h3>
          <div className="tips">
            {tips.map(t => <div key={t.title} className="tip"><span className="tip-icon">{t.icon}</span><div><small>{t.title}</small><b className={t.v < 0 ? 'neg' : 'pos'}>{t.v < 0 ? '−' : '+'}{fmtTL(Math.abs(t.v))}</b><span>{t.note}</span></div></div>)}
          </div>

          <details className="calc">
            <summary>Hesaplama detayını göster</summary>
            <p className="sub">Doğrusal regresyon her bilginin fiyata katkısını ayrı ayrı hesaplar ve toplar. Yeşil: artırır · kırmızı: azaltır.</p>
            <Waterfall res={res} />
          </details>

          <p className="disclaimer">Bu değer kesin satış fiyatı değildir; geçmiş ilan verisinden öğrenilmiş bir tahmindir. Model yalnızca il, net m² ve oda sayısını bilir; mahalle, bina yaşı, manzara, iç kalite gibi etkenler hesaba katılmaz.</p>
          <div className="row-btns"><button className="ghost" onClick={() => { setHouseB(h); go('karsilastir') }}>Bu evi karşılaştırmada kullan</button>
            <button className="ghost" onClick={() => go('model')}>Model nasıl çalışıyor?</button></div>
        </section>
      )}
      </div>
      <aside className="card side">
        <h2>Evini tasarla</h2>
        <p className="hint">Konumu, metrekareyi ve oda sayısını seç. Model yalnızca bu üç bilgiyi kullanır.</p>
        <HouseControls house={h} onChange={x => { setHouseA(x); if (phase === 'error') setPhase('idle') }} meta={meta} />
        <button className="primary big" onClick={run} disabled={phase === 'running'}>{phase === 'running' ? 'Hesaplanıyor…' : stale ? 'Yeniden hesapla' : 'Evimin Değerini Hesapla'}</button>
        {phase === 'running' && <ol className="steps">{steps.map(s => <li key={s.t} className={s.done ? 'done' : ''}><i />{s.t}</li>)}</ol>}
        {phase === 'error' && <div className="notice error">{err}</div>}
        {phase === 'done' && res && (
          <div className={`side-result ${stale ? 'stale' : ''}`}>
            <small>Tahmini değer</small>
            <strong>{fmtMilyon(res.price)}</strong>
            {stale ? <span className="warn">Özellikleri değiştirdin, yeniden hesapla.</span> : <button className="link" onClick={() => resultRef.current?.scrollIntoView({ behavior: 'smooth' })}>Ayrıntılar aşağıda ↓</button>}
          </div>
        )}
      </aside>
    </div>
  )
}