// ============================================================
// PAYROLL GANG SUITE — Modulo CRAL · modello dati del client
//
// Lo stato arriva tutto da GET /api/v1/cral/stato. La config degli
// eventi (opzioni, prodotti, settimane, articoli, sconti) è JSON validato
// dal server: qui si "appiattisce" sull'evento, così le schede leggono
// ini.prodotti invece di ini.config.prodotti.
// ============================================================

import type { Alimentari, Contatti } from './contatti'
import { UNITA_DI_SISTEMA, registraUnita } from './unita'

export type TipoPersona = 'SD' | 'SE' | 'EST' | 'FAM'
/** Gruppi di partecipanti di un evento: le tipologie, con FEX = familiari di esterni (26.11.11.3). */
export type Gruppo = TipoPersona | 'FEX'
export type StatoPersona = 'ATTIVO' | 'DA_VALIDARE' | 'RIFIUTATO' | 'CESSATO' | 'ELIMINATO'
export type Relazione = 'CONIUGE' | 'FIGLIO'
export type Modalita = 'SCELTA' | 'NESSUNA' | 'ORDINE' | 'TURNI' | 'MAGAZZINO'
export type CatSconto = 'SD' | 'SE' | 'DIP' | 'EST' | 'FAM'
export type StatoPeriodo = '' | 'P' | 'F' | 'T'

export interface Legame { socio: string; relazione: Relazione }

export interface Persona {
  id: string; tipo: TipoPersona; origine: 'PGS' | 'EST'; matricola: string | null
  cognome: string; nome: string; nascita: string | null; email: string; sede: string | null
  tessera: string; riammissioni: number; stato: StatoPersona
  iscrittoIl: string; cessatoIl: string | null; provenienza: string | null; atipico: boolean; note: string
  creatoDa: string | null; creatoIl: string; validatoDa: string | null; validatoIl: string | null
  modificatoDa: string | null; modificatoIl: string | null
  /** Eliminato (con lo stato di prima), anni esenti dalla quota, ex matricola di chi è passato a socio esterno. */
  eliminatoIl: string | null; eliminatoDa: string | null; statoPrima: Exclude<StatoPersona, 'ELIMINATO'> | null
  anniEsenti: number[]; exMatricola: string | null
  /** Telefono (E.164), consenso, WhatsApp; esigenze alimentari (0025). */
  contatti: Contatti; alimentari: Alimentari
  legami: Legame[]
  storicoTessere: Array<{ tessera: string; dal: string | null; al: string }>
}

export interface Sede { id: string; nome: string; attiva: boolean; ordine: number }
export interface TipoEvento { id: string; nome: string; colore: string; pagamento: boolean; modo: Modalita | null; attivo: boolean; ordine: number }
/** 0030: stato di un evento (Parametri) e la regola, fra sei fisse, che decide cosa si può fare. */
export type RegolaStato = 'PREPARAZIONE' | 'RACCOLTA' | 'RACCOLTA_CHIUSA' | 'SOSPESO' | 'CONCLUSO' | 'ANNULLATO'
export interface StatoEvento { id: string; nome: string; colore: string; regola: RegolaStato; attivo: boolean; ordine: number }
export interface Tipologia { id: string; nome: string; attiva: boolean; ordine: number }
/** 0031: tipo di confezione (Sacco, Pacco, Latta…), in Parametri. */
export interface TipoConfezione { id: string; nome: string; attiva: boolean; ordine: number }
/** 0032: unità di misura (Parametri): grandezza, fattore rispetto all'unità base (kg, l, m), decimali ammessi. */
export type Grandezza = 'MASSA' | 'VOLUME' | 'LUNGHEZZA' | 'CONTEGGIO'
export interface UnitaMisura {
  id: string; nome: string; simbolo: string; grandezza: Grandezza; fattore: number; decimali: number
  confezionabile: boolean; sistema: boolean; attiva: boolean; ordine: number
}
export interface ParametriTessera {
  formato: 'NUM' | 'PREF'; prefisso: string; cifre: number; prossimo: number
  riammissione: 'NUOVO' | 'SUFFISSO'; sepSuffisso: '' | '/' | '-' | '.'; cifreSuffisso: number
  /** 26.11.11.2: anche le tessere scritte a mano e importate devono rispettare il formato. */
  vincolante: boolean
}

export interface ScontoRegola { tipo: '%' | '€'; val: number }
export type ScontoPers = { tipo: 'NO'; nota?: string } | { tipo: '%' | '€'; val: number; nota?: string }

