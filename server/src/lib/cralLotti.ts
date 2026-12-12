// ============================================================
// PAYROLL GANG SUITE — Modulo CRAL · lotti di variazioni (regole pure)
//
// Due provenienze, un solo motore:
//   · ARCHIVIO: il file esportato da un altro ambiente (produzione ↔
//     pre-produzione). Si confronta con i dati di qui e ne escono le
//     variazioni: record nuovi, campi diversi, conflitti.
//   · T6: l'aggiornamento massivo da Excel (sede, nascita, email,
//     tessera, note, tipologia, stato) di persone gia' presenti.
// Nulla si applica qui: le variazioni si salvano in un lotto, l'operatore
// le accetta o le scarta (anche un campo alla volta), il repository le
// applica. Regole: niente si cancella in arrivo, un valore vuoto non
// svuota, cambi di stato e passaggi di ID non entrano mai in «accetta
// tutte». Nessuna dipendenza da db o rete (cralLotti.test.ts).
// ============================================================

import { ALIMENTARI_VUOTI, CONTATTI_VUOTI, ID_ESIGENZE, ID_ORIGINI, MESSAGGI_CONTATTI, alimentariDopo, contattiDopo } from './cralContatti.js'
import { z } from 'zod'
import {
  MODALITA, REGOLE_STATO, rataMese, erroreDati, erroreIniziativa, iniziativaSchema, parametriTesseraSchema, riga, sceltaSchema, scontoPersonale,
  tesseraNelFormato, usiTolti, confezioniUsate, misureUsate, GRANDEZZE, UNITA_DI_SISTEMA, type ConfigEvento, type ParametriTessera, type UnitaMisura, type UsiEvento,
} from './cral.js'
import { normalizza } from '../services/emolumenti/nominativi.js'
import type { CralSocioRow, CralStato } from '../db/IRepository.js'

export const FORMATO_ARCHIVIO = 'pgs-cral-archivio'
export const SEZIONI = ['sedi', 'tabelle', 'soci', 'quote', 'eventi'] as const
export type Sezione = typeof SEZIONI[number]
export const ORDINE_SEZIONI: Record<Sezione, number> = { sedi: 0, tabelle: 1, soci: 2, quote: 3, eventi: 4 }
export type Entita = 'sede' | 'tipo' | 'tipologia' | 'confezione' | 'unita' | 'stato' | 'tessera' | 'quotaAnno' | 'persona' | 'quota' | 'evento' | 'contatti'

// ── Formato dell'archivio ────────────────────────────────────
const DATA       = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const TS         = z.string().max(40).nullable()
const UTENTE     = z.string().max(100).nullable()
const ID_PERSONA = z.string().regex(/^([0-9]{1,10}|EXT-[0-9]{4,6}|FAM-[0-9]{4,6})$/)
const MATR       = z.string().regex(/^\d{1,10}$/)
const ID_SEDE    = z.string().regex(/^[A-Z0-9]{1,12}$/)
const ID_COD     = z.string().regex(/^[A-Z0-9]{1,10}$/)
const TESSERA    = z.string().max(30).regex(/^[A-Za-z0-9 ._/-]*$/)
const ANNO       = z.number().int().min(2000).max(2100)
export const STATI = ['ATTIVO', 'DA_VALIDARE', 'RIFIUTATO', 'CESSATO', 'ELIMINATO'] as const
const STATO      = z.enum(STATI)

export const sedeArch = z.object({ id: ID_SEDE, nome: riga(120, 1), attiva: z.boolean(), ordine: z.number().int() })
export const tipoArch = z.object({
  id: ID_COD, nome: riga(60, 1), colore: z.string().regex(/^#[0-9A-Fa-f]{6}$/), pagamento: z.boolean(),
  modo: z.enum(MODALITA).nullable(), attivo: z.boolean(), ordine: z.number().int(),
})
export const tipologiaArch = z.object({ id: ID_COD, nome: riga(80, 1), attiva: z.boolean(), ordine: z.number().int() })
// 0031: tipi di confezione (un archivio di prima non li ha)
export const confezioneArch = z.object({ id: ID_COD, nome: riga(60, 1), attiva: z.boolean(), ordine: z.number().int() })
// 0032: unita' di misura (un archivio di prima non le ha: valgono quelle di partenza, che ci sono ovunque)
export const unitaArch = z.object({
  id: z.string().regex(/^[a-z0-9]{1,8}$/), nome: riga(40, 1), simbolo: riga(12, 1), grandezza: z.enum(GRANDEZZE),
  fattore: z.number().positive().max(1_000_000), decimali: z.number().int().min(0).max(3), confezionabile: z.boolean(),
  attiva: z.boolean(), ordine: z.number().int(),
})
// 0030: stati degli eventi (un archivio di prima non li ha: valgono BOZZA, APERTA e CHIUSA, che ci sono ovunque)
export const statoEventoArch = z.object({
  id: ID_COD, nome: riga(60, 1), colore: z.string().regex(/^#[0-9A-Fa-f]{6}$/), regola: z.enum(REGOLE_STATO), attivo: z.boolean(), ordine: z.number().int(),
})
// 26.12.15: modelli dei tracciati di esportazione (Parametri › Contatti), gli stessi di PUT /parametri/modelli-export
export const modelloExportArch = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/), nome: z.string().trim().min(1).max(60).regex(/^[^\u0000-\u001f<>]*$/),
  colonne: z.array(z.string().regex(/^[A-Za-z]{1,30}$/)).min(1).max(60),
  solo: z.enum(['TUTTI', 'CONTATTABILI', 'WHATSAPP', 'ALIMENTARI']), formato: z.enum(['xlsx', 'csv']), separatore: z.enum([';', ',']),
}).strict()
// 26.12.15 (archivio v2): prefisso telefonico e modelli. Un archivio v1 non li ha.
export const contattiParametriArch = z.object({
  prefissoTel: z.string().regex(/^[1-9]\d{0,3}$/), modelliExport: z.array(modelloExportArch).max(30),
})
export const tabelleArch = z.object({
  tipi: z.array(tipoArch).max(200), tipologie: z.array(tipologiaArch).max(200), stati: z.array(statoEventoArch).max(100).optional(),
  confezioni: z.array(confezioneArch).max(200).optional(),
  unita: z.array(unitaArch).max(200).optional(),
  tessera: parametriTesseraSchema, extProssimo: z.number().int().min(1), famProssimo: z.number().int().min(1),
  quoteAnno: z.array(z.object({ anno: ANNO, importo: z.number().int().min(1).max(10_000_000) })).max(200),
  contatti: contattiParametriArch.optional(),
})
// 0025: contatti e dati alimentari (un archivio della 26.10.29 non li ha)
const ORIGINE_C = z.enum(ID_ORIGINI)
export const contattiArch = z.object({
  telefono: z.string().regex(/^(\+[1-9]\d{6,14})?$/), waId: z.string().regex(/^([1-9]\d{6,14})?$/),
  consenso: z.enum(['NO', 'SI', 'REVOCATO']), consensoIl: DATA.nullable(), origine: ORIGINE_C.nullable(), revocatoIl: DATA.nullable(),
  whatsapp: z.enum(['SI', 'NO', 'NV']), waIl: DATA.nullable(), waFonte: z.enum(['MANO', 'FILE']).nullable(),
}).refine(c => c.telefono ? (c.consenso !== 'SI' || !!c.consensoIl) && (c.consenso !== 'REVOCATO' || !!c.revocatoIl) : c.consenso === 'NO' && c.whatsapp === 'NV' && !c.waId, 'contatti incoerenti')
export const alimentariArch = z.object({
  consenso: z.boolean(), consensoIl: DATA.nullable(), esigenze: z.array(z.enum(ID_ESIGENZE)).max(10), allergie: riga(300),
}).refine(a => a.consenso || (!a.esigenze.length && !a.allergie && !a.consensoIl), 'dati alimentari senza consenso')
export const personaArch = z.object({
  contatti: contattiArch.default({ ...CONTATTI_VUOTI }), alimentari: alimentariArch.default({ ...ALIMENTARI_VUOTI }),
  id: ID_PERSONA, tipo: z.enum(['SD', 'SE', 'EST', 'FAM']), matricola: MATR.nullable(), exMatricola: MATR.nullable().default(null),
  cognome: riga(100, 1), nome: riga(100), nascita: DATA.nullable(), email: z.string().max(254), sede: ID_SEDE.nullable(),
  tessera: TESSERA, riammissioni: z.number().int().min(0).max(999), stato: STATO,
  iscrittoIl: DATA, cessatoIl: DATA.nullable(), eliminatoIl: DATA.nullable().default(null),
  statoPrima: z.enum(['ATTIVO', 'DA_VALIDARE', 'RIFIUTATO', 'CESSATO']).nullable().default(null),
  anniEsenti: z.array(ANNO).max(100).default([]),
  provenienza: riga(200).nullable(), atipico: z.boolean(), note: riga(1000),
  creatoDa: UTENTE, creatoIl: TS, validatoDa: UTENTE, validatoIl: TS, modificatoDa: UTENTE, modificatoIl: TS,
  eliminatoDa: UTENTE.default(null),
  legami: z.array(z.object({ socio: ID_PERSONA, relazione: z.enum(['CONIUGE', 'FIGLIO']) })).max(10),
  storicoTessere: z.array(z.object({ tessera: TESSERA.min(1), dal: DATA.nullable(), al: DATA })).max(100),
})
export const quotaArch = z.object({
  anno: ANNO, socio: ID_PERSONA, modo: z.enum(['UNICA', 'MENSILE', 'TRATTENUTA']), mesi: z.array(z.boolean()).length(12),
  pagataIl: DATA.nullable(), note: riga(300),
  // 0024: centesimi versati (un archivio della 26.10.29 non li ha)
  importi: z.array(z.number().int().min(0).max(10_000_000)).length(12).default([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  versatoUnica: z.number().int().min(0).max(10_000_000).nullable().default(null),
  // 0028: dovuta, esente o non dovuta, col motivo (un archivio piu' vecchio non li ha: vale «dovuta»)
  stato: z.enum(['DOVUTA', 'ESENTE', 'NON_DOVUTA']).optional(),
  motivo: riga(200).optional(),
  // 0032: restituito (un archivio di prima non lo ha)
  reso: z.number().int().min(0).max(10_000_000).nullable().optional(),
})
/** Stato e motivo di una quota d'archivio, con i valori di chi non li ha. */
const dovutaDi = (q: Pick<QuotaArch, 'stato' | 'motivo'>): { stato: 'DOVUTA' | 'ESENTE' | 'NON_DOVUTA'; motivo: string } => {
  const stato = q.stato ?? 'DOVUTA'
  return { stato, motivo: stato === 'DOVUTA' ? '' : (q.motivo ?? '') }
}
const UUID = z.guid()
export const eventoArch = iniziativaSchema.extend({
  id: UUID, archiviata: z.boolean(), archiviataDa: UTENTE, archiviataIl: TS,
  copiatoDa: UUID.nullable().optional(),
  partecipanti: z.array(ID_PERSONA).max(50_000),
  scelte: z.array(z.object({ socio: ID_PERSONA, dati: sceltaSchema, fonte: z.enum(['manuale', 'modulo', 'predefinita', 'copia']) })).max(50_000),
  carichi: z.array(z.object({ id: UUID, art: z.string().max(30), qta: z.number().int().min(1).max(100_000), data: DATA, note: riga(300) })).max(10_000),
  richieste: z.array(z.object({
    id: UUID, persona: ID_PERSONA, art: z.string().max(30), qta: z.number().int().min(1).max(1000), dataRich: DATA,
    stato: z.enum(['ATTESA', 'CONSEGNATA', 'ANNULLATA']), dataCons: DATA.nullable(), modo: z.enum(['MANO', 'EMAIL']),
    pagato: z.boolean(), sconto: scontoPersonale.nullable(), note: riga(300),
    // 0032: versato e restituito (un archivio di prima non li ha)
    versato: z.number().int().min(0).max(100_000_000).nullable().optional(),
    reso: z.number().int().min(0).max(100_000_000).nullable().optional(),
  })).max(50_000),
})
export const archivioSchema = z.object({
  // v2 (26.12.15): porta anche prefisso telefonico e modelli. Si leggono v1 e v2; un PGS di prima
  // rifiuta un v2 (versione sconosciuta) invece di perderne i campi in silenzio.
  formato: z.literal(FORMATO_ARCHIVIO), versione: z.union([z.literal(1), z.literal(2)]), app: z.string().max(20), ambiente: z.string().max(80),
  esportato: z.string().max(40), sezioni: z.array(z.enum(SEZIONI)).max(5),
  sedi: z.array(sedeArch).max(500).optional(),
  tabelle: tabelleArch.optional(),
  soci: z.array(personaArch).max(50_000).optional(),
  quote: z.array(quotaArch).max(500_000).optional(),
  eventi: z.array(eventoArch).max(5_000).optional(),
})
export type SedeArch = z.infer<typeof sedeArch>
export type TipoArch = z.infer<typeof tipoArch>
export type TipologiaArch = z.infer<typeof tipologiaArch>
export type ConfezioneArch = z.infer<typeof confezioneArch>
export type UnitaArch = z.infer<typeof unitaArch>
export type StatoEventoArch = z.infer<typeof statoEventoArch>
export type TabelleArch = z.infer<typeof tabelleArch>
export type ContattiParametriArch = z.infer<typeof contattiParametriArch>
export type PersonaArch = z.infer<typeof personaArch>
export type QuotaArch = z.infer<typeof quotaArch>
export type EventoArch = z.infer<typeof eventoArch>
export type Archivio = z.infer<typeof archivioSchema>

// ── Variazioni ───────────────────────────────────────────────
export interface CampoVar {
  campo: string
  etichetta: string
  prima: unknown
  dopo: unknown
  /** Il campo non si puo' accettare: perche'. */
  blocco?: string
}
export interface Variazione {
  sezione: Sezione
  entita: Entita
  chiave: string
  tipo: 'NUOVO' | 'MODIFICA' | 'CONFLITTO'
  /** Cambi di stato, passaggi di ID, avvisi: mai in «accetta tutte». */
  delicata: boolean
  /** Il record intero non si puo' accettare: perche'. */
  bloccata?: string
  etichetta: string
  campi: CampoVar[]
  avviso?: string
  /** Quel che serve per applicare (il record d'origine, gia' con le sedi tradotte). */
  record: unknown
}

/** Due valori uguali ai fini del confronto (array e oggetti per contenuto). */
export function uguale(a: unknown, b: unknown): boolean {
  return JSON.stringify(ordinato(a)) === JSON.stringify(ordinato(b))
}
function ordinato(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(ordinato)
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v as object).sort().map(k => [k, ordinato((v as Record<string, unknown>)[k])]))
  // '' e null valgono uguale: un campo vuoto e' un campo assente
  return v === '' || v === undefined ? null : v
}

