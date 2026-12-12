import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chiaveRateLimit, creaRegistroSuperamenti, utenteDaChiave } from './rateLimit.js'

const UTENTE = '11111111-2222-3333-4444-555555555555'
const firmaValida  = (t: string) => {
  if (t !== 'buono') throw new Error('invalid signature')
  return { sub: UTENTE }
}

test('chiaveRateLimit: token con firma valida → chiave per utente', () => {
  assert.equal(chiaveRateLimit('Bearer buono', '10.0.0.1', firmaValida), `u:${UTENTE}`)
})

test('chiaveRateLimit: token falso, scaduto o assente → chiave per IP', () => {
  assert.equal(chiaveRateLimit('Bearer falso', '10.0.0.1', firmaValida), 'ip:10.0.0.1')
  assert.equal(chiaveRateLimit(undefined, '10.0.0.1', firmaValida), 'ip:10.0.0.1')
  assert.equal(chiaveRateLimit('Basic abc', '10.0.0.1', firmaValida), 'ip:10.0.0.1')
  assert.equal(chiaveRateLimit('Bearer buono', '10.0.0.1', () => ({ sub: '' })), 'ip:10.0.0.1')
})

test('chiaveRateLimit: due utenti sullo stesso IP hanno contatori distinti', () => {
  const firma = (t: string) => ({ sub: t })
  const a = chiaveRateLimit('Bearer utente-a', '193.0.0.1', firma)
  const b = chiaveRateLimit('Bearer utente-b', '193.0.0.1', firma)
  assert.notEqual(a, b)
})

test('utenteDaChiave', () => {
  assert.equal(utenteDaChiave(`u:${UTENTE}`), UTENTE)
  assert.equal(utenteDaChiave('ip:10.0.0.1'), null)
})

test('creaRegistroSuperamenti: una sola registrazione per chiave e finestra', () => {
  let ora = 0
  const daRegistrare = creaRegistroSuperamenti(60_000, () => ora)
  assert.equal(daRegistrare('u:a'), true)
  for (let i = 0; i < 50; i++) { ora += 100; assert.equal(daRegistrare('u:a'), false) }
  assert.equal(daRegistrare('u:b'), true)          // altra chiave: indipendente
  ora = 60_000
  assert.equal(daRegistrare('u:a'), true)          // finestra passata
})
