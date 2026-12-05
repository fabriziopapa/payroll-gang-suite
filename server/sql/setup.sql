-- ============================================================
-- PAYROLL GANG SUITE — Setup Database PostgreSQL (CONSOLIDATO)
--
-- UNICO file per installazione su VPS vuota: crea ruolo, database,
-- tutte le 17 tabelle, indici, privilegi e dati seed.
-- Sostituisce e consolida: vecchio setup.sql, tables_only.sql,
-- migrate_anagrafiche_v2.sql, add_capitoli_anag.sql,
-- encrypt_certificati.sql e le migrazioni 0001–0010
-- (server/src/db/migrations/ — conservate solo come storico).
--
-- Fonte di verità dello schema: server/src/db/schema.ts
-- Allineato a: v26.07.19
--
-- ESECUZIONE (come superuser postgres, passando la password
-- dell'utente applicativo come variabile psql):
--
--   psql -U postgres \
--        -v app_password='PASSWORD_SICURA_QUI' \
--        -f setup.sql
--
-- Idempotente: ri-eseguibile senza danni (IF NOT EXISTS ovunque).
-- ============================================================

-- ------------------------------------------------------------
-- Utente applicazione (least privilege) — creato solo se assente
-- ------------------------------------------------------------
SELECT format('CREATE ROLE payroll_user WITH LOGIN PASSWORD %L', :'app_password')
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'payroll_user')
\gexec

-- ------------------------------------------------------------
-- Database — creato solo se assente
-- ------------------------------------------------------------
SELECT 'CREATE DATABASE payroll_gang OWNER payroll_user ENCODING ''UTF8'' TEMPLATE template0'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'payroll_gang')
\gexec

\c payroll_gang

-- Estensione UUID (gen_random_uuid)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- TABELLE (ordine rispetta le FK)
-- ============================================================

-- ------------------------------------------------------------
-- UTENTI — auth passwordless TOTP + JWT ES256
-- Include: activation token 24h (migr. 0001), lockout TOTP (migr. 0004)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id                    UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  username              VARCHAR(100) NOT NULL UNIQUE,
  -- TOTP secret cifrato AES-256-GCM (cryptoService)
  totp_secret           TEXT         NOT NULL,
  -- Ultimo token TOTP usato — previene replay attack
  last_otp_token        VARCHAR(8),
  is_admin              BOOLEAN      NOT NULL DEFAULT FALSE,
  is_active             BOOLEAN      NOT NULL DEFAULT FALSE,
  totp_verified         BOOLEAN      NOT NULL DEFAULT FALSE,
  -- Activation token con scadenza 24h (SHA-256 hex, mai in chiaro)
  activation_token_hash VARCHAR(64),
  activation_expires_at TIMESTAMPTZ,
  -- SEC-M01: lockout dopo 5 OTP errati consecutivi (15 min)
  failed_otp_count      INTEGER      NOT NULL DEFAULT 0,
  locked_until          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  last_login_at         TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_users_activation_token
  ON users (activation_token_hash)
  WHERE activation_token_hash IS NOT NULL;

-- ------------------------------------------------------------
-- JWT BLOCKLIST (SEC-C02 — revoca access token al logout)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS jwt_blocklist (
  jti        VARCHAR(36)  PRIMARY KEY,
  expires_at TIMESTAMPTZ  NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_jwt_blocklist_expires_at ON jwt_blocklist (expires_at);

-- ------------------------------------------------------------
-- REFRESH TOKENS (rotanti, hash Argon2id, selector O(1))
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id             SERIAL      PRIMARY KEY,
  user_id        UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Hash Argon2 del token — il token grezzo non viene mai salvato
  token_hash     TEXT        NOT NULL,
  -- Primi 8 byte del raw token in hex (16 char) — lookup O(1), non segreto
  token_selector VARCHAR(16) NOT NULL,
  -- Fingerprint SHA256(userAgent) — rileva token theft
  fingerprint    VARCHAR(64) NOT NULL,
  expires_at     TIMESTAMPTZ NOT NULL,
  revoked_at     TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX        IF NOT EXISTS idx_refresh_tokens_user_id      ON refresh_tokens (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_refresh_tokens_selector     ON refresh_tokens (token_selector);
CREATE INDEX        IF NOT EXISTS idx_refresh_tokens_user_expires ON refresh_tokens (user_id, expires_at);

-- ------------------------------------------------------------
-- ANAGRAFICHE v2 + campi SGE (xlsx ru_tab_def)
-- Una riga per periodo ruolo: chiave (matricola, decor_inq)
-- fin_rap NULL = rapporto ancora attivo
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS anagrafiche (
  id                 SERIAL       PRIMARY KEY,
  matricola          VARCHAR(10)  NOT NULL,
  cogn_nome          VARCHAR(100) NOT NULL,
  ruolo              VARCHAR(10)  NOT NULL,
  druolo             VARCHAR(100),
  -- Inizio periodo ruolo/inquadramento (DECOR_INQ v2 o DT_INIZIO SGE)
  decor_inq          DATE         NOT NULL,
  -- Fine rapporto — NULL = ancora attivo
  fin_rap            DATE,
  -- Data del file da cui è stata importata la riga
  data_aggiornamento DATE         NOT NULL,
  -- Campi SGE (nullable per retrocompatibilità con import XML)
  id_ab              INTEGER,
  cognome            VARCHAR(100),
  nome               VARCHAR(100),
  dt_nascita         DATE,
  genere             VARCHAR(1),
  -- F-1: CF CIFRATO a riposo (AES-256-GCM "iv:tag:cipher" base64) → 255
  cod_fis            VARCHAR(255),
  -- SHA-256 sui campi funzionali — confronto O(1) import differenziale
  hash_record        VARCHAR(64),
  -- Paese dell'IBAN su cui CSA paga, ISO 3166-1 alpha-2 (migrazione 0016).
  -- L'area del conto non si salva: si calcola da qui (la colonna
  -- area_conto e' stata tolta con la 0018). La regola di classificazione
  -- sta in server/src/lib/areaConto.ts, non qui: una colonna generata
  -- pretenderebbe l'elenco dei prefissi dentro SQL, che e' il problema da
  -- cui si esce. PRIVACY: due lettere, mai un IBAN e mai un BIC.
  naz_iban           CHAR(2),
  created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  -- Il ruolo e' nella chiave: due rapporti veri possono iniziare lo stesso
  -- giorno con ruoli diversi (migrazione 0017).
  CONSTRAINT anagrafiche_matricola_decor_inq_ruolo_key UNIQUE (matricola, decor_inq, ruolo)
);
CREATE INDEX IF NOT EXISTS idx_anag_matricola    ON anagrafiche (matricola);
CREATE INDEX IF NOT EXISTS idx_anag_storico      ON anagrafiche (matricola, decor_inq, fin_rap);
CREATE INDEX IF NOT EXISTS idx_anagrafiche_ruolo ON anagrafiche (ruolo);
CREATE INDEX IF NOT EXISTS idx_anag_hash         ON anagrafiche (hash_record);
-- F-1: sui DB pre-esistenti allarga cod_fis per ospitare il CF cifrato.
-- Idempotente: l'aumento di lunghezza VARCHAR è metadata-only (nessuna
-- riscrittura tabella). DEVE essere applicata PRIMA del deploy del codice che
-- cifra in scrittura, altrimenti l'import fallisce (valore > 16 char).
ALTER TABLE anagrafiche ALTER COLUMN cod_fis TYPE VARCHAR(255);
-- Migrazioni 0011 + 0018 sui DB pre-esistenti: area_conto e' stata aggiunta
-- (0011) e poi tolta (0018). Qui resta solo l'esito. No-op su DB nuovi.
ALTER TABLE anagrafiche DROP COLUMN IF EXISTS area_conto;
-- Migrazione 0016: idem.
ALTER TABLE anagrafiche ADD COLUMN IF NOT EXISTS naz_iban CHAR(2);
-- Migrazione 0017 sui DB pre-esistenti: la chiave comprende il ruolo.
-- Prima il vincolo nuovo, poi via il vecchio. No-op su DB nuovi.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conname = 'anagrafiche_matricola_decor_inq_ruolo_key'
                   AND conrelid = 'anagrafiche'::regclass) THEN
    ALTER TABLE anagrafiche ADD CONSTRAINT anagrafiche_matricola_decor_inq_ruolo_key
      UNIQUE (matricola, decor_inq, ruolo);
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint
             WHERE conname = 'anagrafiche_matricola_decor_inq_key'
               AND conrelid = 'anagrafiche'::regclass) THEN
    ALTER TABLE anagrafiche DROP CONSTRAINT anagrafiche_matricola_decor_inq_key;
  END IF;
END $$;
DROP INDEX IF EXISTS anagrafiche_matricola_decor_inq_key;