/** Il valore attuale di un campo della persona, come lo confronta il motore. */
export function valorePersona(p: PersonaArch, campo: string): unknown {
  if (campo === 'stato' || campo === 'azioneStato') return statoDi(p)
  return (p as unknown as Record<string, unknown>)[campo] ?? null
}
export const nominativoDi = (p: { cognome: string; nome: string }): string => `${p.cognome} ${p.nome}`.trim()
/** Chiave del nominativo: maiuscole, accenti, apostrofi e ordine delle parole non contano. */
export const chiaveNome = (p: { cognome: string; nome: string }): string =>
  normalizza(nominativoDi(p)).split(' ').filter(Boolean).sort().join(' ')
const normTessera = (t: string) => t.trim().toLowerCase()

/** Stato e date che vanno insieme (i vincoli del db li vogliono coerenti). */
export function statoDi(p: PersonaArch) {
  return { stato: p.stato, cessatoIl: p.cessatoIl, eliminatoIl: p.eliminatoIl, statoPrima: p.statoPrima, riammissioni: p.riammissioni }
}
export type StatoComposto = ReturnType<typeof statoDi>

const ETICHETTE_PERSONA: Record<string, string> = {
  tipo: 'Tipologia', cognome: 'Cognome', nome: 'Nome', nascita: 'Data di nascita', email: 'Email', sede: 'Sede di consegna',
  tessera: 'Tessera', note: 'Note', atipico: 'Atipico', iscrittoIl: 'Iscritto il', exMatricola: 'Ex matricola',
  anniEsenti: 'Anni esenti dalla quota', legami: 'Familiare di', storicoTessere: 'Storico tessere', stato: 'Stato',
  azioneStato: 'Stato', contatti: 'Telefono e consenso', alimentari: 'Esigenze alimentari',
}

export interface EsitoConfronto {
  variazioni: Variazione[]
  sediTradotte: Record<string, string>
  /**
   * ID dell'archivio che qui sono di un'altra persona: le quote, le scelte
   * e i legami che li citano valgono solo se quella persona entra con un
   * nuovo ID (conflitto accettato); altrimenti si saltano.
   */
  daRimappare: string[]
}

/**
 * Confronta l'archivio `src` con i dati di qui `dst` (stesso formato,
 * tutte le sezioni) e produce le variazioni delle sezioni scelte.
 * `matricolePgs`: le matricole dell'anagrafica PGS di qui.
 */