export interface Scelta {
  opz?: string
  q?: Record<string, number>
  per?: Record<string, StatoPeriodo>
  /** Versato in tutto (centesimi). Negli ordini, assente = vale il vecchio «pagato» (versato = dovuto). */
  versato?: number
  /** 26.12.05: restituito a chi ha versato in più. */
  reso?: number
  pagato?: boolean
  consegnato?: boolean
  note?: string
  /** Persona di riferimento nei campi: '' = nessuna, assente = automatica. */
  rif?: string
  /** Categoria per lo sconto bloccata all'iscrizione. */
  iscr?: { data: string; cat: Exclude<CatSconto, 'FAM'> }
  scontoPers?: ScontoPers
  /** 26.11.23.1: sede di consegna per questo evento; assente = la sede di lavoro della persona. */
  luogo?: string
  /** 26.11.25: confezioni scelte a mano, prodotto → formato → numero; assente = calcolo automatico. */
  conf?: Record<string, Record<string, number>>
  /** 26.12.05: quantità reale dei prodotti a misura (peso dopo il taglio), nell'unità di vendita. */
  qr?: Record<string, number>
  /** 26.12.05: importo a mano per prodotto (centesimi): vince sul calcolo. */
  ir?: Record<string, number>
  fonte?: 'manuale' | 'modulo' | 'predefinita' | 'copia'
}
/** Modifica di una scelta: null toglie la chiave (stessa regola del server). */
export type PatchScelta = { [K in keyof Omit<Scelta, 'fonte'>]?: Scelta[K] | null }

export interface Opzione { id: string; etichetta: string }
/** 26.11.25: formato di confezione di un prodotto: tipo di Parametri e quanto contiene (nell'unità di vendita). */
export interface Formato { id: string; tipo: string; q: number }
export interface Prodotto {
  /** 0032: `unita` e `contenutoUm` sono codici delle unità di Parametri (pz, cas, kg, lt, hg, g, cl, ml…). */
  id: string; tipologia: string; nome: string; prezzo: number; unita: string
  contenuto: number | null; contenutoUm: string; max: number | null
  confezioni: Formato[]
  /** 26.12.05: a misura: la quantità vera si scrive dopo (pesatura) e l'importo segue. */
  aMisura: boolean
  /** 26.12.05: prezzo definitivo (fattura); null = vale il prezzo. */
  prezzoDef: number | null
}
export interface Periodo { id: string; nome: string; dal: string; al: string; posti: number | null }
export interface Articolo { id: string; nome: string; prezzo: number }
export type Sconti = Partial<Record<CatSconto, ScontoRegola>>
export interface Carico { id: string; art: string; qta: number; data: string; note: string }
export interface Richiesta {
  id: string; persona: string; art: string; qta: number; dataRich: string
  stato: 'ATTESA' | 'CONSEGNATA' | 'ANNULLATA'; dataCons: string | null; modo: 'MANO' | 'EMAIL'
  pagato: boolean; sconto: ScontoPers | null; note: string
  /** 0032: versato (null = mai scritto: vale «pagato») e restituito, in centesimi. */
  versato?: number | null; reso?: number | null
}

export interface Iniziativa {
  id: string; tipo: string; titolo: string; anno: number; data: string; scadenza: string | null
  /** 0030: codice di uno stato di Parametri (BOZZA, APERTA, CHIUSA, …) */
  stato: string; modalita: Modalita
  modoPart: 'GRUPPI' | 'SINGOLI'; gruppi: Gruppo[]; sedi: string[]; predefinita: string | null
  fornitore: string; pagamento: string; note: string; quota: number
  opzioni: Opzione[]; prodotti: Prodotto[]; periodi: Periodo[]; articoli: Articolo[]; sconti: Sconti
  archiviata: boolean; archiviataDa: string | null; archiviataIl: string | null
  /** 26.11.23: evento da cui è stato copiato */
  copiatoDa: string | null
  partecipanti: string[]
  scelte: Record<string, Scelta>
  carichi: Carico[]
  richieste: Richiesta[]
}