-- ------------------------------------------------------------
-- EMOLUMENTI — TIPI CONTO (migrazione 0020)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS emolumenti_tipiconto_elab (
  id                  UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  anno                SMALLINT     NOT NULL CHECK (anno BETWEEN 1990 AND 2100),
  mese                SMALLINT     NOT NULL CHECK (mese BETWEEN 1 AND 12),
  ruolo               VARCHAR(4)   NOT NULL,
  comparto            VARCHAR(2)   NOT NULL,
  progr_liquidazione  VARCHAR(3),
  stato               VARCHAR(12)  NOT NULL CHECK (stato IN ('anteprima', 'confermata')),
  testate_lette       INTEGER      NOT NULL,
  testate_liquid      INTEGER      NOT NULL,
  elenco_paesi        VARCHAR(40)  NOT NULL,
  recuperata_il       TIMESTAMPTZ  NOT NULL,
  created_by          UUID         REFERENCES users(id) ON DELETE SET NULL,
  updated_by          UUID         REFERENCES users(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
  archiviata_il       TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS emolumenti_tipiconto_una_confermata
  ON emolumenti_tipiconto_elab (anno, mese, ruolo, comparto)
  WHERE stato = 'confermata' AND archiviata_il IS NULL;
CREATE INDEX IF NOT EXISTS emolumenti_tipiconto_periodo
  ON emolumenti_tipiconto_elab (anno DESC, mese DESC);

CREATE TABLE IF NOT EXISTS emolumenti_tipiconto_righe (
  elab_id      UUID         NOT NULL REFERENCES emolumenti_tipiconto_elab(id) ON DELETE CASCADE,
  matricola    VARCHAR(6)   NOT NULL,
  naz_iban     CHAR(2),
  tipo_conto   VARCHAR(12)  NOT NULL CHECK (tipo_conto IN ('IT', 'SEPA', 'EXTRA_UE', 'DA_CHIARIRE')),
  motivo       VARCHAR(40),
  progressivi  VARCHAR(40)  NOT NULL,
  fonte        VARCHAR(10)  NOT NULL DEFAULT 'CSA' CHECK (fonte IN ('CSA', 'manuale')),
  nota         VARCHAR(300),
  PRIMARY KEY (elab_id, matricola)
);

-- ------------------------------------------------------------
-- VERSAMENTI ENTI — rubrica e modelli mail (migrazione 0021)
-- Nessun dato personale: le righe della stampa versamenti si elaborano
-- nel browser e non arrivano al database.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS versamenti_modelli (
  id           UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  nome         VARCHAR(80)   NOT NULL,
  oggetto      VARCHAR(200)  NOT NULL,
  testo        TEXT          NOT NULL CHECK (char_length(testo) BETWEEN 1 AND 8000),
  allegati     JSONB         NOT NULL,
  predefinito  BOOLEAN       NOT NULL DEFAULT FALSE,
  created_by   UUID          REFERENCES users(id) ON DELETE SET NULL,
  updated_by   UUID          REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- UN solo predefinito: lo garantisce il database, non il codice.
CREATE UNIQUE INDEX IF NOT EXISTS versamenti_modelli_un_predefinito
  ON versamenti_modelli (predefinito) WHERE predefinito;
CREATE UNIQUE INDEX IF NOT EXISTS versamenti_modelli_nome
  ON versamenti_modelli (lower(nome));

CREATE TABLE IF NOT EXISTS versamenti_enti (
  codice        VARCHAR(20)   PRIMARY KEY CHECK (codice ~ '^[A-Za-z0-9._-]{1,20}$'),
  descrizione   VARCHAR(200)  NOT NULL,
  email         TEXT[]        NOT NULL DEFAULT '{}' CHECK (cardinality(email) <= 20),
  abilitato     BOOLEAN       NOT NULL DEFAULT TRUE,
  modello_id    UUID          REFERENCES versamenti_modelli(id) ON DELETE SET NULL,
  ultimo_file   VARCHAR(200),
  ultimo_visto  DATE,
  created_by    UUID          REFERENCES users(id) ON DELETE SET NULL,
  updated_by    UUID          REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

COMMENT ON TABLE versamenti_enti IS
  'Rubrica del modulo Versamenti enti: enti della stampa versamenti CSA con email (elenco), abilitazione e modello mail. Nessun dato personale: le righe del CSV si elaborano nel browser e non si salvano.';
COMMENT ON TABLE versamenti_modelli IS
  'Modelli di messaggio del modulo Versamenti enti: oggetto e testo con segnaposto, configurazione degli allegati in JSON. Uno solo predefinito.';

-- Modelli iniziali: solo su tabella vuota, cosi' rilanciarla non duplica
-- e non resuscita un modello eliminato nel frattempo.
INSERT INTO versamenti_modelli (nome, oggetto, testo, allegati, predefinito)
SELECT v.nome, v.oggetto, v.testo, v.allegati::jsonb, v.predefinito
FROM (VALUES
  ('Standard con periodo',
   'Dettagli versamento trattenute mensili -  {DESCRIZIONE_ENTE}',
   E'Spett.le {DESCRIZIONE_ENTE},\n\nin allegato i tabulati di dettaglio del versamento delle trattenute effettuate dalle retribuzioni dei nostri dipendenti {PERIODO} a cura dello scrivente ufficio.\n\n\nCordiali saluti,\n\n\n\n\nUniversità degli Studi di Napoli Parthenope \n Ufficio Stipendi ed Emolumenti al Personale Esterno \n Via Amm. F. Acton, 38 - 80133 Napoli \n +39 081 547 5808 -5881 -5649 -4428 -5816',
   '{"nomeEml":"email_{CODICE_ENTE}","nomeAllegati":"ente_{CODICE_ENTE}","ordine":"mese","csv":{"attivo":true,"sep":";","decimali":"virgola","codifica":"w1252","intestazione":true},"pdf":{"attivo":true,"titolo":"Dettagli per l''ente: {CODICE_ENTE}","orient":"p","subtotali":true,"totale":true},"colonne":[{"k":"NOME","csv":"nome","pdf":"Nominativo","on":true},{"k":"DATA_NASCITA","csv":"data_nascita","pdf":"Data di nascita","on":true},{"k":"MATRICOLA","csv":"matricola","pdf":"Matricola","on":false},{"k":"COD_FISC","csv":"cod_fisc","pdf":"Codice fiscale","on":false},{"k":"MESE","csv":"mese","pdf":"Mese","on":true,"soloMulti":true},{"k":"VOCE","csv":"voce","pdf":"Voce","on":true},{"k":"IMPORTO","csv":"importo","pdf":"Importo","on":true}]}',
   TRUE),
  ('Testo del Java («nel mese scorso»)',
   'Dettagli versamento trattenute mensili -  {DESCRIZIONE_ENTE}',
   E'Spett.le {DESCRIZIONE_ENTE},\n\nin allegato i tabulati di dettaglio del versamento delle trattenute effettuate dalle retribuzioni dei nostri dipendenti nel mese scorso a cura dello scrivente ufficio.\n\n\nCordiali saluti,\n\n\n\n\nUniversità degli Studi di Napoli Parthenope \n Ufficio Stipendi ed Emolumenti al Personale Esterno \n Via Amm. F. Acton, 38 - 80133 Napoli \n +39 081 547 5808 -5881 -5649 -4428 -5816',
   '{"nomeEml":"email_{CODICE_ENTE}","nomeAllegati":"ente_{CODICE_ENTE}","ordine":"mese","csv":{"attivo":true,"sep":";","decimali":"virgola","codifica":"w1252","intestazione":true},"pdf":{"attivo":true,"titolo":"Dettagli per l''ente: {CODICE_ENTE}","orient":"p","subtotali":true,"totale":true},"colonne":[{"k":"NOME","csv":"nome","pdf":"Nominativo","on":true},{"k":"DATA_NASCITA","csv":"data_nascita","pdf":"Data di nascita","on":true},{"k":"MATRICOLA","csv":"matricola","pdf":"Matricola","on":false},{"k":"COD_FISC","csv":"cod_fisc","pdf":"Codice fiscale","on":false},{"k":"MESE","csv":"mese","pdf":"Mese","on":true,"soloMulti":true},{"k":"VOCE","csv":"voce","pdf":"Voce","on":true},{"k":"IMPORTO","csv":"importo","pdf":"Importo","on":true}]}',
   FALSE)
) AS v(nome, oggetto, testo, allegati, predefinito)
WHERE NOT EXISTS (SELECT 1 FROM versamenti_modelli);

-- ------------------------------------------------------------
-- MODULO CRAL — soci, sedi, eventi, quote associative (migrazione 0022)
-- Nessun codice fiscale: cognome, nome, data di nascita. Dettagli degli
-- eventi e delle scelte in JSONB validati dal server (lib/cral.ts).
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cral_sedi (
  id          VARCHAR(12)   PRIMARY KEY CHECK (id ~ '^[A-Z0-9]{1,12}$'),
  nome        VARCHAR(120)  NOT NULL CHECK (char_length(btrim(nome)) > 0),
  attiva      BOOLEAN       NOT NULL DEFAULT TRUE,
  ordine      INTEGER       NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS cral_sedi_nome ON cral_sedi (lower(nome));

CREATE TABLE IF NOT EXISTS cral_parametri (
  id                SMALLINT     PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  tessera_formato   VARCHAR(4)   NOT NULL DEFAULT 'NUM' CHECK (tessera_formato IN ('NUM', 'PREF')),
  tessera_prefisso  VARCHAR(10)  NOT NULL DEFAULT 'CRAL-',
  tessera_cifre     SMALLINT     NOT NULL DEFAULT 4 CHECK (tessera_cifre BETWEEN 1 AND 8),
  tessera_prossimo  INTEGER      NOT NULL DEFAULT 1 CHECK (tessera_prossimo >= 1),
  riammissione      VARCHAR(8)   NOT NULL DEFAULT 'NUOVO' CHECK (riammissione IN ('NUOVO', 'SUFFISSO')),
  suffisso_sep      VARCHAR(1)   NOT NULL DEFAULT '/' CHECK (suffisso_sep IN ('/', '-', '.', '')),
  suffisso_cifre    SMALLINT     NOT NULL DEFAULT 2 CHECK (suffisso_cifre BETWEEN 1 AND 3),
  ext_prossimo      INTEGER      NOT NULL DEFAULT 1 CHECK (ext_prossimo >= 1),
  fam_prossimo      INTEGER      NOT NULL DEFAULT 1 CHECK (fam_prossimo >= 1),
  -- 0025: prefisso dei numeri scritti senza, modelli di esportazione salvati
  prefisso_tel      VARCHAR(4)   NOT NULL DEFAULT '39' CONSTRAINT cral_parametri_prefisso_tel CHECK (prefisso_tel ~ '^[1-9][0-9]{0,3}$'),
  export_modelli    JSONB        NOT NULL DEFAULT '[]',
  -- 0026: il formato vale anche per le tessere scritte a mano e importate
  tessera_vincolante BOOLEAN     NOT NULL DEFAULT false,
  updated_by        UUID         REFERENCES users(id) ON DELETE SET NULL,
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);
INSERT INTO cral_parametri (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS cral_tipi (
  id           VARCHAR(10)  PRIMARY KEY CHECK (id ~ '^[A-Z0-9]{1,10}$'),
  nome         VARCHAR(60)  NOT NULL CHECK (char_length(btrim(nome)) > 0),
  colore       CHAR(7)      NOT NULL DEFAULT '#6366F1' CHECK (colore ~ '^#[0-9A-Fa-f]{6}$'),
  a_pagamento  BOOLEAN      NOT NULL DEFAULT FALSE,
  modo         VARCHAR(10)  CHECK (modo IN ('SCELTA', 'NESSUNA', 'ORDINE', 'TURNI', 'MAGAZZINO')),
  attivo       BOOLEAN      NOT NULL DEFAULT TRUE,
  ordine       INTEGER      NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cral_tipologie_prodotto (
  id      VARCHAR(10)  PRIMARY KEY CHECK (id ~ '^[A-Z0-9]{1,10}$'),
  nome    VARCHAR(80)  NOT NULL CHECK (char_length(btrim(nome)) > 0),
  attiva  BOOLEAN      NOT NULL DEFAULT TRUE,
  ordine  INTEGER      NOT NULL DEFAULT 0
);

-- 0031: tipi di confezione (Sacco, Pacco, Latta…); i formati stanno nella config dell'evento
CREATE TABLE IF NOT EXISTS cral_confezioni (
  id      VARCHAR(10)  PRIMARY KEY CHECK (id ~ '^[A-Z0-9]{1,10}$'),
  nome    VARCHAR(60)  NOT NULL CHECK (char_length(btrim(nome)) > 0),
  attiva  BOOLEAN      NOT NULL DEFAULT TRUE,
  ordine  INTEGER      NOT NULL DEFAULT 0
);

-- 0032: unita' di misura dei prodotti (Parametri); i codici pz, cas, kg, lt sono quelli delle config di prima
CREATE TABLE IF NOT EXISTS cral_unita (
  id              VARCHAR(8)     PRIMARY KEY CHECK (id ~ '^[a-z0-9]{1,8}$'),
  nome            VARCHAR(40)    NOT NULL CHECK (char_length(btrim(nome)) > 0),
  simbolo         VARCHAR(12)    NOT NULL CHECK (char_length(btrim(simbolo)) > 0),
  grandezza       VARCHAR(10)    NOT NULL CHECK (grandezza IN ('MASSA', 'VOLUME', 'LUNGHEZZA', 'CONTEGGIO')),
  fattore         NUMERIC(16,6)  NOT NULL DEFAULT 1 CHECK (fattore > 0),
  decimali        SMALLINT       NOT NULL DEFAULT 0 CHECK (decimali BETWEEN 0 AND 3),
  confezionabile  BOOLEAN        NOT NULL DEFAULT TRUE,
  sistema         BOOLEAN        NOT NULL DEFAULT FALSE,
  attiva          BOOLEAN        NOT NULL DEFAULT TRUE,
  ordine          INTEGER        NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cral_soci (
  id             VARCHAR(12)   PRIMARY KEY CHECK (id ~ '^([0-9]{1,10}|EXT-[0-9]{4,6}|FAM-[0-9]{4,6})$'),
  tipo           VARCHAR(3)    NOT NULL CHECK (tipo IN ('SD', 'SE', 'EST', 'FAM')),
  matricola      VARCHAR(10)   UNIQUE,
  cognome        VARCHAR(100)  NOT NULL CHECK (char_length(btrim(cognome)) > 0),
  nome           VARCHAR(100)  NOT NULL DEFAULT '',
  nascita        DATE,
  email          VARCHAR(254),
  sede_id        VARCHAR(12)   REFERENCES cral_sedi(id) ON UPDATE CASCADE ON DELETE SET NULL,
  tessera        VARCHAR(30),
  riammissioni   SMALLINT      NOT NULL DEFAULT 0 CHECK (riammissioni >= 0),
  stato          VARCHAR(12)   NOT NULL DEFAULT 'DA_VALIDARE' CONSTRAINT cral_soci_stato_check CHECK (stato IN ('ATTIVO', 'DA_VALIDARE', 'RIFIUTATO', 'CESSATO', 'ELIMINATO')),
  iscritto_il    DATE          NOT NULL DEFAULT CURRENT_DATE,
  cessato_il     DATE,
  provenienza    VARCHAR(200),
  atipico        BOOLEAN       NOT NULL DEFAULT FALSE,
  note           VARCHAR(1000) NOT NULL DEFAULT '',
  creato_da      UUID          REFERENCES users(id) ON DELETE SET NULL,
  creato_il      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  validato_da    UUID          REFERENCES users(id) ON DELETE SET NULL,
  validato_il    TIMESTAMPTZ,
  modificato_da  UUID          REFERENCES users(id) ON DELETE SET NULL,
  modificato_il  TIMESTAMPTZ,
  -- Eliminato (0023): stato di prima, anni esenti dalla quota; ex matricola di chi e' passato a socio esterno
  eliminato_il   DATE,
  eliminato_da   UUID          REFERENCES users(id) ON DELETE SET NULL,
  stato_prima    VARCHAR(12),
  anni_esenti    SMALLINT[]    NOT NULL DEFAULT '{}',
  ex_matricola   VARCHAR(10),
  -- 0025: telefono (E.164, formato API WhatsApp), consensi, WhatsApp, esigenze alimentari
  telefono             VARCHAR(16),
  wa_id                VARCHAR(15),
  tel_consenso         VARCHAR(8)    NOT NULL DEFAULT 'NO',
  tel_consenso_il      DATE,
  tel_consenso_origine VARCHAR(8),
  tel_revocato_il      DATE,
  whatsapp             VARCHAR(2)    NOT NULL DEFAULT 'NV',
  wa_verificato_il     DATE,
  wa_fonte             VARCHAR(4),
  alim_consenso        BOOLEAN       NOT NULL DEFAULT false,
  alim_consenso_il     DATE,
  esigenze             VARCHAR(12)[] NOT NULL DEFAULT '{}',
  allergie             VARCHAR(300)  NOT NULL DEFAULT '',
  CONSTRAINT cral_soci_telefono CHECK (
    (telefono IS NULL OR telefono ~ '^\+[1-9][0-9]{6,14}$')
    AND (wa_id IS NULL OR wa_id ~ '^[1-9][0-9]{6,14}$')
    AND tel_consenso IN ('NO', 'SI', 'REVOCATO')
    AND whatsapp IN ('SI', 'NO', 'NV')
    AND (tel_consenso_origine IS NULL OR tel_consenso_origine IN ('CARTACEO', 'ONLINE', 'EMAIL', 'VOCE'))
    AND (wa_fonte IS NULL OR wa_fonte IN ('MANO', 'FILE'))
    AND (telefono IS NOT NULL OR (wa_id IS NULL AND tel_consenso = 'NO' AND whatsapp = 'NV'))
    AND (tel_consenso <> 'SI' OR tel_consenso_il IS NOT NULL)
    AND (tel_consenso <> 'REVOCATO' OR tel_revocato_il IS NOT NULL)),
  CONSTRAINT cral_soci_alimentari CHECK (
    esigenze <@ ARRAY['VEGETARIANO', 'VEGANO', 'CELIACO', 'LATTOSIO']::varchar[]
    AND (alim_consenso OR (cardinality(esigenze) = 0 AND allergie = '' AND alim_consenso_il IS NULL))),
  CONSTRAINT cral_soci_eliminato CHECK (
    stato <> 'ELIMINATO' OR (eliminato_il IS NOT NULL AND stato_prima IN ('ATTIVO', 'DA_VALIDARE', 'RIFIUTATO', 'CESSATO'))),
  CONSTRAINT cral_soci_ex_matricola CHECK (ex_matricola IS NULL OR ex_matricola ~ '^[0-9]{1,10}$'),
  -- Il socio dipendente e' una matricola PGS, e la matricola e' l'ID.
  CONSTRAINT cral_soci_sd_matricola CHECK (tipo <> 'SD' OR matricola IS NOT NULL),
  CONSTRAINT cral_soci_id_matricola CHECK (matricola IS NULL OR id = matricola),
  -- La tessera e' solo dei soci (dipendenti ed esterni).
  CONSTRAINT cral_soci_tessera_soci CHECK (tessera IS NULL OR tipo IN ('SD', 'SE')),
  CONSTRAINT cral_soci_cessato CHECK (stato <> 'CESSATO' OR cessato_il IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS cral_soci_tessera ON cral_soci (lower(tessera)) WHERE tessera IS NOT NULL;
CREATE INDEX IF NOT EXISTS cral_soci_stato ON cral_soci (stato, tipo);
CREATE UNIQUE INDEX IF NOT EXISTS cral_soci_ex_matricola_u ON cral_soci (ex_matricola) WHERE ex_matricola IS NOT NULL;
CREATE INDEX IF NOT EXISTS cral_soci_telefono_i ON cral_soci (telefono) WHERE telefono IS NOT NULL;

CREATE TABLE IF NOT EXISTS cral_familiari_legami (
  familiare_id  VARCHAR(12)  NOT NULL REFERENCES cral_soci(id) ON UPDATE CASCADE ON DELETE CASCADE,
  socio_id      VARCHAR(12)  NOT NULL REFERENCES cral_soci(id) ON UPDATE CASCADE ON DELETE CASCADE,
  relazione     VARCHAR(8)   NOT NULL CHECK (relazione IN ('CONIUGE', 'FIGLIO')),
  PRIMARY KEY (familiare_id, socio_id),
  CHECK (familiare_id <> socio_id)
);
CREATE INDEX IF NOT EXISTS cral_familiari_legami_socio ON cral_familiari_legami (socio_id);

CREATE TABLE IF NOT EXISTS cral_soci_tessere (
  id        SERIAL       PRIMARY KEY,
  socio_id  VARCHAR(12)  NOT NULL REFERENCES cral_soci(id) ON UPDATE CASCADE ON DELETE CASCADE,
  tessera   VARCHAR(30)  NOT NULL,
  dal       DATE,
  al        DATE         NOT NULL
);
CREATE INDEX IF NOT EXISTS cral_soci_tessere_socio ON cral_soci_tessere (socio_id);

-- 0030: stati degli eventi, con la regola che decide cosa si puo' fare
CREATE TABLE IF NOT EXISTS cral_stati_evento (
  id      VARCHAR(10)  PRIMARY KEY CHECK (id ~ '^[A-Z0-9]{1,10}$'),
  nome    VARCHAR(60)  NOT NULL CHECK (char_length(btrim(nome)) > 0),
  colore  CHAR(7)      NOT NULL DEFAULT '#64748B' CHECK (colore ~ '^#[0-9A-Fa-f]{6}$'),
  regola  VARCHAR(16)  NOT NULL CHECK (regola IN ('PREPARAZIONE', 'RACCOLTA', 'RACCOLTA_CHIUSA', 'SOSPESO', 'CONCLUSO', 'ANNULLATO')),
  attivo  BOOLEAN      NOT NULL DEFAULT TRUE,
  ordine  INTEGER      NOT NULL DEFAULT 0
);

INSERT INTO cral_stati_evento (id, nome, colore, regola, ordine) VALUES
  ('BOZZA',     'Bozza',           '#64748B', 'PREPARAZIONE',    1),
  ('APERTA',    'Raccolta aperta', '#16A34A', 'RACCOLTA',        2),
  ('CHIUSA',    'Raccolta chiusa', '#0891B2', 'RACCOLTA_CHIUSA', 3),
  ('CONSEGNA',  'In consegna',     '#7C3AED', 'RACCOLTA_CHIUSA', 4),
  ('SOSPESO',   'Sospeso',         '#D97706', 'SOSPESO',         5),
  ('CONCLUSO',  'Concluso',        '#475569', 'CONCLUSO',        6),
  ('ANNULLATO', 'Annullato',       '#DC2626', 'ANNULLATO',       7)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS cral_iniziative (
  id             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_id        VARCHAR(10)   NOT NULL REFERENCES cral_tipi(id) ON UPDATE CASCADE,
  titolo         VARCHAR(160)  NOT NULL CHECK (char_length(btrim(titolo)) > 0),
  anno           SMALLINT      NOT NULL,
  data           DATE          NOT NULL,
  scadenza       DATE,
  stato          VARCHAR(10)   NOT NULL DEFAULT 'BOZZA' CONSTRAINT cral_iniziative_stato_fkey REFERENCES cral_stati_evento(id) ON UPDATE CASCADE,  -- 0030
  modalita       VARCHAR(10)   NOT NULL CHECK (modalita IN ('SCELTA', 'NESSUNA', 'ORDINE', 'TURNI', 'MAGAZZINO')),
  partecipanti   VARCHAR(7)    NOT NULL DEFAULT 'GRUPPI' CHECK (partecipanti IN ('GRUPPI', 'SINGOLI')),
  gruppi         TEXT[]        NOT NULL DEFAULT '{}' CHECK (gruppi <@ ARRAY['SD', 'SE', 'EST', 'FAM', 'FEX']::text[]),  -- 0027: FEX = familiari di esterni
  sedi           TEXT[]        NOT NULL DEFAULT '{}',
  predefinita    VARCHAR(20),
  fornitore      VARCHAR(160)  NOT NULL DEFAULT '',
  pagamento      VARCHAR(300)  NOT NULL DEFAULT '',
  note           VARCHAR(1000) NOT NULL DEFAULT '',
  quota_cent     INTEGER       NOT NULL DEFAULT 0 CHECK (quota_cent >= 0),
  config         JSONB         NOT NULL DEFAULT '{}'::jsonb,
  archiviata     BOOLEAN       NOT NULL DEFAULT FALSE,
  archiviata_da  UUID          REFERENCES users(id) ON DELETE SET NULL,
  archiviata_il  TIMESTAMPTZ,
  created_by     UUID          REFERENCES users(id) ON DELETE SET NULL,
  updated_by     UUID          REFERENCES users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  -- 0030: evento da cui e' stato copiato
  copiato_da     UUID          CONSTRAINT cral_iniziative_copiato_da_fkey REFERENCES cral_iniziative(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS cral_iniziative_partecipanti (
  iniziativa_id  UUID         NOT NULL REFERENCES cral_iniziative(id) ON DELETE CASCADE,
  socio_id       VARCHAR(12)  NOT NULL REFERENCES cral_soci(id) ON UPDATE CASCADE ON DELETE CASCADE,
  PRIMARY KEY (iniziativa_id, socio_id)
);

CREATE TABLE IF NOT EXISTS cral_scelte (
  iniziativa_id  UUID         NOT NULL REFERENCES cral_iniziative(id) ON DELETE CASCADE,
  socio_id       VARCHAR(12)  NOT NULL REFERENCES cral_soci(id) ON UPDATE CASCADE ON DELETE CASCADE,
  dati           JSONB        NOT NULL DEFAULT '{}'::jsonb,
  fonte          VARCHAR(12)  NOT NULL DEFAULT 'manuale' CONSTRAINT cral_scelte_fonte_check CHECK (fonte IN ('manuale', 'modulo', 'predefinita', 'copia')),  -- 0030: copia
  updated_by     UUID         REFERENCES users(id) ON DELETE SET NULL,
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  PRIMARY KEY (iniziativa_id, socio_id)
);
CREATE INDEX IF NOT EXISTS cral_scelte_socio ON cral_scelte (socio_id);

CREATE TABLE IF NOT EXISTS cral_carichi (
  id             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  iniziativa_id  UUID          NOT NULL REFERENCES cral_iniziative(id) ON DELETE CASCADE,
  articolo       VARCHAR(20)   NOT NULL,
  quantita       INTEGER       NOT NULL CHECK (quantita > 0),
  data           DATE          NOT NULL,
  note           VARCHAR(300)  NOT NULL DEFAULT '',
  created_by     UUID          REFERENCES users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cral_carichi_iniziativa ON cral_carichi (iniziativa_id);

CREATE TABLE IF NOT EXISTS cral_richieste (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  iniziativa_id   UUID          NOT NULL REFERENCES cral_iniziative(id) ON DELETE CASCADE,
  socio_id        VARCHAR(12)   NOT NULL REFERENCES cral_soci(id) ON UPDATE CASCADE,
  articolo        VARCHAR(20)   NOT NULL,
  quantita        INTEGER       NOT NULL CHECK (quantita > 0),
  data_richiesta  DATE          NOT NULL,
  stato           VARCHAR(10)   NOT NULL DEFAULT 'ATTESA' CHECK (stato IN ('ATTESA', 'CONSEGNATA', 'ANNULLATA')),
  data_consegna   DATE,
  modo            VARCHAR(5)    NOT NULL DEFAULT 'MANO' CHECK (modo IN ('MANO', 'EMAIL')),
  pagato          BOOLEAN       NOT NULL DEFAULT FALSE,
  sconto          JSONB,
  note            VARCHAR(300)  NOT NULL DEFAULT '',
  created_by      UUID          REFERENCES users(id) ON DELETE SET NULL,
  updated_by      UUID          REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  -- 0032: versato (NULL = mai scritto: vale «pagato») e restituito, in centesimi
  versato         INTEGER       CONSTRAINT cral_richieste_versato CHECK (versato IS NULL OR versato >= 0),
  reso            INTEGER       CONSTRAINT cral_richieste_reso CHECK (reso IS NULL OR reso >= 0),
  CHECK (stato <> 'CONSEGNATA' OR data_consegna IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS cral_richieste_iniziativa ON cral_richieste (iniziativa_id);

CREATE TABLE IF NOT EXISTS cral_quote_anno (
  anno          SMALLINT     PRIMARY KEY CHECK (anno BETWEEN 2000 AND 2100),
  importo_cent  INTEGER      NOT NULL CHECK (importo_cent > 0),
  updated_by    UUID         REFERENCES users(id) ON DELETE SET NULL,
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cral_quote (
  anno        SMALLINT     NOT NULL REFERENCES cral_quote_anno(anno) ON DELETE CASCADE,
  socio_id    VARCHAR(12)  NOT NULL REFERENCES cral_soci(id) ON UPDATE CASCADE ON DELETE CASCADE,
  modo        VARCHAR(10)  NOT NULL CHECK (modo IN ('UNICA', 'MENSILE', 'TRATTENUTA')),
  mesi        BOOLEAN[]    NOT NULL DEFAULT ARRAY[false,false,false,false,false,false,false,false,false,false,false,false]
                           CHECK (cardinality(mesi) = 12),
  pagata_il   DATE,
  -- 0024: importo versato per ogni rata e in unica soluzione (centesimi)
  importi     INTEGER[]    NOT NULL DEFAULT ARRAY[0,0,0,0,0,0,0,0,0,0,0,0],
  versato_unica INTEGER,
  note        VARCHAR(300) NOT NULL DEFAULT '',
  -- 0028: quota dovuta, esente (resta in elenco, non paga) o non dovuta (correzione), col motivo
  stato       VARCHAR(10)  NOT NULL DEFAULT 'DOVUTA',
  motivo      VARCHAR(200) NOT NULL DEFAULT '',
  updated_by  UUID         REFERENCES users(id) ON DELETE SET NULL,
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  -- 0032: restituito a chi ha versato in piu' (centesimi)
  reso        INTEGER      CONSTRAINT cral_quote_reso CHECK (reso IS NULL OR reso >= 0),
  PRIMARY KEY (anno, socio_id),
  CONSTRAINT cral_quote_importi CHECK (cardinality(importi) = 12 AND 0 <= ALL(importi) AND (versato_unica IS NULL OR versato_unica >= 0)),
  CONSTRAINT cral_quote_stato CHECK (stato IN ('DOVUTA', 'ESENTE', 'NON_DOVUTA'))
);

-- Lotti di variazioni da validare (migrazione 0023)
CREATE TABLE IF NOT EXISTS cral_lotti (
  id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  origine     VARCHAR(8)    NOT NULL CONSTRAINT cral_lotti_origine_check CHECK (origine IN ('T6', 'T7', 'ARCHIVIO', 'PGSX')),
  file        VARCHAR(200)  NOT NULL DEFAULT '',
  ambiente    VARCHAR(80)   NOT NULL DEFAULT '',
  esportato   TIMESTAMPTZ,
  sezioni     TEXT[]        NOT NULL DEFAULT '{}',
  stato       VARCHAR(10)   NOT NULL DEFAULT 'APERTO' CHECK (stato IN ('APERTO', 'CHIUSO', 'SCARTATO')),
  riepilogo   JSONB         NOT NULL DEFAULT '{}'::jsonb,
  creato_da   UUID          REFERENCES users(id) ON DELETE SET NULL,
  creato_il   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  chiuso_da   UUID          REFERENCES users(id) ON DELETE SET NULL,
  chiuso_il   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS cral_lotti_stato ON cral_lotti (stato, creato_il);

CREATE TABLE IF NOT EXISTS cral_lotti_variazioni (
  id         SERIAL        PRIMARY KEY,
  lotto_id   UUID          NOT NULL REFERENCES cral_lotti(id) ON DELETE CASCADE,
  ordine     INTEGER       NOT NULL,
  sezione    VARCHAR(10)   NOT NULL CHECK (sezione IN ('sedi', 'tabelle', 'soci', 'quote', 'eventi')),
  entita     VARCHAR(10)   NOT NULL,
  chiave     VARCHAR(80)   NOT NULL,
  tipo       VARCHAR(10)   NOT NULL CHECK (tipo IN ('NUOVO', 'MODIFICA', 'CONFLITTO')),
  delicata   BOOLEAN       NOT NULL DEFAULT FALSE,
  esito      VARCHAR(10)   NOT NULL DEFAULT 'ATTESA' CHECK (esito IN ('ATTESA', 'ACCETTATA', 'SCARTATA', 'APPLICATA', 'ERRORE')),
  accettati  TEXT[]        NOT NULL DEFAULT '{}',
  dati       JSONB         NOT NULL,
  nota       VARCHAR(300)  NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS cral_lotti_variazioni_lotto ON cral_lotti_variazioni (lotto_id, ordine);

COMMENT ON TABLE cral_soci IS
  'Modulo CRAL: soci dipendenti (ID = matricola PGS), soci esterni, esterni e familiari (EXT-/FAM-). Nessun codice fiscale: cognome, nome, data di nascita.';
COMMENT ON TABLE cral_iniziative IS
  'Modulo CRAL: eventi. config JSONB = opzioni, prodotti, periodi (settimane), articoli (biglietti), sconti per tipologia; validato dal server (lib/cral.ts).';
COMMENT ON TABLE cral_scelte IS
  'Modulo CRAL: una riga per persona e evento. dati JSONB = scelta, quantita, settimane, versato, pagato, consegnato, note, riferimento, sconto personale; validato dal server.';
COMMENT ON TABLE cral_unita IS 'Modulo CRAL: unita di misura dei prodotti (Parametri). Grandezza, fattore rispetto all unita base (kg, l, m), decimali (26.12.05).';
COMMENT ON COLUMN cral_richieste.versato IS 'Centesimi versati; NULL = mai scritto (vale il vecchio pagato: versato = importo).';
COMMENT ON COLUMN cral_richieste.reso IS 'Centesimi restituiti a chi ha versato in piu.';
COMMENT ON COLUMN cral_quote.reso IS 'Centesimi restituiti a chi ha versato in piu.';
COMMENT ON TABLE cral_confezioni IS 'Modulo CRAL: tipi di confezione (Parametri). I formati dei prodotti stanno in cral_iniziative.config, la scelta a mano in cral_scelte.dati.conf (26.11.25).';

-- Valori iniziali: solo su tabelle vuote, cosi' rilanciarla non duplica e
-- non resuscita cio' che e' stato tolto nel frattempo.
INSERT INTO cral_sedi (id, nome, ordine)
SELECT v.id, v.nome, v.ordine FROM (VALUES
  ('CD',  'Sede del Centro Direzionale', 1),
  ('ACT', 'Sede di Via Acton', 2),
  ('PAR', 'Sede di Via Generale Parisi - Palazzo Pacanowski', 3),
  ('MED', 'Sede di Via Medina', 4),
  ('NOL', 'Sede di Nola', 5),
  ('VDA', 'Sede di Villa Doria d''Angri', 6),
  ('EST', 'Esterni', 7)
) AS v(id, nome, ordine)
WHERE NOT EXISTS (SELECT 1 FROM cral_sedi);

INSERT INTO cral_tipi (id, nome, colore, a_pagamento, modo, ordine)
SELECT v.id, v.nome, v.colore, v.pag, v.modo, v.ordine FROM (VALUES
  ('EVE', 'Evento',           '#0891B2', FALSE, NULL,        1),
  ('STR', 'Strenna',          '#7C3AED', FALSE, NULL,        2),
  ('PAN', 'Panettone',        '#D97706', FALSE, NULL,        3),
  ('COL', 'Colomba',          '#16A34A', FALSE, NULL,        4),
  ('VEN', 'Vendita prodotti', '#DB2777', TRUE,  NULL,        5),
  ('GIT', 'Gita',             '#65A30D', TRUE,  NULL,        6),
  ('CAM', 'Campo estivo',     '#0EA5E9', TRUE,  'TURNI',     7),
  ('CIN', 'Cinema',           '#F43F5E', TRUE,  'MAGAZZINO', 8)
) AS v(id, nome, colore, pag, modo, ordine)
WHERE NOT EXISTS (SELECT 1 FROM cral_tipi);

INSERT INTO cral_tipologie_prodotto (id, nome, ordine)
SELECT v.id, v.nome, v.ordine FROM (VALUES
  ('OLI', 'Olio', 1),
  ('TER', 'Prodotti della terra', 2),
  ('DOL', 'Dolci', 3),
  ('QUO', 'Quota di partecipazione', 4),
  ('PAS', 'Pasto', 5)
) AS v(id, nome, ordine)
WHERE NOT EXISTS (SELECT 1 FROM cral_tipologie_prodotto);

-- 0031
INSERT INTO cral_confezioni (id, nome, ordine)
SELECT v.id, v.nome, v.ordine FROM (VALUES
  ('SAC', 'Sacco', 1),
  ('PAC', 'Pacco', 2),
  ('LAT', 'Latta', 3),
  ('CAR', 'Cartone', 4),
  ('BOT', 'Bottiglia', 5),
  ('VAS', 'Vaschetta', 6)
) AS v(id, nome, ordine)
WHERE NOT EXISTS (SELECT 1 FROM cral_confezioni);

-- 0032
INSERT INTO cral_unita (id, nome, simbolo, grandezza, fattore, decimali, confezionabile, sistema, ordine) VALUES
  ('pz',  'Pezzo',        'pz',       'CONTEGGIO', 1,     0, TRUE,  TRUE, 1),
  ('cas', 'Cassetta',     'cassetta', 'CONTEGGIO', 1,     0, FALSE, TRUE, 2),
  ('kg',  'Chilogrammo',  'kg',       'MASSA',     1,     3, TRUE,  TRUE, 3),
  ('hg',  'Etto',         'hg',       'MASSA',     0.1,   2, TRUE,  TRUE, 4),
  ('g',   'Grammo',       'g',        'MASSA',     0.001, 0, TRUE,  TRUE, 5),
  ('lt',  'Litro',        'lt',       'VOLUME',    1,     3, TRUE,  TRUE, 6),
  ('cl',  'Centilitro',   'cl',       'VOLUME',    0.01,  1, TRUE,  TRUE, 7),
  ('ml',  'Millilitro',   'ml',       'VOLUME',    0.001, 0, TRUE,  TRUE, 8)
ON CONFLICT (id) DO NOTHING;

INSERT INTO cral_quote_anno (anno, importo_cent)
SELECT 2026, 6000 WHERE NOT EXISTS (SELECT 1 FROM cral_quote_anno);

-- ------------------------------------------------------------
-- PAESI E AREA DEL CONTO (migrazione 0019)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS paesi_conto (
  id          BIGSERIAL    PRIMARY KEY,
  codice      CHAR(2)      NOT NULL CHECK (codice ~ '^[A-Z]{2}$'),
  area        VARCHAR(10)  NOT NULL CHECK (area IN ('SEPA', 'EXTRA_UE')),
  valido_dal  DATE         NOT NULL,
  valido_al   DATE,
  fonte       VARCHAR(80)  NOT NULL,
  nota        VARCHAR(300),
  created_by  UUID         REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CHECK (valido_al IS NULL OR valido_al >= valido_dal)
);

-- UNA sola riga in vigore per paese: un paese non puo' essere insieme SEPA
-- ed EXTRA_UE. Lo garantisce il database, non il codice.
CREATE UNIQUE INDEX IF NOT EXISTS paesi_conto_in_vigore
  ON paesi_conto (codice) WHERE valido_al IS NULL;
CREATE INDEX IF NOT EXISTS paesi_conto_codice ON paesi_conto (codice, valido_dal);

COMMENT ON TABLE paesi_conto IS
  'Area del conto per paese dell''IBAN (SEPA / EXTRA_UE), con la sua storia. Una riga in vigore per paese (valido_al NULL). IT e'' SEPA: l''area IT la da'' la regola, non la tabella.';

-- Elenco iniziale: EPC409-09 "EPC List of SEPA Scheme Countries" v8.0 del
-- 24/12/2025, 42 prefissi IBAN. E' lo stesso elenco di lib/areaConto.ts.
-- Si semina solo se il paese non ha gia' una riga in vigore: rilanciarla
-- non duplica e non sovrascrive un cambio fatto nel frattempo.
INSERT INTO paesi_conto (codice, area, valido_dal, fonte) VALUES
  ('AD', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('AL', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('AT', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('BE', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('BG', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('CH', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('CY', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('CZ', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('DE', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('DK', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('EE', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('ES', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('FI', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('FR', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('GB', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('GI', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('GR', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('HR', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('HU', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('IE', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('IS', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('IT', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('LI', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('LT', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('LU', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('LV', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('MC', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('MD', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('ME', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('MK', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('MT', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('NL', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('NO', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('PL', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('PT', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('RO', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('RS', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('SE', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('SI', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('SK', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('SM', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0'),
  ('VA', 'SEPA', DATE '2025-12-24', 'EPC409-09 v8.0')
ON CONFLICT (codice) WHERE valido_al IS NULL DO NOTHING;

-- ------------------------------------------------------------
-- IMPORT LOG ANAGRAFICHE SGE
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS anag_import_log (
  id                      SERIAL       PRIMARY KEY,
  nome_file               VARCHAR(255),
  data_importazione       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  utente_importazione     UUID         REFERENCES users(id) ON DELETE SET NULL,
  num_record_file         INTEGER      NOT NULL DEFAULT 0,
  num_record_inseriti     INTEGER      NOT NULL DEFAULT 0,
  num_record_aggiornati   INTEGER      NOT NULL DEFAULT 0,
  num_record_invariati    INTEGER      NOT NULL DEFAULT 0,
  num_record_non_presenti INTEGER      NOT NULL DEFAULT 0,
  num_errori              INTEGER      NOT NULL DEFAULT 0,
  esito                   VARCHAR(10)  NOT NULL DEFAULT 'OK',
  messaggio_errore        TEXT,
  created_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_import_log_data ON anag_import_log (data_importazione DESC);

-- ------------------------------------------------------------
-- VOCI DI BILANCIO (da XML HR)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS voci (
  id          SERIAL       PRIMARY KEY,
  codice      VARCHAR(10)  NOT NULL,
  descrizione VARCHAR(200) NOT NULL,
  data_in     VARCHAR(8)   NOT NULL,
  data_fin    VARCHAR(8)   NOT NULL DEFAULT '22220202',
  tipo        VARCHAR(5),
  personale   VARCHAR(2),
  immissione  VARCHAR(20),
  conguaglio  VARCHAR(30),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT voci_codice_data_in_key UNIQUE (codice, data_in)
);
CREATE INDEX IF NOT EXISTS idx_voci_active_range ON voci (data_in, data_fin);
-- Partial: lookup rapido voci a validità illimitata
CREATE INDEX IF NOT EXISTS idx_voci_illimitata   ON voci (codice, data_in) WHERE data_fin = '22220202';

-- ------------------------------------------------------------
-- CAPITOLI (annidati per voce)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS capitoli (
  id          SERIAL       PRIMARY KEY,
  voce_id     INTEGER      NOT NULL REFERENCES voci(id) ON DELETE CASCADE,
  codice      VARCHAR(10)  NOT NULL,
  descrizione VARCHAR(200),
  CONSTRAINT capitoli_voce_id_codice_key UNIQUE (voce_id, codice)
);
CREATE INDEX IF NOT EXISTS idx_capitoli_voce_id ON capitoli (voce_id);

-- ------------------------------------------------------------
-- CAPITOLI ANAGRAFICA (standalone)
-- sorgente: 'standard' = Capitoli_STAMPA.xml | 'locali' = Capitoli_Locali_STAMPA.xml
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS capitoli_anag (
  id          SERIAL       PRIMARY KEY,
  codice      VARCHAR(10)  NOT NULL,
  sorgente    VARCHAR(10)  NOT NULL,
  descrizione VARCHAR(200),
  breve       VARCHAR(30),
  tipo_liq    VARCHAR(1),
  f_capitolo  VARCHAR(1),
  data_ins    VARCHAR(19),
  data_mod    VARCHAR(19),
  operatore   VARCHAR(255),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_capitoli_anag_codice_sorgente UNIQUE (codice, sorgente)
);
CREATE INDEX IF NOT EXISTS idx_capitoli_anag_sorgente ON capitoli_anag (sorgente);

-- ------------------------------------------------------------
-- VOCI CONFIG (parametri manuali per voce — riferimento cedolino WD/WE)
-- Separata da `voci`: l'import XML farebbe perdere la config.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS voci_config (
  codice        VARCHAR(10)  PRIMARY KEY,
  -- override di csvDefaults.parti; NULL = default globale
  parti         INTEGER,
  -- 'none' | 'standard' | 'contoterzi'; NULL = nessun pre-set
  tipo_scorporo VARCHAR(12),
  -- prefisso tag: 'TL' | 'WD' | 'WE'; NULL = nessuno
  tag_default   VARCHAR(8),
  -- se true e tag WE: figlio (FG) più giovane, sempre 1 riga CSV
  auto_figlio   BOOLEAN      NOT NULL DEFAULT FALSE,
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------
-- FAMILIARI CACHE (figli da CINECA CSA-WS — tag cedolino WE)
-- cod_fisc CIFRATO a riposo (AES-256-GCM "iv:tag:cipher" base64)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS familiari_cache (
  id                 SERIAL       PRIMARY KEY,
  id_ab              INTEGER,
  matricola          VARCHAR(10),
  cod_fisc           VARCHAR(255) NOT NULL,
  cognome            VARCHAR(100),
  nome               VARCHAR(100),
  sesso              VARCHAR(1),
  rapporto_parentela VARCHAR(4)   NOT NULL,
  data_nasc          DATE,
  aggiornato_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_familiari_cache_persona_cf ON familiari_cache (matricola, cod_fisc);
CREATE INDEX        IF NOT EXISTS idx_familiari_cache_matricola  ON familiari_cache (matricola);
CREATE INDEX        IF NOT EXISTS idx_familiari_cache_id_ab      ON familiari_cache (id_ab);

-- ------------------------------------------------------------
-- IMPOSTAZIONI APP (chiave/valore JSONB)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_settings (
  chiave     VARCHAR(100) PRIMARY KEY,
  valore     JSONB        NOT NULL,
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------
-- BOZZE / ARCHIVIO liquidazioni
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bozze (
  id                 UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  nome               VARCHAR(200) NOT NULL,
  stato              VARCHAR(20)  NOT NULL DEFAULT 'bozza',
  protocollo_display VARCHAR(100),
  -- Serializzazione completa editor: nominativi + dettagli + comunicazioni
  dati               JSONB        NOT NULL,
  -- Dati di archiviazione (ex migrazione 0010):
  --   data_liquidazione   — obbligatoria nel flusso archive (client)
  --   id_liquidazione_csa — ID generato da CSA, facoltativo,
  --                         es. "1ND090005001220240442801"
  data_liquidazione   DATE,
  id_liquidazione_csa VARCHAR(40),
  created_by         UUID         REFERENCES users(id) ON DELETE SET NULL,
  -- Chi ha salvato per ultimo (ex migrazione 0015)
  updated_by         UUID         REFERENCES users(id) ON DELETE SET NULL,
  created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
-- Upgrade di database pre-esistenti (il CREATE IF NOT EXISTS sopra non
-- aggiunge colonne a tabelle già create): idempotente, no-op su DB nuovi.
ALTER TABLE bozze ADD COLUMN IF NOT EXISTS data_liquidazione   DATE;
ALTER TABLE bozze ADD COLUMN IF NOT EXISTS id_liquidazione_csa VARCHAR(40);
ALTER TABLE bozze ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_bozze_stato      ON bozze (stato);
CREATE INDEX IF NOT EXISTS idx_bozze_created_by ON bozze (created_by);
CREATE INDEX IF NOT EXISTS idx_bozze_updated_by ON bozze (updated_by);

-- ------------------------------------------------------------
-- EMOLUMENTI — LAVORAZIONI (area dottorandi e borse)
-- Tabella SEPARATA da `bozze`: l'area Liquidazioni non si tocca.
-- `dati` conserva l'input dell'operatore E lo snapshot di cio' che CSA
-- mostrava al salvataggio. Contiene PII: rotte admin + audit.
-- (migrazioni 0012 e 0013)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS emolumenti_lavorazioni (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome                VARCHAR(200) NOT NULL,
  -- 'bozza' = in lavorazione · 'archiviata' = chiusa
  stato               VARCHAR(20)  NOT NULL DEFAULT 'bozza',
  -- DR | BS | BE — facoltativo, serve solo a ritrovarle
  tipo                VARCHAR(10),
  -- Richiesta all'archiviazione, come per le bozze di liquidazione
  data_liquidazione   DATE,
  -- ID liquidazione CSA, es. "1ND090005001220240442801" — facoltativo
  id_liquidazione_csa VARCHAR(40),
  dati                JSONB        NOT NULL,
  created_by          UUID REFERENCES users(id) ON DELETE SET NULL,
  -- Chi ha salvato per ultimo (update/archivia/riapri)
  updated_by          UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
-- Migrazioni 0013 e 0014 sui DB che hanno gia' la tabella: idempotenti.
ALTER TABLE emolumenti_lavorazioni
  ADD COLUMN IF NOT EXISTS id_liquidazione_csa VARCHAR(40);
ALTER TABLE emolumenti_lavorazioni
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_emol_lav_stato      ON emolumenti_lavorazioni (stato);
CREATE INDEX IF NOT EXISTS idx_emol_lav_created_by ON emolumenti_lavorazioni (created_by);
CREATE INDEX IF NOT EXISTS idx_emol_lav_updated_by ON emolumenti_lavorazioni (updated_by);
CREATE INDEX IF NOT EXISTS idx_emol_lav_updated    ON emolumenti_lavorazioni (updated_at DESC);

-- ------------------------------------------------------------
-- AUDIT LOG — immutabile (solo INSERT, mai UPDATE/DELETE)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_log (
  id         SERIAL       PRIMARY KEY,
  user_id    UUID         REFERENCES users(id) ON DELETE SET NULL,
  azione     VARCHAR(100) NOT NULL,
  entita     VARCHAR(50),
  entita_id  VARCHAR(100),
  dettagli   JSONB,
  ip         VARCHAR(45),
  user_agent TEXT,
  timestamp  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_user_id   ON audit_log (user_id);
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_log (timestamp);

-- ------------------------------------------------------------
-- TEMPLATI CERTIFICATO (stampa unione — template-come-dato)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS templati_certificato (
  id             UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  nome           VARCHAR(200) NOT NULL,
  struttura_json JSONB        NOT NULL,
  attivo         BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------
-- PROGRESSIVO CERTIFICATI per anno solare (assegnazione atomica)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS certificato_progressivi (
  anno   INTEGER PRIMARY KEY,
  ultimo INTEGER NOT NULL DEFAULT 0
);

-- ------------------------------------------------------------
-- CERTIFICATI giuridico-stipendiali generati
-- PGS-04 cifratura a riposo: cf (varchar 255) e dati_json cifrati
-- AES-256-GCM nel repository; colonne di lista restano in chiaro.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS certificati (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  anno            INTEGER      NOT NULL,
  progressivo     INTEGER      NOT NULL,
  -- Derivato AAAA/NNN (zero-pad 3) — calcolato in app
  protocollo      VARCHAR(20)  NOT NULL,
  matricola       VARCHAR(10),
  -- CF CIFRATO (AES-256-GCM "iv:tag:cipher" base64)
  cf              VARCHAR(255),
  periodo         VARCHAR(50),
  nominativo      VARCHAR(200),
  sigla_operatore VARCHAR(20)  NOT NULL,
  dirigente       VARCHAR(200),
  template_id     UUID         REFERENCES templati_certificato(id) ON DELETE SET NULL,
  -- Output parser CIFRATO — envelope { v:1, enc:"iv:tag:cipher" }
  dati_json       JSONB        NOT NULL,
  created_by      UUID         REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_certificati_anno_progressivo ON certificati (anno, progressivo);
CREATE INDEX        IF NOT EXISTS idx_certificati_anno             ON certificati (anno);
CREATE INDEX        IF NOT EXISTS idx_certificati_matricola        ON certificati (matricola);
CREATE INDEX        IF NOT EXISTS idx_certificati_created_by       ON certificati (created_by);

-- ------------------------------------------------------------
-- TEMPLATI PDF REGION (riconoscimento layout cedolino)
-- Versionati e immutabili: ogni riga = una versione.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS templati_pdf_region (
  id                      UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Lineage stabile fra versioni, indipendente da nome/id
  template_family_id      UUID         NOT NULL DEFAULT gen_random_uuid(),
  nome                    VARCHAR(200) NOT NULL,
  nota                    TEXT,
  versione                INTEGER      NOT NULL DEFAULT 1,
  -- Formato AA.MM.GG (mirror APP_VERSION) — cosmetico/audit
  versione_label          VARCHAR(8)   NOT NULL,
  attivo                  BOOLEAN      NOT NULL DEFAULT TRUE,
  -- PageGeometry[]: pageIndex/widthPt/heightPt/rotation
  page_geometry_json      JSONB        NOT NULL,
  -- ParteTemplate[]: solo coordinate % — MAI bytes/binary PDF
  parti_json              JSONB        NOT NULL,
  -- FK fissata a CREAZIONE — mai modificabile dopo
  certificato_template_id UUID         NOT NULL REFERENCES templati_certificato(id),
  created_by              UUID         REFERENCES users(id) ON DELETE SET NULL,
  created_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_templati_pdf_region_family_versione
  ON templati_pdf_region (template_family_id, versione);
-- Vincolo strutturale: max 1 versione attiva per famiglia (Audit Gate4 H2)
CREATE UNIQUE INDEX IF NOT EXISTS idx_pdf_region_one_active_per_family
  ON templati_pdf_region (template_family_id)
  WHERE attivo = TRUE;
CREATE INDEX IF NOT EXISTS idx_templati_pdf_region_attivo     ON templati_pdf_region (attivo);
CREATE INDEX IF NOT EXISTS idx_templati_pdf_region_family     ON templati_pdf_region (template_family_id);
CREATE INDEX IF NOT EXISTS idx_templati_pdf_region_created_by ON templati_pdf_region (created_by);

-- ============================================================
-- PERMESSI E PROPRIETA'
--
-- Non stanno qui: stanno in server/sql/permessi.sql, unica fonte di
-- verita', rilanciabile da solo tutte le volte che serve — dopo una
-- migrazione, dopo un ripristino dal pannello, quando si sospetta una
-- deriva. Tenerli in due posti significa che il giorno in cui se ne
-- corregge uno si finisce con due macchine dai permessi diversi.
--
-- REGOLA. Gli oggetti restano di proprieta' del superutente che esegue
-- questo file; `payroll_user` riceve i soli permessi DML. Non possedendo
-- le tabelle non puo' farci ALTER ne' DROP, quindi le migrazioni girano
-- da superutente. Conserva CREATE sullo schema, ma serve ai ripristini
-- (aaPanel e cpanel-restore-dump.sh girano come payroll_user), non al DDL
-- sulle tabelle esistenti: vedi permessi.sql.
--
-- Fino al 2026-09-12 qui c'era un blocco DO che passava la proprieta'
-- di tutti gli oggetti a `payroll_user`, per dargli i diritti DDL e far
-- girare le migrazioni con l'utente dell'applicazione. Nasceva da una
-- diagnosi sbagliata dell'incidente del 2026-09-09 ("must be owner of
-- table"): la causa vera era lo script di deploy che non controllava
-- l'esito del psql e proseguiva su una migrazione fallita, non la
-- proprieta' delle tabelle. Il blocco e' stato rimosso, e
-- `owner_payroll_user.sql` e' sostituito da `proprieta_postgres.sql`,
-- che fa l'opposto.
--
-- \ir = include relativo a QUESTO file: funziona da qualunque
-- directory si lanci psql.
-- ============================================================

\ir permessi.sql

-- ============================================================
-- SEED — app_settings: NESSUNO.
-- Le chiavi vive sono camelCase (coefficienti, csvDefaults, tags, …
-- vedi whitelist ALLOWED_SETTINGS_KEYS in routes/settings.ts) e vengono
-- create dall'app: il client ha i default in constants/ e le salva al
-- primo "Salva impostazioni"; last_import_* le scrive il server all'import.
-- (Il vecchio seed usava chiavi snake_case morte: coefficienti_scorporo,
-- csv_defaults — mai lette dall'app. Rimosse.)
-- ============================================================

-- ============================================================
-- SEED — template certificato di default (UUID fissi, idempotenti)
-- ============================================================

INSERT INTO templati_certificato (id, nome, struttura_json, attivo)
VALUES (
  '00000000-0000-0000-0000-0000000c0001',
  'Certificato giuridico-stipendiale',
  '{
    "bollo": { "testo": "MARCA DA BOLLO DA EURO 16,00\nASSOLTA TRAMITE BONIFICO" },
    "intestazione": {
      "protocollo": "REG.TO AL N. {{protocollo}}",
      "posizione": "Pos: {{sigla_operatore}}/Stipendi"
    },
    "titolo": "Si certifica",
    "corpo": [
      "che [[il Sig.|la Sig.ra]] {{anagrafica.cognome}} {{anagrafica.nome}}, [[nato|nata]] a {{anagrafica.luogo_nascita}} il {{anagrafica.data_nascita}}, codice fiscale {{anagrafica.codice_fiscale}}, è [[dipendente|dipendente]] di questa Università con contratto di lavoro subordinato a tempo indeterminato, a decorrere dal {{anagrafica.inizio_rapporto}};",
      "che [[il Sig.|la Sig.ra]] {{anagrafica.cognome}} {{anagrafica.nome}} è attualmente [[inquadrato|inquadrata]] come {{anagrafica.inquadramento_label}}, settore {{anagrafica.settore}}, C.C.N.L. comparto Università;",
      "che [[il Sig.|la Sig.ra]] {{anagrafica.cognome}} {{anagrafica.nome}} percepisce (con riferimento al cedolino di {{periodo_label}}) emolumenti come di seguito specificato:"
    ],
    "tabellaEmolumenti": [
      { "voce": "Retribuzione lorda", "segno": "(+)", "src": "teo.stipendio" },
      { "voce": "IIS Conglobata", "segno": "(+)", "src": "teo.iis" },
      { "voce": "I.V.C.", "segno": "(+)", "src": "teo.ivc" },
      { "voce": "Differenziale indiv. Stipendio", "segno": "(+)", "src": "teo.diff_stip" },
      { "voce": "Differenziale indiv. IIS Conglobata", "segno": "(+)", "src": "teo.diff_iis" },
      { "voce": "Ritenute fiscali", "segno": "(-)", "src": "cert.ritenute_fiscali" },
      { "voce": "Ritenute previdenziali ed assistenziali", "segno": "(-)", "src": "cert.ritenute_previdenziali" },
      { "voce": "Importo al netto delle ritenute di legge", "segno": "(=)", "src": "cert.netto_ritenute_legge", "bold": true }
    ],
    "testoExtraerariali": "su tale importo gravano le seguenti ritenute extra-erariali:",
    "testoNetto": "Per un importo netto a pagare di {{netto_pagare_label}}.",
    "chiusura": "Si rilascia per gli usi consentiti.",
    "luogoData": "Napoli, {{data_rilascio}}.",
    "firma": [
      "Il Dirigente della Ripartizione",
      "Economico Patrimoniale",
      "(dott. {{dirigente}})"
    ],
    "matchTeoriche": [
      { "field": "stipendio", "keywords": ["stipendio classe"] },
      { "field": "diff_stip", "keywords": ["differenziale indiv. stipendio"] },
      { "field": "diff_iis",  "keywords": ["differenziale indiv. iis"] },
      { "field": "iis",       "keywords": ["iis conglobata"] },
      { "field": "ivc",       "keywords": ["vacanza", "i.v.c"] }
    ],
    "inquadramentoMap": {
      "Area dei Collaboratori": "Collaboratore",
      "Area degli Operatori": "Operatore",
      "Area dei Funzionari": "Funzionario",
      "Area Elevate Professionalità": "Elevata Professionalità"
    },
    "extraRename": {
      "Trattenuta sindacale": "Trattenuta Sindacale",
      "Quota C.R.A.L.": "CRAL",
      "Cessione V": "Cessione V"
    }
  }'::jsonb,
  TRUE
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO templati_certificato (id, nome, struttura_json, attivo)
VALUES (
  '00000000-0000-0000-0000-0000000c0002',
  'Certificato semplificato (aggregati)',
  '{
    "tabellaEmolumenti": [
      { "voce": "Retribuzioni lorde",     "segno": "(+)", "src": "cert.lordo_teorico" },
      { "voce": "Ritenute fiscali",       "segno": "(-)", "src": "cert.ritenute_fiscali" },
      { "voce": "Ritenute previdenziali", "segno": "(-)", "src": "cert.ritenute_previdenziali" },
      { "voce": "Importo al netto delle ritenute di legge", "segno": "(=)", "src": "cert.netto_ritenute_legge", "bold": true }
    ]
  }'::jsonb,
  TRUE
)
ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- VERIFICA FINALE — deve elencare 17 tabelle
-- ============================================================
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY table_name;
