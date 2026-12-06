// ============================================================
// PAYROLL GANG SUITE — Errori del database senza i valori della query
//
// Da drizzle-orm 0.44 ogni errore del driver arriva avvolto in un
// DrizzleQueryError, il cui messaggio e'
//   «Failed query: <sql>\nparams: <valori>»
// cioe' con TUTTI i valori della query (matricola, nominativo, periodo,
// importi…) e con il codice SQLSTATE spostato in `cause`. Loggato o salvato
// cosi' com'e', porta i dati personali in chiaro nei log di PM2 e in
// import_log.
//
// `senzaValori` lo sostituisce con un ErroreDatabase che ha il messaggio di
// PostgreSQL (com'era prima di drizzle 0.44), i campi del driver (code,
// severity, constraint_name…) tranne detail, che contiene i valori della
// riga, la query con i soli segnaposto e lo stack
// delle chiamate. Il logger lo applica a ogni argomento (app.ts, hook
// logMethod); chi salva un messaggio d'errore usa `messaggioErrore`.
// ============================================================

import { DrizzleQueryError } from 'drizzle-orm'

/**
 * Campi del driver da non copiare. query/parameters/args/types: con l'opzione
 * debug di postgres.js contengono i valori. detail: PostgreSQL ci mette i
 * valori della riga («Key (matricola)=(…) already exists»); per capire cosa e'
 * successo restano code, constraint_name, table_name e column_name.
 */
const ESCLUSI = new Set(['query', 'params', 'parameters', 'args', 'types', 'detail'])

export class ErroreDatabase extends Error {
  /** SQL della query fallita, con i segnaposto ($1, $2…) e senza valori. */
  readonly query: string

  constructor(origine: DrizzleQueryError) {
    const causa: unknown = origine.cause
    super(causa instanceof Error ? causa.message : 'Failed query')
    this.name = 'ErroreDatabase'
    if (causa !== null && typeof causa === 'object') {
      for (const [k, v] of Object.entries(causa)) {
        if (!ESCLUSI.has(k)) (this as unknown as Record<string, unknown>)[k] = v
      }
    }
    this.query = origine.query
    // La prima riga dello stack ripete il messaggio, cioe' i valori: restano solo le righe «at …».
    const chiamate = (origine.stack ?? '').split('\n').filter(r => /^\s+at /.test(r))
    this.stack = [`${this.name}: ${this.message}`, ...chiamate].join('\n')
  }
}

/** Un DrizzleQueryError diventa ErroreDatabase; tutto il resto passa invariato. */
export function senzaValori(e: unknown): unknown {
  return e instanceof DrizzleQueryError ? new ErroreDatabase(e) : e
}

/**
 * Argomento di una chiamata al logger: l'errore stesso (`log.error(err)`)
 * oppure un oggetto che lo contiene a un livello (`log.warn({ err }, '…')`).
 * L'oggetto si copia solo se serve: l'originale non cambia.
 */
export function perLog(arg: unknown): unknown {
  if (arg instanceof DrizzleQueryError) return new ErroreDatabase(arg)
  if (arg === null || typeof arg !== 'object' || arg instanceof Error || Array.isArray(arg)) return arg
  let copia: Record<string, unknown> | undefined
  for (const [k, v] of Object.entries(arg)) {
    if (v instanceof DrizzleQueryError) (copia ??= { ...(arg as Record<string, unknown>) })[k] = new ErroreDatabase(v)
  }
  return copia ?? arg
}

/** Messaggio d'errore da salvare o mostrare: mai i valori di una query. */
export function messaggioErrore(e: unknown, ripiego = 'Errore sconosciuto'): string {
  const m = (senzaValori(e) as { message?: unknown } | null)?.message
  return typeof m === 'string' && m !== '' ? m : ripiego
}
