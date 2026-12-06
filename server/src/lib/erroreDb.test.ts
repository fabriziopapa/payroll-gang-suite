import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DrizzleQueryError } from 'drizzle-orm'
import { ErroreDatabase, messaggioErrore, perLog, senzaValori } from './erroreDb.js'

// Errore come lo produce postgres.js: campi del server enumerabili, query e
// parametri non enumerabili (enumerabili solo con l'opzione debug).
function erroreDriver(): Error {
  const e = new Error('value too long for type character varying(10)')
  e.name = 'PostgresError'
  Object.assign(e, {
    severity: 'ERROR', code: '22001', routine: 'varchar',
    detail: 'Key (matricola)=(MATR1234567890) already exists.', constraint_name: 'certificati_matricola_key', table_name: 'certificati',
  })
  Object.defineProperty(e, 'parameters', { value: ['ROSSI MARIO'], enumerable: true })
  return e
}
const QUERY = 'insert into "certificati" ("matricola", "nominativo") values ($1, $2)'
const fallita = () => new DrizzleQueryError(QUERY, ['MATR1234567890', 'ROSSI MARIO'], erroreDriver())

test('ErroreDatabase: niente valori in messaggio, stack e campi', () => {
  const e = senzaValori(fallita())
  assert.ok(e instanceof ErroreDatabase)
  const tutto = JSON.stringify({ ...e, message: e.message, stack: e.stack })
  assert.ok(!tutto.includes('MATR1234567890'), tutto)
  assert.ok(!tutto.includes('ROSSI MARIO'), tutto)
})

test('ErroreDatabase: messaggio di PostgreSQL, SQLSTATE e query con i segnaposto', () => {
  const e = senzaValori(fallita()) as ErroreDatabase & { code?: string; severity?: string }
  assert.equal(e.message, 'value too long for type character varying(10)')
  assert.equal(e.code, '22001')
  assert.equal(e.severity, 'ERROR')
  assert.equal((e as unknown as Record<string, unknown>)['constraint_name'], 'certificati_matricola_key')
  assert.equal((e as unknown as Record<string, unknown>)['table_name'], 'certificati')
  assert.equal((e as unknown as Record<string, unknown>)['detail'], undefined)
  assert.equal(e.query, QUERY)
  assert.match(e.stack ?? '', /^PostgresError: value too long|^ErroreDatabase: value too long/)
  assert.match(e.stack ?? '', /\n\s+at /)
})

test('senza causa: messaggio generico', () => {
  assert.equal((senzaValori(new DrizzleQueryError(QUERY, ['X'])) as Error).message, 'Failed query')
})

test('perLog: errore diretto e dentro un oggetto, senza toccare l\'originale', () => {
  assert.ok(perLog(fallita()) instanceof ErroreDatabase)
  const orig = { err: fallita(), utente: 'u1' }
  const pulito = perLog(orig) as { err: unknown; utente: string }
  assert.ok(pulito.err instanceof ErroreDatabase)
  assert.equal(pulito.utente, 'u1')
  assert.ok(orig.err instanceof DrizzleQueryError)
})

test('perLog: tutto il resto passa identico', () => {
  const err = new Error('X'); const obj = { a: 1 }; const arr = [fallita()]
  assert.equal(perLog(err), err)
  assert.equal(perLog(obj), obj)
  assert.equal(perLog(arr), arr)
  assert.equal(perLog('messaggio'), 'messaggio')
  assert.equal(perLog(null), null)
})

test('messaggioErrore', () => {
  assert.equal(messaggioErrore(fallita()), 'value too long for type character varying(10)')
  assert.equal(messaggioErrore(new Error('FILE_TOO_MANY_ROWS: 5000')), 'FILE_TOO_MANY_ROWS: 5000')
  assert.equal(messaggioErrore(undefined), 'Errore sconosciuto')
  assert.equal(messaggioErrore(new Error('')), 'Errore sconosciuto')
})
