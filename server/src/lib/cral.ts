// ============================================================
// PAYROLL GANG SUITE — Modulo CRAL · regole pure
//
// Validazione dei dati che il client manda (config degli eventi, dati
// delle scelte, sconti), formato della tessera, abbinamento dei nominativi
// del libro soci all'anagrafica PGS. Nessuna dipendenza da db o rete:
// testabile da sola (lib/cral.test.ts).
// ============================================================

import { z } from 'zod'
import { grafie, normalizza, risolviNominativo, type AnagraficaPerRicerca } from '../services/emolumenti/nominativi.js'

// ── Valori ammessi ───────────────────────────────────────────
export const TIPI_PERSONA   = ['SD', 'SE', 'EST', 'FAM'] as const
/**
 * Gruppi di partecipanti di un evento: le tipologie, con i familiari divisi
 * in due (26.11.11.3): FAM = familiari dei soci, FEX = familiari di esterni.
 * FEX non e' una tipologia di persona: e' un familiare i cui riferimenti
 * attivi sono solo esterni.
 */
export const GRUPPI_EVENTO  = [...TIPI_PERSONA, 'FEX'] as const
export type GruppoEvento = typeof GRUPPI_EVENTO[number]
export const STATI_PERSONA  = ['ATTIVO', 'DA_VALIDARE', 'RIFIUTATO', 'CESSATO'] as const
export const MODALITA       = ['SCELTA', 'NESSUNA', 'ORDINE', 'TURNI', 'MAGAZZINO'] as const
export const CAT_SCONTO     = ['SD', 'SE', 'DIP', 'EST', 'FAM'] as const
export type TipoPersona = typeof TIPI_PERSONA[number]
export type Modalita = typeof MODALITA[number]

const DATA     = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), 'data')
const ID_LOC   = z.string().regex(/^[A-Za-z0-9_-]{1,30}$/)
/** Codice di una sede (cral_sedi.id). */
const ID_SEDE  = z.string().regex(/^[A-Z0-9]{1,12}$/)
/** Testo su una riga, senza caratteri di controllo (finisce in audit, PDF, CSV). */
export const riga = (max: number, min = 0) => z.string().trim().max(max).min(min)
  .refine(s => !/[\u0000-\u001f\u007f]/.test(s), 'caratteri non ammessi')
const testo = (max: number) => z.string().max(max).refine(s => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s), 'caratteri non ammessi')
const CENT = z.number().int().min(0).max(100_000_000)

// ── Sconti ───────────────────────────────────────────────────
/** Regola per tipologia: percentuale intera 1–100, oppure euro in centesimi. */
export const scontoRegola = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('%'), val: z.number().int().min(1).max(100) }),
  z.object({ tipo: z.literal('€'), val: CENT.min(1) }),
])
/** Sconto personale: anche «nessuno sconto», con un motivo facoltativo. */
export const scontoPersonale = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('NO'), nota: riga(200).optional() }),
  z.object({ tipo: z.literal('%'), val: z.number().int().min(1).max(100), nota: riga(200).optional() }),
  z.object({ tipo: z.literal('€'), val: CENT.min(1), nota: riga(200).optional() }),
])
export type ScontoRegola = z.infer<typeof scontoRegola>
export type ScontoPersonale = z.infer<typeof scontoPersonale>

/** Applica uno sconto a un importo lordo in centesimi; € moltiplicato per n (settimane, biglietti). */
export function applicaSconto(lordo: number, sc: ScontoRegola | ScontoPersonale | null | undefined, n = 1): number {
  if (!sc || sc.tipo === 'NO') return lordo
  return sc.tipo === '%' ? Math.round(lordo * (100 - sc.val) / 100) : Math.max(0, lordo - sc.val * n)
}

// ── Unita' di misura (0032) ──────────────────────────────────
/**
 * Le unita' stanno in Parametri (cral_unita). Ognuna ha una grandezza e il fattore rispetto all'unita'
 * base della sua grandezza (kg per la massa, litro per il volume, metro per la lunghezza): fra unita'
 * della stessa grandezza si converte (500 g = 0,5 kg = 5 hg). Le unita' a conteggio (pezzo, cassetta,
 * bottiglia…) non si convertono fra loro. I decimali dicono quante cifre dopo la virgola si accettano:
 * 0 = solo numeri interi.
 */
export const GRANDEZZE = ['MASSA', 'VOLUME', 'LUNGHEZZA', 'CONTEGGIO'] as const
export type Grandezza = typeof GRANDEZZE[number]
export interface UnitaMisura {
  id: string; nome: string; simbolo: string; grandezza: Grandezza; fattore: number; decimali: number
  confezionabile: boolean; sistema: boolean; attiva: boolean; ordine: number
}
/** Le unita' di partenza (le stesse della migrazione 0032): pz, cas, kg e lt sono i codici che le config di prima usano gia'. */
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
export const ID_UNITA = z.string().regex(/^[a-z0-9]{1,8}$/)
/** Un'unita' nuova o modificata in Parametri. */
export const unitaSchema = z.object({
  nome:           riga(40, 1),
  simbolo:        riga(12, 1).refine(s => !/\d/.test(s), 'il simbolo non ha cifre'),
  grandezza:      z.enum(GRANDEZZE),
  fattore:        z.number().positive().max(1_000_000),
  decimali:       z.number().int().min(0).max(3),
  confezionabile: z.boolean(),
}).strict()
export type UnitaInput = z.infer<typeof unitaSchema>
/** Massa, volume e lunghezza si misurano (e si pesano); il conteggio no. */
export const misurabile = (u: Pick<UnitaMisura, 'grandezza'>): boolean => u.grandezza !== 'CONTEGGIO'
export const unitaDi = (id: string, elenco: readonly UnitaMisura[] = UNITA_DI_SISTEMA): UnitaMisura | undefined =>
  elenco.find(u => u.id === id) ?? UNITA_DI_SISTEMA.find(u => u.id === id)
