// Test del provvedimento: salvataggio con/senza flag "conserva" e CSV HR.
// Dati SINTETICI: nessun nominativo, matricola o numero reale.
// Si lanciano con:  npm test --workspace=client

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  conservaEstremi, normalizeProvvedimento, normalizeProvvedimentoSalvataggio,
  idProvvedimentoRichiesto, idProvvedimentoMancante, provvedimentoPerFileHr,
  gruppiSenzaIdProvvedimento, IdProvvedimentoMancanteError,
} from './provvedimento.ts'
import { buildCsvRows, serializeCsv } from './biz.ts'
import { buildPdfFragment } from './pdfBuilder.ts'
import type { DettaglioLiquidazione, Nominativo } from '../types/index.ts'

const PIENO = {
  identificativoProvvedimento: '25994',
  tipoProvvedimento:           '029',
  numeroProvvedimento:         '900006',
  dataProvvedimento:           '2026-09-02',
}

function gruppo(over: Partial<DettaglioLiquidazione> = {}): DettaglioLiquidazione {
  return {
    id: 'g1', colore: '#000', nomeDescrittivo: 'test', voce: '00299', capitolo: '000229',
    competenzaLiquidazione: '10/2026', dataCompetenzaVoce: '2026-10-31',
    flagScorporo: false, riferimentoCedolino: 'TL@TEST@',
    identificativoProvvedimento: '', tipoProvvedimento: '', numeroProvvedimento: '', dataProvvedimento: '',
    aliquota: 0, parti: 0, flagAdempimenti: 0, idContrattoCSA: '', centroCosto: '', note: '',
    ...over,
  }
}
const NOM = {
  id: 'n1', matricola: '900001', cognomeNome: 'ROSSI Mario', ruolo: 'ND', druolo: '',
  dettaglioId: 'g1', importoLordo: 1, origine: 'manuale',
} as unknown as Nominativo

/** Le quattro colonne del provvedimento (5a-8a) della prima riga del CSV HR. */
function colonneProv(det: DettaglioLiquidazione): string {
  const riga = serializeCsv(buildCsvRows([det], [NOM], {}), ',').split(/\r?\n/)[1]!
  return riga.split(';').slice(4, 8).join(';')
}

test('flag assente = ON (gruppi salvati prima della 26.10.13)', () => {
  assert.equal(conservaEstremi({}), true)
  assert.equal(conservaEstremi({ conservaEstremiProvvedimento: false }), false)
})

test('salvataggio con il flag: si conservano ID e estremi, ID a 9 cifre', () => {
  assert.deepEqual(normalizeProvvedimentoSalvataggio(PIENO, true), { ...PIENO, identificativoProvvedimento: '000025994' })
})

test('salvataggio senza il flag: come prima, vince l\'ID', () => {
  assert.deepEqual(normalizeProvvedimentoSalvataggio(PIENO, false), normalizeProvvedimento(PIENO))
  assert.deepEqual(normalizeProvvedimentoSalvataggio(PIENO, false), {
    identificativoProvvedimento: '000025994', tipoProvvedimento: '', numeroProvvedimento: '', dataProvvedimento: '',
  })
})

test('placeholder storici di soli zeri valgono vuoto anche con il flag', () => {
  const r = normalizeProvvedimentoSalvataggio({ identificativoProvvedimento: '000000000', tipoProvvedimento: '000' }, true)
  assert.equal(r.identificativoProvvedimento, '')
  assert.equal(r.tipoProvvedimento, '')
})

test('CSV HR: gruppo con ID ed estremi salvati -> esce solo l\'ID', () => {
  const det = gruppo({ ...normalizeProvvedimentoSalvataggio(PIENO, true), conservaEstremiProvvedimento: true })
  assert.equal(det.numeroProvvedimento, '900006')         // salvato...
  assert.equal(colonneProv(det), '000025994;;;')         // ...ma non esportato
})

// ── 26.12.12: nel file HR solo l'ID; obbligatorio con numero o data ──

test('file HR: numero e data senza ID -> il file NON si fa (prima uscivano gli estremi)', () => {
  const det = gruppo({ tipoProvvedimento: '029', numeroProvvedimento: '900006', dataProvvedimento: '2026-09-02' })
  assert.throws(() => colonneProv(det), (e: unknown) =>
    e instanceof IdProvvedimentoMancanteError && e.gruppi.length === 1 && e.gruppi[0]!.id === 'g1')
})

