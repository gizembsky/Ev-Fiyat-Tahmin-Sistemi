import { useState } from 'react'
import { compare, type Compare } from '../api'
import House3D from '../components/House3D'
import HouseControls from '../components/HouseControls'
import { roomLabel } from '../house3d/layout'
import { useApp } from '../store'
import { fmtInt, fmtTL } from '../utils'

export default function ComparePage() {
  const { meta, houseA, setHouseA, houseB, setHouseB } = useApp()
  const [res, setRes] = useState<Compare | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!meta) return null
  const run = async () => { setBusy(true); setErr(null); try { setRes(await compare(houseA, houseB)) } catch (e) { setRes(null); setErr((e as Error).message) } finally { setBusy(false) } }
  const name = (id: string) => meta.cities.find(c => c.id === id)?.name ?? id
  const col = (title: string, h: typeof houseA, set: typeof setHouseA, tag: 'A' | 'B') => (
    <section className="card">
      <div className="stage-head"><h2>Ev {tag}</h2><span className="chip">{name(h.city)} · {roomLabel(h.rooms)} · {h.net_m2} m²</span></div>
      <House3D area={h.net_m2} rooms={h.rooms} compact height={300} fitArea={Math.max(houseA.net_m2, houseB.net_m2)} />
      <HouseControls house={h} onChange={set} meta={meta} />
    </section>
  )
  const dsign = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + fmtInt(Math.abs(v))
  const rows: [string, string, string, string][] = res ? [
    ['Tahmini fiyat', fmtTL(res.a.price), fmtTL(res.b.price), dsign(res.diff.price) + ' TL'],
    ['m² başına fiyat', fmtTL(res.a.price_per_m2), fmtTL(res.b.price_per_m2), dsign(res.diff.price_per_m2) + ' TL'],
    ['İl', res.a.city, res.b.city, res.a.city === res.b.city ? 'aynı il' : 'farklı il'],
    ['Net alan', `${res.a.input.net_m2} m²`, `${res.b.input.net_m2} m²`, dsign(res.diff.net_m2) + ' m²'],
    ['Oda', roomLabel(res.a.input.rooms), roomLabel(res.b.input.rooms), dsign(res.diff.rooms)],
  ] : []
  const max = res ? Math.max(res.a.price, res.b.price) : 1
  return (
    <div>
      <div className="two-equal">{col('A', houseA, setHouseA, 'A')}{col('B', houseB, setHouseB, 'B')}</div>
      <div className="center"><button className="primary big inline" onClick={run} disabled={busy}>{busy ? 'Model çalışıyor…' : 'İki evi karşılaştır'}</button></div>
      {err && <div className="notice error">{err}</div>}
      {res && (
        <section className="card">
          <h2>Karşılaştırma sonucu</h2>
          <p className="hint">İki ev de aynı eğitilmiş modele gönderildi; fark sütunu B − A değeridir.</p>
          <div className="duel">
            {([['A', res.a], ['B', res.b]] as const).map(([t, r]) => <div key={t}><span>Ev {t} · {r.city}</span>
              <div className="track big"><div className="fill" style={{ width: `${(r.price / max) * 100}%` }} /></div><b>{fmtTL(r.price)}</b></div>)}
          </div>
          <table className="cmp"><thead><tr><th></th><th>Ev A</th><th>Ev B</th><th>Fark (B − A)</th></tr></thead>
            <tbody>{rows.map(r => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td></tr>)}</tbody></table>
        </section>
      )}
    </div>
  )
}