/** Decimali ammessi da un'unita'; una sconosciuta (archivio di un'altra installazione) non ne vieta. */
export const decimaliUnita = (id: string, elenco: readonly UnitaMisura[] = UNITA_DI_SISTEMA): number => unitaDi(id, elenco)?.decimali ?? 3
/**
 * Un'unita' in uso negli eventi non cambia grandezza ne' fattore: le quantita' salvate sono numeri in
 * quell'unita'. Ritorna l'errore o null.
 */
export function erroreModificaUnita(prima: UnitaMisura, dopo: UnitaInput, inUso: boolean): string | null {
  if (prima.sistema && (dopo.grandezza !== prima.grandezza || Math.abs(dopo.fattore - prima.fattore) > 1e-9)) return 'UNITA_DI_SISTEMA'
  if (inUso && (dopo.grandezza !== prima.grandezza || Math.abs(dopo.fattore - prima.fattore) > 1e-9 || dopo.decimali < prima.decimali)) return 'UNITA_IN_USO'
  return null
}
/** Codici di unita' usati dalla config di un evento (vendita e contenuto). */
export function unitaUsate(c: { prodotti?: Array<{ unita: string; contenuto?: number | null; contenutoUm?: string }> } | null | undefined): Set<string> {
  const out = new Set<string>()
  for (const p of c?.prodotti ?? []) { out.add(p.unita); if (p.contenuto && p.contenutoUm) out.add(p.contenutoUm) }
  return out
}

// ── Config dell'evento ───────────────────────────────────────
export const configSchema = z.object({
  opzioni: z.array(z.object({ id: ID_LOC, etichetta: riga(120, 1) })).max(30).default([]),
  prodotti: z.array(z.object({
    id:          ID_LOC,
    tipologia:   z.string().max(10),
    nome:        riga(120, 1),
    prezzo:      CENT,
    // 0032: codice di un'unita' di Parametri (pz, cas, kg, lt come prima, piu' quelle aggiunte)
    unita:       ID_UNITA,
    contenuto:   z.number().positive().max(100_000).nullable().default(null),
    contenutoUm: ID_UNITA.default('lt'),
    max:         z.number().int().positive().max(100_000).nullable().default(null),
    /**
     * 26.11.25: formati di confezione (es. sacco da 2 kg): tipo di Parametri e quanto contiene,
     * nell'unita' in cui si vende il prodotto. Il prezzo resta quello del prodotto.
     */
    confezioni:  z.array(z.object({
      id:   ID_LOC,
      tipo: z.string().regex(/^[A-Z0-9]{1,10}$/),
      q:    z.number().positive().max(100_000),
    }).strict()).max(10).default([]),
    /** 26.12.05: prezzo a misura: la quantita' vera (peso dopo il taglio, litri) si scrive dopo, e l'importo segue. */
    aMisura:     z.boolean().default(false),
    /** 26.12.05: prezzo definitivo (fattura del fornitore), nell'unita' di vendita; null = vale il prezzo. */
    prezzoDef:   CENT.nullable().default(null),
  })).max(100).default([]),
  periodi: z.array(z.object({
    id:    ID_LOC,
    nome:  riga(60, 1),
    dal:   DATA,
    al:    DATA,
    posti: z.number().int().positive().max(100_000).nullable().default(null),
  }).refine(p => p.al >= p.dal, 'periodo')).max(60).default([]),
  articoli: z.array(z.object({ id: ID_LOC, nome: riga(80, 1), prezzo: CENT })).max(30).default([]),
  sconti: z.object({
    SD: scontoRegola.optional(), SE: scontoRegola.optional(), DIP: scontoRegola.optional(),
    EST: scontoRegola.optional(), FAM: scontoRegola.optional(),
  }).default({}),
}).strict()
export type ConfigEvento = z.infer<typeof configSchema>

export const iniziativaSchema = z.object({
  tipo:        z.string().regex(/^[A-Z0-9]{1,10}$/),
  titolo:      riga(160, 1),
  anno:        z.number().int().min(2000).max(2100),
  data:        DATA,
  scadenza:    DATA.nullable(),
  // 0030: codice di uno stato di cral_stati_evento (BOZZA, APERTA, CHIUSA, … o uno nuovo)
  stato:       z.string().regex(/^[A-Z0-9]{1,10}$/),
  modalita:    z.enum(MODALITA),
  modoPart:    z.enum(['GRUPPI', 'SINGOLI']),
  gruppi:      z.array(z.enum(GRUPPI_EVENTO)).max(5),
  sedi:        z.array(z.string().regex(/^[A-Z0-9]{1,12}$/)).max(50),
  predefinita: ID_LOC.nullable(),
  fornitore:   riga(160),
  pagamento:   riga(300),
  note:        testo(1000),
  quota:       CENT,
  config:      configSchema,
}).strict()
export type IniziativaInput = z.infer<typeof iniziativaSchema>

/**
 * Coerenza fra modalita' e config: le stesse regole della maschera. null = va bene. `unita`: le unita'
 * di Parametri (0032); un prodotto deve usarne una che c'e'.
 */
