// Backend'deki normalize_city ile aynı kural: 'İstanbul', 'istanbul ' ve 'ISTANBUL' aynı il sayılır.
const ALIAS: Record<string, string> = {
  afyon: 'afyonkarahisar', icel: 'mersin', urfa: 'sanliurfa', antep: 'gaziantep',
  maras: 'kahramanmaras', 'k.maras': 'kahramanmaras', 'k. maras': 'kahramanmaras',
}

export function normalizeCity(value: string): string {
  const s = value.trim().toLowerCase().replace(/ı/g, 'i').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  const clean = s.split(/\s+/).join(' ')
  return ALIAS[clean] ?? clean
}

export const fmtTL = (v: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(v) + ' TL'
export const fmtMn = (v: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(v / 1e6) + ' Mn TL'
export const fmtMilyon = (v: number) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v / 1e6) + ' milyon TL'
export const fmtInt = (v: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(v)

/** Türkçe bulunma eki: İzmir'de, Antalya'da, Kars'ta, Denizli'de. */
export function locative(name: string): string {
  const s = name.toLocaleLowerCase('tr-TR'), vowels = [...s].filter(ch => 'aeıioöuü'.includes(ch))
  const v = vowels[vowels.length - 1] ?? 'e', back = 'aıou'.includes(v)
  const hard = 'çfhkpsşt'.includes(s[s.length - 1])
  return `${name}'${hard ? 't' : 'd'}${back ? 'a' : 'e'}`
}
