// ============================================================
// PAYROLL GANG SUITE — Interfacce Abstract Repository
// Cambia driver DB senza toccare nulla al di sopra di questo layer
// ============================================================

import type { AreaConto, VocePaese } from '../lib/areaConto.js'

// ------------------------------------------------------------
// Risultato operazione di import XML
// ------------------------------------------------------------

export interface ImportResult {
  inserted:    number
  updated:     number
  skipped:     number
  errors:      Array<{ row: number; message: string }>
  processedAt: Date
}

// ------------------------------------------------------------
// Anagrafica Repository
// ------------------------------------------------------------

export interface AnagraficaInput {
  matricola:         string
  cognNome:          string
  ruolo:             string
  druolo?:           string
  decorInq:          string   // YYYY-MM-DD — inizio periodo ruolo
  finRap?:           string   // YYYY-MM-DD — fine rapporto (undefined = attivo)
  dataAggiornamento: Date
  // Campi SGE (opzionali — presenti solo da import xlsx)
  idAb?:       number
  cognome?:    string
  nome?:       string
  dtNascita?:  string  // YYYY-MM-DD
  genere?:     string
  codFis?:     string
  hashRecord?: string  // SHA-256 campi funzionali
  /**
   * Paese dell'IBAN su cui CSA paga (due lettere). E' il FATTO: l'area del
   * conto non si salva piu', si calcola da qui con lib/areaConto.ts.
   *   undefined -> il file non ha la colonna NAZ_IBAN: il valore a DB NON si tocca
   *   null      -> la colonna c'e' e la cella e' vuota: nessuna coordinata CSA,
   *                si scrive NULL (e l'area risulta NON_NOTO)
   *   'IT', ... -> si scrive
   * Le tre cose sono diverse di proposito: appiattire undefined e null
   * vorrebbe dire o non cancellare mai un conto sparito, o cancellare tutto
   * importando un file vecchio.
   */
  nazIban?: string | null
}

/**
 * Risultato query ruolo-at:
 * - 0 risultati → nessun record storico, usa fallback locale
 * - 1 risultato → univoco, fill automatico
 * - N>1 risultati → ambiguo, mostra scelta all'utente
 */
export interface RuoloAtResult {
  ruolo:    string        // codice breve "PA"
  druolo:   string | null // descrizione "Professori Associati"
  decorInq: string        // "2020-01-01" — mostrato nell'UI per disambiguare
  finRap:   string | null // null = ancora attivo
}

export interface IAnagraficheRepository {
  findAll(): Promise<AnagraficaRow[]>
  findAllAtDate(data: string): Promise<AnagraficaRow[]>
  findByMatricola(matricola: string): Promise<AnagraficaRow[]>  // array: storia completa
  findByRuolo(ruolo: string): Promise<AnagraficaRow[]>
  findRuoloAt(matricola: string, data?: string): Promise<RuoloAtResult[]>
  /** Versione bulk: una sola query per N matricole. Mappa matricola → risultati. */
  findRuoloAtBulk(matricole: string[], data?: string): Promise<Record<string, RuoloAtResult[]>>
  /** Codice fiscale locale (da SGE) per N matricole. Mappa matricola → CF. */
  getCodFisByMatricole(matricole: string[]): Promise<Record<string, string>>
  upsertMany(items: AnagraficaInput[]): Promise<ImportResult>
  /**
   * Scrive la nazione del conto su TUTTE le righe di ciascuna matricola
   * (la nazione e' della persona, non del rapporto). Mappa matricola ->
   * nazione (null = nessuna coordinata). Non tocca updated_at.
   * Restituisce quante righe sono cambiate.
   */
  allineaNazioni(nazioni: Record<string, string | null>): Promise<number>
  getLastImportDate(): Promise<Date | null>
}

export interface AnagraficaRow {
  id:                number
  matricola:         string
  cognNome:          string
  ruolo:             string
  druolo:            string | null
  decorInq:          string        // YYYY-MM-DD
  finRap:            string | null // YYYY-MM-DD o null
  dataAggiornamento: string
  updatedAt:         Date
  // Campi SGE (null se record importato da XML)
  idAb:       number | null
  cognome:    string | null
  nome:       string | null
  dtNascita:  string | null
  genere:     string | null
  codFis:     string | null
  hashRecord: string | null
  /** Paese dell'IBAN (due lettere) o null. Mai un IBAN. */
  nazIban:    string | null
  /**
   * Area del conto CALCOLATA da nazIban con lib/areaConto.ts nel momento in
   * cui la riga si legge. Non e' una colonna: area_conto e' stata tolta
   * dal database con la migrazione 0018.
   */
  areaConto:  AreaConto
}

// ------------------------------------------------------------
// Paesi e area del conto (paesi_conto, migrazione 0019)
// ------------------------------------------------------------

/** Una riga di paesi_conto con chi e quando l'ha scritta. */
export interface PaeseContoRow extends VocePaese {
  id:        number
  nota:      string | null
  createdBy: string | null
  createdAt: Date
}

export type EsitoCambioPaese =
  | { esito: 'fatto'; chiusa: PaeseContoRow | null; nuova: PaeseContoRow }
  | { esito: 'invariato' }
  | { esito: 'data-non-valida'; validoDalInVigore: string }

export interface IPaesiContoRepository {
  /** Tutte le righe, storia compresa, per codice e data. */
  tutte(): Promise<PaeseContoRow[]>
  /**
   * Cambia l'area di un paese da una data: chiude la riga in vigore al
   * giorno prima e ne apre una nuova, in una transazione. Non sovrascrive.
   */
  cambia(p: {
    codice: string; area: 'SEPA' | 'EXTRA_UE'; validoDal: string
    fonte: string; nota: string | null; userId: string | null
  }): Promise<EsitoCambioPaese>
}

// ------------------------------------------------------------
// Emolumenti — Tipi conto (migrazione 0020)
// ------------------------------------------------------------

export type TipoConto = 'IT' | 'SEPA' | 'EXTRA_UE' | 'DA_CHIARIRE'

export interface TipoContoRiga {
  matricola:   string
  nazIban:     string | null
  tipoConto:   TipoConto
  motivo:      string | null
  progressivi: string
  fonte:       'CSA' | 'manuale'
  nota:        string | null
}

export interface TipoContoElab {
  id:                string
  anno:              number
  mese:              number
  ruolo:             string
  comparto:          string
  progrLiquidazione: string | null
  stato:             'anteprima' | 'confermata'
  testateLette:      number
  testateLiquid:     number
  elencoPaesi:       string
  recuperataIl:      Date
  createdBy:         string | null
  updatedBy:         string | null
  createdAt:         Date
  updatedAt:         Date
  /** Conteggi per tipo conto, calcolati dalle righe. */
  conteggi:          Record<TipoConto, number>
}

export interface NuoveRigheTipoConto {
  testateLette:  number
  testateLiquid: number
  elencoPaesi:   string
  righe:         Array<Omit<TipoContoRiga, 'fonte' | 'nota'>>
}

