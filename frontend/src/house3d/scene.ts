import { makePlan, roomArea, roomLabel, type Plan, type Room, type RoomKind } from './layout'

export interface HouseParams { area: number; rooms: number; baths: number; age: number; floors: number }
interface Box { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; c: [number, number, number] }
type V3 = [number, number, number]

const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const FLOOR: Record<RoomKind, string> = { salon: '#ecdcc2', mutfak: '#dde6ef', yatak: '#e6d6bd', banyo: '#cfe2f0', hol: '#efe9df' }
const NAMES: Record<RoomKind, string> = { salon: 'Salon', mutfak: 'Mutfak', yatak: 'Yatak odası', banyo: 'Banyo', hol: 'Hol' }
const WALL_H = 2.7, STUB_H = 0.45, INNER_H = 1.3, LEVEL_H = 2.8, MAX_LEVELS = 3
const LIGHT: V3 = (() => { const l = [-0.45, 0.85, 0.5]; const n = Math.hypot(l[0], l[1], l[2]); return [l[0] / n, l[1] / n, l[2] / n] as V3 })()
const mix = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

export class HouseScene {
  yaw = 0.78; pitch = 0.62; zoom = 1; auto = true; scanning = false; fitArea = 0   // fitArea>0: ortak ölçek (karşılaştırma)
  cur: HouseParams; target: HouseParams
  grow = 0; private scanT = 0; private wallH: Record<string, number> = { N: WALL_H, S: WALL_H, E: WALL_H, W: WALL_H }
  hover = -1; plan: Plan
  private polys: { room: number; pts: [number, number][] }[] = []
  private key = ''
  private px = 0; private py = 0; private S = 1; private cx = 0; private cy = 0; private center: V3 = [0, 0, 0]

  constructor(p: HouseParams) { this.cur = { ...p }; this.target = { ...p }; this.plan = makePlan(p.area, p.rooms, p.baths); this.key = this.k(p) }
  private k(p: HouseParams) { return `${Math.round(p.rooms)}|${Math.round(p.baths)}|${Math.round(p.floors)}` }

  setParams(p: HouseParams) {
    this.target = { ...p }
    const key = this.k(p)
    if (key !== this.key) { this.key = key; this.grow = Math.min(this.grow, 0.55) }   // oda/banyo/kat değişince ev yeniden "büyür"
  }

  step(dt: number) {
    const k = 1 - Math.exp(-dt * 7)
    this.cur.area += (this.target.area - this.cur.area) * k
    this.cur.age = this.target.age; this.cur.rooms = this.target.rooms; this.cur.baths = this.target.baths; this.cur.floors = this.target.floors
    this.grow += (1 - this.grow) * (1 - Math.exp(-dt * 3.2))
    if (this.auto) this.yaw += dt * 0.22
    this.scanT += dt
    this.plan = makePlan(this.cur.area, this.cur.rooms, this.cur.baths)
  }

