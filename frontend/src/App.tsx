import { AppProvider, ROUTES, go, useApp } from './store'
import MapPage from './pages/MapPage'
import BuildPage from './pages/BuildPage'
import ComparePage from './pages/ComparePage'
import AnalysisPage from './pages/AnalysisPage'
import ModelPage from './pages/ModelPage'
import AboutPage from './pages/AboutPage'

function Shell() {
  const { meta, err, reload, route } = useApp()
  const page = { harita: <MapPage />, ev: <BuildPage />, karsilastir: <ComparePage />, analiz: <AnalysisPage />, model: <ModelPage />, hakkinda: <AboutPage /> }[route]
  return (
    <div className="app">
      <header>
        <div className="brand"><span className="logo">EVA</span><div><h1>Türkiye Akıllı Ev Değerleme Sistemi</h1><p>AI-Powered Real Estate Valuation &amp; Simulation · Doğrusal Regresyon</p></div></div>
        <nav>{ROUTES.map(r => <a key={r.id} href={`#/${r.id}`} className={route === r.id ? 'active' : ''} onClick={e => { e.preventDefault(); go(r.id) }}>{r.label}</a>)}</nav>
      </header>
      {err && <div className="notice error">{err} <button onClick={reload}>Tekrar dene</button></div>}
      {!meta && !err && <div className="notice">Model bilgisi yükleniyor…</div>}
      {meta && page}
      <footer>EVA · Bu uygulama bir üniversite dersi projesidir; tahminler bilgilendirme amaçlıdır ve kesin satış değeri değildir.</footer>
    </div>
  )
}
export default function App() { return <AppProvider><Shell /></AppProvider> }
