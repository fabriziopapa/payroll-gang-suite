// ============================================================
// PAYROLL GANG SUITE — Modulo CRAL · regole pure del client
//
// Conti, partecipanti, sconti, turni, magazzino e quote. Nessun React,
// nessuna rete: si provano da sole (logica.test.ts). Importi sempre in
// centesimi interi.
// ============================================================

import { ESIGENZE } from './contatti'
import { decimaliDi, fmtMisura, fmtNum, misurabile, simbolo, unitaDi } from './unita'
import type {
  CatSconto, Db, Formato, Iniziativa, Modalita, ParametriTessera, PatchScelta, Persona, Prodotto, Relazione, Richiesta,
  ScontoPers, ScontoRegola, StatoPeriodo, TipoPersona, QuotaSocio, StatoQuota, Gruppo, RegolaStato, StatoEvento,
} from './tipi.ts'

// ── Testo e date ─────────────────────────────────────────────
export const norm = (s: unknown): string => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
  .replace(/[^A-Z0-9' @._-]/g, ' ').replace(/\s+/g, ' ').trim()
export const oggi = (): string => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const fmtData = (iso: string | null | undefined): string => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—')
export const ggmm = (iso: string): string => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '')
/** Età compiuta in anni alla data `al` (ISO). Vuota se manca la data di nascita. */
export function eta(nascita: string | null | undefined, al: string = oggi()): number | '' {
  if (!nascita) return ''
  const [y = 0, m = 0, g = 0] = nascita.split('-').map(Number)
  const [Y = 0, M = 0, G = 0] = al.slice(0, 10).split('-').map(Number)
  return Y - y - (M < m || (M === m && G < g) ? 1 : 0)
}
/** Data da file: 19580307, 07/03/1958, 1958-03-07. */
export function leggiData(v: unknown): string | null {
  const t = String(v ?? '').trim()
  let m: RegExpMatchArray | null
  if ((m = t.match(/^(\d{4})(\d{2})(\d{2})$/))) return `${m[1]}-${m[2]}-${m[3]}`
  if ((m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) return `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`
  if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`
  return null
}
export const nominativo = (s: Pick<Persona, 'cognome' | 'nome'>): string => `${s.cognome} ${s.nome}`.trim()

// ── Importi ──────────────────────────────────────────────────
export const fmtImp = (c: number): string => (c / 100).toFixed(2).replace('.', ',')
export const fmtEuro = (c: number): string => `${(c / 100).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
export function parseEuro(t: unknown): number | null {
  let s = String(t ?? '').trim().replace('€', '').trim()
  if (!s) return null
  s = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s
  const n = Number(s)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null
}
/** Una quantità: fino a tre decimali (1,047 kg), senza zeri in fondo. */
export const fmtQ = (n: number): string => fmtNum(n, 3)

// ── Persone ──────────────────────────────────────────────────
export const TIPOLOGIE: Record<TipoPersona, [string, 'nuovo' | 'cf' | 'cyan' | 'fam', string]> = {
  SD:  ['Socio dipendente', 'nuovo', "Dipendente iscritto al CRAL: ID = matricola dell'anagrafica PGS"],
  SE:  ['Socio esterno', 'cf', 'Iscritto al CRAL ma non dipendente: anagrafato a mano o da import, va validato'],
  EST: ['Esterno', 'cyan', 'Non è socio: partecipa solo agli eventi aperti agli esterni o a cui viene aggiunto'],
  FAM: ['Familiare', 'fam', 'Coniuge o figlio/figlia di uno o più soci o esterni'],
}
export const RELAZIONI: Record<Relazione, string> = { CONIUGE: 'Coniuge', FIGLIO: 'Figlio/Figlia' }
export const STATI: Record<Persona['stato'], string> = { ATTIVO: 'Attivo', DA_VALIDARE: 'Da validare', RIFIUTATO: 'Rifiutato', CESSATO: 'Cessato', ELIMINATO: 'Eliminato' }
/** Soci dipendenti e soci esterni attivi: il totale dei soci. */
export const totaleSoci = (db: Db): number => db.soci.filter(s => eSocio(s) && s.stato === 'ATTIVO').length
export const GRUPPI: TipoPersona[] = ['SD', 'SE', 'EST', 'FAM']
export const eSocio = (s: Pick<Persona, 'tipo'>): boolean => s.tipo === 'SD' || s.tipo === 'SE'
export const persona = (db: Db, id: string | null | undefined): Persona | undefined => (id ? db.perId.get(id) : undefined)
export const sedeNome = (db: Db, id: string | null | undefined): string => db.sedi.find(s => s.id === id)?.nome ?? 'Sede non indicata'
export const sedeBreve = (nome: string): string => nome.replace(/^Sede (di|del) /, '')

export interface LegameRisolto { socio: string; relazione: Relazione; s: Persona }
/** Un familiare è legato a uno o più soci (dipendenti o esterni), ciascuno con la sua relazione. */
export const sociDi = (db: Db, s: Persona): LegameRisolto[] =>
  s.tipo !== 'FAM' ? [] : s.legami.flatMap(l => { const p = persona(db, l.socio); return p ? [{ ...l, s: p }] : [] })
export const familiariDi = (db: Db, socioId: string): Persona[] => db.soci.filter(x => x.tipo === 'FAM' && x.legami.some(l => l.socio === socioId))
export const relDi = (fam: Persona, socioId: string): Relazione | undefined => fam.legami.find(l => l.socio === socioId)?.relazione
/** Un familiare vale solo finché almeno uno dei suoi soci è attivo. */
export const rifAttivo = (db: Db, s: Persona): boolean => s.tipo !== 'FAM' || s.legami.some(l => persona(db, l.socio)?.stato === 'ATTIVO')

// ── Familiari di esterni (26.11.11.3) ────────────────────────
/**
 * Familiare «di esterno»: i suoi riferimenti attivi sono solo esterni (se
 * nessuno è attivo, conta il tipo di tutti). Un familiare con almeno un
 * socio attivo resta «dei soci». Non è una tipologia: si ricava dai legami.
 */
export function famDiEsterno(db: Db, s: Persona): boolean {
  if (s.tipo !== 'FAM') return false
  const ls = sociDi(db, s)
  if (!ls.length) return false
  const att = ls.filter(l => l.s.stato === 'ATTIVO')
  return (att.length ? att : ls).every(l => !eSocio(l.s))
}
/** Il gruppo di partecipanti di una persona: FEX per i familiari di esterni. */
export const gruppoDi = (db: Db, s: Persona): Gruppo => (famDiEsterno(db, s) ? 'FEX' : s.tipo)
export const GRUPPI_EVENTO: Gruppo[] = ['SD', 'SE', 'EST', 'FAM', 'FEX']
export const NOMI_GRUPPO: Record<Gruppo, string> = { SD: 'Soci dipendenti', SE: 'Soci esterni', EST: 'Esterni', FAM: 'Familiari dei soci', FEX: 'Familiari di esterni' }
/** Nome della tipologia da mostrare: «Familiare di esterno» quando lo è. */
export const nomeTipologia = (db: Db | null | undefined, s: Persona): string => (db && famDiEsterno(db, s) ? 'Familiare di esterno' : TIPOLOGIE[s.tipo][0])

// ── Partecipanti e riepiloghi ────────────────────────────────
/**
 * GRUPPI: tutte le persone attive delle tipologie scelte, nelle sedi coinvolte,
 *   più quelle aggiunte una per una (26.11.14.2), che restano della loro
 *   tipologia e non passano dal filtro delle sedi;
 * SINGOLI: solo le persone aggiunte una per una (a mano o da file).
 */
export const nelGruppo = (db: Db, ini: Iniziativa, s: Persona): boolean =>
  ini.modoPart !== 'SINGOLI' && ini.gruppi.includes(gruppoDi(db, s)) && (!ini.sedi.length || (s.sede !== null && ini.sedi.includes(s.sede)))
export function destinatari(db: Db, ini: Iniziativa): Persona[] {
  const part = new Set(ini.partecipanti)
  return db.soci.filter(s => s.stato === 'ATTIVO' && rifAttivo(db, s) && (part.has(s.id) || nelGruppo(db, ini, s)))
}
/** Evento per gruppi: chi partecipa solo perché aggiunto a mano (fuori dai gruppi o dalle sedi dell'evento). */
export const aggiunti = (db: Db, ini: Iniziativa): Persona[] =>
  ini.modoPart === 'SINGOLI' ? [] : destinatari(db, ini).filter(s => !nelGruppo(db, ini, s))
const NOMI_GRUPPI: Record<Gruppo, string> = { SD: 'soci dipendenti', SE: 'soci esterni', EST: 'esterni', FAM: 'familiari dei soci', FEX: 'familiari di esterni' }
export const descrPart = (ini: Iniziativa, nAggiunti = 0): string => ini.modoPart === 'SINGOLI'
  ? `${ini.partecipanti.length} partecipanti singoli`
  : `${ini.gruppi.map(g => NOMI_GRUPPI[g]).join(' + ')} · ${ini.sedi.length ? `${ini.sedi.length} sedi` : 'tutte le sedi'}${nAggiunti ? ` · + ${nAggiunti} ${nAggiunti === 1 ? 'aggiunto' : 'aggiunti'}` : ''}`

// ── Sede di consegna (26.11.23.1) ────────────────────────────
/** Le modalità in cui si consegna per sede (le stesse del server). */
export const MODALITA_CON_LUOGO: readonly Modalita[] = ['SCELTA', 'NESSUNA', 'ORDINE']
export const conLuogo = (m: Modalita): boolean => MODALITA_CON_LUOGO.includes(m)
/** Dove ritira la persona in questo evento: la sede di consegna, se c'è, altrimenti la sede di lavoro. */
export function sedeConsegna(ini: Pick<Iniziativa, 'modalita' | 'scelte'>, s: Pick<Persona, 'id' | 'sede'>): string | null {
  return (conLuogo(ini.modalita) ? ini.scelte[s.id]?.luogo : undefined) || s.sede
}
/** La persona ritira in una sede diversa dalla sua sede di lavoro. */
export const consegnaAltrove = (ini: Pick<Iniziativa, 'modalita' | 'scelte'>, s: Pick<Persona, 'id' | 'sede'>): boolean => sedeConsegna(ini, s) !== s.sede

export interface Riepilogo { colonne: string[]; righe: Array<[string, Record<string, number>]>; dest: Persona[] }
/** Pivot sede di consegna × scelta (o destinatari, senza scelta), nell'ordine delle sedi. */
export function riepilogo(db: Db, ini: Iniziativa, mancantiComePred: boolean): Riepilogo {
  const dest = destinatari(db, ini)
  const conScelta = ini.modalita === 'SCELTA'
  const colonne = conScelta ? [...ini.opzioni.map(o => o.id), '__NONE'] : ['__ADES']
  const righe = new Map<string, Record<string, number>>()
  for (const s of dest) {
    const k = sedeConsegna(ini, s) ?? '__NOSEDE'
    let r = righe.get(k)
    if (!r) { r = Object.fromEntries(colonne.map(c => [c, 0])); righe.set(k, r) }
    if (!conScelta) { r['__ADES'] = (r['__ADES'] ?? 0) + 1; continue }
    let o = ini.scelte[s.id]?.opz
    if (!o && mancantiComePred && ini.predefinita) o = ini.predefinita
    const c = o && o in r ? o : '__NONE'
    r[c] = (r[c] ?? 0) + 1
  }
  const ordine = [...db.sedi.map(s => s.id), '__NOSEDE']
  return { colonne, righe: [...righe.entries()].sort((a, b) => ordine.indexOf(a[0]) - ordine.indexOf(b[0])), dest }
}

// ── Ordini ───────────────────────────────────────────────────
export const qta = (ini: Iniziativa, sid: string, pid: string): number => ini.scelte[sid]?.q?.[pid] ?? 0

// ── Prezzo a misura e prezzo definitivo (26.12.05) ───────────
// Il dovuto di una riga è l'importo a mano, se c'è; altrimenti la quantità reale (per i prodotti a
// misura, se pesata) o quella ordinata, per il prezzo definitivo (se c'è) o il prezzo. Senza peso e
// senza importo a mano una riga a misura è «a stima».
/** Il prezzo che vale adesso: quello della fattura, se c'è. */
export const prezzoDi = (p: Pick<Prodotto, 'prezzo' | 'prezzoDef'>): number => p.prezzoDef ?? p.prezzo
/** La quantità reale scritta per una persona (solo prodotti a misura), o undefined. */
export const qtaReale = (ini: Pick<Iniziativa, 'scelte'>, sid: string, p: Pick<Prodotto, 'id' | 'aMisura'>): number | undefined =>
  p.aMisura ? ini.scelte[sid]?.qr?.[p.id] : undefined
/** L'importo a mano di una riga, o undefined. */
export const importoMano = (ini: Pick<Iniziativa, 'scelte'>, sid: string, pid: string): number | undefined => ini.scelte[sid]?.ir?.[pid]
/** La quantità su cui si paga: la reale, se c'è, altrimenti l'ordinata. */
export const qtaConto = (ini: Iniziativa, sid: string, p: Prodotto): number => qtaReale(ini, sid, p) ?? qta(ini, sid, p.id)
/** Il dovuto lordo di una riga (centesimi). */
export function importoRiga(ini: Iniziativa, sid: string, p: Prodotto): number {
  if (!(qta(ini, sid, p.id) > 0)) return 0
  return importoMano(ini, sid, p.id) ?? Math.round(qtaConto(ini, sid, p) * prezzoDi(p))
}
/** Il lordo previsto all'ordine: quantità ordinata × prezzo. */
export const previstoRiga = (ini: Iniziativa, sid: string, p: Prodotto): number => Math.round(qta(ini, sid, p.id) * p.prezzo)
/** Riga a misura ordinata e non ancora pesata (né con l'importo a mano). */
export const daPesare = (ini: Iniziativa, sid: string, p: Prodotto): boolean =>
  !!p.aMisura && qta(ini, sid, p.id) > 0 && qtaReale(ini, sid, p) === undefined && importoMano(ini, sid, p.id) === undefined
export const aStima = (ini: Iniziativa, sid: string): boolean => ini.prodotti.some(p => daPesare(ini, sid, p))
/** La riga è cambiata rispetto al previsto (peso, prezzo definitivo o importo a mano). */
export const rigaConguagliata = (ini: Iniziativa, sid: string, p: Prodotto): boolean => importoRiga(ini, sid, p) !== previstoRiga(ini, sid, p)
export const totaleSocio = (ini: Iniziativa, sid: string): number => ini.prodotti.reduce((a, p) => a + importoRiga(ini, sid, p), 0)
export const previstoSocio = (ini: Iniziativa, sid: string): number => ini.prodotti.reduce((a, p) => a + previstoRiga(ini, sid, p), 0)
/** L'evento ha prodotti a misura o prezzi definitivi: si mostrano previsto e definitivo. */
export const conConguaglio = (ini: Pick<Iniziativa, 'prodotti'>): boolean => ini.prodotti.some(p => p.aMisura || p.prezzoDef != null)
export const tipNome = (db: Db, id: string): string => db.tipologie.find(t => t.id === id)?.nome ?? id
export const prodLabel = (db: Db, p: Prodotto): string => `${tipNome(db, p.tipologia)} · ${p.nome}`
/** «/kg», «/hg», «/cassetta»; al pezzo niente. */
export const perUnita = (p: Pick<Prodotto, 'unita'>): string => {
  if (p.unita === 'pz') return ''
  const u = unitaDi(p.unita)
  return `/${misurabile(u) ? u.simbolo : u.nome.toLowerCase()}`
}
/** 0032: le quantità hanno i decimali se li ammette l'unità (kg, litri, etti…). */
export const conDecimali = (p: Pick<Prodotto, 'unita'>): boolean => decimaliDi(p.unita) > 0
/** Una quantità di un prodotto con la sua unità, come si stampa: «1,5 kg», «3 cassette», al pezzo il solo numero. */
export const fmtQuantita = (p: Pick<Prodotto, 'unita'>, n: number): string => fmtMisura(n, p.unita)
/** Prodotti raggruppati per tipologia, nell'ordine in cui compaiono: per le intestazioni a due livelli. */
export function gruppiProdotti(ini: Iniziativa): Array<{ tip: string; prod: Prodotto[] }> {
  const g: Array<{ tip: string; prod: Prodotto[] }> = []
  for (const p of ini.prodotti) { const u = g[g.length - 1]; if (u && u.tip === p.tipologia) u.prod.push(p); else g.push({ tip: p.tipologia, prod: [p] }) }
  return g
}
export const contenutoTot = (p: Prodotto, n: number): number | null => (p.contenuto ? n * p.contenuto : null)
export const pezziSocio = (ini: Iniziativa, sid: string): number => ini.prodotti.reduce((a, p) => a + qta(ini, sid, p.id), 0)
export const haOrdinato = (ini: Iniziativa, sid: string): boolean => pezziSocio(ini, sid) > 0

// ── Confezioni (26.11.25) ────────────────────────────────────
// Un prodotto può avere dei formati (es. castagne in sacchi da 1 e da 2 kg). A ogni persona si propone
// il numero minimo di confezioni che fa esattamente la sua quantità; se non si può, il più possibile e
// il resto «non confezionabile». Si sceglie anche a mano (Scelta.conf): allora la quantità è la somma.
/** Unità in cui si misura un prodotto (e i suoi formati): il simbolo dell'unità di vendita. */
export const umDi = (p: Pick<Prodotto, 'unita'>): string => simbolo(p.unita)
/** I formati validi di un prodotto: con un'unità che non ammette confezioni (a cassetta) non ce ne sono. */
export const formati = (p: Prodotto): Formato[] => (!unitaDi(p.unita).confezionabile ? [] : (p.confezioni ?? []).filter(f => f.q > 0))
export const nomeConfezione = (db: Pick<Db, 'confezioni'>, id: string): string => db.confezioni.find(c => c.id === id)?.nome ?? id
/** «Sacco 2 kg» */
/**
 * 26.11.25.3: un prodotto al pezzo con un contenuto (es. castagne «al pezzo» da 1 kg) mostra formati,
 * resti e totali delle confezioni nell'unità del contenuto. Nei dati i formati restano in pezzi.
 */
const perContenuto = (p: Pick<Prodotto, 'unita' | 'contenuto'>): boolean => !misurabile(unitaDi(p.unita)) && !!p.contenuto
/** Unità in cui si leggono i formati: quella del contenuto per i prodotti al pezzo che ne hanno uno. */
export const umFormato = (p: Pick<Prodotto, 'unita' | 'contenuto' | 'contenutoUm'>): string => (perContenuto(p) ? simbolo(p.contenutoUm) : umDi(p))
/** Una quantità nell'unità di vendita, portata nell'unità dei formati (pezzi × contenuto). */
export const misura = (p: Pick<Prodotto, 'unita' | 'contenuto'>, n: number): number => (perContenuto(p) ? Math.round(n * p.contenuto! * 1000) / 1000 : n)
export const etichettaFormato = (db: Pick<Db, 'confezioni'>, p: Prodotto, f: Formato): string => `${nomeConfezione(db, f.tipo)} ${fmtQ(misura(p, f.q))} ${umFormato(p)}`

/**
 * Il minimo di confezioni che fa esattamente `q` con le misure date; se non si può, quelle che si
 * avvicinano di più per difetto e il resto. Si conta in centesimi (0,5 kg = 50).
 */
export function componi(q: number, misure: number[]): { n: number[]; resto: number } {
  const S = misure.map(m => Math.round(m * 100)), n = misure.map(() => 0)
  let T = Math.max(0, Math.round(q * 100))
  // quantità enormi: il grosso col formato più grande, il calcolo esatto sull'ultimo tratto
  const big = Math.max(0, ...S), kb = S.indexOf(big), LIM = 200_000
  if (big > 0 && T > LIM) { const k = Math.min(Math.floor((T - LIM) / big) + 1, Math.floor(T / big)); n[kb] = k; T -= k * big }
  const INF = 1e9, dp = new Array<number>(T + 1).fill(INF), da = new Array<number>(T + 1).fill(-1)
  dp[0] = 0
  for (let t = 1; t <= T; t++) for (let i = 0; i < S.length; i++) {
    const s = S[i]!
    if (s > 0 && s <= t && dp[t - s]! + 1 < dp[t]!) { dp[t] = dp[t - s]! + 1; da[t] = i }
  }
  let b = T
  while (b > 0 && dp[b] === INF) b--
  for (let t = b; t > 0; t -= S[da[t]!]!) n[da[t]!]!++
  return { n, resto: (T - b) / 100 }
}

export interface ConfPersona { n: Record<string, number>; resto: number; mano: boolean }
/** Le confezioni di una persona per un prodotto (null: il prodotto non ha formati o la persona non l'ha ordinato). */
export function confezioniDi(ini: Pick<Iniziativa, 'scelte'>, sid: string, p: Prodotto): ConfPersona | null {
  const fs = formati(p)
  const q = ini.scelte[sid]?.q?.[p.id] ?? 0
  if (!fs.length || q <= 0) return null
  const m = ini.scelte[sid]?.conf?.[p.id]
  if (m) {
    const n = Object.fromEntries(fs.map(f => [f.id, m[f.id] ?? 0]))
    const tot = fs.reduce((a, f) => a + (n[f.id] ?? 0) * f.q, 0)
    return { n, resto: Math.max(0, Math.round((q - tot) * 100) / 100), mano: true }
  }
  const r = componi(q, fs.map(f => f.q))
  return { n: Object.fromEntries(fs.map((f, i) => [f.id, r.n[i] ?? 0])), resto: r.resto, mano: false }
}
/** «2×2 kg + 1×1 kg» (per il tag sotto la quantità). */
export const breveConfezioni = (p: Prodotto, c: ConfPersona): string =>
  formati(p).filter(f => c.n[f.id]).map(f => `${c.n[f.id]}×${fmtQ(misura(p, f.q))} ${umFormato(p)}`).join(' + ')
/** «2 Sacco 2 kg + 1 Sacco 1 kg» (report e titoli). */
export const testoConfezioni = (db: Pick<Db, 'confezioni'>, p: Prodotto, c: ConfPersona): string =>
  [...formati(p).filter(f => c.n[f.id]).map(f => `${c.n[f.id]} × ${etichettaFormato(db, p, f)}`), ...(c.resto > 0 ? [`${fmtQ(misura(p, c.resto))} ${umFormato(p)} non confezionabili`] : [])].join(' + ')
/** Confezioni di più persone sommate: per formato e il resto. */
export function sommaConfezioni(ini: Pick<Iniziativa, 'scelte'>, sids: string[], p: Prodotto): ConfPersona {
  const out: ConfPersona = { n: Object.fromEntries(formati(p).map(f => [f.id, 0])), resto: 0, mano: false }
  for (const sid of sids) {
    const c = confezioniDi(ini, sid, p)
    if (!c) continue
    for (const [k, v] of Object.entries(c.n)) out.n[k] = (out.n[k] ?? 0) + v
    out.resto = Math.round((out.resto + c.resto) * 100) / 100
  }
  return out
}
/**
 * Colonne di una tabella per sede o per persona: la quantità di ogni prodotto e, per i prodotti con formati,
 * subito dopo una colonna per formato (più «non confezionato» se a qualcuno resta qualcosa fuori).
 */
/** 26.12.05: `reale` = per un prodotto a misura, la quantità vera (pesata dove c'è, altrimenti l'ordinata). */
export interface ColonnaOrdine { p: Prodotto; f: Formato | null; resto: boolean; reale?: boolean }
export function colonneOrdine(ini: Iniziativa, sids: string[]): ColonnaOrdine[] {
  return ini.prodotti.flatMap(p => {
    const fs = formati(p)
    const pesato = !!p.aMisura && sids.some(sid => qtaReale(ini, sid, p) !== undefined)
    const coda = pesato ? [{ p, f: null, resto: false, reale: true }] : []
    if (!fs.length) return [{ p, f: null, resto: false }, ...coda]
    const r = sids.some(sid => (confezioniDi(ini, sid, p)?.resto ?? 0) > 0)
    return [{ p, f: null, resto: false }, ...fs.map(f => ({ p, f, resto: false })), ...(r ? [{ p, f: null, resto: true }] : []), ...coda]
  })
}
/** Chiave unica di una colonna (per React). */
export const chiaveColonna = (c: ColonnaOrdine): string => `${c.p.id}|${c.f?.id ?? (c.resto ? 'R' : c.reale ? 'Q' : '')}`
/** Sottotitolo di una colonna: «totale kg», «Sacco 2 kg», «non confezionato» (vuoto per i prodotti senza formati). */
export const sottoColonna = (db: Pick<Db, 'confezioni'>, c: ColonnaOrdine): string =>
  c.reale ? `reale ${umDi(c.p)}` : c.f ? etichettaFormato(db, c.p, c.f) : c.resto ? 'non confezionato' : formati(c.p).length ? `totale ${umDi(c.p)}` : c.p.aMisura && c.p.unita !== 'pz' ? `ordinato ${umDi(c.p)}` : ''
/** Il valore di una colonna come si stampa: il resto con l'unità, zero come «0» (o vuoto se `vuotoSeZero`). */
export function cellaColonna(ini: Iniziativa, sids: string[], c: ColonnaOrdine, vuotoSeZero = false): string {
  const v = valoreColonna(ini, sids, c)
  if (!v) return vuotoSeZero ? '' : '0'
  return c.resto ? `${fmtQ(misura(c.p, v))} ${umFormato(c.p)}` : fmtQ(v)
}
/** Plurali dei tipi di partenza; per gli altri «26 × Rete». */
const PLURALI: Record<string, [string, string]> = {
  sacco: ['sacco', 'sacchi'], pacco: ['pacco', 'pacchi'], latta: ['latta', 'latte'], cartone: ['cartone', 'cartoni'],
  bottiglia: ['bottiglia', 'bottiglie'], vaschetta: ['vaschetta', 'vaschette'], cassetta: ['cassetta', 'cassette'], scatola: ['scatola', 'scatole'],
}
/** «26 sacchi», «1 pacco», «3 × Rete». */
export function contaConfezioni(db: Pick<Db, 'confezioni'>, tipo: string, n: number): string {
  const nome = nomeConfezione(db, tipo), pl = PLURALI[nome.trim().toLowerCase()]
  return pl ? `${n} ${n === 1 ? pl[0] : pl[1]}` : `${n} × ${nome}`
}
/** Il valore di una colonna per un gruppo di persone: quantità, confezioni di un formato o resto. */
export function valoreColonna(ini: Iniziativa, sids: string[], c: ColonnaOrdine): number {
  if (c.reale) return Math.round(sids.reduce((a, sid) => a + (qta(ini, sid, c.p.id) > 0 ? qtaConto(ini, sid, c.p) : 0), 0) * 1000) / 1000
  if (!c.f && !c.resto) return Math.round(sids.reduce((a, sid) => a + qta(ini, sid, c.p.id), 0) * 1000) / 1000
  const s = sommaConfezioni(ini, sids, c.p)
  return c.resto ? s.resto : s.n[c.f!.id] ?? 0
}

// ── Saldo: versato in parte, in più, restituito (26.12.05) ───
// Saldo = dovuto − versato + restituito. Positivo: manca ancora; negativo: versato in più (da restituire).
export type StatoSaldo = 'NULLA' | 'DA_PAGARE' | 'PARZIALE' | 'SALDATO' | 'IN_PIU' | 'RESTITUITO'
export interface Saldo { dovuto: number; versato: number; reso: number; saldo: number; stato: StatoSaldo }
export function saldoDi(dovuto: number, versato: number, reso = 0): Saldo {
  const saldo = dovuto - versato + reso
  const stato: StatoSaldo = !dovuto && !versato && !reso ? 'NULLA'
    : saldo > 0 ? (versato > 0 ? 'PARZIALE' : 'DA_PAGARE')
      : saldo < 0 ? 'IN_PIU' : reso > 0 ? 'RESTITUITO' : 'SALDATO'
  return { dovuto, versato, reso, saldo, stato }
}
/** «da pagare 18,00 €», «manca 8,00 €», «saldato», «in più 5,00 €», «restituiti 5,00 €». */
export function testoSaldo(s: Saldo): string {
  switch (s.stato) {
    case 'NULLA': return '—'
    case 'DA_PAGARE': return `da pagare ${fmtEuro(s.saldo)}`
    case 'PARZIALE': return `manca ${fmtEuro(s.saldo)}`
    case 'IN_PIU': return `in più ${fmtEuro(-s.saldo)}`
    case 'RESTITUITO': return `restituiti ${fmtEuro(s.reso)}`
    default: return 'saldato'
  }
}
/** Lo stesso, per report e CSV: «manca 8,00», «in più 5,00». */
export function testoSaldoBreve(s: Saldo): string {
  switch (s.stato) {
    case 'NULLA': return ''
    case 'DA_PAGARE': case 'PARZIALE': return `manca ${fmtImp(s.saldo)}`
    case 'IN_PIU': return `in più ${fmtImp(-s.saldo)}`
    case 'RESTITUITO': return 'restituito'
    default: return 'saldato'
  }
}
/**
 * Un importo scritto a mano nel campo «Versato»: «30» o «30,00» sostituisce, «+8» si somma a quello
 * registrato, «-5» lo toglie. Vuoto = 0. null = non valido.
 */
export function leggiImporto(t: string, prima: number): number | null {
  const s = t.trim()
  if (!s) return 0
  const m = s.match(/^([+-])\s*(.+)$/)
  const v = parseEuro(m ? m[2]! : s)
  if (v === null) return null
  const n = !m ? v : m[1] === '+' ? prima + v : prima - v
  return n < 0 ? null : n
}

// ── Sconti ───────────────────────────────────────────────────
// Due livelli: regola per tipologia (nell'evento) e sconto personale sulla
// persona o sulla richiesta, che sostituisce la regola (anche «nessuno»).
export const CAT_SC: Record<CatSconto, string> = { SD: 'Soci dipendenti', SE: 'Soci esterni', DIP: 'Dipendenti non soci', EST: 'Esterni', FAM: 'Familiari' }
export const CAT_SCONTO_1: Record<CatSconto, string> = { SD: 'socio dipendente', SE: 'socio esterno', DIP: 'dipendente non socio', EST: 'esterno', FAM: 'familiare' }
export const catDiModo = (mod: Modalita): CatSconto[] => (mod === 'TURNI' ? ['SD', 'SE', 'DIP', 'EST'] : ['SD', 'SE', 'DIP', 'EST', 'FAM'])
export const unitaSconto = (mod: Modalita): string => (mod === 'TURNI' ? 'a settimana' : mod === 'MAGAZZINO' ? 'a biglietto' : 'a ordine')
export const fmtSconto = (sc: ScontoRegola | ScontoPers | null | undefined): string =>
  !sc || sc.tipo === 'NO' || !sc.val ? '' : sc.tipo === '%' ? `−${sc.val}%` : `−${fmtEuro(sc.val)}`
export function applicaSconto(lordo: number, sc: ScontoRegola | ScontoPers | null | undefined, n = 1): number {
  if (!sc || sc.tipo === 'NO' || !sc.val) return lordo
  return sc.tipo === '%' ? Math.round(lordo * (100 - sc.val) / 100) : Math.max(0, lordo - sc.val * n)
}
export const regolaCat = (ini: Iniziativa, cat: CatSconto): ScontoRegola | null => { const r = ini.sconti[cat]; return r && r.val ? r : null }
/** Categoria per lo sconto: socio attivo = la sua tipologia, con matricola = dipendente non socio, altrimenti esterno. */
export const catSconto = (p: Persona | null | undefined): Exclude<CatSconto, 'FAM'> =>
  !p ? 'EST' : eSocio(p) && p.stato === 'ATTIVO' ? (p.tipo as 'SD' | 'SE') : p.matricola ? 'DIP' : 'EST'
/**
 * Categoria di una persona per gli sconti degli eventi. Il familiare di un
 * esterno ha la categoria del suo esterno (Esterno, o Dipendente non socio se
 * ha la matricola): lo sconto «Familiari» è dei familiari dei soci (26.11.11.3).
 */
export function catPersona(s: Persona | null | undefined, db?: Db): CatSconto {
  if (!s) return 'EST'
  if (s.tipo !== 'FAM') return catSconto(s)
  if (!db || !famDiEsterno(db, s)) return 'FAM'
  const ls = sociDi(db, s)
  return catSconto((ls.find(l => l.s.stato === 'ATTIVO') ?? ls[0])?.s)
}
export const persDi = (ini: Iniziativa, sid: string): ScontoPers | null => ini.scelte[sid]?.scontoPers ?? null
export const conScontiIni = (ini: Iniziativa): boolean =>
  catDiModo(ini.modalita).some(k => regolaCat(ini, k)) || Object.values(ini.scelte).some(v => v.scontoPers) || ini.richieste.some(r => r.sconto)
export function riassuntoSconti(ini: Iniziativa): string {
  const g = new Map<string, string[]>()
  for (const k of catDiModo(ini.modalita)) { const r = regolaCat(ini, k); if (r) { const f = fmtSconto(r); g.set(f, [...(g.get(f) ?? []), CAT_SC[k].toLowerCase()]) } }
  return [...g.entries()].map(([f, l]) => `${l.join(', ')} ${f}`).join(' · ')
}
export const etichettaPers = (p: ScontoPers | null, regola: ScontoRegola | null): string =>
  p ? (p.tipo === 'NO' ? 'nessuno sconto (a mano)' : `${fmtSconto(p)} a mano`) : (regola ? `auto ${fmtSconto(regola)}` : 'sconto…')
export const descrScontoPers = (p: ScontoPers): string => (p.tipo === 'NO' ? 'nessuno (a mano)' : `${fmtSconto(p)} (a mano)`)

export const scontoOrdine = (db: Db, ini: Iniziativa, sid: string): ScontoRegola | ScontoPers | null =>
  persDi(ini, sid) ?? regolaCat(ini, catPersona(persona(db, sid), db))
export const nettoSocio = (db: Db, ini: Iniziativa, sid: string): number => applicaSconto(totaleSocio(ini, sid), scontoOrdine(db, ini, sid))
/** Il netto previsto all'ordine (prima di pesi, fattura e importi a mano). */
export const previstoNetto = (db: Db, ini: Iniziativa, sid: string): number => applicaSconto(previstoSocio(ini, sid), scontoOrdine(db, ini, sid))
/** Dovuto di una persona: il netto, se ha ordinato. */
export const dovutoOrdine = (db: Db, ini: Iniziativa, sid: string): number => (haOrdinato(ini, sid) ? nettoSocio(db, ini, sid) : 0)
/** Versato (26.12.05): quello scritto; senza, il vecchio «pagato» vale il dovuto. */
export function versatoOrdine(db: Db, ini: Iniziativa, sid: string): number {
  const sc = ini.scelte[sid]
  return sc?.versato ?? (sc?.pagato ? dovutoOrdine(db, ini, sid) : 0)
}
export const saldoOrdine = (db: Db, ini: Iniziativa, sid: string): Saldo => saldoDi(dovutoOrdine(db, ini, sid), versatoOrdine(db, ini, sid), ini.scelte[sid]?.reso ?? 0)
/**
 * Prima di cambiare il dovuto (pesi, prezzo definitivo, importo a mano) chi aveva solo la spunta «pagato»
 * riceve il versato del dovuto di adesso: dopo il conguaglio risulta «manca …» e non «saldato».
 */
export const fissaPagato = (db: Db, ini: Iniziativa, sid: string): PatchScelta =>
  (ini.scelte[sid]?.pagato && ini.scelte[sid]?.versato === undefined ? { versato: dovutoOrdine(db, ini, sid), pagato: null } : {})

export interface ContiOrdine {
  dest: Persona[]; ord: Persona[]; lordo: number; sconti: number; totale: number; incassato: number; pezzi: number
  /** 26.12.05: versato, restituito, ancora da incassare, versato in più (da restituire), previsto, righe da pesare */
  versato: number; reso: number; daIncassare: number; inPiu: number; previsto: number; daPesare: number
}
export function contiOrdine(db: Db, ini: Iniziativa): ContiOrdine {
  const dest = destinatari(db, ini)
  const ord = dest.filter(s => haOrdinato(ini, s.id))
  const lordo = ord.reduce((a, s) => a + totaleSocio(ini, s.id), 0)
  const totale = ord.reduce((a, s) => a + nettoSocio(db, ini, s.id), 0)
  const saldi = dest.map(s => saldoOrdine(db, ini, s.id))
  const versato = saldi.reduce((a, x) => a + x.versato, 0), reso = saldi.reduce((a, x) => a + x.reso, 0)
  return {
    dest, ord, lordo, sconti: lordo - totale, totale, incassato: versato - reso, pezzi: ord.reduce((a, s) => a + pezziSocio(ini, s.id), 0),
    versato, reso, daIncassare: saldi.reduce((a, x) => a + Math.max(0, x.saldo), 0), inPiu: saldi.reduce((a, x) => a + Math.max(0, -x.saldo), 0),
    previsto: ord.reduce((a, s) => a + previstoNetto(db, ini, s.id), 0),
    daPesare: ord.reduce((a, s) => a + ini.prodotti.filter(p => daPesare(ini, s.id, p)).length, 0),
  }
}
/** `ids`: chi ha ordinato in quella sede (per le colonne delle confezioni, 26.11.25). */
export interface RigaSede { q: Record<string, number>; eur: number; n: number; ids: string[] }
export function righeOrdiniPerSede(db: Db, ini: Iniziativa): Array<[string, RigaSede]> {
  const m = new Map<string, RigaSede>()
  for (const s of destinatari(db, ini)) {
    if (!haOrdinato(ini, s.id)) continue
    const k = sedeConsegna(ini, s) ?? '__NOSEDE'
    let r = m.get(k)
    if (!r) { r = { q: Object.fromEntries(ini.prodotti.map(p => [p.id, 0])), eur: 0, n: 0, ids: [] }; m.set(k, r) }
    for (const p of ini.prodotti) r.q[p.id] = (r.q[p.id] ?? 0) + qta(ini, s.id, p.id)
    r.eur += nettoSocio(db, ini, s.id); r.n++; r.ids.push(s.id)
  }
  const ordine = [...db.sedi.map(s => s.id), '__NOSEDE']
  return [...m.entries()].sort((a, b) => ordine.indexOf(a[0]) - ordine.indexOf(b[0]))
}

// ── Cinema (magazzino): la regola € vale a biglietto, lo sconto personale sulla richiesta intera
export const scontoRichiesta = (db: Db, ini: Iniziativa, r: Richiesta): ScontoRegola | ScontoPers | null =>
  r.sconto ?? regolaCat(ini, catPersona(persona(db, r.persona), db))
export const lordoRichiesta = (ini: Iniziativa, r: Richiesta): number => r.qta * (ini.articoli.find(x => x.id === r.art)?.prezzo ?? 0)
export const importoRichiesta = (db: Db, ini: Iniziativa, r: Richiesta): number =>
  applicaSconto(lordoRichiesta(ini, r), scontoRichiesta(db, ini, r), r.sconto ? 1 : r.qta)
/** 26.12.05: versato di una richiesta: quello scritto; senza, il vecchio «pagato» vale l'importo. Annullata: si deve 0. */
export const versatoRichiesta = (db: Db, ini: Iniziativa, r: Richiesta): number => r.versato ?? (r.pagato ? importoRichiesta(db, ini, r) : 0)
export const saldoRichiesta = (db: Db, ini: Iniziativa, r: Richiesta): Saldo =>
  saldoDi(r.stato === 'ANNULLATA' ? 0 : importoRichiesta(db, ini, r), versatoRichiesta(db, ini, r), r.reso ?? 0)
export const nomeDi = (db: Db, id: string): string => { const p = persona(db, id); return p ? nominativo(p) : id }

export interface ContoArticolo { car: number; con: number; att: number; giac: number; disp: number }
export function contiMagazzino(ini: Iniziativa): Record<string, ContoArticolo> {
  return Object.fromEntries(ini.articoli.map(a => {
    const car = ini.carichi.filter(c => c.art === a.id).reduce((x, c) => x + c.qta, 0)
    const con = ini.richieste.filter(r => r.art === a.id && r.stato === 'CONSEGNATA').reduce((x, r) => x + r.qta, 0)
    const att = ini.richieste.filter(r => r.art === a.id && r.stato === 'ATTESA').reduce((x, r) => x + r.qta, 0)
    return [a.id, { car, con, att, giac: car - con, disp: car - con - att }]
  }))
}
export const ordineRichieste = (a: Richiesta, b: Richiesta): number => a.dataRich.localeCompare(b.dataRich) || a.id.localeCompare(b.id)
/** Coda delle richieste in attesa, per data richiesta: quali si possono già consegnare con la giacenza. */
export function codaRichieste(ini: Iniziativa): Record<string, 'pronta' | 'coda'> {
  const g: Record<string, number> = Object.fromEntries(Object.entries(contiMagazzino(ini)).map(([k, v]) => [k, v.giac]))
  const esito: Record<string, 'pronta' | 'coda'> = {}
  for (const r of ini.richieste.filter(x => x.stato === 'ATTESA').sort(ordineRichieste)) {
    if ((g[r.art] ?? 0) >= r.qta) { esito[r.id] = 'pronta'; g[r.art] = (g[r.art] ?? 0) - r.qta } else esito[r.id] = 'coda'
  }
  return esito
}
export interface Movimento { data: string; art: string; q: number; desc: string; giac: number }
export function movimentiMagazzino(db: Db, ini: Iniziativa): Movimento[] {
  const mov = [
    ...ini.carichi.map(c => ({ data: c.data, art: c.art, q: c.qta, desc: `Carico${c.note ? ` · ${c.note}` : ''}` })),
    ...ini.richieste.filter(r => r.stato === 'CONSEGNATA').map(r => ({ data: r.dataCons ?? r.dataRich, art: r.art, q: -r.qta, desc: `Consegna a ${nomeDi(db, r.persona)}` })),
  ].sort((a, b) => a.data.localeCompare(b.data) || b.q - a.q)
  const g: Record<string, number> = {}
  return mov.map(m => { g[m.art] = (g[m.art] ?? 0) + m.q; return { ...m, giac: g[m.art] ?? 0 } })
}

// ── Turni (campi estivi) ─────────────────────────────────────
// P prenotata · F frequentata · T tolta (non si paga). La quota è per periodo intero.
export const statoPer = (ini: Iniziativa, sid: string, pid: string): StatoPeriodo => ini.scelte[sid]?.per?.[pid] ?? ''
export const pagaPer = (st: StatoPeriodo): boolean => st === 'P' || st === 'F'
/** Persona di riferimento: scelta a mano (rif), altrimenti il primo socio attivo del familiare, oppure la persona stessa se socio o dipendente. */
export function rifDi(db: Db, ini: Iniziativa, s: Persona): Persona | null {
  const id = ini.scelte[s.id]?.rif
  if (id !== undefined) return id ? persona(db, id) ?? null : null
  if (s.tipo === 'FAM') { const ls = sociDi(db, s); return (ls.find(l => l.s.stato === 'ATTIVO') ?? ls[0])?.s ?? null }
  return eSocio(s) || s.matricola ? s : null
}
/** Riferimento automatico (come se rif non ci fosse). */
export function rifAutomatico(db: Db, ini: Iniziativa, s: Persona): Persona | null {
  const { rif: _r, ...resto } = ini.scelte[s.id] ?? {}
  return rifDi(db, { ...ini, scelte: { ...ini.scelte, [s.id]: resto } }, s)
}
/** Categoria che decide lo sconto: quella del giorno d'iscrizione (bloccata). */
export const catBloccata = (db: Db, ini: Iniziativa, s: Persona): CatSconto => ini.scelte[s.id]?.iscr?.cat ?? catSconto(rifDi(db, ini, s))
export const regolaTurni = (db: Db, ini: Iniziativa, s: Persona): ScontoRegola | null => regolaCat(ini, catBloccata(db, ini, s))
export const quotaDi = (db: Db, ini: Iniziativa, s: Persona): number => applicaSconto(ini.quota, regolaTurni(db, ini, s))
export const haSconto = (db: Db, ini: Iniziativa, s: Persona): boolean => { const p = persDi(ini, s.id); return p ? p.tipo !== 'NO' && !!p.val : !!regolaTurni(db, ini, s) }
export const periodiDovuti = (ini: Iniziativa, sid: string): number => ini.periodi.filter(p => pagaPer(statoPer(ini, sid, p.id))).length
/** Dovuto: settimane × quota della regola; lo sconto personale invece si applica al totale lordo. */
export function dovutoTurni(db: Db, ini: Iniziativa, s: Persona): number {
  const n = periodiDovuti(ini, s.id), p = persDi(ini, s.id)
  return p ? applicaSconto(n * ini.quota, p) : n * quotaDi(db, ini, s)
}
export const iscrittoTurni = (ini: Iniziativa, sid: string): boolean => ini.periodi.some(p => statoPer(ini, sid, p.id))

// ── Esigenze alimentari di un evento (0025) ──────────────────
/** Chi partecipa davvero: negli ordini chi ha ordinato, nei campi chi è iscritto, altrimenti i destinatari. */
export function partecipantiEffettivi(db: Db, ini: Iniziativa): Persona[] {
  const d = destinatari(db, ini)
  return ini.modalita === 'ORDINE' ? d.filter(s => haOrdinato(ini, s.id)) : ini.modalita === 'TURNI' ? d.filter(s => iscrittoTurni(ini, s.id)) : d
}
/** Conteggi per esigenza ed elenco di chi ha esigenze o allergie (esistono solo col consenso). */
export function riepilogoAlimentare(persone: Persona[]): { conteggi: Array<[string, number]>; conDati: Persona[]; allergie: number } {
  const conDati = persone.filter(p => p.alimentari.consenso && (p.alimentari.esigenze.length > 0 || !!p.alimentari.allergie)).sort((a, b) => nominativo(a).localeCompare(nominativo(b)))
  const conteggi = ESIGENZE.map(e => [e.nome, conDati.filter(p => p.alimentari.esigenze.includes(e.id)).length] as [string, number]).filter(([, n]) => n > 0)
  return { conteggi, conDati, allergie: conDati.filter(p => p.alimentari.allergie).length }
}
export const aCaricoDi = (db: Db, ini: Iniziativa, s: Persona): string => { const r = rifDi(db, ini, s); return r && r.id !== s.id ? nominativo(r) : '' }
export const occupati = (db: Db, ini: Iniziativa, pid: string): number => destinatari(db, ini).filter(s => pagaPer(statoPer(ini, s.id, pid))).length
export const saldoTurni = (db: Db, ini: Iniziativa, s: Persona): Saldo => saldoDi(dovutoTurni(db, ini, s), ini.scelte[s.id]?.versato ?? 0, ini.scelte[s.id]?.reso ?? 0)
export interface ContiTurni { dest: Persona[]; isc: Persona[]; dovuto: number; versato: number; settimane: number; reso: number; daIncassare: number; inPiu: number }
export function contiTurni(db: Db, ini: Iniziativa): ContiTurni {
  const dest = destinatari(db, ini)
  const isc = dest.filter(s => periodiDovuti(ini, s.id) > 0)
  const saldi = dest.map(s => saldoTurni(db, ini, s))
  return {
    dest, isc,
    dovuto: isc.reduce((a, s) => a + dovutoTurni(db, ini, s), 0),
    versato: dest.reduce((a, s) => a + (ini.scelte[s.id]?.versato ?? 0), 0),
    settimane: isc.reduce((a, s) => a + periodiDovuti(ini, s.id), 0),
    reso: saldi.reduce((a, x) => a + x.reso, 0), daIncassare: saldi.reduce((a, x) => a + Math.max(0, x.saldo), 0), inPiu: saldi.reduce((a, x) => a + Math.max(0, -x.saldo), 0),
  }
}
const isoLocale = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** n settimane lun–ven a partire dal lunedì `dal`. */
export function generaSettimane(dal: string, n: number, posti: number | null, primo = 1): Array<{ id: string; nome: string; dal: string; al: string; postiTxt: string }> {
  const out = []
  const base = Date.now().toString(36)
  let d = new Date(`${dal}T12:00:00`)
  for (let k = 0; k < n; k++) {
    const fine = new Date(d); fine.setDate(fine.getDate() + 4)
    out.push({ id: `W${base}${k}`, nome: `Settimana ${primo + k}`, dal: isoLocale(d), al: isoLocale(fine), postiTxt: posti ? String(posti) : '' })
    d = new Date(d); d.setDate(d.getDate() + 7)
  }
  return out
}

// ── Quote associative (anno solare) ──────────────────────────
export const MESI = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic']
export const MODI_QUOTA: Record<QuotaSocio['modo'], string> = { TRATTENUTA: 'Trattenuta in busta paga', MENSILE: 'Mensile', UNICA: 'Unica soluzione' }
export const quotaAnno = (db: Db, anno: number): number => db.quoteAnno.find(q => q.anno === anno)?.importo ?? 0
/**
 * Socio tenuto alla quota dell'anno (stessa regola del server): iscritto
 * entro il 31/12 e non cessato prima del 1/1. Esterni e familiari no.
 * L'eliminato la deve solo per gli anni prima dell'eliminazione; gli anni
 * passati da eliminato restano esenti anche dopo il ripristino.
 */
export function tenutoQuota(s: Persona, anno: number): boolean {
  if (!eSocio(s) || (s.anniEsenti ?? []).includes(anno)) return false
  if ((s.iscrittoIl || '0000').slice(0, 10) > `${anno}-12-31`) return false
  const stato = s.stato === 'ELIMINATO' ? s.statoPrima : s.stato
  if (s.stato === 'ELIMINATO' && (!s.eliminatoIl || anno >= +s.eliminatoIl.slice(0, 4))) return false
  return stato === 'ATTIVO' || (stato === 'CESSATO' && (s.cessatoIl ?? '') >= `${anno}-01-01`)
}
/** Soci dell'anno secondo l'anagrafica (la regola qui sopra), qualunque sia lo stato della loro quota. */
export const sociAnno = (db: Db, anno: number): Persona[] => db.soci.filter(s => tenutoQuota(s, anno))

// ── Quota dovuta, esente o non dovuta (0028, «Allinea soci») ──
export const STATI_QUOTA: Record<StatoQuota, string> = { DOVUTA: 'Dovuta', ESENTE: 'Esente', NON_DOVUTA: 'Non dovuta' }
export const statoQuota = (db: Db, anno: number, s: Persona): StatoQuota => db.quote[String(anno)]?.[s.id]?.stato ?? 'DOVUTA'
export const motivoQuota = (db: Db, anno: number, s: Persona): string => db.quote[String(anno)]?.[s.id]?.motivo ?? ''
/** Elenco delle Quote: i soci dell'anno senza le quote «non dovute». Gli esenti restano (non pagano). */
export const sociQuota = (db: Db, anno: number): Persona[] => sociAnno(db, anno).filter(s => statoQuota(db, anno, s) !== 'NON_DOVUTA')
/** Chi la quota la deve davvero: è su questi che si conta il dovuto. */
export const quoteDovute = (db: Db, anno: number): Persona[] => sociAnno(db, anno).filter(s => statoQuota(db, anno, s) === 'DOVUTA')
/** Perché conviene guardare la quota di questo socio: entrato o uscito nell'anno, esente l'anno prima. */
export function noteQuota(db: Db, anno: number, s: Persona): string[] {
  const n: string[] = []
  if (s.iscrittoIl.slice(0, 10) >= `${anno}-01-01`) n.push(`entrato il ${fmtData(s.iscrittoIl)}`)
  if (s.stato === 'CESSATO') n.push(`cessato il ${fmtData(s.cessatoIl)}`)
  if (s.stato === 'ELIMINATO') n.push(`eliminato il ${fmtData(s.eliminatoIl)}`)
  if (statoQuota(db, anno - 1, s) === 'ESENTE') n.push(`esente nel ${anno - 1}`)
  return n
}
export interface DiffQuota { s: Persona; prima: StatoQuota; dopo: StatoQuota; versato: number }
/** Le differenze fra lo stato di oggi e quello scelto, con le quote dovute prima e dopo. */
export function differenzeQuote(db: Db, anno: number, scelte: Record<string, StatoQuota>): { diff: DiffQuota[]; prima: number; dopo: number } {
  const soci = sociAnno(db, anno)
  const diff = soci.flatMap(s => { const p = statoQuota(db, anno, s), d = scelte[s.id] ?? p; return d === p ? [] : [{ s, prima: p, dopo: d, versato: versatoQuota(db, anno, s) }] })
    .sort((a, b) => nominativo(a.s).localeCompare(nominativo(b.s)))
  const prima = soci.filter(s => statoQuota(db, anno, s) === 'DOVUTA').length
  return { diff, prima, dopo: prima + diff.filter(x => x.dopo === 'DOVUTA').length - diff.filter(x => x.prima === 'DOVUTA').length }
}
export const quotaSocio = (db: Db, anno: number, s: Persona): QuotaSocio =>
  db.quote[String(anno)]?.[s.id] ?? { modo: s.matricola ? 'TRATTENUTA' : 'UNICA', mesi: Array<boolean>(12).fill(false), importi: Array<number>(12).fill(0), pagataIl: null, versatoUnica: null, note: '' }
/** Rata del mese k (0–11): l'ultima prende i centesimi di resto. */
export const rataMese = (imp: number, k: number): number => { const r = Math.floor(imp / 12); return k === 11 ? imp - 11 * r : r }
/** Versato reale (0024): importi delle rate più l'unica soluzione. */
export const versatoDi = (q: Pick<QuotaSocio, 'importi' | 'versatoUnica'>): number => (q.importi ?? []).reduce((a, v) => a + v, 0) + (q.versatoUnica ?? 0)
export const versatoQuota = (db: Db, anno: number, s: Persona): number => versatoDi(quotaSocio(db, anno, s))
/** 26.12.05: saldo della quota (dovuto: la quota, zero se esente), col restituito. */
export const saldoQuota = (db: Db, anno: number, s: Persona): Saldo =>
  saldoDi(statoQuota(db, anno, s) === 'ESENTE' ? 0 : quotaAnno(db, anno), versatoQuota(db, anno, s), quotaSocio(db, anno, s).reso ?? 0)
/**
 * Modifica a mano (stessa regola del server, lib/cral.ts): accendere un mese
 * registra la rata (o lascia l'importo se maggiore), spegnerlo lo azzera;
 * l'unica soluzione pagata registra la quota dell'anno.
 */
export function quotaDopoModifica(cur: QuotaSocio, patch: Partial<Pick<QuotaSocio, 'modo' | 'mesi' | 'importi' | 'pagataIl' | 'note' | 'versatoUnica' | 'reso'>>, imp: number): QuotaSocio {
  const q: QuotaSocio = { ...cur, mesi: [...cur.mesi], importi: [...(cur.importi ?? Array<number>(12).fill(0))] }
  if (patch.modo !== undefined) q.modo = patch.modo
  if (patch.note !== undefined) q.note = patch.note
  // 26.12.05: importi scritti a mano: il mese è pagato se copre la rata, tutti se un versamento copre l'anno
  if (patch.importi) {
    q.importi = patch.importi.map(v => Math.max(0, Math.round(v)))
    q.mesi = q.importi.map((v, k) => v > 0 && v >= rataMese(imp, k))
    if (imp > 0 && q.importi.some(v => v >= imp)) q.mesi = q.mesi.map(() => true)
  } else if (patch.mesi) { q.mesi = [...patch.mesi]; q.importi = q.importi.map((v, k) => (q.mesi[k] ? Math.max(v, rataMese(imp, k)) : 0)) }
  if (patch.pagataIl !== undefined) { q.pagataIl = patch.pagataIl; q.versatoUnica = patch.pagataIl ? Math.max(cur.versatoUnica ?? 0, imp) : null }
  if (patch.versatoUnica !== undefined) {
    const v = patch.versatoUnica && patch.versatoUnica > 0 ? Math.round(patch.versatoUnica) : null
    q.versatoUnica = v
    if (!v || v < imp) q.pagataIl = null
  }
  if (patch.reso !== undefined) q.reso = patch.reso && patch.reso > 0 ? Math.round(patch.reso) : null
  return q
}

// ── Tessera ──────────────────────────────────────────────────
export const formatTessera = (t: ParametriTessera, n: number): string => `${t.formato === 'PREF' ? t.prefisso : ''}${String(n).padStart(t.cifre, '0')}`
export const prossimaTessera = (t: ParametriTessera): string => formatTessera(t, t.prossimo)
/** Dal libro soci arriva un intero: 42 → 0042 (o CRAL-0042). */
export const tesseraDaTesto = (t: ParametriTessera, v: string): string => { const x = v.trim(); return /^\d+$/.test(x) ? formatTessera(t, parseInt(x, 10)) : x }
/**
 * Tessera scritta a mano o arrivata da un file (26.11.11.2). Col formato
 * obbligatorio (`vincolante`):
 *  · solo cifre → il formato: 175 → 0175, 1 → 0001 (CRAL-0175 con la parte testuale);
 *    piu' cifre di quelle previste → errore;
 *  · gia' nel formato (anche col suffisso del rientro, se previsto) → com'e';
 *  · tutto il resto → errore.
 * Senza obbligo resta com'e' (tolti gli spazi in testa e in coda): e' il
 * comportamento di prima. '' = nessuna tessera, sempre ammessa.
 * La STESSA funzione vive nel server (server/src/lib/cral.ts): tenerle allineate.
 */
export function tesseraNelFormato(t: ParametriTessera, valore: string): { tessera: string } | { errore: string } {
  const v = valore.trim()
  if (!v || !t.vincolante) return { tessera: v }
  const pref = t.formato === 'PREF' ? t.prefisso : ''
  const esempio = formatTessera(t, 42) + (t.riammissione === 'SUFFISSO' ? ` (al rientro ${formatTessera(t, 42)}${t.sepSuffisso}${'1'.padStart(t.cifreSuffisso, '0')})` : '')
  const numero = (cifre: string): { tessera: string } | { errore: string } => {
    const n = parseInt(cifre, 10)
    if (n < 1) return { errore: 'il numero della tessera parte da 1' }
    if (String(n).length > t.cifre) return { errore: `al massimo ${t.cifre} cifre (es. ${esempio})` }
    return { tessera: formatTessera(t, n) }
  }
  const resto = pref && v.toUpperCase().startsWith(pref.toUpperCase()) ? v.slice(pref.length) : v
  // senza separatore il suffisso si riconosce solo dalla lunghezza (004201)
  const suffissoAttaccato = t.riammissione === 'SUFFISSO' && !t.sepSuffisso && resto.length === t.cifre + t.cifreSuffisso
  if (/^\d+$/.test(resto) && !suffissoAttaccato) return numero(resto)
  if (t.riammissione === 'SUFFISSO') {
    const sep = t.sepSuffisso.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&')
    const m = resto.match(new RegExp(`^(\\d{${t.cifre}})${sep}(\\d{${t.cifreSuffisso}})$`))
    if (m && parseInt(m[1]!, 10) >= 1) return { tessera: `${pref}${m[1]}${t.sepSuffisso}${m[2]}` }
  }
  return { errore: `la tessera si scrive nel formato ${esempio}` }
}

/** Tessera scritta in un campo: passa dal formato solo se è diversa da quella già assegnata (`attuale`). */
export function tesseraDalCampo(t: ParametriTessera, attuale: string | null | undefined, testo: string): { tessera: string; errore?: string } {
  const v = testo.trim()
  if (v === (attuale ?? '')) return { tessera: v }
  const r = tesseraNelFormato(t, v)
  return 'errore' in r ? { tessera: v, errore: r.errore } : r
}
/** Numero della tessera senza prefisso e suffisso: stesso numero anche se scritto diverso (0031/01 e 31). */
export function numBase(t: ParametriTessera, tessera: string | null | undefined): number {
  const s = String(tessera ?? ''); const x = t.prefisso && s.startsWith(t.prefisso) ? s.slice(t.prefisso.length) : s
  const m = x.match(/^\d+/); return m ? parseInt(m[0], 10) : NaN
}
/** Tessera alla riammissione (stessa regola del server, solo per l'anteprima). */
export function tesseraRiammissione(t: ParametriTessera, s: Persona): { tessera: string; nuovoNumero: boolean } | { errore: string } {
  if (t.riammissione !== 'SUFFISSO' || !s.tessera) return { tessera: prossimaTessera(t), nuovoNumero: true }
  const sep = t.sepSuffisso.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&')
  const base = s.riammissioni > 0 ? s.tessera.replace(new RegExp(`${sep}\\d{${t.cifreSuffisso}}$`), '') : s.tessera
  const n = s.riammissioni + 1, max = 10 ** t.cifreSuffisso - 1
  if (n > max) return { errore: `Raggiunto il suffisso massimo (${max}): serve un nuovo numero.` }
  return { tessera: `${base}${t.sepSuffisso}${String(n).padStart(t.cifreSuffisso, '0')}`, nuovoNumero: false }
}
export const tesseraDoppia = (db: Db, id: string | null, t: string): boolean =>
  !!t && db.soci.some(x => x.id !== id && x.tessera && norm(x.tessera) === norm(t))

// ── Nominativi (stessa regola di Emolumenti, per agganciare righe di file alle persone del CRAL) ──
const normA = (s: unknown, ap: 'unito' | 'diviso' = 'unito'): string => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
  .replace(/['’`´]/g, ap === 'unito' ? '' : ' ').replace(/[^A-Z0-9]+/g, ' ').trim()
export const normNome = normA
const tok = (s: unknown, ap: 'unito' | 'diviso'): string[] => normA(s, ap).split(' ').filter(t => t.length > 1)
const incolla = (parti: string[]): string[] => { const out: string[] = []; let p = ''; for (const t of parti) { if (t.length === 1) p += t; else { out.push(p + t); p = '' } } return out }
const grafie = (s: unknown): Array<Set<string>> => [tok(s, 'unito'), tok(s, 'diviso'), incolla(normA(s, 'diviso').split(' ').filter(Boolean))].filter(x => x.length).map(x => new Set(x))
const tokensDi = (a: { cognome: string; nome: string }): Set<string> => new Set([a.cognome, a.nome].flatMap(c => grafie(c).flatMap(g => [...g])))
const tokensPrinc = (a: { cognome: string; nome: string }): Set<string> => new Set([a.cognome, a.nome].flatMap(c => incolla(normA(c, 'diviso').split(' ').filter(Boolean))))
export function risolvi<T extends { cognome: string; nome: string }>(nom: string, elenco: T[]): { esito: 'trovato' | 'parziale' | 'ambiguo' | 'non-trovato'; cand: T[] } {
  const forme = grafie(nom); if (!forme.length) return { esito: 'non-trovato', cand: [] }
  const esatti: T[] = [], parziali: T[] = []
  for (const a of elenco) {
    const t = tokensDi(a); const f = forme.find(x => [...x].every(y => t.has(y))); if (!f) continue
    ;(tokensPrinc(a).size === f.size ? esatti : parziali).push(a)
  }
  if (esatti.length === 1) return { esito: 'trovato', cand: esatti }
  if (esatti.length > 1) return { esito: 'ambiguo', cand: esatti }
  if (parziali.length === 1) return { esito: 'parziale', cand: parziali }
  if (parziali.length > 1) return { esito: 'ambiguo', cand: parziali }
  return { esito: 'non-trovato', cand: [] }
}
/** Somiglianza fra due nominativi (0–1): Levenshtein sulle parole in ordine alfabetico. Propone, non decide. */
export function simNome(a: string, b: string): number {
  const x = normA(a).split(' ').sort().join(' '), y = normA(b).split(' ').sort().join(' ')
  if (!x || !y) return 0
  let prec = Array.from({ length: y.length + 1 }, (_, j) => j)
  for (let i = 1; i <= x.length; i++) {
    const cur = [i]
    for (let j = 1; j <= y.length; j++) cur[j] = Math.min(prec[j]! + 1, cur[j - 1]! + 1, prec[j - 1]! + (x[i - 1] === y[j - 1] ? 0 : 1))
    prec = cur
  }
  return 1 - prec[y.length]! / Math.max(x.length, y.length)
}
/** Riga d'intestazione: la prima (entro 10) che contiene NOMINATIVO, COGNOME, NOME o MATRICOLA. Sopra può esserci un titolo. */
export const trovaIntestazione = (rows: string[][] | undefined): number => {
  const k = (rows ?? []).slice(0, 10).findIndex(r => r.some(h => /^(nominativo|cognome|matricola|nome)$/i.test(h.trim()) || /cognome\s*e?\s*nome|nominativo/i.test(h)))
  return k < 0 ? 0 : k
}
/** Cognome e nome da un nominativo in un solo campo (stessa regola del server per il libro soci). */
export function spezzaNominativo(nom: string): [string, string] {
  const parti = nom.trim().split(/\s+/).filter(Boolean)
  if (!parti.length) return ['', '']
  const iNome = parti.findIndex((p, j) => j > 0 && p !== p.toUpperCase())
  if (iNome > 0) return [parti.slice(0, iNome).join(' ').toUpperCase(), parti.slice(iNome).join(' ')]
  const PARTICELLE = new Set(['DE', 'DI', 'DA', 'DEL', 'DELLA', 'DELLO', 'DEI', 'DEGLI', 'DAL', 'DALLA', 'LA', 'LO', 'LI', 'LE', 'D', 'MC', 'MAC', 'VAN', 'VON', 'SAN', 'SANTO', 'SANTA'])
  let k = 0
  while (k < parti.length - 2 && PARTICELLE.has(normA(parti[k], 'diviso').replace(/ /g, ''))) k++
  return [parti.slice(0, k + 1).join(' ').toUpperCase(), parti.slice(k + 1).join(' ')]
}

// ── CSV ──────────────────────────────────────────────────────
const csvCella = (v: unknown): string => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
export const creaCsv = (intest: string[], righe: Array<Array<string | number>>): string =>
  '﻿' + [intest, ...righe].map(r => r.map(csvCella).join(';')).join('\r\n')


// ── Stati dell'evento (0030) ─────────────────────────────────
/**
 * Lo stato di un evento si sceglie fra quelli di Parametri; ognuno ha una di
 * queste regole. Tre famiglie di azioni (le stesse del server, lib/cral.ts):
 *   · raccolta   scelte, ordini, iscrizioni alle settimane, partecipanti, richieste
 *   · gestione   pagamenti, versamenti, note, sconti personali, carichi di magazzino
 *   · consegna   consegnato, settimana frequentata, biglietti consegnati
 */
export interface Permessi { raccolta: boolean; gestione: boolean; consegna: boolean }
export const PERMESSI_REGOLA: Record<RegolaStato, Permessi> = {
  PREPARAZIONE:    { raccolta: true,  gestione: true,  consegna: false },
  RACCOLTA:        { raccolta: true,  gestione: true,  consegna: true },
  RACCOLTA_CHIUSA: { raccolta: false, gestione: true,  consegna: true },
  SOSPESO:         { raccolta: false, gestione: false, consegna: false },
  CONCLUSO:        { raccolta: false, gestione: false, consegna: false },
  ANNULLATO:       { raccolta: false, gestione: false, consegna: false },
}
export const REGOLE: Record<RegolaStato, { nome: string; descr: string }> = {
  PREPARAZIONE:    { nome: 'Preparazione', descr: 'Si imposta tutto e si raccolgono scelte, ordini, iscrizioni e pagamenti; le consegne no' },
  RACCOLTA:        { nome: 'Raccolta', descr: 'Tutto: scelte, ordini, iscrizioni, pagamenti e consegne' },
  RACCOLTA_CHIUSA: { nome: 'Raccolta chiusa', descr: 'Niente nuove scelte, ordini, iscrizioni o partecipanti; consegne e pagamenti sì' },
  SOSPESO:         { nome: 'Sospeso', descr: 'Fermo: non si registra nulla finché non cambia stato' },
  CONCLUSO:        { nome: 'Concluso', descr: 'Sola lettura, ma resta fra gli eventi attivi e nei report' },
  ANNULLATO:       { nome: 'Annullato', descr: 'Sola lettura: barrato in elenco, fuori dalla scheda della persona, «ANNULLATO» nei report' },
}
export const ORDINE_REGOLE: RegolaStato[] = ['PREPARAZIONE', 'RACCOLTA', 'RACCOLTA_CHIUSA', 'SOSPESO', 'CONCLUSO', 'ANNULLATO']
/** Lo stato di un evento; uno sconosciuto (dati di un altro ambiente) non permette nulla. */
export const statoDi = (db: Pick<Db, 'stati'>, id: string): StatoEvento =>
  db.stati.find(s => s.id === id) ?? { id, nome: id, colore: '#64748B', regola: 'SOSPESO', attivo: false, ordine: 999 }
/** Cosa si può fare nell'evento: l'archiviato è di sola lettura qualunque sia lo stato. */
export const permessi = (db: Pick<Db, 'stati'>, ini: Pick<Iniziativa, 'stato' | 'archiviata'>): Permessi =>
  ini.archiviata ? { raccolta: false, gestione: false, consegna: false } : PERMESSI_REGOLA[statoDi(db, ini.stato).regola]
export const annullato = (db: Pick<Db, 'stati'>, ini: Pick<Iniziativa, 'stato'>): boolean => statoDi(db, ini.stato).regola === 'ANNULLATO'
/** Gli eventi che contano per una persona e per i conteggi: non archiviati e non annullati. */
export const eventiVivi = (db: Db): Iniziativa[] => db.iniziative.filter(i => !i.archiviata && !annullato(db, i))
/** Cosa non si può fare nello stato attuale, in una frase (vuota se si può tutto). */
export function frasePermessi(p: Permessi): string {
  const no = [!p.raccolta && 'nuove scelte, ordini, iscrizioni o partecipanti', !p.gestione && 'pagamenti e note', !p.consegna && 'consegne'].filter(Boolean) as string[]
  return no.length ? `In questo stato non si registrano ${no.length > 1 ? `${no.slice(0, -1).join(', ')} né ${no.at(-1)}` : no[0]}.` : ''
}

// ── Copia di un evento (26.11.23) ────────────────────────────
export type PartCopia = 'REGOLA' | 'LISTA' | 'PARTE' | 'NESSUNO'
export type FiltroCopia = 'scelto' | 'ordinato' | 'iscritto' | 'consegnato' | 'richiesta'
export const NOMI_FILTRO: Record<FiltroCopia, string> = {
  scelto: 'chi ha scelto', ordinato: 'chi ha ordinato', iscritto: 'chi era iscritto', consegnato: 'chi ha ricevuto la consegna', richiesta: 'chi ha chiesto biglietti',
}
/** I filtri che hanno senso per la modalità dell'evento d'origine. */
export const filtriCopia = (m: Modalita): FiltroCopia[] =>
  m === 'SCELTA' ? ['scelto', 'consegnato'] : m === 'NESSUNA' ? ['consegnato'] : m === 'ORDINE' ? ['ordinato', 'consegnato'] : m === 'TURNI' ? ['iscritto'] : ['richiesta', 'consegnato']
/**
 * Le persone di un evento: partecipanti singoli e aggiunti, chi la regola comprende oggi,
 * chi ha una riga (scelta, ordine, iscrizione, consegna) e chi ha chiesto biglietti. In ordine di nome.
 */
export function personeDellEvento(db: Db, ini: Iniziativa): string[] {
  const ids = new Set<string>([...ini.partecipanti, ...destinatari(db, ini).map(s => s.id), ...Object.keys(ini.scelte), ...ini.richieste.map(r => r.persona)])
  return [...ids].filter(id => db.perId.has(id)).sort((a, b) => nominativo(db.perId.get(a)!).localeCompare(nominativo(db.perId.get(b)!)))
}
export function personeFiltro(db: Db, ini: Iniziativa, f: FiltroCopia): string[] {
  const ok = (id: string): boolean => {
    const sc = ini.scelte[id]
    if (f === 'scelto') return !!sc?.opz
    if (f === 'ordinato') return haOrdinato(ini, id)
    if (f === 'iscritto') return iscrittoTurni(ini, id)
    if (f === 'richiesta') return ini.richieste.some(r => r.persona === id && r.stato !== 'ANNULLATA')
    return ini.modalita === 'MAGAZZINO' ? ini.richieste.some(r => r.persona === id && r.stato === 'CONSEGNATA') : !!sc?.consegnato
  }
  return personeDellEvento(db, ini).filter(ok)
}
/** Quante di queste persone partecipano davvero oggi (attive, e i familiari con un riferimento attivo). */
export const ancoraAttive = (db: Db, ids: string[]): number => ids.filter(id => { const s = db.perId.get(id); return !!s && s.stato === 'ATTIVO' && rifAttivo(db, s) }).length

export type Spostamento = { tipo: 'ANNO' } | { tipo: 'GIORNI'; n: number } | { tipo: 'NO' }
/** Sposta una data ISO di un anno (il 29 febbraio diventa il 28) o di N giorni. */
export function sposta(iso: string | null, s: Spostamento): string | null {
  if (!iso || s.tipo === 'NO') return iso
  const [y = 0, m = 1, g = 1] = iso.slice(0, 10).split('-').map(Number)
  const d = s.tipo === 'ANNO' ? new Date(Date.UTC(y + 1, m - 1, Math.min(g, m === 2 ? (((y + 1) % 4 === 0 && ((y + 1) % 100 !== 0 || (y + 1) % 400 === 0)) ? 29 : 28) : g)))
    : new Date(Date.UTC(y, m - 1, g) + s.n * 86_400_000)
  return d.toISOString().slice(0, 10)
}
/** Titolo proposto: l'anno nel titolo diventa quello nuovo; se non c'è o non cambia, «(copia)». */
export function titoloCopia(titolo: string, annoPrima: number, annoDopo: number): string {
  if (annoDopo !== annoPrima && titolo.includes(String(annoPrima))) return titolo.split(String(annoPrima)).join(String(annoDopo))
  return `${titolo} (copia)`.slice(0, 160)
}
export interface ImpostCopia { config: boolean; predefinita: boolean; sconti: boolean; fornitore: boolean; quota: boolean; note: boolean; sedi: boolean }
export interface OpzioniCopia {
  tipo: string; modalita: Modalita; stato: string; titolo: string; spostamento: Spostamento
  imp: ImpostCopia; part: PartCopia; filtro: FiltroCopia
  /** Scelte riportate (solo da Scelta a Scelta): opzione di prima → opzione nuova ('' = nessuna). */
  scelte: boolean; mappa: Record<string, string>
  /** 26.11.23.1: riportare le sedi di consegna di quell'evento (altrimenti ognuno ritira nella sua sede di lavoro). */
  luoghi?: boolean
}
export interface VoceCopia { socio: string; opz?: string; luogo?: string }
export interface CopiaPronta { da: Iniziativa; base: Iniziativa; partecipanti: string[]; scelte: VoceCopia[] }

/** Le persone di quell'evento che entrano nel nuovo, secondo la scelta dei partecipanti. */
function entranoInCopia(db: Db, ini: Iniziativa, part: PartCopia, filtro: FiltroCopia): Set<string> {
  if (part === 'NESSUNO') return new Set()
  if (part === 'REGOLA') return new Set(ini.modoPart === 'GRUPPI' ? destinatari(db, ini).map(s => s.id) : ini.partecipanti)
  return new Set(part === 'LISTA' ? personeDellEvento(db, ini) : personeFiltro(db, ini, filtro))
}
/**
 * Sedi di consegna di quell'evento che si possono riportare: della persona che entra nel nuovo evento,
 * verso una sede ancora attiva. `fuori`: chi ne aveva una ma non entra o ha una sede disattivata.
 */
export function luoghiCopia(db: Db, ini: Iniziativa, part: PartCopia, filtro: FiltroCopia): { voci: Array<{ socio: string; luogo: string }>; prima: number; fuori: number } {
  if (!conLuogo(ini.modalita)) return { voci: [], prima: 0, fuori: 0 }
  const entrano = entranoInCopia(db, ini, part, filtro)
  const attive = new Set(db.sedi.filter(s => s.attiva).map(s => s.id))
  const conL = Object.entries(ini.scelte).filter(([socio, sc]) => !!sc.luogo && db.perId.has(socio)) as Array<[string, { luogo: string }]>
  const voci = conL.filter(([socio, sc]) => entrano.has(socio) && attive.has(sc.luogo)).map(([socio, sc]) => ({ socio, luogo: sc.luogo }))
  return { voci, prima: conL.length, fuori: conL.length - voci.length }
}
/** L'evento nuovo (da rivedere nella maschera), i partecipanti e le scelte da riportare. Non si copia mai nulla di ciò che le persone hanno fatto. */
export function preparaCopia(db: Db, ini: Iniziativa, o: OpzioniCopia): CopiaPronta {
  const stessa = o.modalita === ini.modalita
  const conf = stessa && o.imp.config
  const data = sposta(ini.data, o.spostamento) ?? ini.data
  const opzioni = conf && o.modalita === 'SCELTA' ? ini.opzioni.map(x => ({ ...x })) : []
  const base: Iniziativa = {
    id: '', tipo: o.tipo, titolo: o.titolo.trim().slice(0, 160), anno: +data.slice(0, 4), data, scadenza: sposta(ini.scadenza, o.spostamento),
    stato: o.stato, modalita: o.modalita, modoPart: 'SINGOLI', gruppi: [], sedi: [],
    predefinita: conf && o.imp.predefinita && o.modalita === 'SCELTA' && opzioni.some(x => x.id === ini.predefinita) ? ini.predefinita : null,
    fornitore: o.imp.fornitore ? ini.fornitore : '', pagamento: o.imp.fornitore ? ini.pagamento : '', note: o.imp.note ? ini.note : '',
    quota: stessa && o.imp.quota ? ini.quota : 0,
    opzioni,
    prodotti: conf && o.modalita === 'ORDINE' ? ini.prodotti.map(x => ({ ...x })) : [],
    periodi: conf && o.modalita === 'TURNI' ? ini.periodi.map(x => ({ ...x, dal: sposta(x.dal, o.spostamento) ?? x.dal, al: sposta(x.al, o.spostamento) ?? x.al })) : [],
    articoli: conf && o.modalita === 'MAGAZZINO' ? ini.articoli.map(x => ({ ...x })) : [],
    sconti: stessa && o.imp.sconti ? { ...ini.sconti } : {},
    archiviata: false, archiviataDa: null, archiviataIl: null, copiatoDa: ini.id,
    partecipanti: [], scelte: {}, carichi: [], richieste: [],
  }
  let partecipanti: string[] = []
  if (o.part === 'REGOLA') {
    base.modoPart = ini.modoPart
    if (ini.modoPart === 'GRUPPI') { base.gruppi = [...ini.gruppi]; base.sedi = o.imp.sedi ? [...ini.sedi] : [] }
    partecipanti = ini.partecipanti.filter(id => db.perId.has(id))
  } else if (o.part === 'LISTA') partecipanti = personeDellEvento(db, ini)
  else if (o.part === 'PARTE') partecipanti = personeFiltro(db, ini, o.filtro)
  const nuove = new Set(opzioni.map(x => x.id))
  const perSocio = new Map<string, VoceCopia>()
  if (o.scelte && ini.modalita === 'SCELTA' && o.modalita === 'SCELTA') {
    for (const [socio, sc] of Object.entries(ini.scelte)) {
      const n = sc.opz ? o.mappa[sc.opz] ?? '' : ''
      if (n && nuove.has(n) && db.perId.has(socio)) perSocio.set(socio, { socio, opz: n })
    }
  }
  if (o.luoghi && conLuogo(o.modalita)) for (const v of luoghiCopia(db, ini, o.part, o.filtro).voci) perSocio.set(v.socio, { ...(perSocio.get(v.socio) ?? { socio: v.socio }), luogo: v.luogo })
  return { da: ini, base, partecipanti, scelte: [...perSocio.values()] }
}