export interface ITipiContoRepository {
  /** Elaborazioni non archiviate, dalla piu' recente, con i conteggi. */
  elenco(): Promise<TipoContoElab[]>
  leggi(id: string): Promise<{ elab: TipoContoElab; righe: TipoContoRiga[] } | null>
  /** Nuova elaborazione in anteprima. */
  crea(p: {
    anno: number; mese: number; ruolo: string; comparto: string; progrLiquidazione: string | null
    userId: string | null
  } & NuoveRigheTipoConto): Promise<string>
  /** Rilegge da CSA: sostituisce le righe e riporta l'elaborazione in anteprima. */
  riclassifica(id: string, dati: NuoveRigheTipoConto, userId: string | null): Promise<boolean>
  /** 'conflitto' = esiste gia' una confermata per lo stesso mese/ruolo/comparto. */
  conferma(id: string, userId: string | null): Promise<'fatto' | 'conflitto' | 'non-trovata'>
  /**
   * Nazione inserita a mano su una riga DA CHIARIRE (o gia' manuale):
   * tipo calcolato dal chiamante con la regola. 'non-ammessa' se la riga
   * viene da CSA con una nazione: quella non si corregge qui.
   */
  nazioneManuale(p: {
    id: string; matricola: string; nazIban: string; tipoConto: Exclude<TipoConto, 'DA_CHIARIRE'>
    nota: string; userId: string | null
  }): Promise<'fatto' | 'non-trovata' | 'non-ammessa'>
  /** Cancellazione logica. */
  archivia(id: string, userId: string | null): Promise<boolean>
}

// ------------------------------------------------------------
// Voci Repository
// ------------------------------------------------------------

export interface VoceInput {
  codice:      string
  descrizione: string
  dataIn:      string
  dataFin:     string
  tipo?:       string
  personale?:  string
  immissione?: string
  conguaglio?: string
  capitoli:    Array<{ codice: string; descrizione?: string }>
}

export interface VoceRow {
  id:          number
  codice:      string
  descrizione: string
  dataIn:      string
  dataFin:     string
  tipo:        string | null
  capitoli:    Array<{ codice: string; descrizione: string | null }>
}

export interface IVociRepository {
  findAll(): Promise<VoceRow[]>
  findByCodice(codice: string): Promise<VoceRow | null>
  findActive(dataRiferimento?: Date): Promise<VoceRow[]>
  upsertMany(items: VoceInput[]): Promise<ImportResult>
  getLastImportDate(): Promise<Date | null>
}

// ------------------------------------------------------------
// Voci Config Repository (parametri manuali per voce — rif. cedolino)
// ------------------------------------------------------------

export type TipoScorporoConfig = 'none' | 'standard' | 'contoterzi'
export type TagDefaultConfig   = 'TL' | 'WD' | 'WE'

export interface VoceConfigRow {
  codice:       string
  parti:        number | null
  tipoScorporo: TipoScorporoConfig | null
  tagDefault:   TagDefaultConfig | null
  autoFiglio:   boolean
  updatedAt:    Date
}

export interface VoceConfigInput {
  codice:        string
  parti?:        number | null
  tipoScorporo?: TipoScorporoConfig | null
  tagDefault?:   TagDefaultConfig | null
  autoFiglio?:   boolean
}

export interface IVociConfigRepository {
  findAll(): Promise<VoceConfigRow[]>
  findByCodice(codice: string): Promise<VoceConfigRow | null>
  upsert(input: VoceConfigInput): Promise<VoceConfigRow>
  delete(codice: string): Promise<void>
}

// ------------------------------------------------------------
// Familiari Cache Repository (figli da CINECA CSA-WS — tag WE)
// ------------------------------------------------------------

export interface FamiliareCacheRow {
  idAb:              number | null
  matricola:         string | null
  codFisc:           string
  cognome:           string | null
  nome:              string | null
  sesso:             string | null
  rapportoParentela: string
  dataNasc:          string | null  // YYYY-MM-DD
  aggiornatoAt:      Date
}

export interface FamiliareCacheInput {
  idAb?:             number | null
  matricola:         string
  codFisc:           string
  cognome?:          string | null
  nome?:             string | null
  sesso?:            string | null
  rapportoParentela: string
  dataNasc?:         string | null
}

export interface IFamiliariRepository {
  findByMatricola(matricola: string): Promise<FamiliareCacheRow[]>
  /** Sostituisce l'intero nucleo cachato per la matricola (snapshot). */
  replaceForMatricola(matricola: string, rows: FamiliareCacheInput[]): Promise<void>
  /**
   * H1 — retention PII: elimina le righe aggiornate prima del cutoff.
   * Usata dal job periodico di purge (composition root).
   */
  purgeOlderThan(cutoff: Date): Promise<void>
}

// ------------------------------------------------------------
// Bozze Repository
// ------------------------------------------------------------

export interface BozzaRow {
  id:                 string
  nome:               string
  stato:              'bozza' | 'archiviata'
  protocolloDisplay:  string | null
  dati:               unknown
  /** ISO YYYY-MM-DD — valorizzata all'archiviazione */
  dataLiquidazione:   string | null
  /** ID liquidazione CSA, es. "1ND999999001220240442801" */
  idLiquidazioneCsa:  string | null
  createdBy:          string | null
  createdByUsername:  string | null
  /** Chi ha salvato per ultimo. NULL sulle righe precedenti alla 0015. */
  updatedBy:          string | null
  updatedByUsername:  string | null
  createdAt:          Date
  updatedAt:          Date
}

export interface BozzaInput {
  nome:              string
  stato?:            'bozza' | 'archiviata'
  protocolloDisplay?: string
  dati:              unknown
  createdBy?:        string
}

/**
 * FIX H-1: tipo bozza senza il campo `dati` JSONB — usato dalla lista.
 * Evita di trasferire 20KB avg per riga quando la dashboard mostra solo metadati.
 */
export interface BozzaSummaryRow {
  id:                string
  nome:              string
  stato:             'bozza' | 'archiviata'
  protocolloDisplay: string | null
  dataLiquidazione:  string | null
  idLiquidazioneCsa: string | null
  createdBy:         string | null
  createdByUsername: string | null
  updatedBy:         string | null
  updatedByUsername: string | null
  createdAt:         Date
  updatedAt:         Date
}

/** Dati di archiviazione richiesti dal flusso "Archivia liquidazione". */
export interface LiquidazioneInfo {
  /** ISO YYYY-MM-DD — obbligatoria */
  dataLiquidazione:   string
  /** ID liquidazione CSA — facoltativo (integrabile in seguito) */
  idLiquidazioneCsa?: string | null
}

