export interface CityMeta { id: string; name: string; rows: number; mean_price: number; median_price: number }
export interface Meta {
  cities: CityMeta[]; unsupported: Record<string, number>
  ranges: Record<string, [number, number]>; notes: string[]; currency: string
}
export interface HouseInput { city: string; net_m2: number; rooms: number }
export interface Prediction {
  price: number; currency: string; price_per_m2: number; city: string; input: HouseInput
  city_median_price: number; breakdown: Record<string, number>; disclaimer: string
}
export interface Scores { mae: number; mse: number; rmse: number; r2: number }
export interface Perf {
  algorithm: string; train_rows: number; test_rows: number; n_features: number
  test: Scores; train: Scores; cross_validation: { folds: number; r2_mean: number; r2_std: number; mae_mean: number }
  baseline_mean: Scores; baseline_median: Scores; experiment_log_target: Scores
  residual_hist: { counts: number[]; edges: number[] }
  test_sample: { actual: number; predicted: number; net_m2: number }[]
  negative_predictions_test: number; raw_rows: number; clean_rows: number
  cleaning_steps: { step: string; removed: number; remaining: number }[]
}
export interface Regression {
  intercept: number; coefficients: Record<string, number>; city_coefficients: Record<string, number>
  reference_city: string; equation: string
}
export interface Group { value: number; n: number; mean: number; q1: number; median: number; q3: number }
export interface Analysis {
  rows: number; price_hist: { edges: number[]; counts: number[] }; area_price: [number, number][]
  corr_area_price: number; by_rooms: Group[]
  top_cities: { name: string; median: number; rows: number }[]; sample_note: string
}
export interface Compare { a: Prediction; b: Prediction; diff: { price: number; price_per_m2: number; net_m2: number; rooms: number } }

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response
  try { res = await fetch(url, init) } catch { throw new Error('API’ye bağlanılamadı. Terminalde "uvicorn app.main:app --port 8000" çalışıyor mu?') }
  if (!res.ok) {
    let msg = `Sunucu hatası (${res.status})`
    try {
      const body = await res.json()
      if (typeof body.detail === 'string') msg = body.detail
      else if (Array.isArray(body.detail)) msg = 'Girdi geçersiz: ' + body.detail.map((d: { loc: string[] }) => d.loc.slice(-1)[0]).join(', ')
    } catch { /* gövde okunamadı */ }
    throw new Error(msg)
  }
  return res.json() as Promise<T>
}
const post = (b: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })

export const getMeta = () => request<Meta>('/api/meta')
export const getPerformance = () => request<Perf>('/api/performance')
export const getRegression = () => request<Regression>('/api/regression')
export const getAnalysis = () => request<Analysis>('/api/analysis')
export const predict = (h: HouseInput) => request<Prediction>('/api/predict', post(h))
export const compare = (a: HouseInput, b: HouseInput) => request<Compare>('/api/compare', post({ a, b }))
