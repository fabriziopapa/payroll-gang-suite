// ============================================================
// PAYROLL GANG SUITE — Modulo CRAL · unità di misura (0032)
//
// Le unità stanno in Parametri (stesse regole di server/src/lib/cral.ts).
// Fra unità della stessa grandezza si converte (500 g = 0,5 kg = 5 hg);
// le unità a conteggio (pezzo, cassetta, bottiglia…) no. Le quantità si
// salvano sempre nell'unità di vendita del prodotto: qui si leggono anche
// scritte in un'altra («500 g», «1,047 kg», «1,047+0,488») e si stampano.
// Il registro si carica con lo stato (daStato): le funzioni restano pure
// rispetto ai loro argomenti e si provano da sole (logica.test.ts).
// ============================================================

import type { Grandezza, Prodotto, UnitaMisura } from './tipi'

/** Le unità di partenza (le stesse della migrazione 0032). */
export const UNITA_DI_SISTEMA: readonly UnitaMisura[] = [
  { id: 'pz',  nome: 'Pezzo',       simbolo: 'pz',       grandezza: 'CONTEGGIO', fattore: 1,     decimali: 0, confezionabile: true,  sistema: true, attiva: true, ordine: 1 },
  { id: 'cas', nome: 'Cassetta',    simbolo: 'cassetta', grandezza: 'CONTEGGIO', fattore: 1,     decimali: 0, confezionabile: false, sistema: true, attiva: true, ordine: 2 },
  { id: 'kg',  nome: 'Chilogrammo', simbolo: 'kg',       grandezza: 'MASSA',     fattore: 1,     decimali: 3, confezionabile: true,  sistema: true, attiva: true, ordine: 3 },
  { id: 'hg',  nome: 'Etto',        simbolo: 'hg',       grandezza: 'MASSA',     fattore: 0.1,   decimali: 2, confezionabile: true,  sistema: true, attiva: true, ordine: 4 },
  { id: 'g',   nome: 'Grammo',      simbolo: 'g',        grandezza: 'MASSA',     fattore: 0.001, decimali: 0, confezionabile: true,  sistema: true, attiva: true, ordine: 5 },
  { id: 'lt',  nome: 'Litro',       simbolo: 'lt',       grandezza: 'VOLUME',    fattore: 1,     decimali: 3, confezionabile: true,  sistema: true, attiva: true, ordine: 6 },
  { id: 'cl',  nome: 'Centilitro',  simbolo: 'cl',       grandezza: 'VOLUME',    fattore: 0.01,  decimali: 1, confezionabile: true,  sistema: true, attiva: true, ordine: 7 },
  { id: 'ml',  nome: 'Millilitro',  simbolo: 'ml',       grandezza: 'VOLUME',    fattore: 0.001, decimali: 0, confezionabile: true,  sistema: true, attiva: true, ordine: 8 },
]
export const GRANDEZZE: Record<Grandezza, [string, string]> = {
  MASSA: ['Peso', 'unità base: kg'], VOLUME: ['Volume', 'unità base: litro'], LUNGHEZZA: ['Lunghezza', 'unità base: metro'], CONTEGGIO: ['Conteggio', 'pezzi, cassette, bottiglie: non si convertono'],
}
export const BASE: Record<Grandezza, string> = { MASSA: 'kg', VOLUME: 'l', LUNGHEZZA: 'm', CONTEGGIO: '' }

let registro = new Map<string, UnitaMisura>(UNITA_DI_SISTEMA.map(u => [u.id, u]))
/** Carica le unità di Parametri (quelle di partenza ci sono sempre). */
export function registraUnita(us: readonly UnitaMisura[] | undefined): void {
  registro = new Map([...UNITA_DI_SISTEMA, ...(us ?? [])].map(u => [u.id, u]))
}
/** Un'unità sconosciuta (dato di un'altra installazione) non si converte e non vieta decimali. */
export const unitaDi = (id: string): UnitaMisura =>
  registro.get(id) ?? { id, nome: id, simbolo: id, grandezza: 'CONTEGGIO', fattore: 1, decimali: 3, confezionabile: true, sistema: false, attiva: true, ordine: 99 }
export const misurabile = (u: Pick<UnitaMisura, 'grandezza'>): boolean => u.grandezza !== 'CONTEGGIO'
export const simbolo = (id: string): string => unitaDi(id).simbolo
export const decimaliDi = (id: string): number => unitaDi(id).decimali