/** Criteri di ricerca server-side sui gruppi (JSONB dati.dettagli). */
export interface BozzaSearchOpts {
  userId?:      string
  stato?:       'bozza' | 'archiviata'
  /** full-text (token AND) su nome liquidazione + campi gruppo */
  text?:        string
  // mirate per campo (ILIKE)
  titolo?:      string
  voce?:        string
  capitolo?:    string
  idProv?:      string
  centroCosto?: string
  note?:        string
  /** range su dataCompetenzaVoce (ISO YYYY-MM-DD) */
  from?:        string
  to?:          string
}

export interface IBozzeRepository {
  findAll(userId?: string): Promise<BozzaRow[]>
  /** FIX H-1: lista senza dati JSONB — usata dal GET /bozze */
  findAllSummary(userId?: string): Promise<BozzaSummaryRow[]>
  /** Ricerca server-side sul JSONB; ritorna solo i riepiloghi (senza dati). */
  search(opts: BozzaSearchOpts): Promise<BozzaSummaryRow[]>
  /** Come search() ma con `dati` completo (per la pagina Ricerca). */
  searchFull(opts: BozzaSearchOpts): Promise<BozzaRow[]>
  findById(id: string): Promise<BozzaRow | null>
  create(data: BozzaInput): Promise<BozzaRow>
  /**
   * `userId` in coda a tutti i metodi che scrivono: e' chi ha fatto la
   * modifica, e finisce in `updated_by` accanto a `updated_at`. Facoltativo
   * per non rompere i chiamanti esistenti, ma le rotte lo passano sempre.
   */
  update(id: string, data: Partial<BozzaInput>, userId?: string | null): Promise<BozzaRow>
  /** Archivia la bozza salvando data liquidazione (obbligatoria) e ID CSA (facoltativo). */
  archive(id: string, info: LiquidazioneInfo, userId?: string | null): Promise<BozzaRow>
  restore(id: string, userId?: string | null): Promise<BozzaRow>
  /** Aggiorna data liquidazione / ID CSA di una bozza già archiviata. */
  updateLiquidazioneInfo(id: string, info: LiquidazioneInfo, userId?: string | null): Promise<BozzaRow>
  delete(id: string): Promise<void>
}

// ------------------------------------------------------------
// Users Repository
// ------------------------------------------------------------

export interface UserRow {
  id:           string
  username:     string
  isAdmin:      boolean
  isActive:     boolean
  totpVerified: boolean
  createdAt:    Date
  lastLoginAt:  Date | null
}

/**
 * Usato da activateUser: include i campi sensibili necessari per
 * verificare OTP e controllare la scadenza del token.
 */
export interface ActivationUserRow extends UserRow {
  totpSecret:          string
  lastOtpToken:        string | null
  activationExpiresAt: Date | null
}

export interface IUsersRepository {
  findAll(): Promise<UserRow[]>
  findById(id: string): Promise<UserRow | null>
  findByUsername(username: string): Promise<(UserRow & {
    totpSecret:   string
    lastOtpToken: string | null
    /** SEC-M01: timestamp fino al quale l'account è bloccato (null = non bloccato) */
    lockedUntil:  Date | null
  }) | null>
  create(data: {
    username:   string
    totpSecret: string
    isAdmin:    boolean
  }): Promise<UserRow>
  setTotpVerified(id: string): Promise<void>
  updateLastLogin(id: string): Promise<void>
  updateLastOtpToken(id: string, token: string): Promise<void>
  /**
   * Atomic check-and-set: imposta last_otp_token = token SOLO SE il valore corrente
   * è NULL o diverso da token. Previene replay anche sotto carico concorrente.
   * Restituisce true se il claim è avvenuto, false se era già presente (replay).
   */
  claimOtpToken(id: string, token: string): Promise<boolean>
  setActive(id: string, active: boolean): Promise<void>
  updateTotpSecret(id: string, totpSecret: string): Promise<void>
  delete(id: string): Promise<void>
  // ── FIX #4: Activation token con scadenza ──────────────────
  /** Cerca utente per hash SHA-256 del token di attivazione. */
  findByActivationTokenHash(tokenHash: string): Promise<ActivationUserRow | null>
  /** Imposta hash + scadenza del token di attivazione. */
  setActivationToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void>
  /** Cancella il token dopo l'attivazione (o rigenera QR). */
  clearActivationToken(userId: string): Promise<void>
  /** Imposta/rimuove il ruolo admin. */
  setAdmin(id: string, isAdmin: boolean): Promise<void>
  // ── SEC-M01: TOTP brute-force lockout ──────────────────────
  /**
   * Incrementa failedOtpCount.
   * Se raggiunge 5, imposta lockedUntil = now + 15 minuti e resetta il contatore.
   */
  incrementFailedOtp(userId: string): Promise<void>
  /** Resetta failedOtpCount a 0 e cancella lockedUntil (chiamato dopo login riuscito). */
  resetFailedOtp(userId: string): Promise<void>
  /**
   * SEC-M01 FIX G: sblocca manualmente un utente (admin → admin).
   * Imposta failedOtpCount = 0, lockedUntil = NULL.
   * Caso d'uso: account bloccato per troppi OTP falliti, nessun auto-unlock disponibile.
   */
  unlockUser(userId: string): Promise<void>
}

// ------------------------------------------------------------
// Refresh Tokens Repository
// Sessione PGS: token rotanti con lookup O(1) per selector.
// Il token grezzo non transita mai da qui — solo hash Argon2 e selector.
// ------------------------------------------------------------

export interface RefreshTokenRow {
  id:            number
  userId:        string
  tokenHash:     string
  tokenSelector: string
  fingerprint:   string
  expiresAt:     Date
  revokedAt:     Date | null
}

export interface RefreshTokenInput {
  userId:        string
  tokenHash:     string
  tokenSelector: string
  fingerprint:   string
  expiresAt:     Date
}

export interface IRefreshTokensRepository {
  /** Inserisce un nuovo token (la rotazione crea sempre una riga nuova). */
  create(input: RefreshTokenInput): Promise<void>
  /**
   * Lookup O(1) per selector. Restituisce SOLO token attivi:
   * non revocati (revoked_at IS NULL) e non scaduti (expires_at > now).
   */
  findActiveBySelector(selector: string, now: Date): Promise<RefreshTokenRow | null>
  /**
   * Lookup per selector SENZA filtri (anche revocati e scaduti).
   * Serve solo a rilevare il riuso di un token gia' ruotato (lib/refreshRiuso.ts).
   */
  findBySelector(selector: string): Promise<RefreshTokenRow | null>
  /** Revoca puntuale (rotazione o logout). */
  revokeById(id: number, now: Date): Promise<void>
  /**
   * Revoca massiva per utente (sospetto furto token): CANCELLA le righe, cosi'
   * un token revocato in massa non viene poi scambiato per un riuso.
   */
  revokeAllForUser(userId: string, now: Date): Promise<void>
}

// ------------------------------------------------------------
// JWT Blocklist Repository (SEC-C02 — revoca access token al logout)
// ------------------------------------------------------------

