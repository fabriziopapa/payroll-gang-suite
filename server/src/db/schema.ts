// ============================================================
// PAYROLL GANG SUITE — Schema Drizzle ORM (PostgreSQL)
// ============================================================

import { sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  pgTable,
  smallint,
  primaryKey,
  varchar,
  char,
  boolean,
  integer,
  serial,
  bigserial,
  uuid,
  timestamp,
  date,
  jsonb,
  numeric,
  text,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core'

// ------------------------------------------------------------
// JWT BLOCKLIST (SEC-C02 — revoca access token al logout)
// ------------------------------------------------------------

export const jwtBlocklist = pgTable('jwt_blocklist', {
  /** JWT ID (jti claim) — UUID v4 generato al momento dell'emissione */
  jti:       varchar('jti', { length: 36 }).primaryKey(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
}, (t) => [
  // Indice per la pulizia periodica dei token scaduti
  index('idx_jwt_blocklist_expires_at').on(t.expiresAt),
])

// ------------------------------------------------------------
// UTENTI (Auth — passwordless TOTP)
// ------------------------------------------------------------

export const users = pgTable('users', {
  id:           uuid('id').primaryKey().defaultRandom(),
  username:     varchar('username', { length: 100 }).notNull().unique(),
  /** TOTP secret cifrato con AES-256-GCM (via cryptoService) */
  totpSecret:   text('totp_secret').notNull(),
  /** Ultimo token TOTP usato — previene replay attack */
  lastOtpToken: varchar('last_otp_token', { length: 8 }),
  isAdmin:      boolean('is_admin').notNull().default(false),
  isActive:     boolean('is_active').notNull().default(false),
  /** true dopo che l'utente ha scansionato il QR e verificato il primo OTP */
  totpVerified: boolean('totp_verified').notNull().default(false),
  createdAt:    timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt:  timestamp('last_login_at', { withTimezone: true }),
  /**
   * FIX #4 — Activation token con scadenza 24h.
   * SHA-256 hex del token grezzo (mai salvato in chiaro).
   * NULL = nessun token pendente (già attivato o non ancora generato).
   */
  activationTokenHash:  varchar('activation_token_hash', { length: 64 }),
  activationExpiresAt:  timestamp('activation_expires_at', { withTimezone: true }),
  /**
   * SEC-M01 — TOTP brute-force lockout.
   * Counter incrementato ad ogni OTP errato; resettato ad ogni login riuscito.
   */
  failedOtpCount: integer('failed_otp_count').notNull().default(0),
  /** NULL = non bloccato. Impostato a now+15m quando failedOtpCount raggiunge 5. */
  lockedUntil:    timestamp('locked_until', { withTimezone: true }),
})

// ------------------------------------------------------------
// REFRESH TOKENS (rotanti, hash Argon2)
// ------------------------------------------------------------

export const refreshTokens = pgTable('refresh_tokens', {
  id:           serial('id').primaryKey(),
  userId:       uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  /** Hash Argon2 del token — il token grezzo non viene mai salvato */
  tokenHash:    text('token_hash').notNull(),
  /**
   * FIX C-1 / M-4: primi 8 byte del raw token in hex (16 chars).
   * Non segreto ma univoco — permette lookup O(1) senza scan su tokenHash.
   * Indice UNIQUE garantisce lookup istantaneo senza iterare tutti i token.
   */
  tokenSelector: varchar('token_selector', { length: 16 }).notNull(),
  /** Fingerprint: User-Agent + IP hash — rileva token theft */
  fingerprint:  varchar('fingerprint', { length: 64 }).notNull(),
  expiresAt:    timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt:    timestamp('revoked_at', { withTimezone: true }),
  createdAt:    timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('idx_refresh_tokens_user_id').on(t.userId),
  // FIX C-1 / M-4: lookup O(1) per selector — evita la scansione O(n) con Argon2
  uniqueIndex('idx_refresh_tokens_selector').on(t.tokenSelector),
  // FIX M-4: compound index per query userId + expiresAt (pulizia token scaduti)
  index('idx_refresh_tokens_user_expires').on(t.userId, t.expiresAt),
])

// ------------------------------------------------------------
// ANAGRAFICHE (da XML DATAPACKET HR 2.0 — versione v2)
// Una riga per periodo ruolo: chiave (matricola, decor_inq)
// fin_rap NULL = rapporto ancora attivo
// ------------------------------------------------------------

export const anagrafiche = pgTable('anagrafiche', {
  id:                serial('id').primaryKey(),
  matricola:         varchar('matricola', { length: 10 }).notNull(),
  cognNome:          varchar('cogn_nome', { length: 100 }).notNull(),
  ruolo:             varchar('ruolo', { length: 10 }).notNull(),
  druolo:            varchar('druolo', { length: 100 }),
  /** Data inizio periodo ruolo/inquadramento (da DECOR_INQ del file v2 o DT_INIZIO SGE) */
  decorInq:          date('decor_inq').notNull(),
  /** Fine rapporto di lavoro — NULL = ancora attivo */
  finRap:            date('fin_rap'),
  /** Data del file da cui è stata importata la riga */
  dataAggiornamento: date('data_aggiornamento').notNull(),
  createdAt:         timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:         timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  // Campi SGE (xlsx ru_tab_def) — nullable per retrocompatibilità con import XML
  idAb:              integer('id_ab'),
  cognome:           varchar('cognome', { length: 100 }),
  nome:              varchar('nome', { length: 100 }),
  dtNascita:         date('dt_nascita'),
  genere:            varchar('genere', { length: 1 }),
  // F-1: CF CIFRATO a riposo (AES-256-GCM "iv:tag:cipher" base64) → colonna
  // larga. Cifra/decifra nel PgAnagraficheRepository; le righe pre-cifratura
  // (in chiaro) restano leggibili via fallback finché il backfill non le
  // converte. La colonna va portata a VARCHAR(255) PRIMA del deploy (setup.sql).
  codFis:            varchar('cod_fis', { length: 255 }),
  // SHA-256 sui campi funzionali (calcolato sul PLAINTEXT lato import) —
  // confronto O(1) per import differenziale. Invariato dalla cifratura.
  hashRecord:        varchar('hash_record', { length: 64 }),
  // area_conto non esiste piu' (tolta con la 0018): l'area si calcola da
  // naz_iban con lib/areaConto.ts. Era stata tolta da qui una versione prima
  // della migrazione, ed e' questo che ha reso il DROP sicuro.
  //
  // Il FATTO: paese dell'IBAN su cui CSA paga, due lettere, mai un IBAN (0016).
  nazIban:           char('naz_iban', { length: 2 }),
}, (t) => [
  // Il ruolo e' nella chiave (0017): due rapporti veri possono iniziare lo
  // stesso giorno con ruoli diversi, e devono poter convivere.
  uniqueIndex('anagrafiche_matricola_decor_inq_ruolo_key').on(t.matricola, t.decorInq, t.ruolo),
  index('idx_anag_matricola').on(t.matricola),
  index('idx_anag_storico').on(t.matricola, t.decorInq, t.finRap),
  index('idx_anagrafiche_ruolo').on(t.ruolo),
])

// ------------------------------------------------------------
// VOCI DI BILANCIO (da XML HR)
// ------------------------------------------------------------

export const voci = pgTable('voci', {
  id:          serial('id').primaryKey(),
  codice:      varchar('codice', { length: 10 }).notNull(),
  descrizione: varchar('descrizione', { length: 200 }).notNull(),
  /** YYYYMMDD */
  dataIn:      varchar('data_in', { length: 8 }).notNull(),
  /** YYYYMMDD — "22220202" = illimitato */
  dataFin:     varchar('data_fin', { length: 8 }).notNull(),
  tipo:        varchar('tipo', { length: 5 }),
  personale:   varchar('personale', { length: 2 }),
  immissione:  varchar('immissione', { length: 20 }),
  conguaglio:  varchar('conguaglio', { length: 30 }),
  createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:   timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('idx_voci_codice_data_in').on(t.codice, t.dataIn),
])

// ------------------------------------------------------------
// CAPITOLI (legati a voci)
// ------------------------------------------------------------

export const capitoli = pgTable('capitoli', {
  id:          serial('id').primaryKey(),
  voceId:      integer('voce_id').notNull().references(() => voci.id, { onDelete: 'cascade' }),
  codice:      varchar('codice', { length: 10 }).notNull(),
  descrizione: varchar('descrizione', { length: 200 }),
}, (t) => [
  index('idx_capitoli_voce_id').on(t.voceId),
  uniqueIndex('idx_capitoli_voce_codice').on(t.voceId, t.codice),
])

// ------------------------------------------------------------
// CAPITOLI ANAGRAFICA (da XML HR — standalone, non per-voce)
// Sorgente: 'standard' = Capitoli_STAMPA.xml
//           'locali'   = Capitoli_Locali_STAMPA.xml
// ------------------------------------------------------------

export const capitoliAnag = pgTable('capitoli_anag', {
  id:          serial('id').primaryKey(),
  /** Codice capitolo, es. "001279" */
  codice:      varchar('codice', { length: 10 }).notNull(),
  /** Sorgente file: 'standard' | 'locali' */
  sorgente:    varchar('sorgente', { length: 10 }).notNull(),
  descrizione: varchar('descrizione', { length: 200 }),
  breve:       varchar('breve', { length: 30 }),
  tipoLiq:     varchar('tipo_liq', { length: 1 }),
  fCapitolo:   varchar('f_capitolo', { length: 1 }),
  dataIns:     varchar('data_ins', { length: 19 }),
  dataMod:     varchar('data_mod', { length: 19 }),
  operatore:   varchar('operatore', { length: 255 }),
  createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:   timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('idx_capitoli_anag_codice_sorgente').on(t.codice, t.sorgente),
  index('idx_capitoli_anag_sorgente').on(t.sorgente),
])

// ------------------------------------------------------------
// IMPOSTAZIONI APP (chiave/valore JSONB)
// ------------------------------------------------------------

export const appSettings = pgTable('app_settings', {
  chiave:    varchar('chiave', { length: 100 }).primaryKey(),
  valore:    jsonb('valore').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

// ------------------------------------------------------------
// BOZZE / ARCHIVIO
// ------------------------------------------------------------

export const bozze = pgTable('bozze', {
  id:                uuid('id').primaryKey().defaultRandom(),
  nome:              varchar('nome', { length: 200 }).notNull(),
  stato:             varchar('stato', { length: 20 }).notNull().default('bozza'),
  protocolloDisplay: varchar('protocollo_display', { length: 100 }),
  /** Serializzazione completa: liquidazioni + nominativi */
  dati:              jsonb('dati').notNull(),
  /**
   * Data di liquidazione (ISO YYYY-MM-DD) — richiesta all'archiviazione.
   * NULL per le bozze attive e per le archiviate legacy (pre-migrazione 0010).
   */
  dataLiquidazione:  date('data_liquidazione'),
  /** ID liquidazione generato da CSA, es. "1ND999999001220240442801". Facoltativo. */
  idLiquidazioneCsa: varchar('id_liquidazione_csa', { length: 40 }),
  createdBy:         uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  /** Chi ha salvato per ultimo. NULL sulle righe create prima della
   *  migrazione 0015: non le riempiamo con `createdBy`, sarebbe un'ipotesi. */
  updatedBy:         uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt:         timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:         timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('idx_bozze_stato').on(t.stato),
  index('idx_bozze_created_by').on(t.createdBy),
  index('idx_bozze_updated_by').on(t.updatedBy),
])

// ------------------------------------------------------------
// EMOLUMENTI — LAVORAZIONI (area dottorandi e borsisti)
// Tabella SEPARATA da `bozze`: l'area Liquidazioni non si tocca (§8.1).
// `dati` conserva l'input dell'operatore E lo snapshot di cio' che CSA
// mostrava al salvataggio, cosi' riaprendo si vede lo stesso quadro senza
// rileggere CSA — e si puo' confrontare con la lettura fresca.
// ------------------------------------------------------------

export const emolumentiLavorazioni = pgTable('emolumenti_lavorazioni', {
  id:               uuid('id').primaryKey().defaultRandom(),
  nome:             varchar('nome', { length: 200 }).notNull(),
  /** 'bozza' = in lavorazione · 'archiviata' = chiusa */
  stato:            varchar('stato', { length: 20 }).notNull().default('bozza'),
  /** DR | BS | BE — facoltativo, serve solo a ritrovarle */
  tipo:             varchar('tipo', { length: 10 }),
  /** Richiesta all'archiviazione, come per le bozze di liquidazione */
  dataLiquidazione: date('data_liquidazione'),
  /** ID liquidazione CSA, es. "1ND090005001220240442801". Facoltativo,
   *  come nelle bozze: spesso arriva dopo l'archiviazione. */
  idLiquidazioneCsa: varchar('id_liquidazione_csa', { length: 40 }),
  /** Input + snapshot CSA. Contiene PII: rotte admin + audit. Nessun IBAN. */
  dati:             jsonb('dati').notNull(),
  createdBy:        uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  /** Chi ha salvato per ultimo (update/archivia/riapri). NULL sulle righe
   *  create prima della migrazione 0014: non le riempiamo con `createdBy`,
   *  sarebbe un'ipotesi. Si popolano da se' al primo salvataggio. */
  updatedBy:        uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt:        timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:        timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('idx_emol_lav_stato').on(t.stato),
  index('idx_emol_lav_created_by').on(t.createdBy),
  index('idx_emol_lav_updated_by').on(t.updatedBy),
])

// ------------------------------------------------------------
// AUDIT LOG (immutabile — solo insert, mai update/delete)
// ------------------------------------------------------------

export const auditLog = pgTable('audit_log', {
  id:        serial('id').primaryKey(),
  userId:    uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  azione:    varchar('azione', { length: 100 }).notNull(),
  entita:    varchar('entita', { length: 50 }),
  entitaId:  varchar('entita_id', { length: 100 }),
  dettagli:  jsonb('dettagli'),
  ip:        varchar('ip', { length: 45 }),
  userAgent: text('user_agent'),
  timestamp: timestamp('timestamp', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('idx_audit_user_id').on(t.userId),
  index('idx_audit_timestamp').on(t.timestamp),
])

// ------------------------------------------------------------
// IMPORT LOG ANAGRAFICHE SGE
// ------------------------------------------------------------

export const anagImportLog = pgTable('anag_import_log', {
  id:                   serial('id').primaryKey(),
  nomeFile:             varchar('nome_file', { length: 255 }),
  dataImportazione:     timestamp('data_importazione', { withTimezone: true }).notNull().defaultNow(),
  utenteImportazione:   uuid('utente_importazione').references(() => users.id, { onDelete: 'set null' }),
  numRecordFile:        integer('num_record_file').notNull().default(0),
  numRecordInseriti:    integer('num_record_inseriti').notNull().default(0),
  numRecordAggiornati:  integer('num_record_aggiornati').notNull().default(0),
  numRecordInvariati:   integer('num_record_invariati').notNull().default(0),
  numRecordNonPresenti: integer('num_record_non_presenti').notNull().default(0),
  numErrori:            integer('num_errori').notNull().default(0),
  esito:                varchar('esito', { length: 10 }).notNull().default('OK'),
  messaggioErrore:      text('messaggio_errore'),
  createdAt:            timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('idx_import_log_data').on(t.dataImportazione),
])

// ------------------------------------------------------------
// TEMPLATI CERTIFICATO (stampa unione — template-come-dato)
// strutturaJson: blocchi testo statico + segnaposto {{path}} + tag [[m|f]]
// + righe tabella emolumenti + regole matching voci teoriche (configurabili)
// ------------------------------------------------------------

export const templatiCertificato = pgTable('templati_certificato', {
  id:            uuid('id').primaryKey().defaultRandom(),
  nome:          varchar('nome', { length: 200 }).notNull(),
  /** Struttura completa del template (bollo, corpo, tabella, firma, matching) */
  strutturaJson: jsonb('struttura_json').notNull(),
  attivo:        boolean('attivo').notNull().default(true),
  createdAt:     timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:     timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

// ------------------------------------------------------------
// PROGRESSIVO CERTIFICATI per anno solare (assegnazione atomica)
// UPDATE ... SET ultimo = ultimo + 1 RETURNING ultimo  (dentro transazione)
// evita collisioni in concorrenza meglio di MAX(progressivo)+1
// ------------------------------------------------------------

export const certificatoProgressivi = pgTable('certificato_progressivi', {
  anno:   integer('anno').primaryKey(),
  ultimo: integer('ultimo').notNull().default(0),
})

// ------------------------------------------------------------
// CERTIFICATI giuridico-stipendiali generati
// protocollo: calcolato in app (AAAA/NNN) — Drizzle non supporta GENERATED
// datiJson: output parser cedolino (audit + rigenerazione DOCX senza ri-parsing)
// NB: per scelta privacy (opzione A) datiJson NON contiene iban né CF nucleo
//
// CIFRATURA A RIPOSO (PGS-04): `cf` e `datiJson` contengono PII retributiva
// (codice fiscale + lordo/netto/ritenute). Sono cifrati AES-256-GCM nel
// repository (PgCertificatiRepository) prima dell'insert e decifrati in lettura:
//  - cf: stringa "iv:tag:cipher" base64 (come familiari_cache) → serve col. larga
//  - datiJson: envelope jsonb { v:1, enc:"iv:tag:cipher" } (payload cifrato opaco)
// Le colonne di lista/ricerca (matricola, nominativo, protocollo, periodo)
// restano in chiaro: la lista NON legge cf/datiJson → nessun impatto prestazioni.
// Righe legacy (pre-cifratura) sono lette in modo trasparente (fallback al grezzo).
// ------------------------------------------------------------

export const certificati = pgTable('certificati', {
  id:             uuid('id').primaryKey().defaultRandom(),
  anno:           integer('anno').notNull(),
  progressivo:    integer('progressivo').notNull(),
  /** Derivato AAAA/NNN (zero-pad 3) — calcolato in app al momento dell'insert */
  protocollo:     varchar('protocollo', { length: 20 }).notNull(),
  matricola:      varchar('matricola', { length: 10 }),
  /** CF CIFRATO (AES-256-GCM iv:tag:cipher base64) → colonna larga come familiari_cache */
  cf:             varchar('cf', { length: 255 }),
  /** Periodo retribuzione del cedolino, es. "MAGGIO 2026" */
  periodo:        varchar('periodo', { length: 50 }),
  /** Nominativo per ricerca rapida, es. "ROSSI Mario" */
  nominativo:     varchar('nominativo', { length: 200 }),
  siglaOperatore: varchar('sigla_operatore', { length: 20 }).notNull(),
  dirigente:      varchar('dirigente', { length: 200 }),
  templateId:     uuid('template_id').references(() => templatiCertificato.id, { onDelete: 'set null' }),
  /** Output del parser CIFRATO — envelope { v:1, enc:"iv:tag:cipher" } (AES-256-GCM) */
  datiJson:       jsonb('dati_json').notNull(),
  createdBy:      uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt:      timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('idx_certificati_anno_progressivo').on(t.anno, t.progressivo),
  index('idx_certificati_anno').on(t.anno),
  index('idx_certificati_matricola').on(t.matricola),
  index('idx_certificati_created_by').on(t.createdBy),
])

// ------------------------------------------------------------
// TEMPLATI PDF REGION (riconoscimento layout cedolino via regioni)
// VERSIONATI E IMMUTABILI: ogni riga = una versione; modifiche →
// nuova riga (versione+1), auto-attivata, predecessore disattivato
// in transazione (mai UPDATE in-place sui campi geometrici).
// templateFamilyId: lineage stabile fra versioni, indipendente da
// nome/id (refinement Gate 2 — evita rottura lineage a rinomina).
// pageGeometryJson/partiJson: solo coordinate % — MAI bytes/binary PDF.
// certificatoTemplateId: FK fissata a CREAZIONE, lega permanentemente
// layout↔forma certificato (mai modificabile dopo — Gate 1, Q6).
// ------------------------------------------------------------

export const templatiPdfRegion = pgTable('templati_pdf_region', {
  id:               uuid('id').primaryKey().defaultRandom(),
  templateFamilyId: uuid('template_family_id').notNull().defaultRandom(),
  nome:             varchar('nome', { length: 200 }).notNull(),
  nota:             text('nota'),
  /** Contatore interno per unicità/ordinamento — mai esposto come label */
  versione:         integer('versione').notNull().default(1),
  /** Formato AA.MM.GG (mirror APP_VERSION) — puramente cosmetico/audit */
  versioneLabel:    varchar('versione_label', { length: 8 }).notNull(),
  attivo:           boolean('attivo').notNull().default(true),
  /** PageGeometry[]: pageIndex/widthPt/heightPt/rotation */
  pageGeometryJson: jsonb('page_geometry_json').notNull(),
  /** ParteTemplate[]: discriminated union ParteAnagrafica | ParteVoce */
  partiJson:        jsonb('parti_json').notNull(),
  certificatoTemplateId: uuid('certificato_template_id').notNull().references(() => templatiCertificato.id),
  createdBy:        uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt:        timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:        timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('idx_templati_pdf_region_family_versione').on(t.templateFamilyId, t.versione),
  // Audit Gate4 H2: vincolo strutturale "max 1 versione attiva per famiglia" —
  // indice unico parziale, garanzia DB-level indipendente dal lock applicativo
  // in createNewVersion(). Riflette migration 0007_pdf_region_one_active.sql
  // (creato CONCURRENTLY in produzione — drizzle non genera/applica DDL da qui,
  // serve solo a tenere lo schema introspect-coerente con il DB reale).
  uniqueIndex('idx_pdf_region_one_active_per_family').on(t.templateFamilyId).where(sql`attivo = true`),
  index('idx_templati_pdf_region_attivo').on(t.attivo),
  index('idx_templati_pdf_region_family').on(t.templateFamilyId),
  index('idx_templati_pdf_region_created_by').on(t.createdBy),
])

// ------------------------------------------------------------
// VOCI CONFIG (parametri manuali per voce — riferimento cedolino WD/WE)
// Separata da `voci`: l'import XML fa upsert su (codice, data_in) e
// cancellerebbe la config. Chiave logica `codice`. Migration 0008.
// ------------------------------------------------------------

export const vociConfig = pgTable('voci_config', {
  codice:       varchar('codice', { length: 10 }).primaryKey(),
  /** Override di csvDefaults.parti — NULL = default globale */
  parti:        integer('parti'),
  /** 'none' | 'standard' | 'contoterzi' — NULL = nessun pre-set */
  tipoScorporo: varchar('tipo_scorporo', { length: 12 }),
  /** Prefisso tag: 'TL' | 'WD' | 'WE' — NULL = nessuno */
  tagDefault:   varchar('tag_default', { length: 8 }),
  /** Se true e tag WE: figlio (FG) più giovane, sempre 1 riga CSV */
  autoFiglio:   boolean('auto_figlio').notNull().default(false),
  updatedAt:    timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

// ------------------------------------------------------------
// FAMILIARI CACHE (figli da CINECA CSA-WS — tag cedolino WE)
// rapporto_parentela 'FG' = figlio/a. Migration 0008.
// ------------------------------------------------------------

export const familiariCache = pgTable('familiari_cache', {
  id:                serial('id').primaryKey(),
  idAb:              integer('id_ab'),
  matricola:         varchar('matricola', { length: 10 }),
  /** cod_fisc CIFRATO (AES-256-GCM iv:tag:cipher base64) → serve colonna larga */
  codFisc:           varchar('cod_fisc', { length: 255 }).notNull(),
  cognome:           varchar('cognome', { length: 100 }),
  nome:              varchar('nome', { length: 100 }),
  sesso:             varchar('sesso', { length: 1 }),
  rapportoParentela: varchar('rapporto_parentela', { length: 4 }).notNull(),
  dataNasc:          date('data_nasc'),
  aggiornatoAt:      timestamp('aggiornato_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('idx_familiari_cache_persona_cf').on(t.matricola, t.codFisc),
  index('idx_familiari_cache_matricola').on(t.matricola),
  index('idx_familiari_cache_id_ab').on(t.idAb),
])

// ------------------------------------------------------------
// TIPI INFERITI (usati nelle repository)
// ------------------------------------------------------------

export type User              = typeof users.$inferSelect
export type NewUser           = typeof users.$inferInsert
export type RefreshToken      = typeof refreshTokens.$inferSelect
export type JwtBlocklistEntry = typeof jwtBlocklist.$inferSelect
export type EmolumentiLavorazione    = typeof emolumentiLavorazioni.$inferSelect
export type NewEmolumentiLavorazione = typeof emolumentiLavorazioni.$inferInsert
export type Anagrafica        = typeof anagrafiche.$inferSelect
export type NewAnagrafica     = typeof anagrafiche.$inferInsert
export type AnagImportLog     = typeof anagImportLog.$inferSelect
export type NewAnagImportLog  = typeof anagImportLog.$inferInsert
export type Voce              = typeof voci.$inferSelect
export type Capitolo          = typeof capitoli.$inferSelect
export type CapitoloAnag      = typeof capitoliAnag.$inferSelect
export type VoceConfig        = typeof vociConfig.$inferSelect
export type NewVoceConfig     = typeof vociConfig.$inferInsert
export type FamiliareCache    = typeof familiariCache.$inferSelect
export type NewFamiliareCache = typeof familiariCache.$inferInsert
export type NewCapitoloAnag   = typeof capitoliAnag.$inferInsert
export type Bozza             = typeof bozze.$inferSelect
export type NewBozza          = typeof bozze.$inferInsert
export type AuditEntry        = typeof auditLog.$inferSelect
export type TemplateCertificato    = typeof templatiCertificato.$inferSelect
export type NewTemplateCertificato = typeof templatiCertificato.$inferInsert
export type Certificato            = typeof certificati.$inferSelect
export type NewCertificato         = typeof certificati.$inferInsert
export type PdfRegionTemplate      = typeof templatiPdfRegion.$inferSelect
export type NewPdfRegionTemplate   = typeof templatiPdfRegion.$inferInsert

// ------------------------------------------------------------
// PAESI E AREA DEL CONTO (migrazione 0019)
// Una riga per paese e per periodo; una sola in vigore (valido_al NULL).
// Nessun dato personale: solo codici paese.
// ------------------------------------------------------------
export const paesiConto = pgTable('paesi_conto', {
  id:        bigserial('id', { mode: 'number' }).primaryKey(),
  codice:    char('codice', { length: 2 }).notNull(),
  area:      varchar('area', { length: 10 }).notNull(),     // 'SEPA' | 'EXTRA_UE'
  validoDal: date('valido_dal').notNull(),
  validoAl:  date('valido_al'),
  fonte:     varchar('fonte', { length: 80 }).notNull(),
  nota:      varchar('nota', { length: 300 }),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('paesi_conto_in_vigore').on(t.codice).where(sql`valido_al IS NULL`),
  index('paesi_conto_codice').on(t.codice, t.validoDal),
])

// ------------------------------------------------------------
// EMOLUMENTI — TIPI CONTO (migrazione 0020)
// Elaborazioni mensili dalle testate CSA: chi e' pagato su conto IT, SEPA,
// EXTRA_UE. Nessun IBAN: della testata restano matricola, progressivi e
// due lettere di nazione.
// ------------------------------------------------------------
export const tipiContoElab = pgTable('emolumenti_tipiconto_elab', {
  id:                uuid('id').primaryKey().defaultRandom(),
  anno:              smallint('anno').notNull(),
  mese:              smallint('mese').notNull(),
  ruolo:             varchar('ruolo', { length: 4 }).notNull(),
  comparto:          varchar('comparto', { length: 2 }).notNull(),
  progrLiquidazione: varchar('progr_liquidazione', { length: 3 }),
  stato:             varchar('stato', { length: 12 }).notNull(),   // 'anteprima' | 'confermata'
  testateLette:      integer('testate_lette').notNull(),
  testateLiquid:     integer('testate_liquid').notNull(),
  elencoPaesi:       varchar('elenco_paesi', { length: 40 }).notNull(),
  recuperataIl:      timestamp('recuperata_il', { withTimezone: true }).notNull(),
  createdBy:         uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  updatedBy:         uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt:         timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:         timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  archiviataIl:      timestamp('archiviata_il', { withTimezone: true }),
}, (t) => [
  uniqueIndex('emolumenti_tipiconto_una_confermata').on(t.anno, t.mese, t.ruolo, t.comparto)
    .where(sql`stato = 'confermata' AND archiviata_il IS NULL`),
  index('emolumenti_tipiconto_periodo').on(t.anno, t.mese),
])

export const tipiContoRighe = pgTable('emolumenti_tipiconto_righe', {
  elabId:      uuid('elab_id').notNull().references(() => tipiContoElab.id, { onDelete: 'cascade' }),
  matricola:   varchar('matricola', { length: 6 }).notNull(),
  nazIban:     char('naz_iban', { length: 2 }),
  tipoConto:   varchar('tipo_conto', { length: 12 }).notNull(),  // 'IT' | 'SEPA' | 'EXTRA_UE' | 'DA_CHIARIRE'
  motivo:      varchar('motivo', { length: 40 }),
  progressivi: varchar('progressivi', { length: 40 }).notNull(),
  fonte:       varchar('fonte', { length: 10 }).notNull().default('CSA'),  // 'CSA' | 'manuale'
  nota:        varchar('nota', { length: 300 }),
}, (t) => [
  primaryKey({ columns: [t.elabId, t.matricola] }),
])

// ------------------------------------------------------------
// VERSAMENTI ENTI (migrazione 0021)
// Rubrica degli enti della stampa versamenti CSA e modelli mail.
// Nessun dato personale: le righe del CSV si elaborano nel browser.
// ------------------------------------------------------------
export const versamentiModelli = pgTable('versamenti_modelli', {
  id:          uuid('id').primaryKey().defaultRandom(),
  nome:        varchar('nome', { length: 80 }).notNull(),
  oggetto:     varchar('oggetto', { length: 200 }).notNull(),
  testo:       text('testo').notNull(),
  /** Configurazione degli allegati (lib/versamenti.ts → AllegatiConfig). */
  allegati:    jsonb('allegati').notNull(),
  predefinito: boolean('predefinito').notNull().default(false),
  createdBy:   uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  updatedBy:   uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:   timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('versamenti_modelli_un_predefinito').on(t.predefinito).where(sql`predefinito`),
])

export const versamentiEnti = pgTable('versamenti_enti', {
  codice:      varchar('codice', { length: 20 }).primaryKey(),
  descrizione: varchar('descrizione', { length: 200 }).notNull(),
  email:       text('email').array().notNull().default(sql`'{}'::text[]`),
  abilitato:   boolean('abilitato').notNull().default(true),
  modelloId:   uuid('modello_id').references(() => versamentiModelli.id, { onDelete: 'set null' }),
  ultimoFile:  varchar('ultimo_file', { length: 200 }),
  ultimoVisto: date('ultimo_visto'),
  createdBy:   uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  updatedBy:   uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:   timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

// ------------------------------------------------------------
// MODULO CRAL (migrazione 0022)
// Soci, sedi, eventi, magazzino biglietti, quote associative.
// Nessun codice fiscale: cognome, nome, data di nascita.
// I dettagli degli eventi e delle scelte sono JSONB validati in lib/cral.ts.
// ------------------------------------------------------------
export const cralSedi = pgTable('cral_sedi', {
  id:        varchar('id', { length: 12 }).primaryKey(),
  nome:      varchar('nome', { length: 120 }).notNull(),
  attiva:    boolean('attiva').notNull().default(true),
  ordine:    integer('ordine').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const cralParametri = pgTable('cral_parametri', {
  id:              smallint('id').primaryKey().default(1),
  tesseraFormato:  varchar('tessera_formato', { length: 4 }).notNull().default('NUM'),
  tesseraPrefisso: varchar('tessera_prefisso', { length: 10 }).notNull().default('CRAL-'),
  tesseraCifre:    smallint('tessera_cifre').notNull().default(4),
  tesseraProssimo: integer('tessera_prossimo').notNull().default(1),
  riammissione:    varchar('riammissione', { length: 8 }).notNull().default('NUOVO'),
  suffissoSep:     varchar('suffisso_sep', { length: 1 }).notNull().default('/'),
  suffissoCifre:   smallint('suffisso_cifre').notNull().default(2),
  // 0026: il formato vale anche per le tessere scritte a mano e importate
  tesseraVincolante: boolean('tessera_vincolante').notNull().default(false),
  extProssimo:     integer('ext_prossimo').notNull().default(1),
  famProssimo:     integer('fam_prossimo').notNull().default(1),
  // 0025
  prefissoTel:     varchar('prefisso_tel', { length: 4 }).notNull().default('39'),
  exportModelli:   jsonb('export_modelli').notNull().default(sql`'[]'::jsonb`),
  updatedBy:       uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt:       timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const cralTipi = pgTable('cral_tipi', {
  id:         varchar('id', { length: 10 }).primaryKey(),
  nome:       varchar('nome', { length: 60 }).notNull(),
  colore:     char('colore', { length: 7 }).notNull().default('#6366F1'),
  aPagamento: boolean('a_pagamento').notNull().default(false),
  modo:       varchar('modo', { length: 10 }),
  attivo:     boolean('attivo').notNull().default(true),
  ordine:     integer('ordine').notNull().default(0),
})

export const cralTipologieProdotto = pgTable('cral_tipologie_prodotto', {
  id:     varchar('id', { length: 10 }).primaryKey(),
  nome:   varchar('nome', { length: 80 }).notNull(),
  attiva: boolean('attiva').notNull().default(true),
  ordine: integer('ordine').notNull().default(0),
})

/** 0031: tipi di confezione dei prodotti a ordine (Sacco, Pacco, Latta…). */
export const cralConfezioni = pgTable('cral_confezioni', {
  id:     varchar('id', { length: 10 }).primaryKey(),
  nome:   varchar('nome', { length: 60 }).notNull(),
  attiva: boolean('attiva').notNull().default(true),
  ordine: integer('ordine').notNull().default(0),
})

// 0032: unita' di misura (Parametri). fattore = quanto vale rispetto all'unita' base della grandezza (kg, l, m)
export const cralUnita = pgTable('cral_unita', {
  id:             varchar('id', { length: 8 }).primaryKey(),
  nome:           varchar('nome', { length: 40 }).notNull(),
  simbolo:        varchar('simbolo', { length: 12 }).notNull(),
  grandezza:      varchar('grandezza', { length: 10 }).notNull(),
  fattore:        numeric('fattore', { precision: 16, scale: 6 }).notNull().default('1'),
  decimali:       smallint('decimali').notNull().default(0),
  confezionabile: boolean('confezionabile').notNull().default(true),
  sistema:        boolean('sistema').notNull().default(false),
  attiva:         boolean('attiva').notNull().default(true),
  ordine:         integer('ordine').notNull().default(0),
})

export const cralSoci = pgTable('cral_soci', {
  id:           varchar('id', { length: 12 }).primaryKey(),
  tipo:         varchar('tipo', { length: 3 }).notNull(),
  matricola:    varchar('matricola', { length: 10 }),
  cognome:      varchar('cognome', { length: 100 }).notNull(),
  nome:         varchar('nome', { length: 100 }).notNull().default(''),
  nascita:      date('nascita'),
  email:        varchar('email', { length: 254 }),
  sedeId:       varchar('sede_id', { length: 12 }).references(() => cralSedi.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  tessera:      varchar('tessera', { length: 30 }),
  riammissioni: smallint('riammissioni').notNull().default(0),
  stato:        varchar('stato', { length: 12 }).notNull().default('DA_VALIDARE'),
  iscrittoIl:   date('iscritto_il').notNull().default(sql`CURRENT_DATE`),
  cessatoIl:    date('cessato_il'),
  provenienza:  varchar('provenienza', { length: 200 }),
  atipico:      boolean('atipico').notNull().default(false),
  note:         varchar('note', { length: 1000 }).notNull().default(''),
  creatoDa:     uuid('creato_da').references(() => users.id, { onDelete: 'set null' }),
  creatoIl:     timestamp('creato_il', { withTimezone: true }).notNull().defaultNow(),
  validatoDa:   uuid('validato_da').references(() => users.id, { onDelete: 'set null' }),
  validatoIl:   timestamp('validato_il', { withTimezone: true }),
  modificatoDa: uuid('modificato_da').references(() => users.id, { onDelete: 'set null' }),
  modificatoIl: timestamp('modificato_il', { withTimezone: true }),
  // 0023: eliminato (stato di prima, anni esenti dalla quota), ex matricola di chi e' passato a socio esterno
  eliminatoIl:  date('eliminato_il'),
  eliminatoDa:  uuid('eliminato_da').references(() => users.id, { onDelete: 'set null' }),
  statoPrima:   varchar('stato_prima', { length: 12 }),
  anniEsenti:   smallint('anni_esenti').array().notNull().default(sql`'{}'`),
  exMatricola:  varchar('ex_matricola', { length: 10 }),
  // 0025: telefono (E.164), consensi, WhatsApp, esigenze alimentari
  telefono:           varchar('telefono', { length: 16 }),
  waId:               varchar('wa_id', { length: 15 }),
  telConsenso:        varchar('tel_consenso', { length: 8 }).notNull().default('NO'),
  telConsensoIl:      date('tel_consenso_il'),
  telConsensoOrigine: varchar('tel_consenso_origine', { length: 8 }),
  telRevocatoIl:      date('tel_revocato_il'),
  whatsapp:           varchar('whatsapp', { length: 2 }).notNull().default('NV'),
  waVerificatoIl:     date('wa_verificato_il'),
  waFonte:            varchar('wa_fonte', { length: 4 }),
  alimConsenso:       boolean('alim_consenso').notNull().default(false),
  alimConsensoIl:     date('alim_consenso_il'),
  esigenze:           varchar('esigenze', { length: 12 }).array().notNull().default(sql`'{}'`),
  allergie:           varchar('allergie', { length: 300 }).notNull().default(''),
})

export const cralFamiliariLegami = pgTable('cral_familiari_legami', {
  familiareId: varchar('familiare_id', { length: 12 }).notNull().references(() => cralSoci.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  socioId:     varchar('socio_id', { length: 12 }).notNull().references(() => cralSoci.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  relazione:   varchar('relazione', { length: 8 }).notNull(),
}, (t) => [primaryKey({ columns: [t.familiareId, t.socioId] })])

export const cralSociTessere = pgTable('cral_soci_tessere', {
  id:      serial('id').primaryKey(),
  socioId: varchar('socio_id', { length: 12 }).notNull().references(() => cralSoci.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  tessera: varchar('tessera', { length: 30 }).notNull(),
  dal:     date('dal'),
  al:      date('al').notNull(),
})

// 0030: stati degli eventi; la regola (fra sei fisse) decide cosa si puo' fare
export const cralStatiEvento = pgTable('cral_stati_evento', {
  id:     varchar('id', { length: 10 }).primaryKey(),
  nome:   varchar('nome', { length: 60 }).notNull(),
  colore: char('colore', { length: 7 }).notNull().default('#64748B'),
  regola: varchar('regola', { length: 16 }).notNull(),
  attivo: boolean('attivo').notNull().default(true),
  ordine: integer('ordine').notNull().default(0),
})

export const cralIniziative = pgTable('cral_iniziative', {
  id:           uuid('id').primaryKey().defaultRandom(),
  tipoId:       varchar('tipo_id', { length: 10 }).notNull().references(() => cralTipi.id, { onUpdate: 'cascade' }),
  titolo:       varchar('titolo', { length: 160 }).notNull(),
  anno:         smallint('anno').notNull(),
  data:         date('data').notNull(),
  scadenza:     date('scadenza'),
  stato:        varchar('stato', { length: 10 }).notNull().default('BOZZA').references(() => cralStatiEvento.id, { onUpdate: 'cascade' }),
  modalita:     varchar('modalita', { length: 10 }).notNull(),
  partecipanti: varchar('partecipanti', { length: 7 }).notNull().default('GRUPPI'),
  gruppi:       text('gruppi').array().notNull().default(sql`'{}'::text[]`),
  sedi:         text('sedi').array().notNull().default(sql`'{}'::text[]`),
  predefinita:  varchar('predefinita', { length: 20 }),
  fornitore:    varchar('fornitore', { length: 160 }).notNull().default(''),
  pagamento:    varchar('pagamento', { length: 300 }).notNull().default(''),
  note:         varchar('note', { length: 1000 }).notNull().default(''),
  quotaCent:    integer('quota_cent').notNull().default(0),
  config:       jsonb('config').notNull().default(sql`'{}'::jsonb`),
  archiviata:   boolean('archiviata').notNull().default(false),
  archiviataDa: uuid('archiviata_da').references(() => users.id, { onDelete: 'set null' }),
  archiviataIl: timestamp('archiviata_il', { withTimezone: true }),
  createdBy:    uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  updatedBy:    uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt:    timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:    timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  // 0030: evento da cui e' stato copiato
  copiatoDa:    uuid('copiato_da').references((): AnyPgColumn => cralIniziative.id, { onDelete: 'set null' }),
})

export const cralIniziativePartecipanti = pgTable('cral_iniziative_partecipanti', {
  iniziativaId: uuid('iniziativa_id').notNull().references(() => cralIniziative.id, { onDelete: 'cascade' }),
  socioId:      varchar('socio_id', { length: 12 }).notNull().references(() => cralSoci.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
}, (t) => [primaryKey({ columns: [t.iniziativaId, t.socioId] })])

export const cralScelte = pgTable('cral_scelte', {
  iniziativaId: uuid('iniziativa_id').notNull().references(() => cralIniziative.id, { onDelete: 'cascade' }),
  socioId:      varchar('socio_id', { length: 12 }).notNull().references(() => cralSoci.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  dati:         jsonb('dati').notNull().default(sql`'{}'::jsonb`),
  fonte:        varchar('fonte', { length: 12 }).notNull().default('manuale'),
  updatedBy:    uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt:    timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.iniziativaId, t.socioId] })])

export const cralCarichi = pgTable('cral_carichi', {
  id:           uuid('id').primaryKey().defaultRandom(),
  iniziativaId: uuid('iniziativa_id').notNull().references(() => cralIniziative.id, { onDelete: 'cascade' }),
  articolo:     varchar('articolo', { length: 20 }).notNull(),
  quantita:     integer('quantita').notNull(),
  data:         date('data').notNull(),
  note:         varchar('note', { length: 300 }).notNull().default(''),
  createdBy:    uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt:    timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const cralRichieste = pgTable('cral_richieste', {
  id:            uuid('id').primaryKey().defaultRandom(),
  iniziativaId:  uuid('iniziativa_id').notNull().references(() => cralIniziative.id, { onDelete: 'cascade' }),
  socioId:       varchar('socio_id', { length: 12 }).notNull().references(() => cralSoci.id, { onUpdate: 'cascade' }),
  articolo:      varchar('articolo', { length: 20 }).notNull(),
  quantita:      integer('quantita').notNull(),
  dataRichiesta: date('data_richiesta').notNull(),
  stato:         varchar('stato', { length: 10 }).notNull().default('ATTESA'),
  dataConsegna:  date('data_consegna'),
  modo:          varchar('modo', { length: 5 }).notNull().default('MANO'),
  pagato:        boolean('pagato').notNull().default(false),
  sconto:        jsonb('sconto'),
  // 0032: centesimi versati (null = mai scritto: vale «pagato») e restituiti
  versato:       integer('versato'),
  reso:          integer('reso'),
  note:          varchar('note', { length: 300 }).notNull().default(''),
  createdBy:     uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  updatedBy:     uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt:     timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:     timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const cralQuoteAnno = pgTable('cral_quote_anno', {
  anno:        smallint('anno').primaryKey(),
  importoCent: integer('importo_cent').notNull(),
  updatedBy:   uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt:   timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const cralQuote = pgTable('cral_quote', {
  anno:      smallint('anno').notNull().references(() => cralQuoteAnno.anno, { onDelete: 'cascade' }),
  socioId:   varchar('socio_id', { length: 12 }).notNull().references(() => cralSoci.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  modo:      varchar('modo', { length: 10 }).notNull(),
  mesi:      boolean('mesi').array().notNull(),
  pagataIl:  date('pagata_il'),
  // 0024: centesimi versati per ogni mese e in unica soluzione
  importi:      integer('importi').array().notNull().default(sql`ARRAY[0,0,0,0,0,0,0,0,0,0,0,0]`),
  versatoUnica: integer('versato_unica'),
  note:      varchar('note', { length: 300 }).notNull().default(''),
  // 0028: DOVUTA | ESENTE | NON_DOVUTA, col motivo (vuoto quando e' dovuta)
  stato:     varchar('stato', { length: 10 }).notNull().default('DOVUTA'),
  motivo:    varchar('motivo', { length: 200 }).notNull().default(''),
  // 0032: centesimi restituiti a chi ha versato in piu'
  reso:      integer('reso'),
  updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.anno, t.socioId] })])

// ------------------------------------------------------------
// MODULO CRAL — lotti di variazioni da validare (migrazione 0023)
// ------------------------------------------------------------
export const cralLotti = pgTable('cral_lotti', {
  id:        uuid('id').primaryKey().defaultRandom(),
  origine:   varchar('origine', { length: 8 }).notNull(),
  file:      varchar('file', { length: 200 }).notNull().default(''),
  ambiente:  varchar('ambiente', { length: 80 }).notNull().default(''),
  esportato: timestamp('esportato', { withTimezone: true }),
  sezioni:   text('sezioni').array().notNull().default(sql`'{}'`),
  stato:     varchar('stato', { length: 10 }).notNull().default('APERTO'),
  riepilogo: jsonb('riepilogo').notNull().default(sql`'{}'::jsonb`),
  creatoDa:  uuid('creato_da').references(() => users.id, { onDelete: 'set null' }),
  creatoIl:  timestamp('creato_il', { withTimezone: true }).notNull().defaultNow(),
  chiusoDa:  uuid('chiuso_da').references(() => users.id, { onDelete: 'set null' }),
  chiusoIl:  timestamp('chiuso_il', { withTimezone: true }),
})

export const cralLottiVariazioni = pgTable('cral_lotti_variazioni', {
  id:        serial('id').primaryKey(),
  lottoId:   uuid('lotto_id').notNull().references(() => cralLotti.id, { onDelete: 'cascade' }),
  ordine:    integer('ordine').notNull(),
  sezione:   varchar('sezione', { length: 10 }).notNull(),
  entita:    varchar('entita', { length: 10 }).notNull(),
  chiave:    varchar('chiave', { length: 80 }).notNull(),
  tipo:      varchar('tipo', { length: 10 }).notNull(),
  delicata:  boolean('delicata').notNull().default(false),
  esito:     varchar('esito', { length: 10 }).notNull().default('ATTESA'),
  accettati: text('accettati').array().notNull().default(sql`'{}'`),
  dati:      jsonb('dati').notNull(),
  nota:      varchar('nota', { length: 300 }).notNull().default(''),
})
