import { useEffect, useMemo, useState } from 'react'
import { geoMercator, geoPath } from 'd3-geo'
import type { CityMeta } from '../api'
import { fmtInt, fmtMn, normalizeCity } from '../utils'

type Feat = { properties: Record<string, unknown> | null; geometry: unknown }
const W = 980, H = 520
const NAME_KEYS = ['name', 'NAME', 'Name', 'NAME_1', 'il', 'IL', 'ad', 'AD', 'text', 'province']

function featureName(f: Feat): string {
  const p = f.properties ?? {}
  for (const k of NAME_KEYS) if (typeof p[k] === 'string') return p[k] as string
  const any = Object.values(p).find(v => typeof v === 'string')
  return (any as string) ?? ''
}

const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t)
function shade(t: number) {   // açık mavi → lacivert
  return `rgb(${lerp(205, 11, t)}, ${lerp(222, 42, t)}, ${lerp(255, 122, t)})`
}

interface Props { cities: CityMeta[]; unsupported: Record<string, number>; selectedId: string | null; onSelect: (id: string) => void }

export default function TurkeyMap({ cities, unsupported, selectedId, onSelect }: Props) {
  const [geo, setGeo] = useState<{ features: Feat[] } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null)

  useEffect(() => {
    fetch('/turkey.geojson').then(r => { if (!r.ok) throw new Error(); return r.json() })
      .then(setGeo).catch(() => setErr('Harita dosyası (public/turkey.geojson) bulunamadı.'))
  }, [])

  const byId = useMemo(() => new Map(cities.map(c => [c.id, c])), [cities])
  const unsup = useMemo(() => new Map(Object.entries(unsupported).map(([n, k]) => [normalizeCity(n), { name: n, rows: k }])), [unsupported])
  const [lo, hi] = useMemo(() => {
    const v = cities.map(c => c.median_price); return [Math.min(...v), Math.max(...v)]
  }, [cities])

  const shapes = useMemo(() => {
    if (!geo) return []
    const proj = geoMercator().fitSize([W, H], geo as never)
    const gp = geoPath(proj)
    return geo.features.map(f => {
      const name = featureName(f), id = normalizeCity(name)
      return { d: gp(f as never) ?? '', name, id }
    })
  }, [geo])

  const stats = useMemo(() => {
    const s = { ok: 0, few: 0, none: 0, lost: [] as string[] }
    for (const sh of shapes) {
      if (byId.has(sh.id)) s.ok++; else if (unsup.has(sh.id)) s.few++; else s.none++
    }
    // Modeldeki bir il haritada hiç eşleşmediyse listele (isim uyuşmazlığı göstergesi)
    const ids = new Set(shapes.map(x => x.id))
    s.lost = cities.filter(c => !ids.has(c.id)).map(c => c.name)
    return s
  }, [shapes, byId, unsup, cities])

  if (err) return <div className="notice error">{err}</div>
  if (!geo) return <div className="notice">Harita yükleniyor…</div>

  return (
    <div className="map-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="map" role="img" aria-label="Türkiye il haritası">
        {[...shapes.filter(x => x.id !== selectedId), ...shapes.filter(x => x.id === selectedId)].map((s, i) => {
          const c = byId.get(s.id), u = unsup.get(s.id)
          const fill = c ? shade(hi === lo ? 0.5 : (c.median_price - lo) / (hi - lo)) : u ? '#f0dcc8' : '#e4e8ee'
          const text = c ? `${c.name} · ${fmtInt(c.rows)} kayıt · medyan ${fmtMn(c.median_price)}`
            : u ? `${s.name} · yalnızca ${u.rows} kayıt: tahmin yapılmıyor` : `${s.name} · veri setinde kayıt yok`
          return (
            <path key={i} d={s.d} fill={fill} className={`prov ${c ? 'ok' : 'off'} ${selectedId === s.id ? 'sel' : ''}`}
              onMouseMove={e => setTip({ x: e.clientX, y: e.clientY, text })} onMouseLeave={() => setTip(null)}
              onClick={() => c && onSelect(s.id)} />
          )
        })}
      </svg>
      <div className="legend">
        <span><i style={{ background: shade(0) }} />düşük medyan fiyat</span>
        <span><i style={{ background: shade(1) }} />yüksek medyan fiyat</span>
        <span><i style={{ background: '#f0dcc8' }} />yetersiz veri (tahmin yok)</span>
        <span><i style={{ background: '#e4e8ee' }} />veri setinde yok</span>
      </div>
      <p className="map-diag">Harita: {shapes.length} il · tahmin destekli {stats.ok} · yetersiz veri {stats.few} · veri yok {stats.none}
        {stats.lost.length > 0 && <> · <b>haritada eşleşmeyen model illeri: {stats.lost.join(', ')}</b></>}</p>
      {tip && <div className="tooltip" style={{ left: tip.x + 14, top: tip.y + 14 }}>{tip.text}</div>}
    </div>
  )
}