export function erroreIniziativa(i: IniziativaInput, unita: readonly UnitaMisura[] = UNITA_DI_SISTEMA): string | null {
  const c = i.config
  const unici = (xs: Array<{ id: string }>) => new Set(xs.map(x => x.id)).size === xs.length
  if (![c.opzioni, c.prodotti, c.periodi, c.articoli].every(unici)) return 'ID_RIPETUTI'
  if (i.modoPart === 'GRUPPI' && !i.gruppi.length) return 'NESSUN_GRUPPO'
  switch (i.modalita) {
    case 'SCELTA':
      if (c.opzioni.length < 2) return 'OPZIONI_INSUFFICIENTI'
      if (i.predefinita && !c.opzioni.some(o => o.id === i.predefinita)) return 'PREDEFINITA_SCONOSCIUTA'
      break
    case 'ORDINE':
      if (!c.prodotti.length) return 'NESSUN_PRODOTTO'
      if (!c.prodotti.every(p => unici(p.confezioni))) return 'ID_RIPETUTI'
      for (const p of c.prodotti) {
        const u = unitaDi(p.unita, unita)
        if (!u) return 'UNITA_SCONOSCIUTA'
        // il contenuto di un pezzo si misura (litri, kg…): un'unita' a conteggio non va
        if (p.contenuto) { const cu = unitaDi(p.contenutoUm, unita); if (!cu || !misurabile(cu)) return 'UNITA_SCONOSCIUTA' }
        // a cassetta si contano le cassette: niente confezioni (0032: lo dice l'unita')
        if (p.confezioni.length && !u.confezionabile) return 'CONFEZIONI_NON_AMMESSE'
        // si pesa (o si misura) solo cio' che si vende a peso, a volume o a lunghezza
        if (p.aMisura && !misurabile(u)) return 'A_MISURA_NON_AMMESSO'
      }
      break
    case 'TURNI':     if (!c.periodi.length) return 'NESSUN_PERIODO'; if (i.quota <= 0) return 'QUOTA_MANCANTE'; break
    case 'MAGAZZINO': if (!c.articoli.length) return 'NESSUN_ARTICOLO'; break
  }
  if (i.modalita !== 'SCELTA' && i.predefinita) return 'PREDEFINITA_SCONOSCIUTA'
  return null
}

// ── Stati dell'evento: regole fisse (0030) ───────────────────
/**
 * Lo stato di un evento si sceglie fra quelli di Parametri; ognuno ha una
 * di queste regole, che decidono cosa si puo' fare. Tre famiglie di azioni:
 *   · raccolta   scelte, ordini, iscrizioni alle settimane, partecipanti, richieste
 *   · gestione   pagamenti, versamenti, note, sconti personali, carichi di magazzino
 *   · consegna   consegnato, settimana frequentata, biglietti consegnati
 * Le stesse regole, identiche, sono nel client (components/cral/logica.ts).
 */
export const REGOLE_STATO = ['PREPARAZIONE', 'RACCOLTA', 'RACCOLTA_CHIUSA', 'SOSPESO', 'CONCLUSO', 'ANNULLATO'] as const
export type RegolaStato = typeof REGOLE_STATO[number]
export type AzioneEvento = 'raccolta' | 'gestione' | 'consegna'
export const PERMESSI_REGOLA: Record<RegolaStato, Record<AzioneEvento, boolean>> = {
  PREPARAZIONE:    { raccolta: true,  gestione: true,  consegna: false },
  RACCOLTA:        { raccolta: true,  gestione: true,  consegna: true },
  RACCOLTA_CHIUSA: { raccolta: false, gestione: true,  consegna: true },
  SOSPESO:         { raccolta: false, gestione: false, consegna: false },
  CONCLUSO:        { raccolta: false, gestione: false, consegna: false },
  ANNULLATO:       { raccolta: false, gestione: false, consegna: false },
}
/** La prima azione che la regola non permette (null = tutto permesso). Regola sconosciuta: nulla. */
export function azioneVietata(regola: string | null, azioni: Iterable<AzioneEvento>): AzioneEvento | null {
  const p = PERMESSI_REGOLA[regola as RegolaStato]
  for (const a of azioni) if (!p?.[a]) return a
  return null
}

/**
 * Che cosa tocca una modifica ai dati di una persona: si confrontano i dati
 * di prima con quelli dopo, campo per campo. Una settimana nuova o tolta del
 * tutto e' raccolta; il passaggio fra Prenotata, Frequentata e Tolta e' consegna.
 */
export function azioniScelta(prima: Record<string, unknown> | undefined, dopo: Record<string, unknown>): Set<AzioneEvento> {
  const out = new Set<AzioneEvento>()
  const p = prima ?? {}
  // 26.12.05: restituito, quantita' reale e importo a mano sono gestione, come il versato
  const CLASSE: Record<string, AzioneEvento> = { opz: 'raccolta', q: 'raccolta', rif: 'raccolta', iscr: 'raccolta', consegnato: 'consegna', pagato: 'gestione', versato: 'gestione', reso: 'gestione', qr: 'gestione', ir: 'gestione', note: 'gestione', scontoPers: 'gestione', luogo: 'gestione' }
  const vuoto = (v: unknown) => v === undefined || v === null || v === '' || v === false || v === 0
  for (const k of new Set([...Object.keys(p), ...Object.keys(dopo)])) {
    if (k === 'fonte') continue
    if (k === 'per') {
      const a = (p['per'] ?? {}) as Record<string, string>, b = (dopo['per'] ?? {}) as Record<string, string>
      for (const w of new Set([...Object.keys(a), ...Object.keys(b)])) {
        const x = a[w] ?? '', y = b[w] ?? ''
        if (x === y) continue
        out.add(!x || !y ? 'raccolta' : 'consegna')
      }
      continue
    }
    const x = p[k], y = dopo[k]
    if (JSON.stringify(x ?? null) === JSON.stringify(y ?? null) || (vuoto(x) && vuoto(y))) continue
    out.add(CLASSE[k] ?? 'raccolta')
  }
  return out
}

