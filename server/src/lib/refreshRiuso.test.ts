import { test } from 'node:test'
import assert from 'node:assert/strict'
import { esitoRiuso, TOLLERANZA_RIUSO_MS } from './refreshRiuso.js'

const adesso   = new Date('2026-12-06T12:00:00Z')
const traUnOra = new Date(adesso.getTime() + 3_600_000)
const fa = (ms: number) => new Date(adesso.getTime() - ms)

test('nessun token con quel selector: nessuna azione', () => {
  assert.equal(esitoRiuso(null, adesso), 'nessuno')
})

test('token ancora attivo (non revocato): nessuna azione', () => {
  assert.equal(esitoRiuso({ revokedAt: null, expiresAt: traUnOra }, adesso), 'nessuno')
})

test('token scaduto, anche se revocato da tempo: nessuna azione', () => {
  assert.equal(esitoRiuso({ revokedAt: fa(86_400_000), expiresAt: fa(1) }, adesso), 'nessuno')
})

test('revocato da pochi secondi: refresh concorrente di un\'altra scheda', () => {
  assert.equal(esitoRiuso({ revokedAt: fa(2_000), expiresAt: traUnOra }, adesso), 'tolleranza')
})

test('al limite della tolleranza si considera gia\' riuso', () => {
  assert.equal(esitoRiuso({ revokedAt: fa(TOLLERANZA_RIUSO_MS), expiresAt: traUnOra }, adesso), 'riuso')
})

test('revocato da tempo e ripresentato: riuso', () => {
  assert.equal(esitoRiuso({ revokedAt: fa(10 * 60_000), expiresAt: traUnOra }, adesso), 'riuso')
})