/** Quota di un anno (0028): dovuta, esente (socio che non paga, resta in elenco) o non dovuta (correzione di un errore). */
export type StatoQuota = 'DOVUTA' | 'ESENTE' | 'NON_DOVUTA'
export interface QuotaSocio {
  modo: 'UNICA' | 'MENSILE' | 'TRATTENUTA'; mesi: boolean[]; pagataIl: string | null; note: string
  /** Centesimi versati per mese e in unica soluzione (0024): il versato è la loro somma. */
  importi: number[]; versatoUnica: number | null
  /** 0028: senza valore la quota è dovuta. Il motivo c'è solo per esente e non dovuta. */
  stato?: StatoQuota; motivo?: string
  /** 0032: restituito a chi ha versato in più. */
  reso?: number | null
}

/** Modello di esportazione salvato: colonne (in ordine), chi entra, formato. */
export interface ModelloExport { id: string; nome: string; colonne: string[]; solo: 'TUTTI' | 'CONTATTABILI' | 'WHATSAPP' | 'ALIMENTARI'; formato: 'xlsx' | 'csv'; separatore: ';' | ',' }

export interface Db {
  /** Prefisso dato ai numeri scritti senza (39) e modelli di esportazione salvati. */
  prefissoTel: string; modelliExport: ModelloExport[]
  sedi: Sede[]; tipi: TipoEvento[]; tipologie: Tipologia[]
  /** 0030: stati degli eventi, in ordine */
  stati: StatoEvento[]
  /** 0031: tipi di confezione */
  confezioni: TipoConfezione[]
  /** 0032: unità di misura */
  unita: UnitaMisura[]
  tessera: ParametriTessera; extProssimo: number; famProssimo: number
  soci: Persona[]
  /** Indice per ID: le ricerche nelle tabelle grandi non scorrono l'elenco. */
  perId: Map<string, Persona>
  iniziative: Iniziativa[]
  quoteAnno: Array<{ anno: number; importo: number }>
  quote: Record<string, Record<string, QuotaSocio>>
}

// ── Risposta del server ──────────────────────────────────────
export interface StatoApi {
  sedi: Sede[]; tipi: TipoEvento[]; tipologie: Tipologia[]
  /** 0030 (un server più vecchio non li manda) */
  stati?: StatoEvento[]
  /** 0031 */
  confezioni?: TipoConfezione[]
  /** 0032 */
  unita?: UnitaMisura[]
  parametri: { tessera: ParametriTessera; extProssimo: number; famProssimo: number; prefissoTel?: string; modelliExport?: ModelloExport[] }
  soci: Persona[]
  iniziative: Array<Omit<Iniziativa, 'opzioni' | 'prodotti' | 'periodi' | 'articoli' | 'sconti' | 'scelte' | 'richieste'> & {
    config: unknown; scelte: Record<string, Record<string, unknown>>; richieste: Array<Omit<Richiesta, 'sconto'> & { sconto: unknown }>
  }>
  quoteAnno: Array<{ anno: number; importo: number }>
  quote: Record<string, Record<string, QuotaSocio>>
}

/** Riga dell'anagrafica PGS (ricerca e abbinamento): nessun codice fiscale. */
export interface AnagraficaPgs {
  matricola: string; cognome: string; nome: string; ruolo: string | null; druolo: string | null
  nascita: string | null; finRap: string | null
}

// ── Lotti di variazioni da validare ──────────────────────────
export type SezioneLotto = 'sedi' | 'tabelle' | 'soci' | 'quote' | 'eventi'
export interface Lotto {
  id: string; origine: 'T6' | 'T7' | 'ARCHIVIO' | 'PGSX'; file: string; ambiente: string; esportato: string | null; sezioni: SezioneLotto[]
  stato: 'APERTO' | 'CHIUSO' | 'SCARTATO'; riepilogo: Record<string, unknown>
  creatoDa: string | null; creatoIl: string; chiusoDa: string | null; chiusoIl: string | null
  conteggi?: Record<string, number>
}
/**
 * 26.12.15 — Esito dell'applicazione PER INTERO di un lotto da file cifrato
 * (tutto o niente). applicato false = annullato tutto, nulla e' cambiato.
 */