export interface IJwtBlocklistRepository {
  /** Inserisce il jti revocato. Idempotente (logout doppio → nessun errore). */
  add(jti: string, expiresAt: Date): Promise<void>
  /** true se il jti è stato revocato. Interrogata a ogni richiesta autenticata. */
  isBlocked(jti: string): Promise<boolean>
  /** Pulizia periodica: rimuove i record già scaduti. */
  purgeExpired(now: Date): Promise<void>
}

// ------------------------------------------------------------
// Import Log Repository (anag_import_log — esito import xlsx SGE)
// ------------------------------------------------------------

export interface ImportLogCounters {
  file:       number
  inseriti:   number
  aggiornati: number
  invariati:  number
  errori:     number
  esito:      string
}

export interface IImportLogRepository {
  /** Apre la riga di log e restituisce l'id dell'importazione. */
  start(nomeFile: string | null, userId: string | null): Promise<number>
  /** Chiude in errore (esito = 'ERRORE' + messaggio). */
  fail(id: number, messaggio: string): Promise<void>
  /** Chiude con i contatori finali. */
  finish(id: number, counters: ImportLogCounters): Promise<void>
}

// ------------------------------------------------------------
// Settings Repository
// ------------------------------------------------------------

export interface ISettingsRepository {
  get<T>(chiave: string): Promise<T | null>
  set<T>(chiave: string, valore: T): Promise<void>
  getAll(): Promise<Record<string, unknown>>
}

// ------------------------------------------------------------
// Audit Repository
// ------------------------------------------------------------

export interface AuditInput {
  userId?:   string
  azione:    string
  entita?:   string
  entitaId?: string
  dettagli?: unknown
  ip?:       string
  userAgent?: string
}

/** Voce audit arricchita con lo username (join) per la pagina Audit. */
export interface AuditEntryWithUser extends AuditEntry {
  username:  string | null
  userAgent: string | null
}

export interface AuditQueryOpts {
  limit:   number
  offset:  number
  azione?: string
  userId?: string
  /** ricerca libera su azione/entita/entitaId/ip/username */
  search?: string
  /** ISO date (inclusi) — filtro su timestamp */
  from?:   string
  to?:     string
}

export interface IAuditRepository {
  log(entry: AuditInput): Promise<void>
  findRecent(limit?: number): Promise<AuditEntry[]>
  /** Query paginata e filtrata con username; ritorna righe + totale. */
  query(opts: AuditQueryOpts): Promise<{ rows: AuditEntryWithUser[]; total: number }>
  /** Elenco distinto delle azioni presenti (per il filtro a tendina). */
  distinctAzioni(): Promise<string[]>
}

export interface AuditEntry {
  id:        number
  userId:    string | null
  azione:    string
  entita:    string | null
  entitaId:  string | null
  dettagli:  unknown
  ip:        string | null
  timestamp: Date
}

// ------------------------------------------------------------
// Capitoli Anagrafica Repository
// Capitoli standalone da Capitoli_STAMPA.xml / Capitoli_Locali_STAMPA.xml
// ------------------------------------------------------------

export type CapitoloSorgente = 'standard' | 'locali'

export interface CapitoloAnagInput {
  codice:       string
  sorgente:     CapitoloSorgente
  descrizione?: string
  breve?:       string
  tipoLiq?:     string
  fCapitolo?:   string
  dataIns?:     string
  dataMod?:     string
  operatore?:   string
}

export interface CapitoloAnagRow {
  id:          number
  codice:      string
  sorgente:    string
  descrizione: string | null
  breve:       string | null
  tipoLiq:     string | null
  fCapitolo:   string | null
  dataIns:     string | null
  dataMod:     string | null
  operatore:   string | null
  updatedAt:   Date
}

export interface ICapitoliAnagRepository {
  findAll(sorgente?: CapitoloSorgente): Promise<CapitoloAnagRow[]>
  findByCodice(codice: string): Promise<CapitoloAnagRow[]>
  upsertMany(items: CapitoloAnagInput[]): Promise<ImportResult>
  getLastImportDates(): Promise<{ standard: Date | null; locali: Date | null }>
}

// ------------------------------------------------------------
// Templati Certificato Repository (template-come-dato, CRUD)
// ------------------------------------------------------------

export interface TemplateRow {
  id:            string
  nome:          string
  strutturaJson: unknown
  attivo:        boolean
  createdAt:     Date
  updatedAt:     Date
}

export interface TemplateInput {
  nome:          string
  strutturaJson: unknown
  attivo?:       boolean
}

export interface ITemplatiCertificatoRepository {
  findAll(soloAttivi?: boolean): Promise<TemplateRow[]>
  findById(id: string): Promise<TemplateRow | null>
  create(data: TemplateInput): Promise<TemplateRow>
  update(id: string, data: Partial<TemplateInput>): Promise<TemplateRow>
  delete(id: string): Promise<void>
}

// ------------------------------------------------------------
// Certificati Repository
// ------------------------------------------------------------

export interface CertificatoInput {
  anno:           number
  matricola?:     string | null
  cf?:            string | null
  periodo?:       string | null
  nominativo?:    string | null
  siglaOperatore: string
  dirigente?:     string | null
  templateId?:    string | null
  /** Output parser (audit + rigenerazione). Privacy opzione A: no iban/CF nucleo. */
  datiJson:       unknown
  createdBy?:     string | null
}

export interface CertificatoRow {
  id:             string
  anno:           number
  progressivo:    number
  protocollo:     string
  matricola:      string | null
  cf:             string | null
  periodo:        string | null
  nominativo:     string | null
  siglaOperatore: string
  dirigente:      string | null
  templateId:     string | null
  datiJson:       unknown
  createdBy:      string | null
  createdByUsername: string | null
  createdAt:      Date
}

/** Lista senza datiJson (può essere grande) */
export interface CertificatoSummaryRow {
  id:             string
  anno:           number
  progressivo:    number
  protocollo:     string
  matricola:      string | null
  nominativo:     string | null
  periodo:        string | null
  siglaOperatore: string
  createdByUsername: string | null
  createdAt:      Date
}

export interface ICertificatiRepository {
  /** Crea record assegnando il progressivo in modo ATOMICO (transazione). */
  create(data: CertificatoInput): Promise<CertificatoRow>
  findById(id: string): Promise<CertificatoRow | null>
  /** Lista per anno (default: anno corrente) con ricerca opzionale matricola/nominativo. */
  findAll(anno?: number, search?: string): Promise<CertificatoSummaryRow[]>
  /**
   * Elimina un certificato e RISINCRONIZZA il progressivo dell'anno a
   * MAX(progressivo) rimanente (o 0). Cancellando gli ultimi N il contatore
   * scala di N; cancellando in mezzo non si riusano numeri (evita collisione
   * sull'unique anno,progressivo). Ritorna { protocollo, anno } o null se assente.
   */
  delete(id: string): Promise<{ protocollo: string; anno: number } | null>
}