/** Stato in Parametri: nome, colore, regola. */
export const statoEventoSchema = z.object({
  nome: riga(60, 1), colore: z.string().regex(/^#[0-9A-Fa-f]{6}$/), regola: z.enum(REGOLE_STATO),
}).strict()

// ── Copia di un evento (26.11.23) ────────────────────────────
/** L'evento nuovo, i partecipanti da caricare e le scelte da riportare. */
export const copiaEventoSchema = z.object({
  da: z.string().uuid(),
  evento: iniziativaSchema,
  partecipanti: z.array(z.string().regex(/^([0-9]{1,10}|EXT-[0-9]{4,6}|FAM-[0-9]{4,6})$/)).max(20_000).default([]),
  // 26.11.23.1: per ogni persona la scelta, la sede di consegna o tutte e due
  scelte: z.array(z.object({ socio: z.string().regex(/^([0-9]{1,10}|EXT-[0-9]{4,6}|FAM-[0-9]{4,6})$/), opz: ID_LOC.optional(), luogo: ID_SEDE.optional() }).strict()
    .refine(x => !!x.opz || !!x.luogo, 'scelta o sede di consegna')).max(20_000).default([]),
}).strict()
export type CopiaEvento = z.infer<typeof copiaEventoSchema>

// ── Dati di una scelta (una persona in un evento) ────────────
export const sceltaSchema = z.object({
  opz:        ID_LOC.nullable().optional(),
  q:          z.record(ID_LOC, z.number().min(0).max(100_000)).nullable().optional(),
  per:        z.record(ID_LOC, z.enum(['', 'P', 'F', 'T'])).nullable().optional(),
  /** Versato (totale, centesimi). Negli ordini, assente = vale il vecchio «pagato» (versato = dovuto). */
  versato:    CENT.nullable().optional(),
  /** 26.12.05: restituito a chi ha versato in piu'. */
  reso:       CENT.nullable().optional(),
  pagato:     z.boolean().nullable().optional(),
  consegnato: z.boolean().nullable().optional(),
  note:       riga(500).nullable().optional(),
  /** Persona di riferimento nei campi: '' = nessuna, assente/null = automatica. */
  rif:        z.string().max(12).nullable().optional(),
  /** Categoria per lo sconto bloccata all'iscrizione. */
  iscr:       z.object({ data: DATA, cat: z.enum(['SD', 'SE', 'DIP', 'EST']) }).nullable().optional(),
  scontoPers: scontoPersonale.nullable().optional(),
  /** 26.11.23.1: sede di consegna per questo evento; assente = la sede di lavoro della persona. */
  luogo:      ID_SEDE.nullable().optional(),
  /**
   * 26.11.25: confezioni scelte a mano, prodotto → formato → numero. Assente per un prodotto = il calcolo
   * automatico (il minimo di confezioni), che non si salva. La quantita' e' sempre la loro somma.
   */
  conf:       z.record(ID_LOC, z.record(ID_LOC, z.number().int().min(0).max(100_000))).nullable().optional(),
  /** 26.12.05: quantita' reale per prodotto a misura (peso dopo il taglio), nell'unita' di vendita. */
  qr:         z.record(ID_LOC, z.number().positive().max(100_000)).nullable().optional(),
  /** 26.12.05: importo a mano per prodotto (fattura per collo che non torna con peso × prezzo), centesimi. */
  ir:         z.record(ID_LOC, CENT).nullable().optional(),
}).strict()
export type DatiScelta = z.infer<typeof sceltaSchema>

/** Unisce una modifica ai dati salvati: le chiavi a null si tolgono. */
export function unisciDati(prima: DatiScelta, patch: DatiScelta): DatiScelta {
  const out: Record<string, unknown> = { ...prima }
  for (const [k, v] of Object.entries(patch)) {
    if (v === null || v === undefined) delete out[k]
    else out[k] = v
  }
  // quantita' a zero e settimane vuote non servono: si tolgono
  if (out['q']) out['q'] = Object.fromEntries(Object.entries(out['q'] as Record<string, number>).filter(([, n]) => n > 0))
  if (out['per']) out['per'] = Object.fromEntries(Object.entries(out['per'] as Record<string, string>).filter(([, s]) => s))
  // 26.12.05: quantita' reale e importo a mano valgono solo per cio' che la persona ha ordinato
  const ordinati = (out['q'] ?? {}) as Record<string, number>
  for (const k of ['qr', 'ir'] as const) {
    if (!out[k]) continue
    const m = Object.fromEntries(Object.entries(out[k] as Record<string, number>).filter(([pid, v]) => (ordinati[pid] ?? 0) > 0 && (k === 'ir' ? v >= 0 : v > 0)))
    if (Object.keys(m).length) out[k] = m
    else delete out[k]
  }
  // 26.11.25: una quantita' riscritta (a mano o da file) senza confezioni torna al calcolo automatico
  if (out['conf']) {
    const q = (out['q'] ?? {}) as Record<string, number>, q0 = prima.q ?? {}
    const tocca = patch.q !== undefined && patch.conf === undefined
    const conf = Object.fromEntries(Object.entries(out['conf'] as Record<string, Record<string, number>>)
      .filter(([pid, m]) => (q[pid] ?? 0) > 0 && Object.values(m).some(n => n > 0) && !(tocca && (q[pid] ?? 0) !== (q0[pid] ?? 0))))
    if (Object.keys(conf).length) out['conf'] = conf
    else delete out['conf']
  }
  return out as DatiScelta
}

/** I dati usano solo opzioni, prodotti e settimane che esistono nell'evento. `unita`: le unita' di Parametri (0032). */
export function erroreDati(d: DatiScelta, c: ConfigEvento, unita: readonly UnitaMisura[] = UNITA_DI_SISTEMA): string | null {
  if (d.opz && !c.opzioni.some(o => o.id === d.opz)) return 'OPZIONE_SCONOSCIUTA'
  for (const [pid, n] of Object.entries(d.q ?? {})) {
    const p = c.prodotti.find(x => x.id === pid)
    if (!p) return 'PRODOTTO_SCONOSCIUTO'
    // 0032: decide l'unita' (pezzi e cassette senza decimali, kg e litri con)
    if (decimaliUnita(p.unita, unita) === 0 && !Number.isInteger(n)) return 'QUANTITA_NON_INTERA'
    if (p.max && n > p.max) return 'OLTRE_IL_MASSIMO'
  }
  // 26.12.05: la quantita' reale solo dei prodotti a misura, l'importo a mano di qualunque prodotto, e solo se ordinato
  for (const [pid] of Object.entries(d.qr ?? {})) {
    const p = c.prodotti.find(x => x.id === pid)
    if (!p) return 'PRODOTTO_SCONOSCIUTO'
    if (!p.aMisura) return 'NON_A_MISURA'
    if (!((d.q?.[pid] ?? 0) > 0)) return 'NON_ORDINATO'
  }
  for (const [pid] of Object.entries(d.ir ?? {})) {
    if (!c.prodotti.some(x => x.id === pid)) return 'PRODOTTO_SCONOSCIUTO'
    if (!((d.q?.[pid] ?? 0) > 0)) return 'NON_ORDINATO'
  }
  // 26.11.25: confezioni a mano solo di formati del prodotto, e la quantita' e' la loro somma
  for (const [pid, m] of Object.entries(d.conf ?? {})) {
    const p = c.prodotti.find(x => x.id === pid)
    if (!p) return 'PRODOTTO_SCONOSCIUTO'
    let tot = 0
    for (const [fid, n] of Object.entries(m)) {
      const f = (p.confezioni ?? []).find(x => x.id === fid)
      if (!f) return 'CONFEZIONE_SCONOSCIUTA'
      tot += n * f.q
    }
    if (Math.abs(tot - (d.q?.[pid] ?? 0)) > 0.005) return 'CONFEZIONI_NON_TORNANO'
  }
  for (const pid of Object.keys(d.per ?? {})) if (!c.periodi.some(x => x.id === pid)) return 'PERIODO_SCONOSCIUTO'
  return null
}

// ── Sede di consegna (26.11.23.1) ────────────────────────────
/** Le modalita' in cui si consegna per sede: le altre non usano la sede. */
export const MODALITA_CON_LUOGO: readonly Modalita[] = ['SCELTA', 'NESSUNA', 'ORDINE']
/**
 * Una sede di consegna nuova deve essere una sede dell'elenco, attiva. Quella che una persona
 * ha gia' resta valida anche se la sede nel frattempo e' stata disattivata.
 */
export function erroreLuogo(nuovo: string | null | undefined, prima: unknown, modalita: Modalita, sedi: ReadonlyArray<{ id: string; attiva: boolean }>): string | null {
  if (!nuovo || nuovo === prima) return null
  if (!MODALITA_CON_LUOGO.includes(modalita)) return 'LUOGO_NON_AMMESSO'
  const s = sedi.find(x => x.id === nuovo)
  if (!s) return 'SEDE_SCONOSCIUTA'
  return s.attiva ? null : 'SEDE_NON_ATTIVA'
}

/**
 * Che cosa di un evento e' gia' usato dalle persone. `confezioni` (26.11.25): i formati scelti a mano,
 * «prodotto|formato» → quanto contiene oggi (assente negli usi calcolati prima della 26.11.25).
 */
export interface UsiEvento {
  opz: Set<string>; prodotti: Set<string>; periodi: Set<string>; articoli: Set<string>; confezioni?: Map<string, number>
  /** 26.12.05: prodotti con una quantita' reale gia' scritta (non possono smettere di essere a misura). */
  misure?: Set<string>
}
/** 26.12.05: i prodotti di cui qualcuno ha gia' la quantita' reale. */
export function misureUsate(scelte: Iterable<{ qr?: Record<string, number> | null }>): Set<string> {
  const out = new Set<string>()
  for (const d of scelte) for (const [pid, n] of Object.entries(d.qr ?? {})) if (n > 0) out.add(pid)
  return out
}

/** I formati di confezione scelti a mano nelle scelte di un evento, con quanto contengono nella config di adesso. */
export function confezioniUsate(scelte: Iterable<{ conf?: Record<string, Record<string, number>> | null }>, config: ConfigEvento): Map<string, number> {
  const out = new Map<string, number>()
  for (const d of scelte) for (const [pid, m] of Object.entries(d.conf ?? {})) for (const [fid, n] of Object.entries(m)) {
    if (n <= 0) continue
    // la config letta dal database prima della 26.11.25 non ha i formati
    const f = (config.prodotti ?? []).find(p => p.id === pid)?.confezioni?.find(x => x.id === fid)
    if (f) out.set(`${pid}|${fid}`, f.q)
  }
  return out
}

/** Ciò che una modifica della config toglierebbe pur essendo già usato. */
export function usiTolti(nuova: ConfigEvento, usati: UsiEvento): string | null {
  const manca = (ids: Set<string>, xs: Array<{ id: string }>) => [...ids].some(id => !xs.some(x => x.id === id))
  if (manca(usati.opz, nuova.opzioni)) return 'OPZIONE_IN_USO'
  if (manca(usati.prodotti, nuova.prodotti)) return 'PRODOTTO_IN_USO'
  if (manca(usati.periodi, nuova.periodi)) return 'PERIODO_IN_USO'
  if (manca(usati.articoli, nuova.articoli)) return 'ARTICOLO_IN_USO'
  // un formato scelto a mano non si toglie e non cambia misura: le quantita' di quelle persone ne dipendono
  for (const [k, q] of usati.confezioni ?? []) {
    const [pid, fid] = k.split('|')
    const f = nuova.prodotti.find(p => p.id === pid)?.confezioni?.find(x => x.id === fid)
    if (!f || Math.abs(f.q - q) > 1e-9) return 'CONFEZIONE_IN_USO'
  }
  // 26.12.05: un prodotto con pesi gia' scritti resta a misura
  for (const pid of usati.misure ?? []) if (nuova.prodotti.some(p => p.id === pid && !p.aMisura)) return 'MISURA_IN_USO'
  return null
}

// ── Tessera ──────────────────────────────────────────────────
export interface ParametriTessera {
  formato: 'NUM' | 'PREF'; prefisso: string; cifre: number; prossimo: number
  riammissione: 'NUOVO' | 'SUFFISSO'; sepSuffisso: '' | '/' | '-' | '.'; cifreSuffisso: number
  /** 26.11.11.2: anche le tessere scritte a mano e importate devono rispettare il formato. */
  vincolante: boolean
}
export const parametriTesseraSchema = z.object({
  formato:       z.enum(['NUM', 'PREF']),
  prefisso:      z.string().max(10).regex(/^[A-Za-z0-9 ._/-]*$/),
  cifre:         z.number().int().min(1).max(8),
  prossimo:      z.number().int().min(1).max(99_999_999),
  riammissione:  z.enum(['NUOVO', 'SUFFISSO']),
  sepSuffisso:   z.enum(['', '/', '-', '.']),
  cifreSuffisso: z.number().int().min(1).max(3),
  // assente negli archivi e nei client prima della 26.11.11.2: spento
  vincolante:    z.boolean().default(false),
}).strict()

export const formatTessera = (t: ParametriTessera, n: number): string =>
  `${t.formato === 'PREF' ? t.prefisso : ''}${String(n).padStart(t.cifre, '0')}`

/** Numero della tessera (senza prefisso e senza suffisso): 'CRAL-0042/01' → 42. */
export function numeroTessera(t: ParametriTessera, tessera: string): number | null {
  const s = tessera.startsWith(t.prefisso) ? tessera.slice(t.prefisso.length) : tessera
  const m = s.match(/^\d+/)
  return m ? parseInt(m[0], 10) : null
}

/** Nel libro soci il numero d'iscrizione è un intero: 42 → '0042' (o 'CRAL-0042'). */
export function tesseraDaFile(t: ParametriTessera, valore: string): string {
  const v = valore.trim()
  return /^\d+$/.test(v) ? formatTessera(t, parseInt(v, 10)) : v
}

/**
 * Tessera scritta a mano o arrivata da un file (26.11.11.2). Col formato
 * obbligatorio (`vincolante`):
 *  · solo cifre → il formato: 175 → 0175, 1 → 0001 (CRAL-0175 con la parte testuale);
 *    piu' cifre di quelle previste → errore;
 *  · gia' nel formato (anche col suffisso del rientro, se previsto) → com'e';
 *  · tutto il resto → errore.
 * Senza obbligo resta com'e' (tolti gli spazi in testa e in coda): e' il
 * comportamento di prima. '' = nessuna tessera, sempre ammessa.
 * La STESSA funzione vive nel client (cral/logica.ts): tenerle allineate.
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

/** Dopo aver usato `tessera`, il prossimo numero non deve poterla ripetere. */
export function prossimoDopo(t: ParametriTessera, tessera: string): number {
  const n = numeroTessera(t, tessera)
  return n !== null && n >= t.prossimo ? n + 1 : t.prossimo
}

/**
 * Tessera di chi rientra. NUOVO (default dal 28/10): il prossimo numero
 * libero. SUFFISSO: stesso numero della prima iscrizione + suffisso
 * progressivo (0042/01 … /99); oltre il massimo, errore.
 */
export function tesseraRiammissione(t: ParametriTessera, base: string | null, riammissioni: number):
  { tessera: string; nuovoNumero: boolean } | { errore: string } {
  if (t.riammissione !== 'SUFFISSO' || !base) return { tessera: formatTessera(t, t.prossimo), nuovoNumero: true }
  const n = riammissioni + 1
  if (n > 10 ** t.cifreSuffisso - 1) return { errore: 'SUFFISSI_ESAURITI' }
  return { tessera: `${base}${t.sepSuffisso}${String(n).padStart(t.cifreSuffisso, '0')}`, nuovoNumero: false }
}

/** La tessera senza il suffisso di rientro: base del prossimo suffisso. */
export function baseTessera(t: ParametriTessera, tessera: string): string {
  const re = new RegExp(`${t.sepSuffisso.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&')}\\d{${t.cifreSuffisso}}$`)
  return t.sepSuffisso || tessera.length > t.cifre + t.cifreSuffisso ? tessera.replace(re, '') : tessera
}

// ── Abbinamento del libro soci all'anagrafica PGS ────────────
export interface AnagraficaCral extends AnagraficaPerRicerca {
  druolo: string | null
  nascita: string | null
  finRap: string | null
}
export interface CandidatoCral {
  matricola: string; cognome: string; nome: string; ruolo: string | null; druolo: string | null
  nascita: string | null; finRap: string | null
}
export type EsitoAbbinamento = 'trovato' | 'parziale' | 'ambiguo' | 'non-trovato'
export interface RigaAbbinamento { i: number; nominativo: string; matricola?: string; nascita?: string }
export interface Abbinamento {
  i: number
  esito: EsitoAbbinamento
  via: 'matricola' | 'nominativo' | 'nominativo e data di nascita'
  candidati: CandidatoCral[]
  /** Matricola del file che non esiste in anagrafica (si passa al nominativo). */
  matricolaIgnota?: string
  /** Data di nascita in PGS diversa da quella del file. */
  nascitaDiversa?: string
}

function candidato(a: AnagraficaCral): CandidatoCral {
  const [cognome, nome] = a.cognome || a.nome ? [a.cognome ?? '', a.nome ?? ''] : spezzaNominativo(a.cognNome ?? '')
  return { matricola: a.matricola, cognome, nome, ruolo: a.ruolo, druolo: a.druolo, nascita: a.nascita, finRap: a.finRap }
}

/**
 * Cognome e nome da un nominativo in un solo campo. Il libro soci è tutto
 * maiuscolo, quindi non si può sapere dove finisce un cognome composto:
 * «DE LUCA MARIA» → cognome «DE», nome «LUCA MARIA». Le particelle note
 * (DE, DI, DA, DEL, DELLA, LA, LO, D', …) restano attaccate al cognome.
 * Le parole in minuscolo, se ci sono, sono il nome («COLOMBO Anna»).
 */
export function spezzaNominativo(nom: string): [string, string] {
  const parti = nom.trim().split(/\s+/).filter(Boolean)
  if (!parti.length) return ['', '']
  const iNome = parti.findIndex((p, j) => j > 0 && p !== p.toUpperCase())
  if (iNome > 0) return [parti.slice(0, iNome).join(' ').toUpperCase(), parti.slice(iNome).join(' ')]
  const PARTICELLE = new Set(['DE', 'DI', 'DA', 'DEL', 'DELLA', 'DELLO', 'DEI', 'DEGLI', 'DAL', 'DALLA', 'LA', 'LO', 'LI', 'LE', 'D', 'MC', 'MAC', 'VAN', 'VON', 'SAN', 'SANTO', 'SANTA'])
  let k = 0
  while (k < parti.length - 2 && PARTICELLE.has(normalizza(parti[k]!).replace(/ /g, ''))) k++
  return [parti.slice(0, k + 1).join(' ').toUpperCase(), parti.slice(k + 1).join(' ')]
}

/**
 * Abbina una riga del file: prima la matricola (se c'è e esiste), poi il
 * nominativo con la regola di Emolumenti (risolviNominativo, usata così
 * com'è). In più, solo lato CRAL:
 *  · «parziale» quando l'unico candidato ha nomi in più (Bianchi Giulia →
 *    BIANCHI GIULIA MARIA): non passa in silenzio, si guarda;
 *  · la data di nascita del file decide fra gli omonimi (al posto del
 *    codice fiscale) e segnala se è diversa da PGS.
 */
export function abbina(r: RigaAbbinamento, anag: AnagraficaCral[], perMatricola: Map<string, AnagraficaCral>): Abbinamento {
  const mat = (r.matricola ?? '').replace(/\D/g, '')
  let matricolaIgnota: string | undefined
  if (mat) {
    const a = perMatricola.get(mat.padStart(6, '0')) ?? perMatricola.get(mat)
    if (a) return conNascita({ i: r.i, esito: 'trovato', via: 'matricola', candidati: [candidato(a)] }, r.nascita)
    matricolaIgnota = mat
  }
  const nom = r.nominativo.trim()
  if (!nom) return { i: r.i, esito: 'non-trovato', via: 'nominativo', candidati: [], ...(matricolaIgnota ? { matricolaIgnota } : {}) }
  const { esito, candidati } = risolviNominativo(nom, anag)
  const trovati = candidati.map(c => perMatricola.get(c.matricola)).filter((a): a is AnagraficaCral => !!a)
  let out: Abbinamento
  if (esito === 'non-trovato') out = { i: r.i, esito: 'non-trovato', via: 'nominativo', candidati: [] }
  else if (esito === 'ambiguo') out = { i: r.i, esito: 'ambiguo', via: 'nominativo', candidati: trovati.map(candidato) }
  else {
    const a = trovati[0]!
    const cercati = grafie(nom).map(g => g.size)
    const suoi = new Set([a.cognome ?? '', a.nome ?? '', a.cognNome ?? ''].flatMap(c => normalizza(c, 'diviso').split(' ').filter(t => t.length > 1)))
    // risolviNominativo preferisce gli esatti: se l'unico è parziale ha più parole di quelle cercate
    const parziale = Math.min(...cercati) < suoi.size && !cercati.some(n => n >= suoi.size)
    out = { i: r.i, esito: parziale ? 'parziale' : 'trovato', via: 'nominativo', candidati: [candidato(a)] }
  }
  if (matricolaIgnota) out.matricolaIgnota = matricolaIgnota
  if (r.nascita && out.esito === 'ambiguo') {
    const c = out.candidati.filter(x => x.nascita === r.nascita)
    if (c.length === 1) out = { ...out, esito: 'trovato', via: 'nominativo e data di nascita', candidati: c }
  }
  return conNascita(out, r.nascita)
}

function conNascita(a: Abbinamento, nascita?: string): Abbinamento {
  const c = a.candidati[0]
  if (nascita && (a.esito === 'trovato' || a.esito === 'parziale') && c?.nascita && c.nascita !== nascita) return { ...a, nascitaDiversa: c.nascita }
  return a
}

// ── Lettura dei fogli (file caricati dall'utente) ────────────
export const MAX_RIGHE_FOGLIO = 20_000
export const MAX_COLONNE = 60
/** Celle come testo, una matrice per foglio, ripulite e limitate. */
export function pulisciFoglio(righe: unknown[][]): string[][] {
  return righe.slice(0, MAX_RIGHE_FOGLIO).map(r =>
    (Array.isArray(r) ? r : []).slice(0, MAX_COLONNE).map(c =>
      String(c ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, 500)))
}

// ── Quote associative: dovuta, esente, non dovuta (0028) ─────
export const STATI_QUOTA = ['DOVUTA', 'ESENTE', 'NON_DOVUTA'] as const
export type StatoQuota = typeof STATI_QUOTA[number]
/** Corpo di «Allinea soci»: per ogni socio lo stato che la quota dell'anno deve avere. */
export const allineaQuoteSchema = z.object({
  voci: z.array(z.object({
    socio: z.string().regex(/^([0-9]{1,10}|EXT-[0-9]{4,6})$/), stato: z.enum(STATI_QUOTA), motivo: riga(200),
  }).strict()).min(1).max(5000),
}).strict()
export type VoceAllinea = z.infer<typeof allineaQuoteSchema>['voci'][number]
/** Coerenza delle voci: un socio una volta sola; esente e non dovuta vogliono il motivo. null = va bene. */
export function erroreAllinea(voci: VoceAllinea[]): 'SOCI_RIPETUTI' | 'MOTIVO_MANCANTE' | null {
  if (new Set(voci.map(v => v.socio)).size !== voci.length) return 'SOCI_RIPETUTI'
  if (voci.some(v => v.stato !== 'DOVUTA' && !v.motivo)) return 'MOTIVO_MANCANTE'
  return null
}

// ── Quote associative: rate e importi versati (0024) ─────────
export interface QuotaValori {
  modo: 'UNICA' | 'MENSILE' | 'TRATTENUTA'; mesi: boolean[]; importi: number[]; pagataIl: string | null; versatoUnica: number | null; note: string
  /** 0032: restituito a chi ha versato in piu' (centesimi). */
  reso?: number | null
}
/** Rata del mese k (0–11) di una quota annua: l'ultima prende i centesimi di resto. */
export const rataMese = (imp: number, k: number): number => { const r = Math.floor(imp / 12); return k === 11 ? imp - 11 * r : r }
/** Versato reale: somma degli importi delle rate e dell'unica soluzione. */
export const versato = (q: Pick<QuotaValori, 'importi' | 'versatoUnica'>): number => q.importi.reduce((a, v) => a + v, 0) + (q.versatoUnica ?? 0)

/**
 * Modifica a mano di una quota (scheda Quote associative), con le regole
 * della 0024: accendere un mese registra la rata (o lascia l'importo se e'
 * gia' maggiore), spegnerlo azzera l'importo; segnare pagata l'unica
 * soluzione registra la quota dell'anno, toglierla la azzera. Importi
 * espliciti: il mese e' pagato se l'importo copre la rata, tutti i mesi se
 * un versamento copre la quota dell'anno.
 */
export function quotaDopoModifica(
  cur: QuotaValori, patch: Partial<Pick<QuotaValori, 'modo' | 'mesi' | 'importi' | 'pagataIl' | 'note' | 'versatoUnica' | 'reso'>>, imp: number,
): QuotaValori {
  const q: QuotaValori = { ...cur, mesi: [...cur.mesi], importi: [...cur.importi] }
  if (patch.modo !== undefined) q.modo = patch.modo
  if (patch.note !== undefined) q.note = patch.note
  if (patch.importi) {
    q.importi = patch.importi.map(v => Math.max(0, Math.round(v)))
    q.mesi = q.importi.map((v, k) => v > 0 && v >= rataMese(imp, k))
    if (imp > 0 && q.importi.some(v => v >= imp)) q.mesi = q.mesi.map(() => true)
  } else if (patch.mesi) {
    q.mesi = [...patch.mesi]
    q.importi = q.importi.map((v, k) => (q.mesi[k] ? Math.max(v, rataMese(imp, k)) : 0))
  }
  if (patch.pagataIl !== undefined) {
    q.pagataIl = patch.pagataIl
    q.versatoUnica = patch.pagataIl ? Math.max(cur.versatoUnica ?? 0, imp) : null
  }
  // 26.12.05: importo dell'unica soluzione scritto a mano (anche meno o piu' della quota): la data resta
  // solo se copre la quota, come nell'import T7
  if (patch.versatoUnica !== undefined) {
    const v = patch.versatoUnica && patch.versatoUnica > 0 ? Math.round(patch.versatoUnica) : null
    q.versatoUnica = v
    if (!v || v < imp) q.pagataIl = null
  }
  if (patch.reso !== undefined) q.reso = patch.reso && patch.reso > 0 ? Math.round(patch.reso) : null
  return q
}