export function confrontaArchivio(src: Archivio, dst: Archivio, sezioni: Sezione[], matricolePgs: Set<string>, opz: { colonneElenco?: readonly string[] } = {}): EsitoConfronto {
  const vuole = (s: Sezione) => sezioni.includes(s) && src.sezioni.includes(s)
  const out: Variazione[] = []

  // ── Sedi: stesso codice = stessa sede; codice nuovo ma stesso nome = la sede di qui
  const sediDst = new Map((dst.sedi ?? []).map(s => [s.id, s]))
  const perNome = new Map((dst.sedi ?? []).map(s => [s.nome.trim().toLowerCase(), s.id]))
  const sediTradotte: Record<string, string> = {}
  const sediInArrivo = new Set<string>()
  for (const s of src.sedi ?? []) {
    if (sediDst.has(s.id)) { sediTradotte[s.id] = s.id; continue }
    const omonima = perNome.get(s.nome.trim().toLowerCase())
    if (omonima) { sediTradotte[s.id] = omonima; continue }
    sediTradotte[s.id] = s.id
    sediInArrivo.add(s.id)
  }
  const sedeQui = (id: string | null) => (id ? sediTradotte[id] ?? id : null)
  const sedeNota = (id: string | null) => !id || sediDst.has(id) || (vuole('sedi') && sediInArrivo.has(id))
  if (vuole('sedi')) {
    for (const s of src.sedi ?? []) {
      const d = sediDst.get(s.id)
      if (!d) {
        if (!sediInArrivo.has(s.id)) continue // tradotta su una sede di qui con lo stesso nome
        out.push({ sezione: 'sedi', entita: 'sede', chiave: s.id, tipo: 'NUOVO', delicata: false, etichetta: s.nome,
          campi: [{ campo: 'nome', etichetta: 'Nome', prima: null, dopo: s.nome }], record: s })
        continue
      }
      const campi: CampoVar[] = []
      if (s.nome !== d.nome) {
        const altra = perNome.get(s.nome.trim().toLowerCase())
        campi.push({ campo: 'nome', etichetta: 'Nome', prima: d.nome, dopo: s.nome, ...(altra && altra !== d.id ? { blocco: `nome già usato dalla sede ${altra}` } : {}) })
      }
      if (s.attiva !== d.attiva) campi.push({ campo: 'attiva', etichetta: 'Attiva', prima: d.attiva, dopo: s.attiva })
      if (campi.length) out.push({ sezione: 'sedi', entita: 'sede', chiave: s.id, tipo: 'MODIFICA', delicata: false, etichetta: d.nome, campi, record: s })
    }
  }

  // ── Tabelle: tipi di evento, tipologie di prodotto, tessera, importi della quota
  const tipiDst = new Map((dst.tabelle?.tipi ?? []).map(t => [t.id, t]))
  const tipiInArrivo = new Set<string>()
  // 0030: gli stati di qui (un archivio di prima non li porta: ci sono comunque BOZZA, APERTA e CHIUSA)
  const statiDst = new Map((dst.tabelle?.stati ?? []).map(t => [t.id, t]))
  const statiInArrivo = new Set<string>()
  const annoDst = new Map((dst.tabelle?.quoteAnno ?? []).map(a => [a.anno, a.importo]))
  const anniInArrivo = new Set<number>()
  // 0032: unita' di misura di qui, e quelle note per gli eventi (di qui, in arrivo, di partenza)
  const unitaDst = new Map((dst.tabelle?.unita ?? []).map(t => [t.id, t]))
  const unitaNote: UnitaMisura[] = [
    ...(dst.tabelle?.unita ?? []), ...(vuole('tabelle') ? (src.tabelle?.unita ?? []).filter(t => !unitaDst.has(t.id)) : []),
  ].map(t => ({ ...t, sistema: false }))
  if (vuole('tabelle') && src.tabelle) {
    for (const t of src.tabelle.tipi) {
      const d = tipiDst.get(t.id)
      if (!d) { tipiInArrivo.add(t.id); out.push({ sezione: 'tabelle', entita: 'tipo', chiave: t.id, tipo: 'NUOVO', delicata: false, etichetta: `Tipo di evento · ${t.nome}`, campi: [{ campo: 'nome', etichetta: 'Nome', prima: null, dopo: t.nome }], record: t }); continue }
      const campi = campiDiversi(d, t, { nome: 'Nome', colore: 'Colore', pagamento: 'A pagamento', modo: 'Modalità', attivo: 'Attivo' })
      if (campi.length) out.push({ sezione: 'tabelle', entita: 'tipo', chiave: t.id, tipo: 'MODIFICA', delicata: false, etichetta: `Tipo di evento · ${d.nome}`, campi, record: t })
    }
    const tipolDst = new Map((dst.tabelle?.tipologie ?? []).map(t => [t.id, t]))
    for (const t of src.tabelle.tipologie) {
      const d = tipolDst.get(t.id)
      if (!d) { out.push({ sezione: 'tabelle', entita: 'tipologia', chiave: t.id, tipo: 'NUOVO', delicata: false, etichetta: `Tipologia di prodotto · ${t.nome}`, campi: [{ campo: 'nome', etichetta: 'Nome', prima: null, dopo: t.nome }], record: t }); continue }
      const campi = campiDiversi(d, t, { nome: 'Nome', attiva: 'Attiva' })
      if (campi.length) out.push({ sezione: 'tabelle', entita: 'tipologia', chiave: t.id, tipo: 'MODIFICA', delicata: false, etichetta: `Tipologia di prodotto · ${d.nome}`, campi, record: t })
    }
    // 0031: tipi di confezione
    const confDst = new Map((dst.tabelle?.confezioni ?? []).map(t => [t.id, t]))
    for (const t of src.tabelle.confezioni ?? []) {
      const d = confDst.get(t.id)
      if (!d) { out.push({ sezione: 'tabelle', entita: 'confezione', chiave: t.id, tipo: 'NUOVO', delicata: false, etichetta: `Confezione · ${t.nome}`, campi: [{ campo: 'nome', etichetta: 'Nome', prima: null, dopo: t.nome }], record: t }); continue }
      const campi = campiDiversi(d, t, { nome: 'Nome', attiva: 'Attiva' })
      if (campi.length) out.push({ sezione: 'tabelle', entita: 'confezione', chiave: t.id, tipo: 'MODIFICA', delicata: false, etichetta: `Confezione · ${d.nome}`, campi, record: t })
    }
    // 0032: unita' di misura. Grandezza, fattore e decimali cambiano il senso delle quantita' salvate: delicata
    for (const t of src.tabelle.unita ?? []) {
      const d = unitaDst.get(t.id)
      if (!d) { out.push({ sezione: 'tabelle', entita: 'unita', chiave: t.id, tipo: 'NUOVO', delicata: false, etichetta: `Unità di misura · ${t.nome} (${t.simbolo})`, campi: [{ campo: 'nome', etichetta: 'Nome', prima: null, dopo: t.nome }, { campo: 'simbolo', etichetta: 'Simbolo', prima: null, dopo: t.simbolo }], record: t }); continue }
      const campi = campiDiversi(d, t, { nome: 'Nome', simbolo: 'Simbolo', grandezza: 'Grandezza', fattore: 'Fattore', decimali: 'Decimali', confezionabile: 'Ammette confezioni', attiva: 'Attiva' })
      if (campi.length) out.push({ sezione: 'tabelle', entita: 'unita', chiave: t.id, tipo: 'MODIFICA', delicata: campi.some(c => ['grandezza', 'fattore', 'decimali'].includes(c.campo)), etichetta: `Unità di misura · ${d.nome}`, campi, record: t })
    }
    // 0030: stati degli eventi. Cambiare la regola di uno stato cambia cosa si puo' fare negli eventi: delicata
    for (const t of src.tabelle.stati ?? []) {
      const d = statiDst.get(t.id)
      if (!d) { statiInArrivo.add(t.id); out.push({ sezione: 'tabelle', entita: 'stato', chiave: t.id, tipo: 'NUOVO', delicata: false, etichetta: `Stato degli eventi · ${t.nome}`, campi: [{ campo: 'nome', etichetta: 'Nome', prima: null, dopo: t.nome }, { campo: 'regola', etichetta: 'Regola', prima: null, dopo: t.regola }], record: t }); continue }
      const campi = campiDiversi(d, t, { nome: 'Nome', colore: 'Colore', regola: 'Regola', attivo: 'Attivo' })
      if (campi.length) out.push({ sezione: 'tabelle', entita: 'stato', chiave: t.id, tipo: 'MODIFICA', delicata: campi.some(c => c.campo === 'regola'), etichetta: `Stato degli eventi · ${d.nome}`, campi, record: t })
    }
    if (dst.tabelle) {
      const campi = campiDiversi(dst.tabelle.tessera, src.tabelle.tessera, {
        formato: 'Formato', prefisso: 'Prefisso', cifre: 'Cifre', riammissione: 'Riammissione', sepSuffisso: 'Separatore del suffisso', cifreSuffisso: 'Cifre del suffisso',
        vincolante: 'Formato obbligatorio',
      })
      // cambiare il formato della tessera cambia i numeri futuri: si guarda uno per uno
      if (campi.length) out.push({ sezione: 'tabelle', entita: 'tessera', chiave: 'tessera', tipo: 'MODIFICA', delicata: true, etichetta: 'Formato della tessera', campi, record: src.tabelle.tessera })
    }
    // 26.12.15: prefisso telefonico e modelli di esportazione (archivio v2)
    if (src.tabelle.contatti && dst.tabelle?.contatti) {
      const campi = campiDiversi(dst.tabelle.contatti, src.tabelle.contatti, { prefissoTel: 'Prefisso telefonico', modelliExport: 'Modelli di esportazione' })
      const note = opz.colonneElenco ? new Set(opz.colonneElenco) : null
      const ignote = note ? [...new Set(src.tabelle.contatti.modelliExport.flatMap(m => m.colonne).filter(c => !note.has(c)))] : []
      for (const c of campi) if (c.campo === 'modelliExport' && ignote.length) c.blocco = `colonne che qui non esistono: ${ignote.slice(0, 5).join(', ')}`
      if (campi.length) out.push({ sezione: 'tabelle', entita: 'contatti', chiave: 'contatti', tipo: 'MODIFICA', delicata: false, etichetta: 'Contatti · prefisso telefonico e modelli di esportazione', campi, record: src.tabelle.contatti })
    }
    for (const a of src.tabelle.quoteAnno) {
      const d = annoDst.get(a.anno)
      if (d === undefined) { anniInArrivo.add(a.anno); out.push({ sezione: 'tabelle', entita: 'quotaAnno', chiave: String(a.anno), tipo: 'NUOVO', delicata: false, etichetta: `Quota associativa ${a.anno}`, campi: [{ campo: 'importo', etichetta: 'Importo', prima: null, dopo: a.importo }], record: a }) }
      else if (d !== a.importo) out.push({ sezione: 'tabelle', entita: 'quotaAnno', chiave: String(a.anno), tipo: 'MODIFICA', delicata: false, etichetta: `Quota associativa ${a.anno}`, campi: [{ campo: 'importo', etichetta: 'Importo', prima: d, dopo: a.importo }], record: a })
    }
  }

  // ── Persone
  const pDst = new Map((dst.soci ?? []).map(p => [p.id, p]))
  const pSrc = new Map((src.soci ?? []).map(p => [p.id, p]))
  const exDst = new Map((dst.soci ?? []).filter(p => p.exMatricola).map(p => [p.exMatricola!, p]))
  const tessereDst = new Map((dst.soci ?? []).filter(p => p.tessera).map(p => [normTessera(p.tessera), p]))
  const nomiDst = new Map<string, PersonaArch[]>()
  for (const p of dst.soci ?? []) { const k = chiaveNome(p); nomiDst.set(k, [...(nomiDst.get(k) ?? []), p]) }
  const conFamiliari = new Set((dst.soci ?? []).flatMap(p => p.legami.map(l => l.socio)))
  // Chi e' qui ogni persona dell'archivio: la stessa (stesso ID), nuova (ID libero),
  // con l'ID gia' di un'altra persona (entra con un nuovo ID) o bloccata.
  const identita = new Map<string, 'stessa' | 'nuova' | 'altroId' | 'bloccata'>()
  for (const s of src.soci ?? []) {
    const d = pDst.get(s.id)
    if (d) identita.set(s.id, stessaPersona(s, d) ? 'stessa' : 'altroId')
    else identita.set(s.id, (s.matricola && exDst.has(s.matricola)) || (s.exMatricola && pDst.has(s.exMatricola)) ? 'bloccata' : 'nuova')
  }
  /** Una persona citata dall'archivio (in quote, scelte, legami) che dopo l'import c'e' qui. */
  const personaNota = (id: string) => {
    const e = identita.get(id)
    if (!e) return pDst.has(id)
    return e === 'stessa' || (e !== 'bloccata' && vuole('soci'))
  }
  /** Perché una persona citata non c'è: per i messaggi di quote ed eventi. */
  const perche = (id: string) => {
    const e = identita.get(id)
    return e === 'bloccata' ? `la persona ${id} è bloccata nella sezione Soci` : e === 'altroId' ? `qui l'ID ${id} è di un'altra persona: si importa solo con la sezione Soci (nuovo ID)`
      : 'la persona non c\'è qui e non arriva con la sezione Soci'
  }
  if (vuole('soci')) {
    // prima soci ed esterni, poi i familiari (che si legano ai soci)
    const ordinati = [...(src.soci ?? [])].sort((a, b) => Number(a.tipo === 'FAM') - Number(b.tipo === 'FAM'))
    for (const s0 of ordinati) {
      const s: PersonaArch = { ...s0, sede: sedeQui(s0.sede) }
      const d = pDst.get(s.id)
      if (d && identita.get(s.id) === 'stessa') {
        const v = confrontaPersona(s, d, { sedeNota, tessereDst, conFamiliari, personaNota, matricolePgs })
        if (v) out.push(v)
        continue
      }
      const v = nuovaPersona(s, d, { sedeNota, tessereDst, exDst, pDst, nomiDst, personaNota, matricolePgs })
      if (v.bloccata) identita.set(s.id, 'bloccata')
      out.push(v)
    }
  }

  // ── Quote dei soci
  if (vuole('quote')) {
    const qDst = new Map((dst.quote ?? []).map(q => [`${q.anno}|${q.socio}`, q]))
    const annoNoto = (a: number) => annoDst.has(a) || anniInArrivo.has(a)
    for (const q of src.quote ?? []) {
      const chi = pSrc.get(q.socio) ?? pDst.get(q.socio)
      const etichetta = `${q.anno} · ${chi ? nominativoDi(chi) : q.socio}`
      const bloccata = !personaNota(q.socio) ? perche(q.socio) : !annoNoto(q.anno) ? `l'anno ${q.anno} non è impostato qui (sezione Parametri e tabelle)` : undefined
      const d = qDst.get(`${q.anno}|${q.socio}`)
      if (!d) {
        out.push({ sezione: 'quote', entita: 'quota', chiave: `${q.anno}|${q.socio}`, tipo: 'NUOVO', delicata: dovutaDi(q).stato !== 'DOVUTA', etichetta, ...(bloccata ? { bloccata } : {}),
          campi: [{ campo: 'modo', etichetta: 'Modalità', prima: null, dopo: q.modo }, { campo: 'versamenti', etichetta: 'Versamenti', prima: null, dopo: { mesi: q.mesi, importi: q.importi } }, { campo: 'unica', etichetta: 'Unica soluzione', prima: null, dopo: { pagataIl: q.pagataIl, versatoUnica: q.versatoUnica } },
            ...(dovutaDi(q).stato !== 'DOVUTA' ? [{ campo: 'dovuta', etichetta: 'Dovuta, esente o non dovuta', prima: null, dopo: dovutaDi(q) }] : [])], record: q })
        continue
      }
      const campi: CampoVar[] = []
      if (q.modo !== d.modo) campi.push({ campo: 'modo', etichetta: 'Modalità', prima: d.modo, dopo: q.modo })
      // un mese pagato qui resta pagato: si aggiungono solo i mesi in piu'
      const mesi = d.mesi.map((m, k) => m || !!q.mesi[k])
      if (!uguale(mesi, d.mesi)) campi.push({ campo: 'mesi', etichetta: 'Mesi pagati', prima: d.mesi, dopo: mesi })
      if (q.pagataIl && q.pagataIl !== d.pagataIl) campi.push({ campo: 'pagataIl', etichetta: 'Pagata il', prima: d.pagataIl, dopo: q.pagataIl })
      // un importo registrato qui resta: si prendono solo quelli che qui mancano
      const importi = d.importi.map((v, k) => (v > 0 ? v : q.importi[k] ?? 0))
      if (!uguale(importi, d.importi)) campi.push({ campo: 'importi', etichetta: 'Importi versati', prima: d.importi, dopo: importi })
      if (q.versatoUnica !== null && d.versatoUnica === null) campi.push({ campo: 'versatoUnica', etichetta: 'Versato in unica soluzione', prima: null, dopo: q.versatoUnica })
      // 0032: un restituito registrato la' e non qui
      if (q.reso && !d.reso) campi.push({ campo: 'reso', etichetta: 'Restituito', prima: null, dopo: q.reso })
      if (q.note && q.note !== d.note) campi.push({ campo: 'note', etichetta: 'Note', prima: d.note, dopo: q.note })
      // 0028: stato e motivo insieme. Cambia chi deve la quota: va confermato a parte (delicata)
      const cambiaDovuta = !uguale(dovutaDi(q), dovutaDi(d))
      if (cambiaDovuta) campi.push({ campo: 'dovuta', etichetta: 'Dovuta, esente o non dovuta', prima: dovutaDi(d), dopo: dovutaDi(q) })
      if (campi.length) out.push({ sezione: 'quote', entita: 'quota', chiave: `${q.anno}|${q.socio}`, tipo: 'MODIFICA', delicata: cambiaDovuta, etichetta, campi, record: { ...q, mesi, importi } })
    }
  }

  // ── Eventi (con partecipanti, scelte, carichi e richieste)
  if (vuole('eventi')) {
    const eDst = new Map((dst.eventi ?? []).map(e => [e.id, e]))
    const tipoNoto = (t: string) => tipiDst.has(t) || tipiInArrivo.has(t)
    const statoNoto = (s: string) => statiDst.has(s) || statiInArrivo.has(s) || (!dst.tabelle?.stati && ['BOZZA', 'APERTA', 'CHIUSA'].includes(s))
    for (const e0 of src.eventi ?? []) {
      // 26.11.23.1: anche le sedi di consegna delle persone si ritrovano per codice o per nome
      const scelte = e0.scelte.map(x => (x.dati.luogo ? { ...x, dati: { ...x.dati, luogo: sedeQui(x.dati.luogo) ?? x.dati.luogo } } : x))
      const e: EventoArch = { ...e0, sedi: e0.sedi.map(x => sedeQui(x) ?? x), scelte }
      const d = eDst.get(e.id)
      const luogoNoto = (id: string) => sedeNota(id)
      out.push(...(d ? confrontaEvento(e, d, personaNota, statoNoto, luogoNoto, unitaNote) : [nuovoEvento(e, tipoNoto, personaNota, statoNoto, luogoNoto, unitaNote)]))
    }
  }
  return { variazioni: out.map(conBlocchi), sediTradotte, daRimappare: [...identita].filter(([, e]) => e === 'altroId').map(([id]) => id) }
}