// ------------------------------------------------------------
// PDF Region Templates Repository (template-come-dato, VERSIONATO E IMMUTABILE)
// Ogni riga = una versione immutabile. Modifiche → createNewVersion()
// (nuova riga, mai update in-place sui campi geometrici). templateFamilyId
// = lineage stabile fra versioni, indipendente da nome/id — refinement
// Gate 2: evita rottura del lineage se l'admin rinomina creando versione.
// ------------------------------------------------------------

export interface PdfRegionTemplateRow {
  id:                    string
  templateFamilyId:      string
  nome:                  string
  nota:                  string | null
  versione:              number
  versioneLabel:         string
  attivo:                boolean
  pageGeometryJson:      unknown
  partiJson:             unknown
  certificatoTemplateId: string
  createdBy:             string | null
  createdByUsername:     string | null
  createdAt:             Date
  updatedAt:             Date
}

export interface PdfRegionTemplateInput {
  nome:                  string
  nota?:                 string | null
  pageGeometryJson:      unknown
  partiJson:             unknown
  certificatoTemplateId: string
  createdBy?:            string | null
}

export interface IPdfRegionTemplatesRepository {
  /** Lista — default solo versioni attive; soloAttivi=false → storico completo (tutte le versioni/famiglie). */
  findAll(soloAttivi?: boolean): Promise<PdfRegionTemplateRow[]>
  findById(id: string): Promise<PdfRegionTemplateRow | null>
  /** Crea v1: versione=1, versioneLabel=<oggi AA.MM.GG>, templateFamilyId nuovo, attivo=true. */
  create(data: PdfRegionTemplateInput): Promise<PdfRegionTemplateRow>
  /**
   * Crea NUOVA VERSIONE in transazione atomica:
   *  1. risolve famiglia/MAX(versione) dalla riga `precedenteId`
   *  2. inserisce riga: stesso templateFamilyId, versione = max+1, versioneLabel = <oggi>, attivo = true
   *  3. disattiva (attivo = false) la riga precedentemente attiva della stessa famiglia
   * Mirror del pattern transazionale "progressivo atomico" di PgCertificatiRepository.
   * MAI update in-place sui campi geometrici — immutabilità delle versioni preservata.
   */
  createNewVersion(precedenteId: string, data: PdfRegionTemplateInput): Promise<PdfRegionTemplateRow>
  delete(id: string): Promise<void>
}

// ------------------------------------------------------------
// Versamenti enti (migrazione 0021) — rubrica e modelli mail
// Nessun dato personale: solo enti, indirizzi istituzionali e testi.
// ------------------------------------------------------------

export interface VersamentoEnteRow {
  codice:      string
  descrizione: string
  email:       string[]
  abilitato:   boolean
  modelloId:   string | null
  ultimoFile:  string | null
  ultimoVisto: string | null
  updatedAt:   Date
}

export interface VersamentoModelloRow {
  id:          string
  nome:        string
  oggetto:     string
  testo:       string
  allegati:    unknown
  predefinito: boolean
  updatedAt:   Date
}

export interface VersamentoModelloInput {
  nome:     string
  oggetto:  string
  testo:    string
  allegati: unknown
}

export interface EsitoSincronizzaEnti {
  nuovi:        string[]
  descrizioni:  Array<{ codice: string; prima: string; dopo: string }>
}

export interface EsitoImportEnti {
  nuovi:      string[]
  aggiornati: string[]
  saltati:    string[]
  invariati:  string[]
}

export interface IVersamentiRepository {
  enti(): Promise<VersamentoEnteRow[]>
  ente(codice: string): Promise<VersamentoEnteRow | null>
  /**
   * In una transazione: inserisce gli enti mai visti (abilitati, senza email),
   * aggiorna la descrizione di quelli cambiati, e per tutti ultimo_file e
   * ultimo_visto (oggi). Restituisce cosa e' cambiato, per l'audit.
   */
  sincronizzaEnti(enti: Array<{ codice: string; descrizione: string }>, file: string, userId: string | null): Promise<EsitoSincronizzaEnti>
  aggiornaEnte(codice: string, patch: { email?: string[]; abilitato?: boolean; modelloId?: string | null }, userId: string | null): Promise<VersamentoEnteRow | null>
  /**
   * Import di una rubrica (es. dal Java), in una transazione: crea gli enti
   * nuovi, completa (email + abilitazione) quelli SENZA email, non tocca
   * quelli che un'email in PGS ce l'hanno gia'. Regola in lib/versamenti.ts.
   */
  importaEnti(righe: Array<{ codice: string; descrizione: string; email: string[]; abilitato: boolean }>, userId: string | null): Promise<EsitoImportEnti>

  modelli(): Promise<VersamentoModelloRow[]>
  modello(id: string): Promise<VersamentoModelloRow | null>
  /** 'nome-duplicato' se esiste gia' un modello con lo stesso nome (senza distinguere maiuscole). */
  creaModello(m: VersamentoModelloInput, userId: string | null): Promise<VersamentoModelloRow | 'nome-duplicato'>
  aggiornaModello(id: string, m: VersamentoModelloInput, userId: string | null): Promise<VersamentoModelloRow | 'nome-duplicato' | null>
  /** Toglie il predefinito a tutti e lo da' a `id`, in una transazione. */
  impostaPredefinito(id: string, userId: string | null): Promise<VersamentoModelloRow | null>
  /** Elimina un modello NON predefinito; gli enti che lo usavano tornano al predefinito. */
  eliminaModello(id: string): Promise<{ esito: 'fatto'; entiRiportati: number } | { esito: 'predefinito' } | { esito: 'non-trovato' }>
}

// ------------------------------------------------------------
// MODULO CRAL (migrazione 0022)
// ------------------------------------------------------------

export interface CralSedeRow { id: string; nome: string; attiva: boolean; ordine: number }
export interface CralTipoRow { id: string; nome: string; colore: string; pagamento: boolean; modo: string | null; attivo: boolean; ordine: number }
export interface CralTipologiaRow { id: string; nome: string; attiva: boolean; ordine: number }
/** 0031: tipo di confezione (Sacco, Pacco, Latta…). */
export interface CralConfezioneRow { id: string; nome: string; attiva: boolean; ordine: number }
/** 0032: unita' di misura (Parametri). */
export type CralUnitaRow = import('../lib/cral.js').UnitaMisura
/** 0030: stato di un evento, con la regola (fra sei fisse) che decide cosa si puo' fare. */
export type CralRegolaStato = 'PREPARAZIONE' | 'RACCOLTA' | 'RACCOLTA_CHIUSA' | 'SOSPESO' | 'CONCLUSO' | 'ANNULLATO'
export interface CralStatoEventoRow { id: string; nome: string; colore: string; regola: CralRegolaStato; attivo: boolean; ordine: number }
export interface CralTesseraParam {
  formato: 'NUM' | 'PREF'; prefisso: string; cifre: number; prossimo: number
  riammissione: 'NUOVO' | 'SUFFISSO'; sepSuffisso: '' | '/' | '-' | '.'; cifreSuffisso: number
  /** 0026: il formato vale anche per le tessere scritte a mano e importate */
  vincolante: boolean
}
/** 0025: modello di esportazione salvato (colonne, filtri, formato): validato in routes/cral.ts. */
export interface CralModelloExport { id: string; nome: string; colonne: string[]; solo: 'TUTTI' | 'CONTATTABILI' | 'WHATSAPP' | 'ALIMENTARI'; formato: 'xlsx' | 'csv'; separatore: ';' | ',' }
export interface CralParametriRow { tessera: CralTesseraParam; extProssimo: number; famProssimo: number; prefissoTel: string; modelliExport: CralModelloExport[] }