test('file HR: basta il numero, o basta la data, per rendere obbligatorio l\'ID', () => {
  assert.equal(idProvvedimentoRichiesto({ numeroProvvedimento: '900006' }), true)
  assert.equal(idProvvedimentoRichiesto({ dataProvvedimento: '2026-09-02' }), true)
  assert.throws(() => colonneProv(gruppo({ numeroProvvedimento: '900006' })), IdProvvedimentoMancanteError)
  assert.throws(() => colonneProv(gruppo({ dataProvvedimento: '2026-09-02' })), IdProvvedimentoMancanteError)
})

test('file HR: il solo tipo (029 precompilato) non rende obbligatorio l\'ID', () => {
  assert.equal(idProvvedimentoRichiesto({ tipoProvvedimento: '029' }), false)
  assert.equal(colonneProv(gruppo({ tipoProvvedimento: '029' })), ';;;')
})

test('file HR: solo ID -> ID a 9 cifre, tre colonne vuote', () => {
  assert.equal(colonneProv(gruppo({ identificativoProvvedimento: '25994' })), '000025994;;;')
})

test('file HR: ID con numero e data -> esce solo l\'ID', () => {
  assert.equal(colonneProv(gruppo({ ...PIENO })), '000025994;;;')
})

test('file HR: ID di soli zeri vale come mancante', () => {
  const det = gruppo({ identificativoProvvedimento: '000000000', numeroProvvedimento: '900006' })
  assert.equal(idProvvedimentoMancante(det), true)
  assert.throws(() => colonneProv(det), IdProvvedimentoMancanteError)
})

test('file HR: provvedimentoPerFileHr non restituisce mai gli estremi', () => {
  for (const p of [PIENO, { ...PIENO, identificativoProvvedimento: '' }, {}, { tipoProvvedimento: '029' }]) {
    const r = provvedimentoPerFileHr(p)
    assert.deepEqual([r.tipoProvvedimento, r.numeroProvvedimento, r.dataProvvedimento], ['', '', ''])
  }
})

test('gruppiSenzaIdProvvedimento: elenco preciso, solo gruppi con nominativi', () => {
  const g1 = gruppo({ id: 'g1', nomeDescrittivo: 'OVT', numeroProvvedimento: '900006', dataProvvedimento: '2026-09-02', tipoProvvedimento: '029' })
  const g2 = gruppo({ id: 'g2', nomeDescrittivo: 'Vuoto', numeroProvvedimento: '900007' })   // nessun nominativo
  const g3 = gruppo({ id: 'g3', nomeDescrittivo: 'Con ID', ...PIENO })
  const g4 = gruppo({ id: 'g4', nomeDescrittivo: 'Senza provv.' })
  const noms = [{ dettaglioId: 'g1' }, { dettaglioId: 'g1' }, { dettaglioId: 'g3' }, { dettaglioId: 'g4' }]
  const r = gruppiSenzaIdProvvedimento([g1, g2, g3, g4], noms)
  assert.deepEqual(r.map(g => [g.id, g.nominativi, g.numeroProvvedimento, g.dataProvvedimento, g.tipoProvvedimento]),
    [['g1', 2, '900006', '2026-09-02', '029']])
})

test('file HR: un gruppo bloccato ferma tutto il file, anche se gli altri sono a posto', () => {
  const ok  = gruppo({ id: 'g1', identificativoProvvedimento: '25994' })
  const ko  = gruppo({ id: 'g2', numeroProvvedimento: '900006' })
  const nom2 = { ...NOM, id: 'n2', dettaglioId: 'g2' } as Nominativo
  assert.throws(() => buildCsvRows([ok, ko], [NOM, nom2], {}), (e: unknown) =>
    e instanceof IdProvvedimentoMancanteError && e.gruppi.map(g => g.id).join() === 'g2')
  assert.equal(buildCsvRows([ok], [NOM, nom2], {}).length, 1)   // il solo gruppo a posto si esporta
})

test('CSV HR: nessun provvedimento -> quattro colonne vuote', () => {
  assert.equal(colonneProv(gruppo()), ';;;')
})

test('PDF comunicazione: numero e data del provvedimento, data in GG/MM/AAAA', () => {
  const det = gruppo({ ...normalizeProvvedimentoSalvataggio(PIENO, true) })
  const html = buildPdfFragment({
    det, noms: [], campi: ['provvedimento', 'dataCompetenzaVoce'],
    descVoce: '', descCapitolo: '', coefficienti: {},
  })
  assert.match(html, /n\. 900006 del 02\/09\/2026/)
  assert.match(html, /31\/10\/2026/)
  assert.doesNotMatch(html, /2026-09-02/)
})
