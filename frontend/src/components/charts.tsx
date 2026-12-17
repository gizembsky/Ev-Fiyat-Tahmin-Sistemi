import type { ReactNode } from 'react'

const W = 560, H = 280, M = { l: 58, r: 16, t: 14, b: 40 }
const lin = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0)
function step(raw: number) { const p = 10 ** Math.floor(Math.log10(raw)), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p }
export function ticks(lo: number, hi: number, n = 5) { const s = step((hi - lo) / n), t: number[] = []; for (let v = Math.ceil(lo / s - 1e-9) * s; v <= hi + 1e-9; v += s) t.push((Math.round(v / s) * s) || 0); return t }
export const mn = (v: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(Math.round(v / 1e5) / 10 || 0) + ' Mn'
export const num = (v: number, d = 0) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: d, minimumFractionDigits: d }).format(v)

function Frame({ label, children, h = H }: { label: string; children: ReactNode; h?: number }) {
  return <svg viewBox={`0 0 ${W} ${h}`} role="img" aria-label={label} className="chart">{children}</svg>
}
function Axes({ xs, ys, xt, yt, xf, yf, xTitle, yTitle }: { xs: (v: number) => number; ys: (v: number) => number; xt: number[]; yt: number[]; xf: (v: number) => string; yf: (v: number) => string; xTitle: string; yTitle: string }) {
  return <g>
    {yt.map(t => <g key={'y' + t}><line className="grid" x1={M.l} x2={W - M.r} y1={ys(t)} y2={ys(t)} /><text className="tick" x={M.l - 8} y={ys(t) + 3.5} textAnchor="end">{yf(t)}</text></g>)}
    {xt.map(t => <text key={'x' + t} className="tick" x={xs(t)} y={H - M.b + 16} textAnchor="middle">{xf(t)}</text>)}
    <text className="axis-title" x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle">{xTitle}</text>
    <text className="axis-title" transform={`translate(12 ${(M.t + H - M.b) / 2}) rotate(-90)`} textAnchor="middle">{yTitle}</text>
  </g>
}

export function Histogram({ edges, counts, xf, xTitle, yTitle, label, color }: { edges: number[]; counts: number[]; xf: (v: number) => string; xTitle: string; yTitle: string; label: string; color?: string }) {
  const max = Math.max(...counts), xs = lin(edges[0], edges[edges.length - 1], M.l, W - M.r), ys = lin(0, max * 1.06, H - M.b, M.t)
  return <Frame label={label}>
    <Axes xs={xs} ys={ys} xt={ticks(edges[0], edges[edges.length - 1], 6)} yt={ticks(0, max, 4)} xf={xf} yf={v => num(v)} xTitle={xTitle} yTitle={yTitle} />
    {counts.map((c, i) => <rect key={i} className="bar" style={color ? { fill: color } : undefined} x={xs(edges[i]) + 0.6} y={ys(c)} width={Math.max(1, xs(edges[i + 1]) - xs(edges[i]) - 1.2)} height={H - M.b - ys(c)} rx="1.5" />)}
  </Frame>
}

interface ScatterProps {
  pts: [number, number][]; xd: [number, number]; yd: [number, number]; xf: (v: number) => string; yf: (v: number) => string
  xTitle: string; yTitle: string; label: string; line?: [number, number][]; seg?: [number, number, number][]
  mark?: [number, number] | null; diag?: boolean; zero?: boolean
}
export function Scatter({ pts, xd, yd, xf, yf, xTitle, yTitle, label, line, seg, mark, diag, zero }: ScatterProps) {
  const xs = lin(xd[0], xd[1], M.l, W - M.r), ys = lin(yd[0], yd[1], H - M.b, M.t), cl = (v: number) => Math.min(yd[1], Math.max(yd[0], v))
  return <Frame label={label}>
    <Axes xs={xs} ys={ys} xt={ticks(xd[0], xd[1], 6)} yt={ticks(yd[0], yd[1], 5)} xf={xf} yf={yf} xTitle={xTitle} yTitle={yTitle} />
    {zero && yd[0] < 0 && <rect className="neg-zone" x={M.l} y={ys(0)} width={W - M.l - M.r} height={H - M.b - ys(0)} />}
    {diag && <line className="ideal" x1={xs(Math.max(xd[0], yd[0]))} y1={ys(Math.max(xd[0], yd[0]))} x2={xs(Math.min(xd[1], yd[1]))} y2={ys(Math.min(xd[1], yd[1]))} />}
    {seg?.map(([x, a, b], i) => <line key={i} className="resid" x1={xs(x)} x2={xs(x)} y1={ys(cl(a))} y2={ys(cl(b))} />)}
    {pts.map(([x, y], i) => <circle key={i} className="dot" cx={xs(x)} cy={ys(cl(y))} r="2.6" />)}
    {line && line.length > 1 && <polyline className="fitline" fill="none" points={line.map(([x, y]) => `${xs(x)},${ys(cl(y))}`).join(' ')} />}
    {mark && <circle className="markdot" cx={xs(mark[0])} cy={ys(cl(mark[1]))} r="7" />}
  </Frame>
}