export interface CralSocioRow {
  id: string; tipo: 'SD' | 'SE' | 'EST' | 'FAM'; origine: 'PGS' | 'EST'; matricola: string | null
  cognome: string; nome: string; nascita: string | null; email: string; sede: string | null
  tessera: string; riammissioni: number
  stato: 'ATTIVO' | 'DA_VALIDARE' | 'RIFIUTATO' | 'CESSATO' | 'ELIMINATO'
  iscrittoIl: string; cessatoIl: string | null; provenienza: string | null; atipico: boolean; note: string
  /** 0023: eliminato (con lo stato di prima), anni esenti dalla quota, ex matricola di chi è passato a socio esterno. */
  eliminatoIl: string | null; eliminatoDa: string | null; statoPrima: 'ATTIVO' | 'DA_VALIDARE' | 'RIFIUTATO' | 'CESSATO' | null
  anniEsenti: number[]; exMatricola: string | null
  /** 0025: telefono (E.164), consensi, WhatsApp; esigenze alimentari. */
  contatti: import('../lib/cralContatti.js').Contatti; alimentari: import('../lib/cralContatti.js').Alimentari
  creatoDa: string | null; creatoIl: string; validatoDa: string | null; validatoIl: string | null
  modificatoDa: string | null; modificatoIl: string | null
  legami: Array<{ socio: string; relazione: 'CONIUGE' | 'FIGLIO' }>
  storicoTessere: Array<{ tessera: string; dal: string | null; al: string }>
}

export interface CralCaricoRow { id: string; art: string; qta: number; data: string; note: string }
export interface CralRichiestaRow {
  id: string; persona: string; art: string; qta: number; dataRich: string
  stato: 'ATTESA' | 'CONSEGNATA' | 'ANNULLATA'; dataCons: string | null; modo: 'MANO' | 'EMAIL'
  pagato: boolean; sconto: unknown; note: string
  /** 0032: centesimi versati (null = mai scritto: vale «pagato») e restituiti. */
  versato: number | null; reso: number | null
}
export interface CralIniziativaRow {
  id: string; tipo: string; titolo: string; anno: number; data: string; scadenza: string | null
  /** 0030: codice di uno stato di cral_stati_evento */
  stato: string; modalita: 'SCELTA' | 'NESSUNA' | 'ORDINE' | 'TURNI' | 'MAGAZZINO'
  modoPart: 'GRUPPI' | 'SINGOLI'; gruppi: string[]; sedi: string[]; predefinita: string | null
  fornitore: string; pagamento: string; note: string; quota: number; config: unknown
  archiviata: boolean; archiviataDa: string | null; archiviataIl: string | null
  /** 0030: evento da cui e' stato copiato */
  copiatoDa: string | null
  partecipanti: string[]
  /** socio → dati della scelta (JSON validato) + fonte */
  scelte: Record<string, Record<string, unknown>>
  carichi: CralCaricoRow[]
  richieste: CralRichiestaRow[]
}
/** 0028: la quota di un anno e' dovuta, esente (socio che non paga) o non dovuta (correzione di un errore). */
export type CralStatoQuota = 'DOVUTA' | 'ESENTE' | 'NON_DOVUTA'
export interface CralQuotaRow {
  modo: 'UNICA' | 'MENSILE' | 'TRATTENUTA'; mesi: boolean[]; pagataIl: string | null; note: string
  /** 0024: centesimi versati per mese e in unica soluzione; il versato e' la loro somma. */
  importi: number[]; versatoUnica: number | null
  /** 0028: stato della quota e motivo (vuoto quando e' dovuta). */
  stato: CralStatoQuota; motivo: string
  /** 0032: restituito a chi ha versato in piu'. */
  reso: number | null
}
/** Una riga di «Allinea soci»: lo stato che la quota del socio deve avere in quell'anno. */
export interface CralVoceAllinea { socio: string; stato: CralStatoQuota; motivo: string }
export interface CralStato {
  sedi: CralSedeRow[]; tipi: CralTipoRow[]; tipologie: CralTipologiaRow[]; parametri: CralParametriRow
  /** 0030 */
  stati: CralStatoEventoRow[]
  /** 0031 */
  confezioni: CralConfezioneRow[]
  /** 0032 */
  unita: CralUnitaRow[]
  soci: CralSocioRow[]; iniziative: CralIniziativaRow[]
  quoteAnno: Array<{ anno: number; importo: number }>
  quote: Record<string, Record<string, CralQuotaRow>>
}

/** Riga dell'anagrafica PGS per l'abbinamento e la ricerca: nessun codice fiscale. */
export interface CralAnagraficaRow {
  matricola: string; cognNome: string | null; cognome: string | null; nome: string | null
  ruolo: string | null; druolo: string | null; idAb: number | null; nascita: string | null; finRap: string | null
}

export interface CralNuovaPersona {
  tipo: 'SD' | 'SE' | 'EST' | 'FAM'
  /** Dall'anagrafica PGS: socio dipendente o esterno con matricola. */
  matricola?: string
  cognome: string; nome: string; nascita: string | null; email: string; sede: string | null
  tessera: string; note: string; atipico?: boolean; provenienza?: string
  legami?: Array<{ socio: string; relazione: 'CONIUGE' | 'FIGLIO' }>
  stato: 'ATTIVO' | 'DA_VALIDARE'
  perIniziativa?: string
  /** 0025 */
  contatti?: import('../lib/cralContatti.js').PatchContatti; alimentari?: import('../lib/cralContatti.js').PatchAlimentari
}
export interface CralModificaPersona {
  tipo?: 'SD' | 'SE' | 'EST'; cognome?: string; nome?: string; nascita?: string | null; email?: string
  sede?: string | null; tessera?: string; note?: string; atipico?: boolean
}
export type CralOperazioneImport =
  | { op: 'aggiorna'; socio: string; sede?: string | null; tessera?: string; atipico?: boolean; nota?: string; telefono?: string }
  | { op: 'nuovoPgs'; matricola: string; tipo: 'SD' | 'EST'; cognome: string; nome: string; nascita: string | null; email: string; sede: string | null; tessera: string; atipico: boolean; nota: string; telefono?: string }
  | { op: 'nuovoEsterno'; tipo: 'SE' | 'EST'; cognome: string; nome: string; nascita: string | null; email: string; sede: string | null; tessera: string; atipico: boolean; nota: string; telefono?: string }
  | { op: 'cessa'; socio: string; nota?: string }