/** Una modifica con tutti i campi bloccati non si puo' accettare: si blocca intera (e non tiene aperto il lotto). */
function conBlocchi(v: Variazione): Variazione {
  if (v.tipo !== 'MODIFICA' || v.bloccata || !v.campi.length || v.campi.some(c => !c.blocco)) return v
  return { ...v, bloccata: [...new Set(v.campi.map(c => `${c.etichetta}: ${c.blocco}`))].join(' · ') }
}

/** Stesso ID: e' la stessa persona se ha la matricola, o stesso nominativo, o stessa data di nascita. */
function stessaPersona(s: PersonaArch, d: PersonaArch): boolean {
  return !!(s.matricola || d.matricola || chiaveNome(s) === chiaveNome(d) || (s.nascita && s.nascita === d.nascita))
}

function campiDiversi<T extends Record<string, unknown>>(d: T, s: T, etichette: Record<string, string>): CampoVar[] {
  return Object.entries(etichette).filter(([k]) => !uguale(d[k], s[k])).map(([k, etichetta]) => ({ campo: k, etichetta, prima: d[k] ?? null, dopo: s[k] ?? null }))
}

interface CtxPersona {
  sedeNota: (id: string | null) => boolean
  tessereDst: Map<string, PersonaArch>
  personaNota: (id: string) => boolean
  matricolePgs: Set<string>
}

/** Tipologie ammesse per chi ha (o non ha) la matricola: le stesse regole della scheda. */
export function tipiAmmessi(p: Pick<PersonaArch, 'tipo' | 'matricola'>): string[] {
  return p.tipo === 'FAM' ? ['FAM'] : p.matricola ? ['SD', 'EST'] : ['SE', 'EST']
}

