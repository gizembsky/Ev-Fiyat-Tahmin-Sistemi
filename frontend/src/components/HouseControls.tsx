import type { Meta } from '../api'
import { roomLabel } from '../house3d/layout'
import type { House } from '../store'

// Model yalnızca üç girdi kullanır: il, net alan (m²) ve oda sayısı (salon dahil).
export default function HouseControls({ house, onChange, meta }: { house: House; onChange: (h: House) => void; meta: Meta }) {
  const r = meta.ranges, set = (k: keyof House, v: number | string) => onChange({ ...house, [k]: v })
  const clampArea = (v: number) => Math.min(r.net_m2[1], Math.max(r.net_m2[0], Math.round(v) || r.net_m2[0]))
  const [rLo, rHi] = r.rooms
  return (
    <div className="controls">
      <label className="field"><span>📍 Konum (il)</span>
        <select value={house.city} onChange={e => set('city', e.target.value)}>
          {meta.cities.map(c => <option key={c.id} value={c.id}>{c.name} ({c.rows} kayıt)</option>)}
        </select>
      </label>
      <div className="area-row">
        <label className="field"><span>📐 Net alan<b>{house.net_m2} m²</b></span>
          <input type="range" min={r.net_m2[0]} max={r.net_m2[1]} step={5} value={house.net_m2} onChange={e => set('net_m2', Number(e.target.value))} /></label>
        <input className="num" type="number" min={r.net_m2[0]} max={r.net_m2[1]} value={house.net_m2} onChange={e => set('net_m2', clampArea(Number(e.target.value)))} aria-label="Net alan (m²)" />
      </div>
      <div className="field"><span>🚪 Oda sayısı<b>{roomLabel(house.rooms)}</b></span>
        <div className="room-pills">
          {Array.from({ length: rHi - rLo + 1 }, (_, i) => rLo + i).map(n => (
            <button key={n} type="button" className={n === house.rooms ? 'on' : ''} onClick={() => set('rooms', n)}>{roomLabel(n)}</button>))}
        </div>
      </div>
    </div>
  )
}