export interface CralEsitoImport { nuoviPgs: number; nuoviEsterni: number; aggiornati: number; tessere: number; cessati: number }

export type CralErrore =
  | 'TESSERA_DOPPIA' | 'TESSERA_FORMATO' | 'MATRICOLA_GIA_SOCIO' | 'SOCIO_NON_TROVATO' | 'SEDE_SCONOSCIUTA'
  | 'LEGAME_NON_VALIDO' | 'STATO_NON_VALIDO' | 'SUFFISSI_ESAURITI' | 'NOME_GIA_USATO' | 'TIPO_SCONOSCIUTO'
  | 'LOTTO_NON_TROVATO' | 'LOTTO_CHIUSO' | 'LOTTO_SOLO_PROVA' | 'OCCUPATO'
  | 'TELEFONO_NON_VALIDO' | 'TELEFONO_MANCANTE' | 'CONSENSO_REVOCATO' | 'DATA_NON_VALIDA'
  | 'STATO_SCONOSCIUTO' | 'EVENTO_NON_TROVATO'
  // 26.12.15: applicazione per intero dei lotti da file cifrato, primo popolamento
  | 'SOLO_FILE_CIFRATO' | 'LOTTO_DA_DECIDERE' | 'NIENTE_DA_APPLICARE' | 'DESTINAZIONE_NON_VUOTA'

export type CralAzioneStato = 'valida' | 'rifiuta' | 'rimetti' | 'cessa' | 'riattiva' | 'elimina' | 'ripristina'

/** Da dove viene un lotto: tracciati Excel, archivio in chiaro, file cifrato .pgsx (0029). */
export type CralOrigineLotto = 'T6' | 'T7' | 'ARCHIVIO' | 'PGSX'
/** Lotto di variazioni da validare (0023). */
export interface CralLottoRow {
  id: string; origine: CralOrigineLotto; file: string; ambiente: string; esportato: string | null; sezioni: string[]
  stato: 'APERTO' | 'CHIUSO' | 'SCARTATO'; riepilogo: Record<string, unknown>
  creatoDa: string | null; creatoIl: string; chiusoDa: string | null; chiusoIl: string | null
  /** Conteggi per esito (solo nell'elenco). */
  conteggi?: Record<string, number>
}
export interface CralVariazioneRow {
  id: number; sezione: string; entita: string; chiave: string; tipo: 'NUOVO' | 'MODIFICA' | 'CONFLITTO'
  delicata: boolean; bloccata: string | null; esito: 'ATTESA' | 'ACCETTATA' | 'SCARTATA' | 'APPLICATA' | 'ERRORE'
  accettati: string[]; etichetta: string; campi: Array<{ campo: string; etichetta: string; prima: unknown; dopo: unknown; blocco?: string }>
  avviso: string | null; nota: string
}
export interface CralEsitoApplica { applicate: number; errori: number; campiSaltati: number; chiuso: boolean }
/**
 * Esito di una Prova: l'applicazione eseguita davvero e poi annullata.
 * `problemi`: le variazioni accettate che non passerebbero per intero;
 * `integrita`: i controlli sul database prima e dopo (riferimenti senza
 * chiave esterna, contatori).
 */
export interface CralEsitoProva {
  accettate: number; applicabili: number
  problemi: Array<{ id: number; sezione: string; etichetta: string; motivo: string }>
  integrita: Array<{ controllo: string; prima: number; dopo: number; ok: boolean }>
  /** Si puo' applicare: nessun problema e nessun controllo peggiorato. */
  pulita: boolean
}
/**
 * 26.12.15 — Esito dell'applicazione PER INTERO di un lotto da file cifrato:
 * una transazione sola. `applicato` false = annullato tutto, il database e il
 * lotto sono come prima; `problemi`, `integrita` e `quadratura` dicono perche'.
 * `quadratura`: per ogni tabella le righe nuove attese (variazioni NUOVO/CONFLITTO
 * accettate) contro quelle davvero aggiunte.
 */
export interface CralEsitoApplicaIntero {
  applicato: boolean
  accettate: number; applicate: number
  problemi: Array<{ id: number; sezione: string; etichetta: string; motivo: string }>
  integrita: Array<{ controllo: string; prima: number; dopo: number; ok: boolean }>
  quadratura: Array<{ tabella: string; attese: number; prima: number; dopo: number; ok: boolean }>
}

export interface CralPatchContatti {
  contatti?: import('../lib/cralContatti.js').PatchContatti
  alimentari?: import('../lib/cralContatti.js').PatchAlimentari
}
export interface ICralRepository {
  /** 0025: contatti e dati alimentari di una o piu' persone; fatte = quante sono cambiate. */
  salvaContatti(ids: string[], patch: CralPatchContatti, userId: string | null): Promise<{ fatte: number; saltate: number } | CralErrore>
  salvaParametriContatti(p: { prefissoTel?: string; modelliExport?: CralModelloExport[] }, userId: string | null): Promise<void>
  stato(): Promise<CralStato>
  anagrafica(): Promise<CralAnagraficaRow[]>
  cercaAnagrafica(q: string, limite: number): Promise<CralAnagraficaRow[]>
  parametri(): Promise<CralParametriRow>
  salvaTessera(t: CralTesseraParam, userId: string | null): Promise<void>

  creaSede(nome: string): Promise<CralSedeRow | 'NOME_GIA_USATO'>
  aggiornaSede(id: string, patch: { nome?: string; attiva?: boolean }): Promise<CralSedeRow | 'NOME_GIA_USATO' | null>
  creaTipo(t: { nome: string; colore: string; pagamento: boolean; modo: string | null }): Promise<CralTipoRow>
  aggiornaTipo(id: string, patch: { nome?: string; colore?: string; pagamento?: boolean; attivo?: boolean }): Promise<CralTipoRow | null>
  creaTipologia(nome: string): Promise<CralTipologiaRow>
  aggiornaTipologia(id: string, patch: { nome?: string; attiva?: boolean }): Promise<CralTipologiaRow | null>
  /** 0031: tipi di confezione (Parametri). Uno in uso non si cancella: si disattiva. */
  creaConfezione(nome: string): Promise<CralConfezioneRow>
  aggiornaConfezione(id: string, patch: { nome?: string; attiva?: boolean }): Promise<CralConfezioneRow | null>
  /** 0032: unita' di misura (Parametri). Una in uso non si cancella: si disattiva; grandezza e fattore restano. */
  unitaElenco(): Promise<CralUnitaRow[]>
  creaUnita(u: import('../lib/cral.js').UnitaInput): Promise<CralUnitaRow>
  /** null = non c'e'; stringa = errore (UNITA_IN_USO, UNITA_DI_SISTEMA). */
  aggiornaUnita(id: string, patch: Partial<import('../lib/cral.js').UnitaInput> & { attiva?: boolean }): Promise<CralUnitaRow | string | null>
  /** 0030: stati degli eventi (Parametri). Uno stato in uso non si cancella: si disattiva. */
  creaStatoEvento(s: { nome: string; colore: string; regola: CralRegolaStato }): Promise<CralStatoEventoRow>
  aggiornaStatoEvento(id: string, patch: { nome?: string; colore?: string; regola?: CralRegolaStato; attivo?: boolean }): Promise<CralStatoEventoRow | null>
  /** Ordine degli stati: gli ID nell'ordine voluto (tutti). false = l'elenco non corrisponde agli stati. */
  ordinaStatiEvento(ids: string[]): Promise<boolean>
  /** La regola dello stato (null = stato sconosciuto). */
  regolaStato(id: string): Promise<CralRegolaStato | null>