/** Quanto vale 1 `da` in `a` (stessa unità o stessa grandezza misurabile), altrimenti null. */
export function fattoreTra(da: string, a: string): number | null {
  if (da === a) return 1
  const x = unitaDi(da), y = unitaDi(a)
  return x.grandezza === y.grandezza && misurabile(x) ? x.fattore / y.fattore : null
}

/** Un numero come si scrive in Italia: virgola, al massimo `dec` decimali, senza zeri in fondo. */
export const fmtNum = (n: number, dec = 3): string => (Number.isInteger(n) ? String(n) : String(+n.toFixed(dec)).replace('.', ','))
/** Plurali dei nomi delle unità a conteggio di partenza («3 cassette»). */
const PLURALI_UNITA: Record<string, string> = { cassetta: 'cassette', pezzo: 'pezzi', bottiglia: 'bottiglie', confezione: 'confezioni', scatola: 'scatole', vasetto: 'vasetti' }
/**
 * Una quantità con la sua unità: «1,5 kg», «3 cassette», «2 bott.». Al pezzo solo il numero
 * (come prima della 0032), a meno di `pezzi`.
 */
export function fmtMisura(n: number, id: string, pezzi = false): string {
  const u = unitaDi(id)
  if (id === 'pz' && !pezzi) return fmtNum(n)
  if (!misurabile(u)) {
    const nome = u.nome.trim().toLowerCase()
    if (id !== 'pz' && PLURALI_UNITA[nome]) return `${fmtNum(n)} ${n === 1 ? nome : PLURALI_UNITA[nome]}`
  }
  return `${fmtNum(n, u.decimali || 3)} ${u.simbolo}`
}

/** L'unità scritta in un testo («g», «kg», «Kg.», «litri»…): simbolo, codice o nome. */
function unitaDaTesto(t: string): UnitaMisura | null {
  const k = t.trim().toLowerCase().replace(/\.$/, '')
  if (!k) return null
  const tutte = [...registro.values()]
  return tutte.find(u => u.simbolo.toLowerCase().replace(/\.$/, '') === k) ?? tutte.find(u => u.id === k)
    ?? tutte.find(u => u.nome.toLowerCase() === k) ?? (k === 'l' || k === 'litri' || k === 'litro' ? registro.get('lt') ?? null : k === 'etti' || k === 'etto' ? registro.get('hg') ?? null : k === 'grammi' ? registro.get('g') ?? null : k === 'kilo' || k === 'chili' || k === 'chilo' ? registro.get('kg') ?? null : null)
}

export type Lettura = { n: number } | { errore: string }
/**
 * Una quantità scritta a mano o in un file, portata nell'unità di vendita del prodotto: «1,5», «500 g»,
 * «1,047+0,488», «1047 g + 488 g». Per un prodotto al pezzo con un contenuto (castagne al pezzo da
 * 1 kg) si può scrivere anche nell'unità del contenuto: «2 kg» = 2 pezzi. Vuoto = 0.
 */
export function leggiMisura(testo: string, p: Pick<Prodotto, 'unita' | 'contenuto' | 'contenutoUm'>): Lettura {
  const t = testo.trim()
  if (!t) return { n: 0 }
  const vendita = unitaDi(p.unita)
  let tot = 0
  for (const pezzo of t.split('+')) {
    const m = pezzo.trim().match(/^(\d+(?:[.,]\d+)?)\s*([^\d\s][^\d]*)?$/)
    if (!m) return { errore: `«${pezzo.trim() || t}» non è una quantità` }
    const n = Number(m[1]!.replace(',', '.'))
    const u = m[2] ? unitaDaTesto(m[2]) : vendita
    if (!u) return { errore: `«${m[2]!.trim()}» non è un'unità di misura` }
    const f = fattoreTra(u.id, vendita.id)
    if (f !== null) { tot += n * f; continue }
    const fc = p.contenuto && vendita.grandezza === 'CONTEGGIO' ? fattoreTra(u.id, p.contenutoUm) : null
    if (fc !== null && p.contenuto) { tot += (n * fc) / p.contenuto; continue }
    return { errore: `${u.simbolo} non si converte in ${vendita.simbolo}` }
  }
  const n = Math.round(tot * 1e6) / 1e6
  if (vendita.decimali === 0 && !Number.isInteger(n)) return { errore: `serve un numero intero di ${vendita.simbolo}` }
  return { n: vendita.decimali ? Math.round(n * 10 ** vendita.decimali) / 10 ** vendita.decimali : n }
}