function confrontaPersona(s: PersonaArch, d: PersonaArch, c: CtxPersona & { conFamiliari: Set<string> }): Variazione | null {
  const campi: CampoVar[] = []
  const add = (campo: string, prima: unknown, dopo: unknown, blocco?: string) => {
    if (!uguale(prima, dopo)) campi.push({ campo, etichetta: ETICHETTE_PERSONA[campo] ?? campo, prima: prima ?? null, dopo: dopo ?? null, ...(blocco ? { blocco } : {}) })
  }
  if (s.tipo !== d.tipo) {
    const blocco = !tipiAmmessi(d).includes(s.tipo) ? 'tipologia non compatibile con la matricola'
      : undefined  // 26.11.11.3: un esterno puo' avere familiari («familiari di esterno»)
    add('tipo', d.tipo, s.tipo, blocco)
  }
  // un valore vuoto nell'archivio non svuota quello di qui
  if (s.cognome && s.cognome !== d.cognome) add('cognome', d.cognome, s.cognome, d.matricola ? 'viene dall\'anagrafica PGS' : undefined)
  if (s.nome && s.nome !== d.nome) add('nome', d.nome, s.nome, d.matricola ? 'viene dall\'anagrafica PGS' : undefined)
  if (s.nascita && s.nascita !== d.nascita) add('nascita', d.nascita, s.nascita)
  if (s.email && s.email !== d.email) add('email', d.email, s.email)
  if (s.sede && s.sede !== d.sede) add('sede', d.sede, s.sede, c.sedeNota(s.sede) ? undefined : `la sede ${s.sede} non c'è qui (sezione Sedi)`)
  if (s.tessera && s.tessera !== d.tessera) {
    const altro = c.tessereDst.get(normTessera(s.tessera))
    const tipoFinale = s.tipo
    add('tessera', d.tessera, s.tessera, altro && altro.id !== d.id ? `tessera già di ${nominativoDi(altro)} (${altro.id})` : tipoFinale !== 'SD' && tipoFinale !== 'SE' ? 'solo i soci hanno la tessera' : undefined)
  }
  if (s.contatti.telefono && !uguale(s.contatti, d.contatti)) {
    // una revoca di qui non si scavalca con un consenso piu' vecchio dell'archivio
    const vecchio = s.contatti.consenso === 'SI' && d.contatti.consenso === 'REVOCATO' && s.contatti.telefono === d.contatti.telefono && (s.contatti.consensoIl ?? '') < (d.contatti.revocatoIl ?? '')
    add('contatti', d.contatti, s.contatti, vecchio ? 'qui il consenso è stato revocato dopo' : undefined)
  }
  if (s.alimentari.consenso && !uguale(s.alimentari, d.alimentari)) add('alimentari', d.alimentari, s.alimentari)
  if (s.note && s.note !== d.note) add('note', d.note, s.note)
  if (s.atipico !== d.atipico) add('atipico', d.atipico, s.atipico)
  if (s.iscrittoIl !== d.iscrittoIl) add('iscrittoIl', d.iscrittoIl, s.iscrittoIl)
  if (s.exMatricola && s.exMatricola !== d.exMatricola) add('exMatricola', d.exMatricola, s.exMatricola, d.matricola ? 'ha ancora la matricola' : undefined)
  const anni = [...new Set([...d.anniEsenti, ...s.anniEsenti])].sort()
  if (anni.length !== d.anniEsenti.length) add('anniEsenti', d.anniEsenti, anni)
  if (d.tipo === 'FAM') {
    const nuovi = s.legami.filter(l => !d.legami.some(x => x.socio === l.socio) && c.personaNota(l.socio))
    if (nuovi.length) add('legami', d.legami, [...d.legami, ...nuovi])
  }
  const sto = [...d.storicoTessere]
  for (const t of s.storicoTessere) if (!sto.some(x => x.tessera === t.tessera && x.al === t.al)) sto.push(t)
  if (sto.length !== d.storicoTessere.length) add('storicoTessere', d.storicoTessere, sto)
  if (!uguale(statoDi(s), statoDi(d))) add('stato', statoDi(d), statoDi(s))
  if (!campi.length) return null
  return {
    sezione: 'soci', entita: 'persona', chiave: d.id, tipo: 'MODIFICA',
    delicata: campi.some(x => x.campo === 'stato' || x.campo === 'tipo'), etichetta: nominativoDi(d), campi, record: s,
  }
}

function nuovaPersona(
  s: PersonaArch, occupato: PersonaArch | undefined,
  c: CtxPersona & { exDst: Map<string, PersonaArch>; pDst: Map<string, PersonaArch>; nomiDst: Map<string, PersonaArch[]> },
): Variazione {
  const campi: CampoVar[] = [
    { campo: 'tipo', etichetta: 'Tipologia', prima: null, dopo: s.tipo },
    { campo: 'stato', etichetta: 'Stato', prima: null, dopo: statoDi(s) },
  ]
  if (s.nascita) campi.push({ campo: 'nascita', etichetta: 'Data di nascita', prima: null, dopo: s.nascita })
  if (s.contatti.telefono) campi.push({ campo: 'contatti', etichetta: ETICHETTE_PERSONA['contatti']!, prima: null, dopo: s.contatti })
  if (s.alimentari.consenso) campi.push({ campo: 'alimentari', etichetta: ETICHETTE_PERSONA['alimentari']!, prima: null, dopo: s.alimentari })
  if (s.sede) campi.push({ campo: 'sede', etichetta: 'Sede di consegna', prima: null, dopo: s.sede, ...(c.sedeNota(s.sede) ? {} : { blocco: `la sede ${s.sede} non c'è qui: entra senza sede` }) })
  if (s.tessera) {
    const altro = c.tessereDst.get(normTessera(s.tessera))
    campi.push({ campo: 'tessera', etichetta: 'Tessera', prima: null, dopo: s.tessera, ...(altro ? { blocco: `tessera già di ${nominativoDi(altro)} (${altro.id}): entra senza tessera` } : {}) })
  }
  const base = { sezione: 'soci' as const, entita: 'persona' as const, chiave: s.id, etichetta: nominativoDi(s), campi, record: s }
  if (s.tipo === 'FAM') {
    const legami = s.legami.filter(l => c.personaNota(l.socio))
    if (!legami.length) return { ...base, tipo: 'NUOVO', delicata: false, bloccata: 'nessuno dei suoi soci c\'è qui o nell\'archivio' }
    if (legami.length < s.legami.length) campi.push({ campo: 'legami', etichetta: 'Familiare di', prima: null, dopo: legami, blocco: `${s.legami.length - legami.length} soci collegati non ci sono qui` })
  }
  if (s.matricola) {
    const passato = c.exDst.get(s.matricola)
    if (passato) return { ...base, tipo: 'CONFLITTO', delicata: true, bloccata: `qui la matricola ${s.matricola} è passata a socio esterno (${passato.id}, ${nominativoDi(passato)})` }
  }
  if (s.exMatricola) {
    const ancora = c.pDst.get(s.exMatricola)
    if (ancora) return { ...base, tipo: 'CONFLITTO', delicata: true, bloccata: `qui è ancora socio dipendente con la matricola ${s.exMatricola}: fai il passaggio a socio esterno dalla sua scheda, poi reimporta` }
  }
  if (occupato) {
    return { ...base, tipo: 'CONFLITTO', delicata: true,
      avviso: `L'ID ${s.id} qui è già di ${nominativoDi(occupato)}: se accetti entra con un nuovo ID, e le sue quote e scelte lo seguono.` }
  }
  const avvisi: string[] = []
  if (s.matricola && !c.matricolePgs.has(s.matricola)) avvisi.push(`La matricola ${s.matricola} non è nell'anagrafica PGS di qui.`)
  const omonimi = (c.nomiDst.get(chiaveNome(s)) ?? []).filter(p => p.id !== s.id && (!s.nascita || !p.nascita || p.nascita === s.nascita))
  if (omonimi.length) avvisi.push(`Forse è già qui: ${omonimi.map(p => `${p.id} ${nominativoDi(p)}`).join(', ')}. Se è la stessa persona, scartala.`)
  return { ...base, tipo: 'NUOVO', delicata: avvisi.length > 0, ...(avvisi.length ? { avviso: avvisi.join(' ') } : {}) }
}

/** Le scelte valide per la config: le altre si contano e si lasciano fuori. */
function scelteValide(e: Pick<EventoArch, 'scelte' | 'config'>, luogoNoto: (id: string) => boolean = () => true): EventoArch['scelte'] {
  // 26.11.23.1: una sede di consegna che qui non c'e' (ne' arriva) lascia fuori la scelta
  return e.scelte.filter(x => !erroreDati(x.dati, e.config as ConfigEvento) && (!x.dati.luogo || luogoNoto(x.dati.luogo)))
}

function nuovoEvento(e: EventoArch, tipoNoto: (t: string) => boolean, personaNota: (id: string) => boolean, statoNoto: (s: string) => boolean = () => true, luogoNoto: (id: string) => boolean = () => true, unita: readonly UnitaMisura[] = UNITA_DI_SISTEMA): Variazione {
  const part = e.partecipanti.filter(personaNota)
  const sce = scelteValide(e, luogoNoto).filter(x => personaNota(x.socio))
  const ric = e.richieste.filter(r => personaNota(r.persona))
  const fuori = e.partecipanti.length - part.length + e.scelte.length - sce.length + e.richieste.length - ric.length
  const err = erroreIniziativa(e, unita)
  const bloccata = !tipoNoto(e.tipo) ? `il tipo di evento ${e.tipo} non c'è qui (sezione Parametri e tabelle)`
    : !statoNoto(e.stato) ? `lo stato ${e.stato} non c'è qui (sezione Parametri e tabelle)` : err ? `configurazione non valida (${err})` : undefined
  return {
    sezione: 'eventi', entita: 'evento', chiave: e.id, tipo: 'NUOVO', delicata: false, ...(bloccata ? { bloccata } : {}),
    etichetta: `${e.titolo} (${e.anno})`,
    campi: [
      { campo: 'data', etichetta: 'Data', prima: null, dopo: e.data },
      { campo: 'partecipanti', etichetta: 'Partecipanti singoli', prima: null, dopo: part.length },
      { campo: 'scelte', etichetta: 'Scelte e ordini', prima: null, dopo: sce.length },
      { campo: 'carichi', etichetta: 'Carichi di magazzino', prima: null, dopo: e.carichi.length },
      { campo: 'richieste', etichetta: 'Richieste di biglietti', prima: null, dopo: ric.length },
    ],
    ...(fuori ? { avviso: `${fuori} righe (partecipanti, scelte o richieste) riguardano persone che non ci sono qui né nell'archivio, sedi di consegna che qui non ci sono o dati non validi: restano fuori.` } : {}),
    record: { ...e, partecipanti: part, scelte: sce, richieste: ric },
  }
}

const CAMPI_EVENTO: Record<string, string> = {
  titolo: 'Titolo', anno: 'Anno', data: 'Data', scadenza: 'Scadenza', stato: 'Stato', modalita: 'Modalità', modoPart: 'Partecipanti',
  gruppi: 'Gruppi', sedi: 'Sedi', predefinita: 'Scelta predefinita', fornitore: 'Fornitore', pagamento: 'Pagamento', note: 'Note',
  quota: 'Quota', archiviata: 'Archiviato',
}

