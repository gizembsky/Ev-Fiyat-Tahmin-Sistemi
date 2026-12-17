import { useEffect, useRef, useState } from 'react'
import { HouseScene, type HouseParams } from '../house3d/scene'

interface Props { area: number; rooms: number; scanning?: boolean; compact?: boolean; height?: number; fitArea?: number }

// Model yalnızca alan ve oda sayısını kullanır. Çizimdeki banyo sayısı yalnızca görseldir (5+ odada 2 banyo);
// tek katlı bir daire gösterilir, cephe rengi sabittir.
export default function House3D({ area, rooms, scanning = false, compact = false, height = 520, fitArea = 0 }: Props) {
  const baths = rooms >= 5 ? 2 : 1, age = 0, floors = 1
  const box = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const scene = useRef<HouseScene | null>(null)
  const [auto, setAuto] = useState(true)
  const [tip, setTip] = useState<string | null>(null)
  const [hint, setHint] = useState(true)
  const params: HouseParams = { area, rooms, baths, age, floors }

  if (!scene.current) scene.current = new HouseScene(params)
  useEffect(() => { scene.current!.setParams(params) }, [area, rooms, baths, age, floors])
  useEffect(() => { scene.current!.scanning = scanning }, [scanning])
  useEffect(() => { scene.current!.auto = auto }, [auto])
  useEffect(() => { scene.current!.fitArea = fitArea }, [fitArea])

  useEffect(() => {
    const el = box.current!, canvas = cv.current!, s = scene.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let w = 0, h = 0, raf = 0, last = performance.now()
    const resize = () => {
      const r = el.getBoundingClientRect(), dpr = window.devicePixelRatio || 1
      w = r.width; h = r.height
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize); ro.observe(el)
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t
      s.step(dt); s.draw(ctx, w, h, !compact)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [compact])

  // fare/dokunma: sürükle = döndür, tekerlek = yakınlaştır, üzerine gel = oda bilgisi
  const drag = useRef<{ x: number; y: number } | null>(null)
  const onDown = (e: React.PointerEvent) => { drag.current = { x: e.clientX, y: e.clientY }; (e.target as Element).setPointerCapture(e.pointerId); setAuto(false); setHint(false) }
  const onMove = (e: React.PointerEvent) => {
    const s = scene.current!, r = cv.current!.getBoundingClientRect()
    if (drag.current) {
      s.yaw += (e.clientX - drag.current.x) * 0.008
      s.pitch = Math.min(1.15, Math.max(0.3, s.pitch + (e.clientY - drag.current.y) * 0.005))
      drag.current = { x: e.clientX, y: e.clientY }
    } else {
      const room = s.pick(e.clientX - r.left, e.clientY - r.top)
      setTip(room ? `${room.name} · ${((room.x1 - room.x0) * (room.z1 - room.z0)).toFixed(1).replace('.', ',')} m²` : null)
    }
  }
  const onUp = () => { drag.current = null }
  const onWheel = (e: React.WheelEvent) => { const s = scene.current!; s.zoom = Math.min(2.4, Math.max(0.6, s.zoom * (e.deltaY > 0 ? 0.93 : 1.07))) }
  const rot = (d: number) => { const s = scene.current!; s.yaw += d; setAuto(false) }
  const reset = () => { const s = scene.current!; s.yaw = 0.78; s.pitch = 0.62; s.zoom = 1 }

  return (
    <div className={`house3d ${compact ? 'compact' : ''}`} style={{ height }} ref={box}>
      <canvas ref={cv} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={() => { onUp(); scene.current!.hover = -1; setTip(null) }} onWheel={onWheel} aria-label="3D ev modeli" />
      {tip && <div className="house-tip">{tip}</div>}
      {!compact && hint && <div className="house-hint">Sürükleyerek döndür · tekerlekle yakınlaştır · odaların üzerine gel</div>}
      <div className="house-tools">
        <button title="Sola döndür" onClick={() => rot(-Math.PI / 4)}>⟲</button>
        <button title="Sağa döndür" onClick={() => rot(Math.PI / 4)}>⟳</button>
        <button title="Otomatik döndür" className={auto ? 'on' : ''} onClick={() => setAuto(a => !a)}>▶</button>
        <button title="Görünümü sıfırla" onClick={reset}>◎</button>
      </div>
    </div>
  )
}