export function HBars({ items, label, active, fmt = mn }: { items: { label: string; value: number; sub?: string }[]; label: string; active?: string; fmt?: (v: number) => string }) {
  const rowH = 26, h = items.length * rowH + 14, max = Math.max(...items.map(i => i.value)) * 1.14
  const xs = lin(0, max, 112, W - 20)
  return <Frame label={label} h={h}>
    {items.map((it, i) => <g key={it.label}>
      <text className={`tick ${active === it.label ? 'tick-active' : ''}`} x={104} y={10 + i * rowH + rowH / 2 + 3} textAnchor="end">{it.label}</text>
      <rect className={`bar ${active === it.label ? 'bar-active' : ''}`} x={112} y={10 + i * rowH + 3} width={Math.max(1, xs(it.value) - 112)} height={rowH - 7} rx="3" />
      <text className="tick" x={xs(it.value) + 6} y={10 + i * rowH + rowH / 2 + 3}>{fmt(it.value)}{it.sub ? ` · ${it.sub}` : ''}</text>
    </g>)}
  </Frame>
}

/** Her grup için Q1–Q3 kutusu ve medyan çizgisi. */
export function Quartiles({ items, xTitle, label, fmtX = (v: number) => num(v, v % 1 ? 1 : 0) }: { items: { x: number; q1: number; median: number; q3: number; n: number }[]; xTitle: string; label: string; fmtX?: (v: number) => string }) {
  const top = Math.max(...items.map(i => i.q3)) * 1.08, ys = lin(0, top, H - M.b, M.t), bw = (W - M.l - M.r) / items.length
  return <Frame label={label}>
    {ticks(0, top, 5).map(t => <g key={t}><line className="grid" x1={M.l} x2={W - M.r} y1={ys(t)} y2={ys(t)} /><text className="tick" x={M.l - 8} y={ys(t) + 3.5} textAnchor="end">{mn(t)}</text></g>)}
    {items.map((it, i) => { const x = M.l + i * bw + bw * 0.18, w = bw * 0.64; return <g key={it.x}>
      <rect className="bar" x={x} y={ys(it.q3)} width={w} height={Math.max(2, ys(it.q1) - ys(it.q3))} rx="3" />
      <line className="median" x1={x} x2={x + w} y1={ys(it.median)} y2={ys(it.median)} />
      <text className="tick" x={x + w / 2} y={H - M.b + 16} textAnchor="middle">{fmtX(it.x)}</text>
      <text className="tick small" x={x + w / 2} y={H - M.b + 29} textAnchor="middle">n={num(it.n)}</text>
    </g> })}
    <text className="axis-title" x={(M.l + W - M.r) / 2} y={H - 1} textAnchor="middle">{xTitle}</text>
  </Frame>
}

export function Columns({ items, label, fmtY = mn, xTitle }: { items: { label: string; value: number }[]; label: string; fmtY?: (v: number) => string; xTitle: string }) {
  const max = Math.max(...items.map(i => i.value)) * 1.12, ys = lin(0, max, H - M.b, M.t), bw = (W - M.l - M.r) / items.length
  return <Frame label={label}>
    {ticks(0, max, 5).map(t => <g key={t}><line className="grid" x1={M.l} x2={W - M.r} y1={ys(t)} y2={ys(t)} /><text className="tick" x={M.l - 8} y={ys(t) + 3.5} textAnchor="end">{fmtY(t)}</text></g>)}
    {items.map((it, i) => <g key={it.label}>
      <rect className="bar" x={M.l + i * bw + bw * 0.15} y={ys(it.value)} width={bw * 0.7} height={H - M.b - ys(it.value)} rx="3" />
      <text className="tick" x={M.l + i * bw + bw / 2} y={H - M.b + 16} textAnchor="middle">{it.label}</text>
    </g>)}
    <text className="axis-title" x={(M.l + W - M.r) / 2} y={H - 4} textAnchor="middle">{xTitle}</text>
  </Frame>
}