  socio(id: string): Promise<CralSocioRow | null>
  creaPersona(p: CralNuovaPersona, userId: string | null): Promise<CralSocioRow | CralErrore>
  modificaPersona(id: string, patch: CralModificaPersona, userId: string | null): Promise<CralSocioRow | CralErrore>
  impostaLegami(id: string, legami: Array<{ socio: string; relazione: 'CONIUGE' | 'FIGLIO' }>, userId: string | null): Promise<CralSocioRow | CralErrore>
  cambiaStato(ids: string[], azione: CralAzioneStato, userId: string | null): Promise<number>
  cambiaTipologia(ids: string[], tipo: 'SD' | 'SE' | 'EST', userId: string | null): Promise<number>
  passaEsterno(id: string, userId: string | null): Promise<CralSocioRow | CralErrore>
  riammetti(id: string, userId: string | null): Promise<CralSocioRow | CralErrore>
  collegaPgs(id: string, a: CralAnagraficaRow, userId: string | null): Promise<CralSocioRow | CralErrore>
  spostaSede(ids: string[], sede: string | null, userId: string | null): Promise<number>
  importaLibroSoci(ops: CralOperazioneImport[], file: string, userId: string | null): Promise<CralEsitoImport | CralErrore>

  iniziativa(id: string): Promise<CralIniziativaRow | null>
  usiIniziativa(id: string): Promise<import('../lib/cral.js').UsiEvento>
  salvaIniziativa(id: string | null, i: Omit<CralIniziativaRow, 'id' | 'archiviata' | 'archiviataDa' | 'archiviataIl' | 'partecipanti' | 'scelte' | 'carichi' | 'richieste' | 'copiatoDa'>, userId: string | null): Promise<CralIniziativaRow | 'TIPO_SCONOSCIUTO' | 'STATO_SCONOSCIUTO' | null>
  archivia(id: string, archiviata: boolean, userId: string | null): Promise<boolean>
  /**
   * Copia di un evento (26.11.23), in una transazione: l'evento nuovo (con copiatoDa), i partecipanti
   * (solo persone che esistono) e le scelte riportate (fonte 'copia': solo modalita' SCELTA e opzioni
   * del nuovo evento). Nulla si scrive se l'origine, il tipo o lo stato non ci sono.
   */
  copiaIniziativa(da: string, i: Omit<CralIniziativaRow, 'id' | 'archiviata' | 'archiviataDa' | 'archiviataIl' | 'partecipanti' | 'scelte' | 'carichi' | 'richieste' | 'copiatoDa'>,
    partecipanti: string[], scelte: Array<{ socio: string; opz?: string; luogo?: string }>, userId: string | null,
  ): Promise<{ iniziativa: CralIniziativaRow; partecipanti: number; scelte: number; luoghi: number } | 'EVENTO_NON_TROVATO' | 'TIPO_SCONOSCIUTO' | 'STATO_SCONOSCIUTO'>
  /** 26.11.23.1: le sedi (anche non attive), per controllare le sedi di consegna. */
  sediElenco(): Promise<Array<{ id: string; attiva: boolean }>>
  partecipanti(id: string, aggiungi: string[], togli: string[]): Promise<number>
  scelte(id: string, soci: string[]): Promise<Map<string, { dati: Record<string, unknown>; fonte: string }>>
  salvaScelte(id: string, voci: Array<{ socio: string; dati: Record<string, unknown>; fonte: string }>, userId: string | null): Promise<number>
  creaCarico(id: string, c: { art: string; qta: number; data: string; note: string }, userId: string | null): Promise<CralCaricoRow>
  creaRichiesta(id: string, r: { persona: string; art: string; qta: number; dataRich: string; modo: 'MANO' | 'EMAIL'; note: string }, userId: string | null): Promise<CralRichiestaRow>
  aggiornaRichiesta(id: string, rid: string, patch: Partial<Pick<CralRichiestaRow, 'stato' | 'dataCons' | 'modo' | 'pagato' | 'sconto' | 'note' | 'versato' | 'reso'>>, userId: string | null): Promise<CralRichiestaRow | null>

  salvaQuotaAnno(anno: number, importo: number, userId: string | null): Promise<void>
  /** null = anno non impostato; 'QUOTA_NON_DOVUTA' = la quota e' esente o non dovuta e si prova a registrare un pagamento. */
  salvaQuota(anno: number, socio: string, patch: Partial<CralQuotaRow>, modoPredefinito: CralQuotaRow['modo'], userId: string | null): Promise<CralQuotaRow | 'QUOTA_NON_DOVUTA' | null>
  /**
   * «Allinea soci» (0028): porta la quota dell'anno dei soci indicati allo stato chiesto, in una sola
   * transazione. Ritorna solo i cambi veri (prima → dopo); nulla si scrive se un ID non e' un socio.
   */
  allineaQuote(anno: number, voci: CralVoceAllinea[], userId: string | null): Promise<'ANNO_NON_IMPOSTATO' | 'SOCIO_NON_VALIDO' | Array<{ socio: string; prima: CralStatoQuota; dopo: CralStatoQuota }>>
  registraTrattenuta(anno: number, mese: number, soci: string[], userId: string | null): Promise<number>
}

// ------------------------------------------------------------
// Factory type — punto di accesso unico al DB layer
// ------------------------------------------------------------

export interface RepositoryFactory {
  anagrafiche:       IAnagraficheRepository
  voci:              IVociRepository
  bozze:             IBozzeRepository
  users:             IUsersRepository
  settings:          ISettingsRepository
  audit:             IAuditRepository
  capitoliAnag:      ICapitoliAnagRepository
  pdfRegionTemplates: IPdfRegionTemplatesRepository
}

// ------------------------------------------------------------
// ESPORTA E IMPORTA (26.11.14.4) — quel che serve dal catalogo
// ------------------------------------------------------------
export interface ITrasferimentoRepository {
  /** Migrazioni registrate (versione e checksum); vuoto se il registro non c'e'. */
  migrazioni(): Promise<Array<{ versione: string; checksum: string }>>
  /** Colonne, vincoli e indici unici dello schema public, una riga ciascuno. */
  struttura(): Promise<string[]>
}
