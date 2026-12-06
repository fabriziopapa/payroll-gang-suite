// ============================================================
// PAYROLL GANG SUITE — Id fissi e validazione degli UUID
//
// setup.sql e le migrazioni creano righe con id scritti a mano (es. i due
// template di certificato predefiniti 00000000-0000-0000-0000-0000000c0001
// e …0c0002). Non sono UUID conformi alla RFC 9562: Postgres li accetta, ma
// zod 4 `z.string().uuid()` no. Con l'aggiornamento a zod 4 (26.12.06.S)
// GET /templati-certificato/:id e POST /certificati avrebbero risposto 400
// proprio sui template di serie.
//
// Regola: gli id si validano con `z.guid()` (8-4-4-4-12 esadecimali, come
// faceva zod 3), mai con `.uuid()`. Questo test la difende in due modi:
//   1. nessun file sorgente usa `.uuid(` di zod;
//   2. ogni id fisso trovato negli SQL passa `z.guid()`.
// ============================================================

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

const SRC    = dirname(fileURLToPath(import.meta.url))
const SERVER = join(SRC, '..')

function fileTs(dir: string): string[] {
  return readdirSync(dir).flatMap(n => {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) return fileTs(p)
    return p.endsWith('.ts') && !p.endsWith('.test.ts') ? [p] : []
  })
}

function fileSql(dir: string): string[] {
  return readdirSync(dir).filter(n => n.endsWith('.sql')).map(n => join(dir, n))
}

const UUID_LETTERALE = /'([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})'/g

test('nessun sorgente valida gli id con .uuid() di zod (usare z.guid())', () => {
  const colpevoli = fileTs(SRC)
    .filter(f => /\.uuid\(/.test(readFileSync(f, 'utf8')))
    .map(f => relative(SERVER, f))
  assert.deepEqual(colpevoli, [])
})

test('gli id fissi di setup.sql e delle migrazioni passano la validazione degli id', () => {
  const sql = [...fileSql(join(SERVER, 'sql')), ...fileSql(join(SRC, 'db', 'migrations'))]
  const id = new Set<string>()
  for (const f of sql) for (const m of readFileSync(f, 'utf8').matchAll(UUID_LETTERALE)) id.add(m[1]!)

  // I template predefiniti devono esserci: se spariscono, il test va rivisto.
  assert.ok(id.has('00000000-0000-0000-0000-0000000c0001'), 'template predefinito 1 non trovato negli SQL')
  assert.ok(id.has('00000000-0000-0000-0000-0000000c0002'), 'template predefinito 2 non trovato negli SQL')

  const rifiutati = [...id].filter(x => !z.guid().safeParse(x).success)
  assert.deepEqual(rifiutati, [])
})