export interface EsitoApplicaIntero {
  applicato: boolean; accettate: number; applicate: number
  problemi: Array<{ id: number; sezione: string; etichetta: string; motivo: string }>
  integrita: Array<{ controllo: string; prima: number; dopo: number; ok: boolean }>
  quadratura: Array<{ tabella: string; attese: number; prima: number; dopo: number; ok: boolean }>
}
/** Esito di una Prova: l'applicazione eseguita davvero e poi annullata (26.11.14.4). */
export interface EsitoProva {
  accettate: number; applicabili: number
  problemi: Array<{ id: number; sezione: string; etichetta: string; motivo: string }>
  integrita: Array<{ controllo: string; prima: number; dopo: number; ok: boolean }>
  pulita: boolean
}
export interface CampoVariazione { campo: string; etichetta: string; prima: unknown; dopo: unknown; blocco?: string }
export interface Variazione {
  id: number; sezione: SezioneLotto; entita: string; chiave: string; tipo: 'NUOVO' | 'MODIFICA' | 'CONFLITTO'
  delicata: boolean; bloccata: string | null; esito: 'ATTESA' | 'ACCETTATA' | 'SCARTATA' | 'APPLICATA' | 'ERRORE'
  accettati: string[]; etichetta: string; campi: CampoVariazione[]; avviso: string | null; nota: string
}
/** Testata dell'archivio (per mostrare cosa contiene prima di caricarlo). */
export interface ArchivioTestata {
  formato: string; versione: number; app: string; ambiente: string; esportato: string; sezioni: SezioneLotto[]
  sedi?: unknown[]; tabelle?: { tipi?: unknown[]; tipologie?: unknown[]; confezioni?: unknown[]; unita?: unknown[]; quoteAnno?: unknown[] }; soci?: unknown[]; quote?: unknown[]; eventi?: unknown[]
}

const arr = <T>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : [])
/** I tre stati di sempre, se il server non manda la tabella (prima della 0030). */
export const STATI_DI_BASE: StatoEvento[] = [
  { id: 'BOZZA', nome: 'Bozza', colore: '#64748B', regola: 'PREPARAZIONE', attivo: true, ordine: 1 },
  { id: 'APERTA', nome: 'Raccolta aperta', colore: '#16A34A', regola: 'RACCOLTA', attivo: true, ordine: 2 },
  { id: 'CHIUSA', nome: 'Raccolta chiusa', colore: '#0891B2', regola: 'RACCOLTA_CHIUSA', attivo: true, ordine: 3 },
]

export function daStato(s: StatoApi): Db {
  const iniziative: Iniziativa[] = s.iniziative.map(i => {
    const c = (i.config ?? {}) as Record<string, unknown>
    const { config: _c, ...resto } = i
    return {
      ...resto,
      copiatoDa: i.copiatoDa ?? null,
      opzioni: arr<Opzione>(c['opzioni']),
      // 26.11.25: i prodotti salvati prima non hanno i formati; 26.12.05: né «a misura» né il prezzo definitivo
      prodotti: arr<Prodotto>(c['prodotti']).map(p => ({ ...p, confezioni: arr<Formato>(p.confezioni), aMisura: !!p.aMisura, prezzoDef: p.prezzoDef ?? null })),
      periodi: arr<Periodo>(c['periodi']),
      articoli: arr<Articolo>(c['articoli']),
      sconti: (c['sconti'] && typeof c['sconti'] === 'object' ? c['sconti'] : {}) as Sconti,
      gruppi: i.gruppi as Gruppo[],
      scelte: i.scelte as Record<string, Scelta>,
      richieste: i.richieste.map(r => ({ ...r, sconto: (r.sconto ?? null) as ScontoPers | null })),
    }
  })
  // 0032: le unità servono a leggere e a scrivere le quantità ovunque
  const unita = s.unita?.length ? s.unita : [...UNITA_DI_SISTEMA]
  registraUnita(unita)
  return {
    sedi: s.sedi, tipi: s.tipi, tipologie: s.tipologie, stati: s.stati ?? STATI_DI_BASE, confezioni: s.confezioni ?? [], unita,
    prefissoTel: s.parametri.prefissoTel ?? '39', modelliExport: s.parametri.modelliExport ?? [],
    tessera: s.parametri.tessera, extProssimo: s.parametri.extProssimo, famProssimo: s.parametri.famProssimo,
    soci: s.soci, perId: new Map(s.soci.map(p => [p.id, p])),
    iniziative, quoteAnno: s.quoteAnno, quote: s.quote,
  }
}

/** Config dell'evento come la vuole il server (inverso di daStato). */
export function configDi(i: Pick<Iniziativa, 'opzioni' | 'prodotti' | 'periodi' | 'articoli' | 'sconti'>) {
  return { opzioni: i.opzioni, prodotti: i.prodotti, periodi: i.periodi, articoli: i.articoli, sconti: i.sconti }
}