  // ---- kamera ---------------------------------------------------------------
  private get V(): V3 { return [Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)] }
  private proj(x: number, y: number, z: number): [number, number, number] {
    const [cx, cy, cz] = this.center, dx = x - cx, dy = y - cy, dz = z - cz
    const sy = Math.sin(this.yaw), cyw = Math.cos(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch)
    const R: V3 = [cyw, 0, -sy], U: V3 = [-sy * sp, cp, -cyw * sp], V = this.V
    return [this.cx + (dx * R[0] + dz * R[2]) * this.S, this.cy - (dx * U[0] + dy * U[1] + dz * U[2]) * this.S, dx * V[0] + dy * V[1] + dz * V[2]]
  }

  // ---- sahne nesneleri ---------------------------------------------------------
  private wallBoxes(boxes: Box[], axis: 'x' | 'z', c: number, a: number, b: number, h: number, t: number, col: [number, number, number], gap?: [number, number]) {
    const segs: [number, number][] = gap ? [[a, Math.max(a, gap[0])], [Math.min(b, gap[1]), b]] : [[a, b]]
    for (const [s0, s1] of segs) {
      if (s1 - s0 < 0.01) continue
      const n = Math.max(1, Math.ceil((s1 - s0) / 1.4))
      for (let i = 0; i < n; i++) {
        const u0 = s0 + ((s1 - s0) * i) / n, u1 = s0 + ((s1 - s0) * (i + 1)) / n
        boxes.push(axis === 'x'
          ? { x0: u0, x1: u1, z0: c - t / 2, z1: c + t / 2, y0: 0, y1: h, c: col }
          : { z0: u0, z1: u1, x0: c - t / 2, x1: c + t / 2, y0: 0, y1: h, c: col })
      }
    }
  }

  private furniture(boxes: Box[], r: Room, g: number) {
    const w = r.x1 - r.x0, d = r.z1 - r.z0, add = (x: number, z: number, sx: number, sz: number, y0: number, h: number, c: string) => {
      const x0 = Math.max(r.x0 + 0.12, x), z0 = Math.max(r.z0 + 0.12, z)
      const x1 = Math.min(r.x1 - 0.12, x + sx), z1 = Math.min(r.z1 - 0.12, z + sz)
      if (x1 - x0 > 0.05 && z1 - z0 > 0.05) boxes.push({ x0, x1, z0, z1, y0: y0 * g, y1: (y0 + h) * g, c: hex(c) })
    }
    const x = r.x0, z = r.z0
    if (r.kind === 'yatak') {
      const bw = Math.min(1.6, w * 0.6), bl = Math.min(2.0, d * 0.7), bx = x + (w - bw) / 2, bz = z + 0.2
      add(bx, bz, bw, bl, 0, 0.35, '#8a6a4b'); add(bx + 0.04, bz + 0.04, bw - 0.08, bl - 0.08, 0.35, 0.18, '#cfdbee')
      add(bx + 0.1, bz + 0.08, bw * 0.38, 0.35, 0.53, 0.1, '#ffffff'); add(bx + bw * 0.52, bz + 0.08, bw * 0.38, 0.35, 0.53, 0.1, '#ffffff')
      add(x + w - 0.62, z + d - 0.8, 0.5, 0.6, 0, 1.1, '#9b7a58')                    // dolap
    } else if (r.kind === 'salon') {
      const sw = Math.min(2.2, w * 0.45)
      add(x + w * 0.5 - sw / 2, z + d - 1.1, sw, 0.9, 0, 0.42, '#3b5aa8'); add(x + w * 0.5 - sw / 2, z + d - 0.4, sw, 0.22, 0.42, 0.42, '#2f4a8c')
      add(x + w * 0.5 - 0.55, z + d * 0.45, 1.1, 0.6, 0, 0.32, '#8a6a4b')                    // sehpa
      add(x + w * 0.5 - 0.8, z + 0.15, 1.6, 0.4, 0, 0.45, '#5b4a3a')                         // TV ünitesi
      add(x + w * 0.5 - 0.35, z + 0.2, 0.7, 0.08, 0.45, 0.4, '#1d2433')                      // TV
      add(x + 0.3, z + d * 0.35, w * 0.35, d * 0.4, 0, 0.02, '#c9d6ee')                      // halı
    } else if (r.kind === 'mutfak') {
      add(x + 0.12, z + 0.12, w - 0.24, 0.6, 0, 0.9, '#d9dee7'); add(x + 0.12, z + 0.12, w - 0.24, 0.6, 0.9, 0.04, '#9aa6bd')
      add(x + 0.12, z + 0.72, 0.6, Math.min(d * 0.5, 2), 0, 0.9, '#d9dee7')
      add(x + w * 0.55, z + d * 0.55, 0.9, 0.9, 0, 0.7, '#8a6a4b')                           // masa
    } else if (r.kind === 'banyo') {
      if (w > 1.9 && d > 1.4) add(x + 0.12, z + 0.12, Math.min(1.6, w - 0.7), 0.7, 0, 0.5, '#ffffff')
      else add(x + 0.12, z + 0.12, Math.min(0.9, w - 0.24), Math.min(0.9, d - 0.24), 0, 0.15, '#bcd3e6')
      add(x + w - 0.55, z + d - 0.8, 0.4, 0.65, 0, 0.4, '#ffffff')                           // klozet
    }
  }

  private buildUpper(g: number, boxes: Box[]) {
    const { W, D } = this.plan, ageT = Math.min(1, this.cur.age / 25)
    const facade = mix(hex('#f4f1ea'), hex('#b6a995'), ageT), inner = hex('#f6f8fb'), win = hex('#7fb4ff'), wood = hex('#7a5638')
    const V = this.V, t = 0.22
    const ext: { id: string; n: V3; axis: 'x' | 'z'; c: number; len: number; rooms: Room[] }[] = [
      { id: 'N', n: [0, 0, -1], axis: 'x', c: t / 2, len: W, rooms: this.plan.rooms.filter(r => r.z0 < 0.01) },
      { id: 'S', n: [0, 0, 1], axis: 'x', c: D - t / 2, len: W, rooms: this.plan.rooms.filter(r => r.z1 > D - 0.01) },
      { id: 'W', n: [-1, 0, 0], axis: 'z', c: t / 2, len: D, rooms: this.plan.rooms.filter(r => r.x0 < 0.01) },
      { id: 'E', n: [1, 0, 0], axis: 'z', c: W - t / 2, len: D, rooms: this.plan.rooms.filter(r => r.x1 > W - 0.01) },
    ]
    for (const w of ext) {
      const front = w.n[0] * V[0] + w.n[2] * V[2] > 0.04
      const goal = front ? STUB_H : WALL_H
      this.wallH[w.id] += (goal - this.wallH[w.id]) * 0.16
      const h = this.wallH[w.id] * g
      this.wallBoxes(boxes, w.axis, w.c, 0, w.len, h, t, facade)
      if (this.wallH[w.id] > 2.1 && g > 0.9) {                     // pencereler (yalnızca duvar yüksekken)
        for (const r of w.rooms) {
          const a0 = w.axis === 'x' ? r.x0 : r.z0, a1 = w.axis === 'x' ? r.x1 : r.z1
          if (r.kind === 'hol') continue
          const mid = (a0 + a1) / 2, half = Math.min(r.kind === 'banyo' ? 0.35 : 0.8, (a1 - a0) * 0.3), y0 = r.kind === 'banyo' ? 1.3 : 0.9
          const p = 0.02, lo = w.c - t / 2 - p, hi = w.c + t / 2 + p
          boxes.push(w.axis === 'x' ? { x0: mid - half, x1: mid + half, z0: lo, z1: hi, y0, y1: 2.0, c: win } : { z0: mid - half, z1: mid + half, x0: lo, x1: hi, y0, y1: 2.0, c: win })
        }
        if (w.id === 'S') {                                         // giriş kapısı
          const sl = this.plan.rooms.find(r => r.kind === 'salon')
          if (sl) boxes.push({ x0: sl.x0 + 0.5, x1: sl.x0 + 1.5, z0: D - t - 0.02, z1: D + 0.02, y0: 0, y1: 2.1, c: wood })
        }
      }
    }
    // iç duvarlar (kapı boşluklu)
    const seen = new Set<string>(), ih = INNER_H * g
    const edge = (axis: 'x' | 'z', c: number, a: number, b: number, door?: number) => {
      const k = `${axis}${c.toFixed(2)}:${a.toFixed(2)}-${b.toFixed(2)}`
      if (seen.has(k)) return; seen.add(k)
      const gap: [number, number] | undefined = door !== undefined ? [door - 0.45, door + 0.45] : undefined
      this.wallBoxes(boxes, axis, c, a, b, ih, 0.12, inner, gap)
    }
    for (const r of this.plan.rooms) {
      if (r.row === 'hall') continue
      const cx = (r.x0 + r.x1) / 2
      if (r.x0 > 0.01) edge('z', r.x0, r.z0, r.z1)
      if (r.x1 < W - 0.01) edge('z', r.x1, r.z0, r.z1)
      if (r.z0 > 0.01) edge('x', r.z0, r.x0, r.x1, r.row === 'front' ? cx : undefined)
      if (r.z1 < D - 0.01) edge('x', r.z1, r.x0, r.x1, r.row === 'back' ? cx : undefined)
    }
    for (const r of this.plan.rooms) if (r.row !== 'hall') this.furniture(boxes, r, g)
  }

  private buildStack(boxes: Box[]) {
    const { W, D } = this.plan, levels = Math.min(Math.round(this.cur.floors), MAX_LEVELS), ageT = Math.min(1, this.cur.age / 25)
    const facade = mix(hex('#f1f4fa'), hex('#b9ae9c'), ageT), glass = hex('#8fb7ee'), m = 0.05
    for (let k = 1; k < levels; k++) {
      const y1 = -0.25 - LEVEL_H * (k - 1), y0 = -0.25 - LEVEL_H * k
      boxes.push({ x0: -m, x1: W + m, z0: -m, z1: D + m, y0, y1, c: facade })
      const nx = Math.max(1, Math.floor(W / 2.4)), nz = Math.max(1, Math.floor(D / 2.4))
      for (let i = 0; i < nx; i++) {
        const x = ((i + 0.5) / nx) * W
        boxes.push({ x0: x - 0.5, x1: x + 0.5, z0: D + m, z1: D + m + 0.03, y0: y0 + 1.0, y1: y0 + 2.0, c: glass })
        boxes.push({ x0: x - 0.5, x1: x + 0.5, z0: -m - 0.03, z1: -m, y0: y0 + 1.0, y1: y0 + 2.0, c: glass })
      }
      for (let i = 0; i < nz; i++) {
        const z = ((i + 0.5) / nz) * D
        boxes.push({ z0: z - 0.5, z1: z + 0.5, x0: W + m, x1: W + m + 0.03, y0: y0 + 1.0, y1: y0 + 2.0, c: glass })
        boxes.push({ z0: z - 0.5, z1: z + 0.5, x0: -m - 0.03, x1: -m, y0: y0 + 1.0, y1: y0 + 2.0, c: glass })
      }
    }
  }

  // ---- çizim ---------------------------------------------------------------------
  private fillFace(ctx: CanvasRenderingContext2D, pts: [number, number][], rgb: [number, number, number], n: V3, alpha = 1, stroke = true) {
    const l = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]), f = 0.70 + 0.30 * l
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath()
    ctx.fillStyle = `rgba(${Math.round(rgb[0] * f)},${Math.round(rgb[1] * f)},${Math.round(rgb[2] * f)},${alpha})`; ctx.fill()
    if (stroke) { ctx.strokeStyle = 'rgba(11,31,75,0.16)'; ctx.lineWidth = 0.7; ctx.stroke() }
  }

  private drawBox(ctx: CanvasRenderingContext2D, b: Box) {
    const V = this.V, p = (x: number, y: number, z: number): [number, number] => { const q = this.proj(x, y, z); return [q[0], q[1]] }
    const { x0, y0, z0, x1, y1, z1 } = b
    if (V[1] > 0) this.fillFace(ctx, [p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1)], mix(b.c, [255, 255, 255], 0.12), [0, 1, 0])
    if (V[0] > 0) this.fillFace(ctx, [p(x1, y0, z0), p(x1, y0, z1), p(x1, y1, z1), p(x1, y1, z0)], b.c, [1, 0, 0])
    if (V[0] < 0) this.fillFace(ctx, [p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0)], b.c, [-1, 0, 0])
    if (V[2] > 0) this.fillFace(ctx, [p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)], b.c, [0, 0, 1])
    if (V[2] < 0) this.fillFace(ctx, [p(x0, y0, z0), p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0)], b.c, [0, 0, -1])
  }

  draw(ctx: CanvasRenderingContext2D, w: number, h: number, labels = true) {
    const { W, D } = this.plan, levels = Math.min(Math.round(this.cur.floors), MAX_LEVELS)
    const stackH = LEVEL_H * (levels - 1) + 0.25, top = WALL_H
    this.center = [W / 2, (top - stackH) / 2, D / 2]
    const fw = this.fitArea > 0 ? Math.sqrt(this.fitArea * 1.45) : W, fd = this.fitArea > 0 ? this.fitArea / fw : D
    const R = Math.hypot(fw, fd) / 2 + 0.25 * stackH + 1.2
    this.S = (Math.min(w, h) * 0.46 / Math.max(R, 3)) * this.zoom
    this.cx = w / 2; this.cy = h / 2
    ctx.clearRect(0, 0, w, h)
    const g = 1 - Math.pow(1 - this.grow, 3)

    // zemin gölgesi / zemin
    const gy = -stackH - 0.02, gm = Math.max(W, D) * 0.35 + 1.5
    const gp = [this.proj(-gm, gy, -gm), this.proj(W + gm, gy, -gm), this.proj(W + gm, gy, D + gm), this.proj(-gm, gy, D + gm)]
    ctx.beginPath(); gp.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath()
    ctx.fillStyle = 'rgba(37,99,255,0.06)'; ctx.fill(); ctx.strokeStyle = 'rgba(37,99,255,0.18)'; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([])

    // alt katlar
    const stack: Box[] = []; this.buildStack(stack)
    const dep = (b: Box) => { const q = this.proj((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2); return q[2] }
    stack.sort((a, b) => dep(a) - dep(b)).forEach(b => this.drawBox(ctx, b))
    // kat döşemesi
    this.drawBox(ctx, { x0: -0.05, x1: W + 0.05, z0: -0.05, z1: D + 0.05, y0: -0.25, y1: 0, c: hex('#d9dfeb') })

    // oda zeminleri
    this.polys = []
    this.plan.rooms.forEach((r, i) => {
      const pts = [this.proj(r.x0, 0, r.z0), this.proj(r.x1, 0, r.z0), this.proj(r.x1, 0, r.z1), this.proj(r.x0, 0, r.z1)].map(q => [q[0], q[1]] as [number, number])
      this.polys.push({ room: i, pts })
      this.fillFace(ctx, pts, mix(hex(FLOOR[r.kind]), [255, 255, 255], this.hover === i ? 0.35 : 0), [0, 1, 0], 1, false)
      ctx.strokeStyle = this.hover === i ? 'rgba(37,99,255,0.9)' : 'rgba(11,31,75,0.10)'; ctx.lineWidth = this.hover === i ? 2 : 0.8; ctx.stroke()
    })

    // duvarlar + mobilyalar (derinliğe göre sıralı)
    const upper: Box[] = []; this.buildUpper(g, upper)
    upper.sort((a, b) => dep(a) - dep(b)).forEach(b => this.drawBox(ctx, b))

    // oda etiketleri
    if (labels) {
      ctx.font = '600 11px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      this.plan.rooms.forEach((r, i) => {
        if (r.kind === 'hol') return
        const q = this.proj((r.x0 + r.x1) / 2, 0.05, (r.z0 + r.z1) / 2), wpx = (r.x1 - r.x0) * this.S
        if (wpx < 58 || g < 0.8) return
        const txt = this.hover === i ? `${r.name} · ${roomArea(r).toFixed(1).replace('.', ',')} m²` : r.name
        ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.strokeText(txt, q[0], q[1])
        ctx.fillStyle = '#0b1f4b'; ctx.fillText(txt, q[0], q[1])
      })
    }

    // analiz taraması
    if (this.scanning) {
      const ph = (Math.sin(this.scanT * 2.6) + 1) / 2, y = ph * (WALL_H + 0.8)
      const m = 0.3, q = [this.proj(-m, y, -m), this.proj(W + m, y, -m), this.proj(W + m, y, D + m), this.proj(-m, y, D + m)]
      ctx.beginPath(); q.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath()
      ctx.fillStyle = 'rgba(37,99,255,0.20)'; ctx.fill(); ctx.strokeStyle = 'rgba(37,99,255,0.95)'; ctx.lineWidth = 2; ctx.shadowColor = '#2563ff'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0
      const hh = WALL_H + 0.8, c: [number, number][] = [[-m, -m], [W + m, -m], [W + m, D + m], [-m, D + m]]
      ctx.strokeStyle = 'rgba(37,99,255,0.45)'; ctx.lineWidth = 1
      for (const [x, z] of c) { const a = this.proj(x, 0, z), b = this.proj(x, hh, z); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke() }
    }
  }

  // ---- etkileşim -------------------------------------------------------------------
  pick(x: number, y: number): Room | null {
    let found = -1
    for (const p of this.polys) {
      let inside = false
      for (let i = 0, j = p.pts.length - 1; i < p.pts.length; j = i++) {
        const [xi, yi] = p.pts[i], [xj, yj] = p.pts[j]
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
      }
      if (inside && this.plan.rooms[p.room].kind !== 'hol') found = p.room
    }
    this.hover = found
    return found >= 0 ? this.plan.rooms[found] : null
  }
  describe() { return `${roomLabel(this.cur.rooms)} · ${Math.round(this.cur.area)} m²` }
  roomName(k: RoomKind) { return NAMES[k] }
}
