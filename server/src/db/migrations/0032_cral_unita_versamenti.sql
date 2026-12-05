-- ============================================================
-- Migration 0032 — Modulo CRAL: unita' di misura, versato e restituito
--
-- 1. Unita' di misura in Parametri (kg, hg, g, litri, cl, ml, pezzi,
--    cassette e quelle che si aggiungono a mano). Ogni unita' ha una
--    grandezza (massa, volume, lunghezza o conteggio), il fattore rispetto
--    all'unita' base della sua grandezza (kg, l, m) e quanti decimali
--    ammette. I prodotti degli eventi la richiamano per codice: i codici
--    pz, cas, kg e lt sono quelli che le config salvate usano gia', quindi
--    gli eventi esistenti non cambiano.
-- 2. Biglietti (cral_richieste): l'importo versato e quello restituito,
--    accanto al vecchio «pagato» (che resta e vale «versato = importo»
--    finche' non si scrive un versato).
-- 3. Quote associative (cral_quote): l'importo restituito a chi ha
--    versato in piu'.
-- Il versato e il restituito degli ordini e dei campi stanno nei dati
-- JSON della scelta (cral_scelte.dati), validati dal server: nessuna
-- colonna nuova.
--
-- NON si applica a mano:   ./pgs-migra.sh applica
-- Gira come superutente. Additiva e idempotente: rilanciarla non cambia nulla.
-- ============================================================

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

ALTER TABLE cral_richieste ADD COLUMN IF NOT EXISTS versato INTEGER CONSTRAINT cral_richieste_versato CHECK (versato IS NULL OR versato >= 0);
ALTER TABLE cral_richieste ADD COLUMN IF NOT EXISTS reso    INTEGER CONSTRAINT cral_richieste_reso    CHECK (reso IS NULL OR reso >= 0);
ALTER TABLE cral_quote     ADD COLUMN IF NOT EXISTS reso    INTEGER CONSTRAINT cral_quote_reso        CHECK (reso IS NULL OR reso >= 0);

COMMENT ON TABLE cral_unita IS 'Modulo CRAL: unita di misura dei prodotti (Parametri). Grandezza, fattore rispetto all unita base (kg, l, m), decimali (26.12.05).';
COMMENT ON COLUMN cral_richieste.versato IS 'Centesimi versati; NULL = mai scritto (vale il vecchio pagato: versato = importo).';
COMMENT ON COLUMN cral_richieste.reso IS 'Centesimi restituiti a chi ha versato in piu.';
COMMENT ON COLUMN cral_quote.reso IS 'Centesimi restituiti a chi ha versato in piu.';