function confrontaEvento(e: EventoArch, d: EventoArch, personaNota: (id: string) => boolean, statoNoto: (s: string) => boolean = () => true, luogoNoto: (id: string) => boolean = () => true, unita: readonly UnitaMisura[] = UNITA_DI_SISTEMA): Variazione[] {
  const campi = campiDiversi(d as unknown as Record<string, unknown>, e as unknown as Record<string, unknown>, CAMPI_EVENTO)
  for (const c of campi) if (c.campo === 'stato' && !statoNoto(e.stato)) c.blocco = `lo stato ${e.stato} non c'è qui`
  const dati = d.scelte.length || d.richieste.length || d.carichi.length
  for (const c of campi) if (c.campo === 'modalita' && dati) c.blocco = 'qui ci sono già scelte o movimenti'
  if (!uguale(d.config, e.config)) {
    const usati = usiDi(d)
    const tolto = usiTolti(e.config as ConfigEvento, usati)
    campi.push({ campo: 'config', etichetta: 'Configurazione (opzioni, prodotti, settimane, articoli, sconti)', prima: riassuntoConfig(d.config as ConfigEvento), dopo: riassuntoConfig(e.config as ConfigEvento), ...(tolto ? { blocco: `toglierebbe elementi già usati qui (${tolto})` } : {}) })
  }
  // sotto-elenchi: solo aggiunte (partecipanti, carichi) e scelte/richieste nuove o diverse
  const part = e.partecipanti.filter(p => !d.partecipanti.includes(p) && personaNota(p))
  if (part.length) campi.push({ campo: 'partecipanti', etichetta: 'Partecipanti singoli', prima: d.partecipanti.length, dopo: d.partecipanti.length + part.length })
  const scD = new Map(d.scelte.map(x => [x.socio, x]))
  const sce = scelteValide(e, luogoNoto).filter(x => personaNota(x.socio) && !uguale(scD.get(x.socio)?.dati, x.dati))
  if (sce.length) campi.push({ campo: 'scelte', etichetta: 'Scelte e ordini', prima: `${d.scelte.length}`, dopo: `${sce.filter(x => !scD.has(x.socio)).length} nuove, ${sce.filter(x => scD.has(x.socio)).length} diverse` })
  const carD = new Set(d.carichi.map(c => c.id))
  const car = e.carichi.filter(c => !carD.has(c.id))
  if (car.length) campi.push({ campo: 'carichi', etichetta: 'Carichi di magazzino', prima: d.carichi.length, dopo: d.carichi.length + car.length })
  const ricD = new Map(d.richieste.map(r => [r.id, r]))
  const ric = e.richieste.filter(r => personaNota(r.persona) && !uguale(ricD.get(r.id), r))
  if (ric.length) campi.push({ campo: 'richieste', etichetta: 'Richieste di biglietti', prima: `${d.richieste.length}`, dopo: `${ric.filter(r => !ricD.has(r.id)).length} nuove, ${ric.filter(r => ricD.has(r.id)).length} diverse` })
  if (!campi.length) return []
  const unito = { ...d, ...Object.fromEntries(campi.filter(c => c.campo in CAMPI_EVENTO).map(c => [c.campo, (e as Record<string, unknown>)[c.campo]])), config: e.config }
  const err = erroreIniziativa(unito as EventoArch, unita)
  return [{
    sezione: 'eventi', entita: 'evento', chiave: d.id, tipo: 'MODIFICA', delicata: false, etichetta: `${d.titolo} (${d.anno})`, campi,
    ...(err ? { bloccata: `il risultato non sarebbe valido (${err})` } : {}),
    record: { ...e, partecipanti: part, scelte: sce, carichi: car, richieste: ric },
  }]
}

function usiDi(e: EventoArch): UsiEvento {
  const opz = new Set<string>(), prodotti = new Set<string>(), periodi = new Set<string>()
  for (const { dati } of e.scelte) {
    if (dati.opz) opz.add(dati.opz)
    for (const [k, n] of Object.entries(dati.q ?? {})) if (n > 0) prodotti.add(k)
    for (const [k, v] of Object.entries(dati.per ?? {})) if (v) periodi.add(k)
  }
  // 26.11.25: i formati scelti a mano qui
  const confezioni = confezioniUsate(e.scelte.map(x => x.dati), e.config as ConfigEvento)
  // 26.12.05: i prodotti con la quantita' reale scritta qui
  const misure = misureUsate(e.scelte.map(x => x.dati))
  return { opz, prodotti, periodi, articoli: new Set([...e.carichi, ...e.richieste].map(x => x.art)), confezioni, misure }
}
const riassuntoConfig = (c: ConfigEvento): string =>
  [`${c.opzioni.length} opzioni`, `${c.prodotti.length} prodotti`, `${c.periodi.length} settimane`, `${c.articoli.length} articoli`, `${Object.keys(c.sconti).length} sconti`].join(', ')

// ── T6: aggiornamento massivo da Excel ───────────────────────
export const AZIONI_STATO = ['cessa', 'elimina', 'ripristina', 'riattiva'] as const
export type AzioneStato = typeof AZIONI_STATO[number]
export const rigaT6Schema = z.object({
  socio: ID_PERSONA,
  /** Riga del file, per i messaggi. */
  riga: z.number().int().min(0).max(1_000_000),
  /** null = svuota il campo («-» nel file); assente = non cambia. */
  valori: z.object({
    sede: ID_SEDE.nullable().optional(),
    nascita: DATA.nullable().optional(),
    email: z.string().trim().max(254).refine(s => /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[A-Za-z]{2,}$/.test(s), 'email').nullable().optional(),
    tessera: TESSERA.min(1).nullable().optional(),
    note: riga(1000).nullable().optional(),
    tipo: z.enum(['SD', 'SE', 'EST']).optional(),
    stato: z.enum(['ATTIVO', 'CESSATO', 'ELIMINATO']).optional(),
    dataStato: DATA.optional(),
    // 0025: quello che il file dice di telefono, consenso, WhatsApp e dati alimentari
    contatti: z.object({
      telefono: z.string().regex(/^(\+[1-9]\d{6,14})?$/).optional(), waId: z.string().regex(/^([1-9]\d{6,14})?$/).optional(),
      consenso: z.enum(['NO', 'SI', 'REVOCATO']).optional(), consensoIl: DATA.optional(), origine: ORIGINE_C.optional(), revocatoIl: DATA.optional(),
      whatsapp: z.enum(['SI', 'NO', 'NV']).optional(), waIl: DATA.optional(),
    }).strict().optional(),
    alimentari: z.object({
      consenso: z.boolean().optional(), consensoIl: DATA.optional(), esigenze: z.array(z.enum(ID_ESIGENZE)).max(10).optional(), allergie: riga(300).optional(),
    }).strict().optional(),
  }).strict(),
})
export type RigaT6 = z.infer<typeof rigaT6Schema>

/**
 * Variazioni del T6 sulle persone di qui. `nascitaPgs`: data di nascita
 * dell'anagrafica PGS per matricola. Regola (29/10): la data di nascita di
 * chi ha la matricola si scrive solo se in PGS manca; se c'e' ed e'
 * diversa si segnala e non si sovrascrive.
 */
/** `tessera`: i parametri della tessera; col formato obbligatorio una tessera fuori formato e' bloccata (26.11.11.2). */
export function confrontaT6(righe: RigaT6[], soci: PersonaArch[], sedi: Set<string>, nascitaPgs: Map<string, string | null>, oggi: string, tessera?: ParametriTessera): Variazione[] {
  const perId = new Map(soci.map(p => [p.id, p]))
  const tessere = new Map(soci.filter(p => p.tessera).map(p => [normTessera(p.tessera), p]))
  const conFamiliari = new Set(soci.flatMap(p => p.legami.map(l => l.socio)))
  const tessereNelFile = new Map<string, number>()
  for (const r of righe) if (r.valori.tessera) { const k = normTessera(r.valori.tessera); tessereNelFile.set(k, (tessereNelFile.get(k) ?? 0) + 1) }
  const out: Variazione[] = []
  const viste = new Set<string>()
  for (const r of righe) {
    const d = perId.get(r.socio)
    if (!d || viste.has(r.socio)) continue
    viste.add(r.socio)
    const v = r.valori
    const campi: CampoVar[] = []
    const add = (campo: string, prima: unknown, dopo: unknown, blocco?: string) => {
      if (!uguale(prima, dopo)) campi.push({ campo, etichetta: ETICHETTE_PERSONA[campo] ?? campo, prima: prima ?? null, dopo: dopo ?? null, ...(blocco ? { blocco } : {}) })
    }
    const tipo = v.tipo ?? d.tipo
    if (v.tipo && v.tipo !== d.tipo) {
      add('tipo', d.tipo, v.tipo, !tipiAmmessi(d).includes(v.tipo) ? (d.matricola ? 'con la matricola: socio dipendente o esterno' : 'senza matricola: socio esterno o esterno') : undefined)
    }
    // 26.11.11.3: un socio con familiari puo' diventare esterno; i familiari diventano «familiari di esterno»
    const famDiventano = !!v.tipo && v.tipo === 'EST' && (d.tipo === 'SD' || d.tipo === 'SE') && conFamiliari.has(d.id)
    if (v.sede !== undefined) add('sede', d.sede, v.sede, v.sede && !sedi.has(v.sede) ? `sede ${v.sede} sconosciuta` : undefined)
    if (v.nascita !== undefined) {
      const pgs = d.matricola ? nascitaPgs.get(d.matricola) ?? null : null
      add('nascita', d.nascita, v.nascita, pgs && pgs !== v.nascita ? `in PGS è ${pgs.split('-').reverse().join('/')}: non si sovrascrive` : undefined)
    }
    if (v.email !== undefined) add('email', d.email || null, v.email)
    if (v.tessera !== undefined) {
      // col formato obbligatorio: 175 → 0175; fuori formato si blocca (la tessera gia' assegnata non si controlla)
      const nf = tessera && v.tessera && v.tessera !== d.tessera ? tesseraNelFormato(tessera, v.tessera) : null
      const val = nf && 'tessera' in nf ? nf.tessera : v.tessera
      const altro = val ? tessere.get(normTessera(val)) : undefined
      if (nf && 'errore' in nf) add('tessera', d.tessera || null, v.tessera, nf.errore)
      else add('tessera', d.tessera || null, val, tipo !== 'SD' && tipo !== 'SE' && val ? 'solo i soci hanno la tessera'
        : altro && altro.id !== d.id ? `tessera già di ${nominativoDi(altro)} (${altro.id})`
          : v.tessera && (tessereNelFile.get(normTessera(v.tessera)) ?? 0) > 1 ? 'tessera ripetuta nel file' : undefined)
    }
    if (v.note !== undefined) add('note', d.note || null, v.note)
    const avvisi: string[] = []
    if (famDiventano) avvisi.push('Ha familiari collegati: restano, e diventano «familiari di esterno» (niente sconto «Familiari»).')
    if (v.contatti) {
      const dopo = contattiDopo(d.contatti, v.contatti, oggi, 'FILE')
      if ('errore' in dopo) campi.push({ campo: 'contatti', etichetta: ETICHETTE_PERSONA['contatti']!, prima: d.contatti, dopo: v.contatti, blocco: MESSAGGI_CONTATTI[dopo.errore] })
      else {
        add('contatti', d.contatti, dopo)
        const altri = dopo.telefono && dopo.telefono !== d.contatti.telefono ? soci.filter(x => x.id !== d.id && x.contatti.telefono === dopo.telefono) : []
        if (altri.length) avvisi.push(`Stesso numero di ${altri.slice(0, 3).map(x => `${nominativoDi(x)} (${x.id})`).join(', ')}${altri.length > 3 ? '…' : ''}.`)
      }
    }
    if (v.alimentari) {
      const dopo = alimentariDopo(d.alimentari, v.alimentari, oggi)
      const persi = !dopo.consenso && !d.alimentari.consenso && ((v.alimentari.esigenze?.length ?? 0) > 0 || !!v.alimentari.allergie)
      if (persi) campi.push({ campo: 'alimentari', etichetta: ETICHETTE_PERSONA['alimentari']!, prima: d.alimentari, dopo: { ...ALIMENTARI_VUOTI, esigenze: v.alimentari.esigenze ?? [], allergie: v.alimentari.allergie ?? '' }, blocco: 'manca il consenso ai dati alimentari: non si conservano' })
      else add('alimentari', d.alimentari, dopo)
    }
    if (v.stato) {
      const az = azioneStato(d, v.stato)
      if (az) {
        const dopo = { azione: 'azione' in az ? az.azione : null, data: v.dataStato ?? oggi, stato: v.stato }
        campi.push({ campo: 'azioneStato', etichetta: 'Stato', prima: statoDi(d), dopo, ...('blocco' in az ? { blocco: az.blocco } : {}) })
      }
    }
    if (campi.length) out.push({ sezione: 'soci', entita: 'persona', chiave: d.id, tipo: 'MODIFICA', delicata: campi.some(c => c.campo === 'azioneStato' || c.campo === 'tipo'), etichetta: `${nominativoDi(d)} · riga ${r.riga}`, campi, record: { id: d.id, riga: r.riga }, ...(avvisi.length ? { avviso: avvisi.join(' ') } : {}) })
  }
  return out.map(conBlocchi)
}

