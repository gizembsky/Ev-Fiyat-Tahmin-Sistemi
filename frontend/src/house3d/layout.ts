// Kat planı üretimi: net alan, oda sayısı ve banyo sayısından odaların dikdörtgenlerini hesaplar.
// Koordinatlar metre: x = doğu, z = güney. Plan (0,0)–(W,D) dikdörtgeni içindedir.
export type RoomKind = 'salon' | 'mutfak' | 'yatak' | 'banyo' | 'hol'
export interface Room { kind: RoomKind; name: string; x0: number; z0: number; x1: number; z1: number; row: 'back' | 'hall' | 'front' }
export interface Plan { W: number; D: number; rooms: Room[] }

/** Veri setindeki "oda sayısı" salon dahil toplam odadır (4 → 3+1). */
export const roomLabel = (rooms: number) => (rooms <= 1 ? '1+0' : `${rooms - 1}+1`)

export function makePlan(area: number, rooms: number, baths: number): Plan {
  const W = Math.sqrt(area * 1.45), D = area / W
  const nBed = Math.max(0, Math.min(7, Math.round(rooms) - 1))
  const nBath = Math.max(0, Math.min(6, Math.round(baths)))
  const items: { kind: RoomKind; name: string; w: number }[] = []
  for (let i = 0; i < nBed; i++) items.push({ kind: 'yatak', name: nBed === 1 ? 'Yatak odası' : `Yatak ${i + 1}`, w: 1 })
  for (let j = 0; j < nBath; j++) items.push({ kind: 'banyo', name: nBath === 1 ? 'Banyo' : `Banyo ${j + 1}`, w: 0.55 })

  const rows = items.length ? Math.ceil(items.length / 4) : 0
  const hall = items.length ? Math.min(1.1, D * 0.07) : 0
  const backD = items.length ? D * [0.5, 0.6, 0.66, 0.7][Math.min(rows, 4) - 1] : 0
  const frontZ0 = backD + hall
  const out: Room[] = []

  // arka bant: yatak odaları ve banyolar (satırlara eşit bölünür)
  let idx = 0
  for (let r = 0; r < rows; r++) {
    const n = Math.floor(items.length / rows) + (r < items.length % rows ? 1 : 0)
    const row = items.slice(idx, idx + n); idx += n
    const total = row.reduce((s, it) => s + it.w, 0)
    const z0 = (backD / rows) * r, z1 = (backD / rows) * (r + 1)
    let x = 0
    for (const it of row) {
      const w = (it.w / total) * W
      out.push({ kind: it.kind, name: it.name, x0: x, x1: x + w, z0, z1, row: 'back' })
      x += w
    }
  }
  if (hall > 0) out.push({ kind: 'hol', name: 'Hol', x0: 0, x1: W, z0: backD, z1: frontZ0, row: 'hall' })
  // ön bant: salon + mutfak
  const sw = W * (2 / 3)
  out.push({ kind: 'salon', name: 'Salon', x0: 0, x1: sw, z0: frontZ0, z1: D, row: 'front' })
  out.push({ kind: 'mutfak', name: 'Mutfak', x0: sw, x1: W, z0: frontZ0, z1: D, row: 'front' })
  return { W, D, rooms: out }
}

export const roomArea = (r: Room) => (r.x1 - r.x0) * (r.z1 - r.z0)
