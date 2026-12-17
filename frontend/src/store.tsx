import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { getMeta, getPerformance, type HouseInput, type Meta, type Perf } from './api'

export type House = HouseInput
export const DEFAULT_HOUSE: House = { city: 'izmir', net_m2: 120, rooms: 4 }
export const DEFAULT_B: House = { city: 'antalya', net_m2: 160, rooms: 5 }

function useLocal<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => { try { const s = localStorage.getItem(key); if (!s) return init; const o = JSON.parse(s); return Object.fromEntries(Object.keys(init as object).map(k => [k, o[k] ?? (init as Record<string, unknown>)[k]])) as T } catch { return init } })
  const set = useCallback((n: T) => { setV(n); try { localStorage.setItem(key, JSON.stringify(n)) } catch { /* depolama kapalı */ } }, [key])
  return [v, set]
}

export const ROUTES = [
  { id: 'harita', label: 'Harita' }, { id: 'ev', label: 'Ev Oluştur' }, { id: 'karsilastir', label: 'Karşılaştır' },
  { id: 'analiz', label: 'Veri Analizi' }, { id: 'model', label: 'Model & Regresyon' }, { id: 'hakkinda', label: 'Proje Hakkında' },
]
const readRoute = () => { const r = location.hash.replace(/^#\/?/, ''); return ROUTES.some(x => x.id === r) ? r : 'harita' }
export const go = (id: string) => { location.hash = '#/' + id; window.scrollTo(0, 0) }

interface Ctx {
  meta: Meta | null; err: string | null; reload: () => void; perf: Perf | null
  houseA: House; setHouseA: (h: House) => void; houseB: House; setHouseB: (h: House) => void; route: string
}
const C = createContext<Ctx>(null as never)
export const useApp = () => useContext(C)

export function AppProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<Meta | null>(null)
  const [perf, setPerf] = useState<Perf | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [houseA, setHouseA] = useLocal<House>('eva2.houseA', DEFAULT_HOUSE)
  const [houseB, setHouseB] = useLocal<House>('eva2.houseB', DEFAULT_B)
  const [route, setRoute] = useState(readRoute)
  useEffect(() => { const f = () => setRoute(readRoute()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  const reload = useCallback(() => {
    setErr(null)
    getMeta().then(setMeta).catch(e => setErr((e as Error).message))
    getPerformance().then(setPerf).catch(() => setPerf(null))
  }, [])
  useEffect(reload, [reload])
  return <C.Provider value={{ meta, err, reload, perf, houseA, setHouseA, houseB, setHouseB, route }}>{children}</C.Provider>
}