/** Dallo stato di qui allo stato chiesto dal file: quale azione, o perché no. null = gia' cosi'. */
export function azioneStato(d: Pick<PersonaArch, 'stato' | 'tipo' | 'statoPrima'>, voluto: 'ATTIVO' | 'CESSATO' | 'ELIMINATO'): { azione: AzioneStato } | { blocco: string } | null {
  if (d.stato === voluto) return null
  if (voluto === 'ELIMINATO') return { azione: 'elimina' }
  if (d.stato === 'ELIMINATO') {
    return d.statoPrima === voluto || voluto === 'ATTIVO' ? { azione: 'ripristina' } : { blocco: `si ripristina nello stato di prima (${d.statoPrima ?? '—'})` }
  }
  if (voluto === 'CESSATO') return d.stato === 'ATTIVO' ? { azione: 'cessa' } : { blocco: 'si cessa solo chi è attivo' }
  if (d.stato === 'CESSATO') return d.tipo === 'EST' || d.tipo === 'FAM' ? { azione: 'riattiva' } : { blocco: 'un socio cessato rientra con «Riammetti» dalla sua scheda (tessera)' }
  return { blocco: d.stato === 'DA_VALIDARE' ? 'si attiva validandolo in «Da validare»' : 'rifiutato: rimettilo in attesa e validalo' }
}

// ── T7: quote versate (righe per socio o per versamento) ─────
const IMPORTO_T7 = z.union([z.literal('X'), z.number().int().min(1).max(10_000_000)])
export const rigaT7Schema = z.object({
  socio: ID_PERSONA,
  riga: z.number().int().min(0).max(1_000_000),
  anno: ANNO,
  modo: z.enum(['UNICA', 'MENSILE', 'TRATTENUTA']).optional(),
  /** mese (1–12) → centesimi versati, oppure 'X' = la rata */
  mesi: z.record(z.string().regex(/^(1[0-2]|[1-9])$/), IMPORTO_T7).optional(),
  /** unica soluzione: centesimi o 'X' = la quota dell'anno */
  unica: z.object({ importo: IMPORTO_T7, data: DATA.optional() }).strict().optional(),
  note: riga(300).optional(),
}).strict()
export type RigaT7 = z.infer<typeof rigaT7Schema>
const MESI_IT = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
const euro = (c: number) => `${(c / 100).toFixed(2).replace('.', ',')} €`

/** Perche' una persona non deve la quota dell'anno (per il messaggio). */
function perchéNonTenuto(p: PersonaArch, anno: number): string {
  if (p.tipo !== 'SD' && p.tipo !== 'SE') return 'non è un socio (esterno o familiare)'
  if (p.anniEsenti.includes(anno)) return `esente per il ${anno} (era eliminato)`
  if (p.stato === 'ELIMINATO' && p.eliminatoIl && anno >= +p.eliminatoIl.slice(0, 4)) return `eliminato dal ${p.eliminatoIl.slice(0, 4)}`
  if (p.iscrittoIl.slice(0, 10) > `${anno}-12-31`) return `iscritto dopo il ${anno}`
  if (p.stato === 'CESSATO') return `cessato prima del ${anno}`
  return `non deve la quota ${anno} (${p.stato.toLowerCase().replace('_', ' ')})`
}

/**
 * Variazioni del T7 (decisione del 29/10): si registra l'importo versato;
 * se copre la rata del mese il mese e' pagato, se un versamento copre la
 * quota dell'anno e' pagato tutto l'anno. Da file non si toglie mai una
 * rata pagata (si fa a mano): un importo minore su un mese pagato si
 * segnala e si salta. Importi diversi dalla rata: avviso, la variazione si
 * conferma una per una.
 */
export function confrontaT7(righe: RigaT7[], soci: PersonaArch[], quote: QuotaArch[], quoteAnno: Map<number, number>, oggi: string): Variazione[] {
  const perId = new Map(soci.map(p => [p.id, p]))
  const qDst = new Map(quote.map(q => [`${q.anno}|${q.socio}`, q]))
  const gruppi = new Map<string, RigaT7[]>()
  for (const r of righe) { const k = `${r.anno}|${r.socio}`; gruppi.set(k, [...(gruppi.get(k) ?? []), r]) }
  const out: Variazione[] = []
  for (const [chiave, rr] of gruppi) {
    const { anno, socio } = rr[0]!
    const p = perId.get(socio)
    if (!p) continue
    const elenco = [...new Set(rr.map(r => r.riga))].join(', ')
    const etichetta = `${anno} · ${nominativoDi(p)} · ${rr.length > 1 ? 'righe' : 'riga'} ${elenco}`
    // le righe dello stesso socio e anno si uniscono; lo stesso mese con importi diversi e' un errore del file
    const mesi = new Map<number, number | 'X'>(), doppi: string[] = []
    let unica: RigaT7['unica'], modo: RigaT7['modo'], note: string | undefined
    for (const r of rr) {
      for (const [m, v] of Object.entries(r.mesi ?? {})) {
        const k = +m - 1, prima = mesi.get(k)
        if (prima !== undefined && prima !== v) doppi.push(MESI_IT[k]!); else mesi.set(k, v)
      }
      if (r.unica) { if (unica && !uguale(unica, r.unica)) doppi.push('unica soluzione'); unica = r.unica }
      if (r.modo) { if (modo && modo !== r.modo) doppi.push('modalità'); modo = r.modo }
      if (r.note) note = r.note
    }
    const imp = quoteAnno.get(anno)
    const cur: QuotaArch = qDst.get(chiave) ?? { anno, socio, modo: p.matricola ? 'TRATTENUTA' : 'UNICA', mesi: Array<boolean>(12).fill(false), importi: Array<number>(12).fill(0), pagataIl: null, versatoUnica: null, note: '' }
    const base = { sezione: 'quote' as const, entita: 'quota' as const, chiave, tipo: (qDst.has(chiave) ? 'MODIFICA' : 'NUOVO') as Variazione['tipo'], etichetta }
    const bloccata = !imp ? `l'anno ${anno} non è impostato (Parametri › Quota associativa)` : !tenutoQuota(p, anno) ? perchéNonTenuto(p, anno)
      : dovutaDi(cur).stato !== 'DOVUTA' ? `la quota ${anno} è segnata «${dovutaDi(cur).stato === 'ESENTE' ? 'esente' : 'non dovuta'}» (Quote › Allinea soci): per registrare un versamento va prima rimessa dovuta`
      : doppi.length ? `nel file ci sono valori diversi per ${[...new Set(doppi)].join(', ')}` : undefined
    if (bloccata || !imp) { out.push({ ...base, delicata: true, bloccata: bloccata ?? '', campi: [], record: cur }); continue }
    const dopo: QuotaArch = { ...cur, mesi: [...cur.mesi], importi: [...cur.importi] }
    const avvisi: string[] = [], saltati: string[] = []
    for (const [k, v] of [...mesi].sort((a, b) => a[0] - b[0])) {
      const rata = rataMese(imp, k)
      const val = v === 'X' ? Math.max(cur.importi[k] ?? 0, rata) : v
      if (val === cur.importi[k]) continue
      if (cur.mesi[k] && val < rata) { saltati.push(`${MESI_IT[k]} è già pagato: un importo minore (${euro(val)}) si corregge a mano`); continue }
      dopo.importi[k] = val
      if (val >= rata) dopo.mesi[k] = true
      if (val >= imp) dopo.mesi = dopo.mesi.map(() => true)
      if (val !== rata && val !== imp) avvisi.push(`${MESI_IT[k]}: ${euro(val)} invece della rata di ${euro(rata)}${val < rata ? ' (resta da completare)' : ''}`)
    }
    if (unica) {
      const val = unica.importo === 'X' ? Math.max(cur.versatoUnica ?? 0, imp) : unica.importo
      if (val !== cur.versatoUnica) {
        if (cur.pagataIl && val < imp) saltati.push(`unica soluzione già pagata: un importo minore (${euro(val)}) si corregge a mano`)
        else {
          dopo.versatoUnica = val
          if (val >= imp) dopo.pagataIl = unica.data ?? cur.pagataIl ?? oggi
          if (val !== imp) avvisi.push(`unica soluzione: ${euro(val)} invece di ${euro(imp)}${val < imp ? ' (resta da completare)' : ''}`)
        }
      } else if (unica.data && val >= imp && unica.data !== cur.pagataIl) dopo.pagataIl = unica.data
    }
    const campi: CampoVar[] = []
    if (modo && modo !== cur.modo) {
      dopo.modo = modo
      campi.push({ campo: 'modo', etichetta: 'Modalità', prima: base.tipo === 'NUOVO' ? null : cur.modo, dopo: modo, ...(modo === 'TRATTENUTA' && !p.matricola ? { blocco: 'la trattenuta richiede la matricola' } : {}) })
    }
    if (!uguale(dopo.importi, cur.importi) || !uguale(dopo.mesi, cur.mesi)) campi.push({ campo: 'versamenti', etichetta: 'Versamenti', prima: base.tipo === 'NUOVO' ? null : { mesi: cur.mesi, importi: cur.importi }, dopo: { mesi: dopo.mesi, importi: dopo.importi } })
    if (dopo.versatoUnica !== cur.versatoUnica || dopo.pagataIl !== cur.pagataIl) campi.push({ campo: 'unica', etichetta: 'Unica soluzione', prima: base.tipo === 'NUOVO' ? null : { pagataIl: cur.pagataIl, versatoUnica: cur.versatoUnica }, dopo: { pagataIl: dopo.pagataIl, versatoUnica: dopo.versatoUnica } })
    if (note && note !== cur.note) { dopo.note = note; campi.push({ campo: 'note', etichetta: 'Note', prima: cur.note || null, dopo: note }) }
    if (!campi.length) {
      if (saltati.length) out.push({ ...base, delicata: true, bloccata: saltati.join(' · '), campi: [], record: cur })
      continue
    }
    const avviso = [...avvisi, ...saltati].join(' · ')
    out.push({ ...base, delicata: avvisi.length + saltati.length > 0, campi, ...(avviso ? { avviso } : {}), record: dopo })
  }
  return out.map(conBlocchi)
}

// ── Quota associativa: chi la deve ───────────────────────────
/**
 * Socio tenuto alla quota dell'anno (stessa regola del client): soci attivi
 * o cessati nell'anno; l'eliminato la deve solo per gli anni prima
 * dell'eliminazione; gli anni esenti (passati da eliminato) mai.
 */
export function tenutoQuota(p: Pick<PersonaArch, 'tipo' | 'stato' | 'statoPrima' | 'iscrittoIl' | 'cessatoIl' | 'eliminatoIl' | 'anniEsenti'>, anno: number): boolean {
  if (p.tipo !== 'SD' && p.tipo !== 'SE') return false
  if (p.anniEsenti.includes(anno)) return false
  if (p.iscrittoIl.slice(0, 10) > `${anno}-12-31`) return false
  const stato = p.stato === 'ELIMINATO' ? p.statoPrima : p.stato
  if (p.stato === 'ELIMINATO' && (!p.eliminatoIl || anno >= +p.eliminatoIl.slice(0, 4))) return false
  if (stato === 'ATTIVO') return true
  return stato === 'CESSATO' && (p.cessatoIl ?? '') >= `${anno}-01-01`
}

/** Anni esenti dopo un ripristino: dall'anno dell'eliminazione all'anno prima del ripristino. */
export function anniEsentiDopoRipristino(prima: number[], eliminatoIl: string, oggi: string): number[] {
  const da = +eliminatoIl.slice(0, 4), a = +oggi.slice(0, 4) - 1
  const anni = new Set(prima)
  for (let y = da; y <= a; y++) anni.add(y)
  return [...anni].sort((x, y) => x - y)
}

// ── Conteggi per il riepilogo e l'audit ──────────────────────
export function conteggi(vs: Array<Pick<Variazione, 'sezione' | 'tipo'>>): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {}
  for (const v of vs) { const s = (out[v.sezione] ??= {}); s[v.tipo] = (s[v.tipo] ?? 0) + 1 }
  return out
}

// ── Dallo stato del db al formato dell'archivio ──────────────
export function archivioDaStato(st: CralStato, meta: { app: string; ambiente: string; esportato: string }, sezioni: readonly Sezione[]): Archivio {
  const ha = (s: Sezione) => sezioni.includes(s)
  const a: Archivio = { formato: FORMATO_ARCHIVIO, versione: 2, ...meta, sezioni: [...sezioni] }
  if (ha('sedi')) a.sedi = st.sedi.map(s => ({ id: s.id, nome: s.nome, attiva: s.attiva, ordine: s.ordine }))
  if (ha('tabelle')) a.tabelle = {
    tipi: st.tipi.map(t => ({ id: t.id, nome: t.nome, colore: t.colore, pagamento: t.pagamento, modo: t.modo as TipoArch['modo'], attivo: t.attivo, ordine: t.ordine })),
    tipologie: st.tipologie.map(t => ({ id: t.id, nome: t.nome, attiva: t.attiva, ordine: t.ordine })),
    stati: st.stati.map(s => ({ id: s.id, nome: s.nome, colore: s.colore, regola: s.regola, attivo: s.attivo, ordine: s.ordine })),
    confezioni: st.confezioni.map(t => ({ id: t.id, nome: t.nome, attiva: t.attiva, ordine: t.ordine })),
    unita: st.unita.map(t => ({ id: t.id, nome: t.nome, simbolo: t.simbolo, grandezza: t.grandezza, fattore: t.fattore, decimali: t.decimali, confezionabile: t.confezionabile, attiva: t.attiva, ordine: t.ordine })),
    tessera: st.parametri.tessera, extProssimo: st.parametri.extProssimo, famProssimo: st.parametri.famProssimo,
    quoteAnno: st.quoteAnno.map(q => ({ anno: q.anno, importo: q.importo })),
    contatti: { prefissoTel: st.parametri.prefissoTel, modelliExport: st.parametri.modelliExport.map(m => ({ ...m, colonne: [...m.colonne] })) },
  }
  if (ha('soci')) a.soci = st.soci.map(personaDaRiga)
  if (ha('quote')) a.quote = Object.entries(st.quote).flatMap(([anno, perSocio]) =>
    Object.entries(perSocio).map(([socio, q]) => ({ anno: +anno, socio, modo: q.modo, mesi: q.mesi, pagataIl: q.pagataIl, note: q.note, importi: q.importi, versatoUnica: q.versatoUnica, stato: q.stato, motivo: q.motivo, reso: q.reso ?? null })))
  if (ha('eventi')) a.eventi = st.iniziative.map(i => ({
    id: i.id, tipo: i.tipo, titolo: i.titolo, anno: i.anno, data: i.data, scadenza: i.scadenza, stato: i.stato, modalita: i.modalita,
    modoPart: i.modoPart, gruppi: i.gruppi as EventoArch['gruppi'], sedi: i.sedi, predefinita: i.predefinita, fornitore: i.fornitore,
    pagamento: i.pagamento, note: i.note, quota: i.quota, config: i.config as EventoArch['config'],
    archiviata: i.archiviata, archiviataDa: i.archiviataDa, archiviataIl: i.archiviataIl, copiatoDa: i.copiatoDa, partecipanti: i.partecipanti,
    scelte: Object.entries(i.scelte).map(([socio, x]) => { const { fonte, ...dati } = x as Record<string, unknown>; return { socio, dati: dati as EventoArch['scelte'][number]['dati'], fonte: (fonte ?? 'manuale') as 'manuale' } }),
    carichi: i.carichi.map(c => ({ id: c.id, art: c.art, qta: c.qta, data: c.data, note: c.note })),
    richieste: i.richieste.map(r => ({ id: r.id, persona: r.persona, art: r.art, qta: r.qta, dataRich: r.dataRich, stato: r.stato, dataCons: r.dataCons, modo: r.modo, pagato: r.pagato, sconto: (r.sconto ?? null) as EventoArch['richieste'][number]['sconto'], note: r.note, versato: r.versato ?? null, reso: r.reso ?? null })),
  }))
  return a
}

export function personaDaRiga(s: CralSocioRow): PersonaArch {
  return {
    id: s.id, tipo: s.tipo, matricola: s.matricola, exMatricola: s.exMatricola, cognome: s.cognome, nome: s.nome, nascita: s.nascita,
    email: s.email, sede: s.sede, tessera: s.tessera, riammissioni: s.riammissioni, stato: s.stato, iscrittoIl: s.iscrittoIl,
    cessatoIl: s.cessatoIl, eliminatoIl: s.eliminatoIl, statoPrima: s.statoPrima, anniEsenti: s.anniEsenti, provenienza: s.provenienza,
    atipico: s.atipico, note: s.note, creatoDa: s.creatoDa, creatoIl: s.creatoIl, validatoDa: s.validatoDa, validatoIl: s.validatoIl,
    modificatoDa: s.modificatoDa, modificatoIl: s.modificatoIl, eliminatoDa: s.eliminatoDa, legami: s.legami, storicoTessere: s.storicoTessere,
    contatti: s.contatti, alimentari: s.alimentari,
  }
}

export type { ParametriTessera }
