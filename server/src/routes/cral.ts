// ============================================================
// PAYROLL GANG SUITE — Routes Modulo CRAL (/api/v1/cral)
//
// Solo admin (decisione del 27/10): menu e rotte nascosti e respinti per
// gli altri. Ogni modifica va nell'audit con ID e conteggi, mai nomi.
//
//   GET    /stato                              tutto lo stato del modulo
//   GET    /anagrafica?q=                      ricerca nell'anagrafica PGS (max 20)
//   POST   /file/leggi                         { nome, base64 } → { fogli } (non scrive nulla)
//   POST   /import/abbina                      { righe[] } → { esiti[] } (non scrive nulla)
//   POST   /import/conferma                    { file, operazioni[] } → { esito }
//   POST   /sedi | PATCH /sedi/:id             sedi di consegna
//   POST   /tipi | PATCH /tipi/:id             tipi di evento
//   POST   /tipologie | PATCH /tipologie/:id   tipologie di prodotto
//   POST   /confezioni | PATCH /confezioni/:id tipi di confezione (0031)
//   POST   /unita | PATCH /unita/:id           unita' di misura (0032: grandezza, fattore, decimali)
//   POST   /stati-evento | PATCH /stati-evento/:id   stati degli eventi (0030: nome, colore, regola, attivo)
//   PUT    /stati-evento/ordine                { ids[] } ordine degli stati
//   PUT    /parametri/tessera                  formato della tessera
//   POST   /soci                               nuova persona (anche per un evento)
//   PATCH  /soci/:id                           dati, tipologia, sede, tessera
//   PUT    /soci/:id/legami                    soci di un familiare
//   POST   /soci/stato                         { ids, azione } valida/rifiuta/rimetti/cessa/riattiva
//   POST   /soci/:id/riammetti                 rientro di un socio cessato (tessera)
//   POST   /soci/:id/collega                   «Trova in anagrafica PGS» { matricola }
//   POST   /soci/sposta                        { ids, sede }
//   POST   /iniziative | PUT /iniziative/:id   evento (config validata)
//   POST   /iniziative/:id/archivia            { archiviata }
//   POST   /iniziative/copia                   { da, evento, partecipanti[], scelte[] } copia di un evento (26.11.23)
//   Le scritture sulle persone di un evento rispettano la regola del suo stato (0030): 409 STATO_NON_PERMETTE
//   POST   /iniziative/:id/partecipanti        { aggiungi[], togli[] }
//   PATCH  /iniziative/:id/scelte/:socio       { dati, fonte? } (unione: null toglie)
//   POST   /iniziative/:id/scelte              { voci[] } import, predefinita
//   POST   /iniziative/:id/carichi             carico di biglietti
//   POST   /iniziative/:id/richieste           richiesta di biglietti
//   PATCH  /iniziative/:id/richieste/:rid      consegna, annulla, pagato, versato, restituito, sconto
//   PUT    /quote-anno/:anno                   { importo }
//   PATCH  /quote/:anno/:socio                 { modo?, mesi?, importi?, pagataIl?, versatoUnica?, reso?, note? }
//   POST   /quote/:anno/trattenuta             { mese } rata del mese per chi ha la trattenuta
//   POST   /quote/:anno/allinea                { voci[] } «Allinea soci»: quota dovuta, esente o non dovuta (0028)
//   POST   /soci/tipologia                     { ids, tipo } tipologia in blocco
//   POST   /soci/:id/passa-esterno             socio dipendente → socio esterno (nuovo ID EXT)
//   POST   /export/soci                        { ids } → Excel soci + familiari (stesse colonne del T6)
//   GET    /export/archivio?sezioni=           archivio JSON per un altro ambiente
//   POST   /lotti/archivio                     { file, archivio, sezioni } → lotto da validare
//   POST   /lotti/t6                           { file, righe } → lotto da validare
//   GET    /rubrica/cerca                      ?socio | ?matricola | ?cognome&nome → email dalla rubrica d'Ateneo (solo lettura)
//   GET    /rubrica/stato                      [?prova=1] connessione e scadenza dei certificati
//   POST   /lotti/t7                           { file, righe } quote versate → lotto da validare
//   POST   /export/quote                       { anno, ids } → Excel delle quote (stesse colonne del T7)
//   GET    /lotti | GET /lotti/:id             lotti e variazioni
//   PATCH  /lotti/:id                          accetta/scarta (voci o intera sezione)
//   POST   /lotti/:id/applica | /scarta        applica le accettate | scarta il lotto
//   POST   /lotti/:id/prova                    applica e annulla: dice cosa succederebbe (26.11.14.4)
// ============================================================

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../middleware/authenticate.js'
import { PgCralRepository } from '../db/repositories/PgCralRepository.js'
import { PgAuditRepository } from '../db/repositories/PgAuditRepository.js'
import type { CralErrore, CralOperazioneImport, CralPatchContatti, CralQuotaRow } from '../db/IRepository.js'
import {
  abbina, allineaQuoteSchema, azioneVietata, azioniScelta, copiaEventoSchema, erroreAllinea, erroreDati, erroreIniziativa, erroreLuogo, iniziativaSchema, statoEventoSchema,
  unitaSchema, type UnitaMisura, type AzioneEvento, parametriTesseraSchema, riga, sceltaSchema, scontoPersonale,
  unisciDati, usiTolti, type AnagraficaCral, type DatiScelta, type ConfigEvento, type Modalita,
} from '../lib/cral.js'
import { leggiFogli, MAX_BYTE_FILE } from '../services/cral/fogli.js'
import { MODALITA_MODELLO, TRACCIATI_MODELLO, costruisciModello, scriviModello } from '../services/cral/modelli.js'
import { COLONNE_ELENCO, elencoSoci, foglioQuote, foglioSoci, type ColonnaElenco } from '../services/cral/esporta.js'
import {
  SEZIONI, archivioSchema, confrontaArchivio, confrontaT6, confrontaT7, conteggi, modelloExportArch, personaDaRiga, rigaT6Schema, rigaT7Schema, type Sezione,
  archivioDaStato,
} from '../lib/cralLotti.js'
import { readFileSync } from 'node:fs'
import { PgAnagraficheRepository } from '../db/repositories/PgAnagraficheRepository.js'
import { RubricaNonRaggiungibile, rubricaAteneo, statoCertificati } from '../services/rubrica/rubricaAteneo.js'
import { trovaInRubrica, type EsitoRubrica } from '../services/rubrica/trova.js'
import { ID_ESIGENZE, ID_ORIGINI, contattabile, perWhatsapp, type PatchAlimentari, type PatchContatti } from '../lib/cralContatti.js'
import { clientIp } from '../lib/clientIp.js'

const VERSIONE = (() => {
  try { return String(JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version ?? '') } catch { return '' }
})()
/** Nome dell'ambiente (pre-produzione, produzione): PGS_AMBIENTE, altrimenti il dominio. */
const ambienteDi = (r: FastifyRequest) => (process.env['PGS_AMBIENTE']?.trim() || r.hostname || 'PGS').slice(0, 80)
const MAX_BYTE_ARCHIVIO = 40 * 1024 * 1024

const ID_PERSONA = z.string().regex(/^([0-9]{1,10}|EXT-[0-9]{4,6}|FAM-[0-9]{4,6})$/)
const ID_SEDE    = z.string().regex(/^[A-Z0-9]{1,12}$/)
const ID_TIPO    = z.string().regex(/^[A-Z0-9]{1,10}$/)
const UUID       = z.guid()
const DATA       = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const MATRICOLA  = z.string().regex(/^\d{1,10}$/)
const TESSERA    = z.string().trim().max(30).regex(/^[A-Za-z0-9 ._/-]*$/)
const EMAIL      = z.string().trim().max(254).refine(s => !s || /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[A-Za-z]{2,}$/.test(s), 'email')
const TELEFONO   = z.string().regex(/^(\+[1-9]\d{6,14})?$/)
const CONTATTI   = z.object({
  telefono: TELEFONO.optional(), waId: z.string().regex(/^([1-9]\d{6,14})?$/).optional(),
  consenso: z.enum(['NO', 'SI', 'REVOCATO']).optional(), consensoIl: DATA.nullable().optional(), origine: z.enum(ID_ORIGINI).nullable().optional(),
  revocatoIl: DATA.nullable().optional(), whatsapp: z.enum(['SI', 'NO', 'NV']).optional(), waIl: DATA.nullable().optional(),
}).strict()
const ALIMENTARI = z.object({
  consenso: z.boolean().optional(), consensoIl: DATA.nullable().optional(), esigenze: z.array(z.enum(ID_ESIGENZE)).max(10).optional(),
  allergie: z.string().trim().max(300).regex(/^[^\u0000-\u001f]*$/).optional(),
}).strict()
// 26.12.15: lo stesso schema dell'archivio v2 (lib/cralLotti.ts)
const MODELLO_EXPORT = modelloExportArch
const ANNO       = z.coerce.number().int().min(2000).max(2100)
const MAX_IDS    = 5000

const STATO_HTTP: Record<CralErrore, number> = {
  TESSERA_DOPPIA: 409, TESSERA_FORMATO: 400, MATRICOLA_GIA_SOCIO: 409, NOME_GIA_USATO: 409, SOCIO_NON_TROVATO: 404,
  SEDE_SCONOSCIUTA: 400, LEGAME_NON_VALIDO: 400, STATO_NON_VALIDO: 409, SUFFISSI_ESAURITI: 409, TIPO_SCONOSCIUTO: 400,
  LOTTO_NON_TROVATO: 404, LOTTO_CHIUSO: 409, LOTTO_SOLO_PROVA: 409, OCCUPATO: 409,
  TELEFONO_NON_VALIDO: 400, TELEFONO_MANCANTE: 400, CONSENSO_REVOCATO: 409, DATA_NON_VALIDA: 400,
  STATO_SCONOSCIUTO: 400, EVENTO_NON_TROVATO: 404,
  SOLO_FILE_CIFRATO: 409, LOTTO_DA_DECIDERE: 409, NIENTE_DA_APPLICARE: 409, DESTINAZIONE_NON_VUOTA: 409,
}
const eErrore = (x: unknown): x is CralErrore => typeof x === 'string' && x in STATO_HTTP

export async function cralRoutes(app: FastifyInstance): Promise<void> {
  const repo      = new PgCralRepository(app.db)
  const auditRepo = new PgAuditRepository(app.db)
  const admin     = { preHandler: [app.authenticate, requireAdmin] }
  const uid       = (r: FastifyRequest) => r.user?.id ?? null

  // Audit NON best-effort: se non si registra, l'operazione risponde errore.
  async function audit(request: FastifyRequest, azione: string, entitaId: string | undefined, dettagli: Record<string, unknown>) {
    await auditRepo.log({ userId: request.user?.id, azione, entita: 'cral', entitaId, dettagli, ip: clientIp(request) })
  }
  const errore = (reply: FastifyReply, e: CralErrore) => reply.code(STATO_HTTP[e]).send({ error: e })

  // ── Lettura ────────────────────────────────────────────────
  app.get('/stato', admin, async (_request, reply) => reply.send(await repo.stato()))

  app.get('/anagrafica', admin, async (request, reply) => {
    const { q } = z.object({ q: z.string().trim().min(2).max(60) }).parse(request.query)
    const righe = await repo.cercaAnagrafica(q, 20)
    return reply.send({ risultati: righe.map(a => ({ ...a, cognome: a.cognome ?? a.cognNome ?? '', nome: a.nome ?? '' })) })
  })

  // ── Rubrica d'Ateneo (26.11.11.3) ─────────────────────────
  // Solo lettura: propone l'email, non scrive nulla (si salva dalla scheda).
  // Per matricola: idAb dell'anagrafica PGS, poi codice fiscale (che resta
  // qui: nella risposta non c'e'), poi cognome e nome. Nell'audit mai l'email.
  const anagRepo = new PgAnagraficheRepository(app.db)
  app.get('/rubrica/cerca', admin, async (request, reply) => {
    const q = z.object({ socio: ID_PERSONA.optional(), matricola: MATRICOLA.optional(), cognome: riga(100).optional(), nome: riga(100).optional() })
      .refine(x => x.socio || x.matricola || (x.cognome ?? '').length >= 2, 'serve socio, matricola o cognome').parse(request.query)
    let matricola = q.matricola ?? null, cognome = q.cognome ?? '', nome = q.nome ?? ''
    if (q.socio) {
      const s = await repo.socio(q.socio)
      if (!s) return errore(reply, 'SOCIO_NON_TROVATO')
      matricola = s.matricola ?? null; cognome = s.cognome; nome = s.nome
    }
    const a = matricola ? (await repo.cercaAnagrafica(matricola, 5)).find(x => x.matricola === matricola) : undefined
    if (a) { cognome ||= a.cognome ?? ''; nome ||= a.nome ?? '' }
    let r: EsitoRubrica
    try {
      r = a?.idAb ? await trovaInRubrica(rubricaAteneo, { idAb: a.idAb }) : { esito: 'NON_TROVATA' }
      if (r.esito !== 'TROVATA') {
        // il codice fiscale solo se l'idAb non basta, e solo per l'abbinamento
        const codFisc = matricola ? (await anagRepo.getCodFisByMatricole([matricola]))[matricola] ?? null : null
        r = await trovaInRubrica(rubricaAteneo, { codFisc, cognome, nome })
      }
    } catch (e) {
      if (e instanceof RubricaNonRaggiungibile) {
        request.log.warn({ motivo: e.motivo }, 'rubrica d\'Ateneo non raggiungibile')
        return reply.code(502).send({ error: 'RUBRICA_NON_RAGGIUNGIBILE', motivo: e.motivo })
      }
      throw e
    }
    await audit(request, 'CRAL_RUBRICA_CONSULTATA', q.socio ?? matricola ?? undefined, {
      per: q.socio ? 'socio' : matricola ? 'matricola' : 'nome', esito: r.esito, ...(r.esito === 'TROVATA' ? { come: r.come } : {}), ...(r.esito === 'CANDIDATI' ? { candidati: r.candidati.length } : {}),
    })
    return reply.send(r)
  })
  // Stato della connessione e dei certificati (avviso di scadenza); `prova=1` fa una richiesta vera.
  app.get('/rubrica/stato', admin, async (request, reply) => {
    const { prova } = z.object({ prova: z.enum(['1']).optional() }).parse(request.query)
    if (prova) { try { await rubricaAteneo.verifica() } catch { /* l'esito e' nello stato */ } }
    return reply.send(statoCertificati())
  })

  // ── File e import del libro soci ──────────────────────────
  app.post('/file/leggi', { ...admin, bodyLimit: Math.ceil(MAX_BYTE_FILE * 1.4) + 4096 }, async (request, reply) => {
    const b = z.object({ nome: riga(200, 1), base64: z.string().min(4).max(Math.ceil(MAX_BYTE_FILE * 1.37)) }).parse(request.body)
    let fogli: Record<string, string[][]>
    try { fogli = leggiFogli(b.nome, Buffer.from(b.base64, 'base64')) }
    catch (e) {
      const m = e instanceof Error ? e.message : ''
      if (m === 'FILE_TROPPO_GRANDE') return reply.code(413).send({ error: m })
      return reply.code(400).send({ error: m === 'FORMATO_NON_SUPPORTATO' ? m : 'FILE_NON_LEGGIBILE' })
    }
    await audit(request, 'CRAL_FILE_LETTO', undefined, {
      file: b.nome, fogli: Object.keys(fogli).length, righe: Object.values(fogli).reduce((a, f) => a + f.length, 0),
    })
    return reply.send({ fogli })
  })

  app.post('/import/abbina', admin, async (request, reply) => {
    const b = z.object({
      righe: z.array(z.object({
        i: z.number().int().min(0), nominativo: z.string().max(200), matricola: z.string().max(20).optional(), nascita: DATA.optional(),
      })).min(1).max(MAX_IDS),
    }).parse(request.body)
    const anag: AnagraficaCral[] = await repo.anagrafica()
    const perMatricola = new Map(anag.map(a => [a.matricola, a]))
    await audit(request, 'CRAL_IMPORT_ABBINAMENTO', undefined, { righe: b.righe.length })
    return reply.send({ esiti: b.righe.map(r => abbina(r, anag, perMatricola)) })
  })

  const PERSONA_IMPORT = {
    cognome: riga(100, 1), nome: riga(100), nascita: DATA.nullable(), email: EMAIL, sede: ID_SEDE.nullable(),
    tessera: TESSERA, atipico: z.boolean(), nota: riga(300), telefono: TELEFONO.optional(),
  }
  app.post('/import/conferma', admin, async (request, reply) => {
    const b = z.object({
      file: riga(200, 1),
      operazioni: z.array(z.discriminatedUnion('op', [
        z.object({ op: z.literal('aggiorna'), socio: ID_PERSONA, sede: ID_SEDE.nullable().optional(), tessera: TESSERA.optional(), atipico: z.boolean().optional(), nota: riga(300).optional(), telefono: TELEFONO.optional() }),
        z.object({ op: z.literal('nuovoPgs'), matricola: MATRICOLA, tipo: z.enum(['SD', 'EST']), ...PERSONA_IMPORT }),
        z.object({ op: z.literal('nuovoEsterno'), tipo: z.enum(['SE', 'EST']), ...PERSONA_IMPORT }),
        z.object({ op: z.literal('cessa'), socio: ID_PERSONA, nota: riga(300).optional() }),
      ])).min(1).max(MAX_IDS),
    }).parse(request.body)
    // Le matricole nuove devono esistere in anagrafica PGS: cognome, nome e nascita si prendono da li'.
    const anag = new Map((await repo.anagrafica()).map(a => [a.matricola, a]))
    const ops: CralOperazioneImport[] = []
    for (const o of b.operazioni) {
      if (o.op !== 'nuovoPgs') { ops.push(o as CralOperazioneImport); continue }
      const a = anag.get(o.matricola)
      if (!a) return reply.code(400).send({ error: 'MATRICOLA_NON_IN_ANAGRAFICA', matricola: o.matricola })
      ops.push({ ...o, cognome: a.cognome ?? a.cognNome ?? o.cognome, nome: a.nome ?? (a.cognome ? '' : o.nome), nascita: a.nascita ?? o.nascita })
    }
    const esito = await repo.importaLibroSoci(ops, b.file, uid(request))
    if (eErrore(esito)) return errore(reply, esito)
    await audit(request, 'CRAL_IMPORT_CONFERMATO', undefined, { file: b.file, ...esito })
    return reply.send({ esito })
  })

  // ── Sedi, tipi, tipologie, parametri ──────────────────────
  app.post('/sedi', admin, async (request, reply) => {
    const { nome } = z.object({ nome: riga(120, 1) }).parse(request.body)
    const r = await repo.creaSede(nome)
    if (r === 'NOME_GIA_USATO') return errore(reply, r)
    await audit(request, 'CRAL_SEDE_CREATA', r.id, {})
    return reply.code(201).send({ sede: r })
  })
  app.patch('/sedi/:id', admin, async (request, reply) => {
    const { id } = z.object({ id: ID_SEDE }).parse(request.params)
    const b = z.object({ nome: riga(120, 1).optional(), attiva: z.boolean().optional() }).parse(request.body)
    const r = await repo.aggiornaSede(id, b)
    if (r === 'NOME_GIA_USATO') return errore(reply, r)
    if (!r) return reply.code(404).send({ error: 'SEDE_NON_TROVATA' })
    await audit(request, 'CRAL_SEDE_MODIFICATA', id, { campi: Object.keys(b) })
    return reply.send({ sede: r })
  })

  const COLORE = z.string().regex(/^#[0-9A-Fa-f]{6}$/)
  app.post('/tipi', admin, async (request, reply) => {
    const b = z.object({ nome: riga(60, 1), colore: COLORE, pagamento: z.boolean(), modo: z.enum(['SCELTA', 'NESSUNA', 'ORDINE', 'TURNI', 'MAGAZZINO']).nullable().default(null) }).parse(request.body)
    const r = await repo.creaTipo(b)
    await audit(request, 'CRAL_TIPO_CREATO', r.id, {})
    return reply.code(201).send({ tipo: r })
  })
  app.patch('/tipi/:id', admin, async (request, reply) => {
    const { id } = z.object({ id: ID_TIPO }).parse(request.params)
    const b = z.object({ nome: riga(60, 1).optional(), colore: COLORE.optional(), pagamento: z.boolean().optional(), attivo: z.boolean().optional() }).parse(request.body)
    const r = await repo.aggiornaTipo(id, b)
    if (!r) return reply.code(404).send({ error: 'TIPO_NON_TROVATO' })
    await audit(request, 'CRAL_TIPO_MODIFICATO', id, { campi: Object.keys(b) })
    return reply.send({ tipo: r })
  })
  app.post('/tipologie', admin, async (request, reply) => {
    const { nome } = z.object({ nome: riga(80, 1) }).parse(request.body)
    const r = await repo.creaTipologia(nome)
    await audit(request, 'CRAL_TIPOLOGIA_CREATA', r.id, {})
    return reply.code(201).send({ tipologia: r })
  })
  // 0030: stati degli eventi. La regola decide cosa si puo' fare; uno stato in uso non si cancella, si disattiva
  app.post('/stati-evento', admin, async (request, reply) => {
    const b = statoEventoSchema.parse(request.body)
    const r = await repo.creaStatoEvento(b)
    await audit(request, 'CRAL_STATO_EVENTO_CREATO', r.id, { regola: r.regola })
    return reply.code(201).send({ stato: r })
  })
  app.patch('/stati-evento/:id', admin, async (request, reply) => {
    const { id } = z.object({ id: ID_TIPO }).parse(request.params)
    const b = statoEventoSchema.partial().extend({ attivo: z.boolean().optional() }).strict().parse(request.body)
    const r = await repo.aggiornaStatoEvento(id, b)
    if (!r) return reply.code(404).send({ error: 'STATO_SCONOSCIUTO' })
    await audit(request, 'CRAL_STATO_EVENTO_MODIFICATO', id, { campi: Object.keys(b), ...(b.regola ? { regola: b.regola } : {}) })
    return reply.send({ stato: r })
  })
  app.put('/stati-evento/ordine', admin, async (request, reply) => {
    const { ids } = z.object({ ids: z.array(ID_TIPO).min(1).max(100) }).parse(request.body)
    if (!(await repo.ordinaStatiEvento(ids))) return reply.code(400).send({ error: 'ORDINE_NON_VALIDO' })
    await audit(request, 'CRAL_STATI_EVENTO_ORDINE', undefined, { stati: ids.length })
    return reply.send({ ok: true })
  })
  app.patch('/tipologie/:id', admin, async (request, reply) => {
    const { id } = z.object({ id: ID_TIPO }).parse(request.params)
    const b = z.object({ nome: riga(80, 1).optional(), attiva: z.boolean().optional() }).parse(request.body)
    const r = await repo.aggiornaTipologia(id, b)
    if (!r) return reply.code(404).send({ error: 'TIPOLOGIA_NON_TROVATA' })
    await audit(request, 'CRAL_TIPOLOGIA_MODIFICATA', id, { campi: Object.keys(b) })
    return reply.send({ tipologia: r })
  })
  // 0031: tipi di confezione (Sacco, Pacco, Latta…). Uno in uso non si cancella: si disattiva
  app.post('/confezioni', admin, async (request, reply) => {
    const { nome } = z.object({ nome: riga(60, 1) }).parse(request.body)
    const r = await repo.creaConfezione(nome)
    await audit(request, 'CRAL_CONFEZIONE_CREATA', r.id, {})
    return reply.code(201).send({ confezione: r })
  })
  app.patch('/confezioni/:id', admin, async (request, reply) => {
    const { id } = z.object({ id: ID_TIPO }).parse(request.params)
    const b = z.object({ nome: riga(60, 1).optional(), attiva: z.boolean().optional() }).strict().parse(request.body)
    const r = await repo.aggiornaConfezione(id, b)
    if (!r) return reply.code(404).send({ error: 'CONFEZIONE_NON_TROVATA' })
    await audit(request, 'CRAL_CONFEZIONE_MODIFICATA', id, { campi: Object.keys(b) })
    return reply.send({ confezione: r })
  })
  // 0032: unita' di misura. Una in uso negli eventi non cambia grandezza, fattore ne' (in meno) decimali; quelle di partenza restano
  app.post('/unita', admin, async (request, reply) => {
    const b = unitaSchema.parse(request.body)
    const r = await repo.creaUnita(b)
    await audit(request, 'CRAL_UNITA_CREATA', r.id, { grandezza: r.grandezza })
    return reply.code(201).send({ unita: r })
  })
  app.patch('/unita/:id', admin, async (request, reply) => {
    const { id } = z.object({ id: z.string().regex(/^[a-z0-9]{1,8}$/) }).parse(request.params)
    const b = unitaSchema.partial().extend({ attiva: z.boolean().optional() }).strict().parse(request.body)
    const r = await repo.aggiornaUnita(id, b)
    if (!r) return reply.code(404).send({ error: 'UNITA_NON_TROVATA' })
    if (typeof r === 'string') return reply.code(409).send({ error: r })
    await audit(request, 'CRAL_UNITA_MODIFICATA', id, { campi: Object.keys(b) })
    return reply.send({ unita: r })
  })
  app.put('/parametri/tessera', admin, async (request, reply) => {
    const t = parametriTesseraSchema.parse(request.body)
    await repo.salvaTessera(t, uid(request))
    await audit(request, 'CRAL_PARAMETRI_TESSERA', undefined, { ...t })
    return reply.send({ parametri: await repo.parametri() })
  })

  // ── Persone ────────────────────────────────────────────────
  const LEGAMI = z.array(z.object({ socio: ID_PERSONA, relazione: z.enum(['CONIUGE', 'FIGLIO']) })).max(10)
  app.post('/soci', admin, async (request, reply) => {
    const b = z.object({
      tipo: z.enum(['SD', 'SE', 'EST', 'FAM']), matricola: MATRICOLA.optional(),
      cognome: riga(100).default(''), nome: riga(100).default(''), nascita: DATA.nullable().default(null),
      email: EMAIL.default(''), sede: ID_SEDE.nullable().default(null), tessera: TESSERA.default(''), note: riga(1000).default(''),
      legami: LEGAMI.optional(), perIniziativa: UUID.optional(), contatti: CONTATTI.optional(), alimentari: ALIMENTARI.optional(),
    }).parse(request.body)
    if (b.tipo === 'SD' && !b.matricola) return reply.code(400).send({ error: 'MATRICOLA_MANCANTE' })
    let { cognome, nome, nascita } = b
    if (b.matricola) {
      if (b.tipo !== 'SD' && b.tipo !== 'EST') return reply.code(400).send({ error: 'STATO_NON_VALIDO' })
      const a = (await repo.anagrafica()).find(x => x.matricola === b.matricola)
      if (!a) return reply.code(400).send({ error: 'MATRICOLA_NON_IN_ANAGRAFICA' })
      cognome = a.cognome ?? a.cognNome ?? ''; nome = a.nome ?? ''; nascita = a.nascita ?? nascita
    } else if (!cognome) return reply.code(400).send({ error: 'COGNOME_MANCANTE' })
    if (b.perIniziativa && !(await eventoModificabile(reply, b.perIniziativa, ['raccolta']))) return
    // Dall'anagrafica PGS e i familiari: subito attivi. Socio esterno ed esterno: da validare.
    const stato = b.matricola || b.tipo === 'FAM' ? 'ATTIVO' : 'DA_VALIDARE'
    const r = await repo.creaPersona({
      tipo: b.tipo, ...(b.matricola ? { matricola: b.matricola } : {}), cognome: b.matricola ? cognome : cognome.toUpperCase(), nome, nascita,
      email: b.email, sede: b.sede, tessera: b.tessera, note: b.note, ...(b.legami ? { legami: b.legami } : {}),
      stato, ...(b.perIniziativa ? { perIniziativa: b.perIniziativa } : {}),
      ...(b.contatti ? { contatti: b.contatti as PatchContatti } : {}), ...(b.alimentari ? { alimentari: b.alimentari as PatchAlimentari } : {}),
    }, uid(request))
    if (eErrore(r)) return errore(reply, r)
    await audit(request, 'CRAL_PERSONA_CREATA', r.id, { tipo: r.tipo, stato: r.stato, ...(b.perIniziativa ? { evento: b.perIniziativa } : {}) })
    return reply.code(201).send({ socio: r })
  })

  app.patch('/soci/:id', admin, async (request, reply) => {
    const { id } = z.object({ id: ID_PERSONA }).parse(request.params)
    const b = z.object({
      tipo: z.enum(['SD', 'SE', 'EST']).optional(), cognome: riga(100, 1).optional(), nome: riga(100).optional(),
      nascita: DATA.nullable().optional(), email: EMAIL.optional(), sede: ID_SEDE.nullable().optional(),
      tessera: TESSERA.optional(), note: riga(1000).optional(), atipico: z.boolean().optional(),
    }).parse(request.body)
    const r = await repo.modificaPersona(id, { ...b, ...(b.cognome ? { cognome: b.cognome.toUpperCase() } : {}) }, uid(request))
    if (eErrore(r)) return errore(reply, r)
    await audit(request, 'CRAL_PERSONA_MODIFICATA', id, { campi: Object.keys(b) })
    return reply.send({ socio: r })
  })

  // Telefono, consenso, WhatsApp e dati alimentari. Nell'audit mai il numero ne' le esigenze: solo che cosa e' cambiato.
  const cosaCambia = (b: { contatti?: Record<string, unknown> | undefined; alimentari?: Record<string, unknown> | undefined }) => ({
    contatti: Object.keys(b.contatti ?? {}), alimentari: Object.keys(b.alimentari ?? {}),
    ...(b.contatti?.['consenso'] ? { consenso: b.contatti['consenso'] } : {}), ...(b.alimentari?.['consenso'] !== undefined ? { consensoAlimentari: b.alimentari['consenso'] } : {}),
  })
  app.put('/soci/:id/contatti', admin, async (request, reply) => {
    const { id } = z.object({ id: ID_PERSONA }).parse(request.params)
    const b = z.object({ contatti: CONTATTI.optional(), alimentari: ALIMENTARI.optional() }).strict().parse(request.body)
    const r = await repo.salvaContatti([id], b as CralPatchContatti, uid(request))
    if (eErrore(r)) return errore(reply, r)
    if (r.fatte) await audit(request, 'CRAL_CONTATTI_MODIFICATI', id, cosaCambia(b))
    return reply.send({ socio: await repo.socio(id) })
  })
  app.post('/soci/contatti', admin, async (request, reply) => {
    const b = z.object({
      ids: z.array(ID_PERSONA).min(1).max(MAX_IDS),
      // in blocco: consenso e WhatsApp (mai il numero), consenso ai dati alimentari
      contatti: CONTATTI.pick({ consenso: true, consensoIl: true, origine: true, revocatoIl: true, whatsapp: true, waIl: true }).strict().optional(),
      alimentari: ALIMENTARI.pick({ consenso: true, consensoIl: true }).strict().optional(),
    }).strict().parse(request.body)
    const r = await repo.salvaContatti(b.ids, { ...(b.contatti ? { contatti: b.contatti } : {}), ...(b.alimentari ? { alimentari: b.alimentari } : {}) } as CralPatchContatti, uid(request))
    if (eErrore(r)) return errore(reply, r)
    await audit(request, 'CRAL_CONTATTI_IN_BLOCCO', undefined, { richieste: b.ids.length, ...r, ...cosaCambia(b) })
    return reply.send(r)
  })
  app.put('/parametri/contatti', admin, async (request, reply) => {
    const b = z.object({ prefissoTel: z.string().regex(/^[1-9]\d{0,3}$/) }).parse(request.body)
    await repo.salvaParametriContatti(b, uid(request))
    await audit(request, 'CRAL_PARAMETRI_CONTATTI', undefined, { ...b })
    return reply.send({ parametri: await repo.parametri() })
  })
  app.put('/parametri/modelli-export', admin, async (request, reply) => {
    const b = z.object({ modelli: z.array(MODELLO_EXPORT).max(30) }).parse(request.body)
    if (b.modelli.some(m => m.colonne.some(c => !COLONNE_ELENCO.some(x => x.id === c)))) return reply.code(400).send({ error: 'COLONNA_SCONOSCIUTA' })
    await repo.salvaParametriContatti({ modelliExport: b.modelli }, uid(request))
    await audit(request, 'CRAL_MODELLI_EXPORT', undefined, { modelli: b.modelli.length })
    return reply.send({ parametri: await repo.parametri() })
  })

  app.put('/soci/:id/legami', admin, async (request, reply) => {
    const { id } = z.object({ id: ID_PERSONA }).parse(request.params)
    const { legami } = z.object({ legami: LEGAMI.min(1) }).parse(request.body)
    const r = await repo.impostaLegami(id, legami, uid(request))
    if (eErrore(r)) return errore(reply, r)
    await audit(request, 'CRAL_LEGAMI_FAMILIARE', id, { soci: legami.map(l => l.socio) })
    return reply.send({ socio: r })
  })

  app.post('/soci/stato', admin, async (request, reply) => {
    const b = z.object({ ids: z.array(ID_PERSONA).min(1).max(MAX_IDS), azione: z.enum(['valida', 'rifiuta', 'rimetti', 'cessa', 'riattiva', 'elimina', 'ripristina']) }).parse(request.body)
    const n = await repo.cambiaStato(b.ids, b.azione, uid(request))
    await audit(request, `CRAL_PERSONE_${b.azione.toUpperCase()}`, b.ids.length === 1 ? b.ids[0] : undefined, { richieste: b.ids.length, fatte: n })
    return reply.send({ fatte: n })
  })

  app.post('/soci/tipologia', admin, async (request, reply) => {
    const b = z.object({ ids: z.array(ID_PERSONA).min(1).max(MAX_IDS), tipo: z.enum(['SD', 'SE', 'EST']) }).parse(request.body)
    const n = await repo.cambiaTipologia(b.ids, b.tipo, uid(request))
    await audit(request, 'CRAL_TIPOLOGIA_IN_BLOCCO', undefined, { tipo: b.tipo, richieste: b.ids.length, fatte: n })
    return reply.send({ fatte: n })
  })

  app.post('/soci/:id/passa-esterno', admin, async (request, reply) => {
    const { id } = z.object({ id: ID_PERSONA }).parse(request.params)
    const r = await repo.passaEsterno(id, uid(request))
    if (eErrore(r)) return errore(reply, r)
    await audit(request, 'CRAL_PASSAGGIO_SOCIO_ESTERNO', r.id, { era: id })
    return reply.send({ socio: r })
  })

  app.post('/soci/:id/riammetti', admin, async (request, reply) => {
    const { id } = z.object({ id: ID_PERSONA }).parse(request.params)
    const r = await repo.riammetti(id, uid(request))
    if (eErrore(r)) return errore(reply, r)
    await audit(request, 'CRAL_SOCIO_RIAMMESSO', id, { tessera: r.tessera })
    return reply.send({ socio: r })
  })

  app.post('/soci/:id/collega', admin, async (request, reply) => {
    const { id } = z.object({ id: ID_PERSONA }).parse(request.params)
    const { matricola } = z.object({ matricola: MATRICOLA }).parse(request.body)
    const a = (await repo.anagrafica()).find(x => x.matricola === matricola)
    if (!a) return reply.code(400).send({ error: 'MATRICOLA_NON_IN_ANAGRAFICA' })
    const r = await repo.collegaPgs(id, a, uid(request))
    if (eErrore(r)) return errore(reply, r)
    await audit(request, 'CRAL_TROVATO_IN_PGS', matricola, { era: id, tipo: r.tipo })
    return reply.send({ socio: r })
  })

  app.post('/soci/sposta', admin, async (request, reply) => {
    const b = z.object({ ids: z.array(ID_PERSONA).min(1).max(MAX_IDS), sede: ID_SEDE.nullable() }).parse(request.body)
    try {
      const n = await repo.spostaSede(b.ids, b.sede, uid(request))
      await audit(request, 'CRAL_SEDE_ASSEGNATA', b.sede ?? undefined, { persone: n })
      return reply.send({ fatte: n })
    } catch (e) { if (e instanceof Error && e.message === 'SEDE_SCONOSCIUTA') return errore(reply, 'SEDE_SCONOSCIUTA'); throw e }
  })

  // ── Export: Excel dei soci e archivio per un altro ambiente ─
  app.post('/export/soci', admin, async (request, reply) => {
    const { ids } = z.object({ ids: z.array(ID_PERSONA).max(50_000) }).parse(request.body)
    const st = await repo.stato()
    const scelti = new Set(ids)
    const soci = st.soci.filter(s => s.tipo !== 'FAM' && scelti.has(s.id))
    const presi = new Set(soci.map(s => s.id))
    const familiari = st.soci.filter(s => s.tipo === 'FAM' && s.legami.some(l => presi.has(l.socio)))
    const buf = foglioSoci(soci, familiari, st.sedi)
    await audit(request, 'CRAL_EXPORT_SOCI', undefined, { soci: soci.length, familiari: familiari.length, ambiente: ambienteDi(request) })
    return reply.send({ ambiente: ambienteDi(request), base64: buf.toString('base64') })
  })

  // Elenco a scelta: colonne, filtro e formato decisi da chi esporta. Senza consenso valido il numero
  // non esce mai da qui (per la manutenzione dei dati c'e' l'Excel dei soci, tracciato T6).
  app.post('/export/elenco', admin, async (request, reply) => {
    const b = z.object({
      ids: z.array(ID_PERSONA).min(1).max(50_000), colonne: MODELLO_EXPORT.shape.colonne, solo: MODELLO_EXPORT.shape.solo,
      formato: MODELLO_EXPORT.shape.formato, separatore: MODELLO_EXPORT.shape.separatore.default(';'), titolo: riga(60).default(''),
      // 26.11.23.1: esportazione dai partecipanti di un evento (per la sede di consegna)
      iniziativa: UUID.optional(),
    }).parse(request.body)
    const colonne = b.colonne.map(c => COLONNE_ELENCO.find(x => x.id === c))
    if (colonne.some(c => !c)) return reply.code(400).send({ error: 'COLONNA_SCONOSCIUTA' })
    const st = await repo.stato()
    const scelti = new Set(b.ids)
    const righe = st.soci.filter(s => scelti.has(s.id) && s.stato !== 'ELIMINATO' && (
      b.solo === 'CONTATTABILI' ? contattabile(s.contatti) : b.solo === 'WHATSAPP' ? perWhatsapp(s.contatti)
        : b.solo === 'ALIMENTARI' ? s.alimentari.esigenze.length > 0 || !!s.alimentari.allergie : true))
    const ev = b.iniziativa ? st.iniziative.find(i => i.id === b.iniziativa) : undefined
    if (b.iniziativa && !ev) return reply.code(404).send({ error: 'EVENTO_NON_TROVATO' })
    const luoghi = ev ? new Map(Object.entries(ev.scelte).flatMap(([socio, d]) => { const l = (d as { luogo?: unknown }).luogo; return typeof l === 'string' ? [[socio, l] as [string, string]] : [] })) : undefined
    const buf = elencoSoci(righe, colonne as ColonnaElenco[], st, b.formato, b.separatore, b.titolo || 'Elenco', luoghi)
    await audit(request, 'CRAL_EXPORT_ELENCO', undefined, {
      persone: righe.length, colonne: b.colonne, solo: b.solo, formato: b.formato, ...(ev ? { iniziativa: ev.id } : {}),
      conTelefono: colonne.some(c => c!.dato === 'telefono'), conAlimentari: colonne.some(c => c!.dato === 'alimentari'), ambiente: ambienteDi(request),
    })
    return reply.send({ righe: righe.length, base64: buf.toString('base64') })
  })

  // Modello Excel di un tracciato (26.11.11.1). Quelli degli eventi sono costruiti sull'evento e, a richiesta,
  // hanno gia' una riga per partecipante (ID e nominativo: nessun numero di telefono).
  app.post('/export/modello', admin, async (request, reply) => {
    const b = z.object({
      tracciato: z.enum(TRACCIATI_MODELLO), iniziativa: UUID.optional(), ids: z.array(ID_PERSONA).max(50_000).default([]), anno: ANNO.optional(),
    }).strict().parse(request.body)
    const modalita = MODALITA_MODELLO[b.tracciato]
    const ini = modalita ? (b.iniziativa ? await repo.iniziativa(b.iniziativa) : null) : null
    if (modalita && !ini) return reply.code(404).send({ error: 'EVENTO_NON_TROVATO' })
    if (modalita && ini && !modalita.includes(ini.modalita)) return reply.code(400).send({ error: 'TRACCIATO_NON_ADATTO' })
    const st = await repo.stato()
    const conPersone = ['T2', 'T3', 'T5', 'T8'].includes(b.tracciato) && b.ids.length > 0
    const scelti = new Set(b.ids)
    const persone = conPersone ? st.soci.filter(s => scelti.has(s.id) && s.stato !== 'ELIMINATO') : []
    const m = costruisciModello(b.tracciato, st, ini, persone, b.anno ?? new Date().getFullYear())
    await audit(request, 'CRAL_MODELLO_SCARICATO', ini?.id, { tracciato: b.tracciato, persone: m.persone })
    return reply.send({ file: m.file, base64: scriviModello(m).toString('base64') })
  })

  app.post('/export/quote', admin, async (request, reply) => {
    const b = z.object({ anno: ANNO, ids: z.array(ID_PERSONA).max(50_000) }).parse(request.body)
    const st = await repo.stato()
    const imp = st.quoteAnno.find(a => a.anno === b.anno)?.importo
    if (!imp) return reply.code(404).send({ error: 'ANNO_NON_IMPOSTATO' })
    const scelti = new Set(b.ids)
    const righe = st.soci.filter(s => scelti.has(s.id)).map(s => ({
      s, q: st.quote[String(b.anno)]?.[s.id] ?? { modo: s.matricola ? 'TRATTENUTA' as const : 'UNICA' as const, mesi: Array<boolean>(12).fill(false), importi: Array<number>(12).fill(0), pagataIl: null, versatoUnica: null, note: '', stato: 'DOVUTA' as const, motivo: '', reso: null },
    }))
    await audit(request, 'CRAL_EXPORT_QUOTE', String(b.anno), { soci: righe.length, ambiente: ambienteDi(request) })
    return reply.send({ ambiente: ambienteDi(request), base64: foglioQuote(b.anno, imp, righe).toString('base64') })
  })

  // 26.12.15: l'archivio in chiaro non si esporta piu' (dati personali in un JSON non cifrato).
  // Fra ambienti si usa Impostazioni › Esporta e importa (file cifrato .pgsx, applicazione tutto o
  // niente). Un archivio esportato prima si importa ancora (POST /lotti/archivio).
  app.get('/export/archivio', admin, async (_request, reply) =>
    reply.code(410).send({ error: 'EXPORT_IN_CHIARO_DISATTIVATO' }))

  // ── Lotti di variazioni da validare ───────────────────────
  app.post('/lotti/archivio', { ...admin, bodyLimit: MAX_BYTE_ARCHIVIO }, async (request, reply) => {
    const b = z.object({ file: riga(200, 1), sezioni: z.array(z.enum(SEZIONI)).min(1).max(5), archivio: z.unknown() }).parse(request.body)
    const p = archivioSchema.safeParse(b.archivio)
    if (!p.success) {
      const primo = p.error.issues[0]
      return reply.code(400).send({ error: 'ARCHIVIO_NON_VALIDO', dove: primo ? primo.path.slice(0, 4).join('.') : '' })
    }
    const src = p.data
    const sezioni = b.sezioni.filter(x => src.sezioni.includes(x))
    if (!sezioni.length) return reply.code(400).send({ error: 'NESSUNA_SEZIONE' })
    const dst = archivioDaStato(await repo.stato(), { app: VERSIONE, ambiente: ambienteDi(request), esportato: '' }, SEZIONI)
    const matricole = new Set((await repo.anagrafica()).map(a => a.matricola))
    const { variazioni, daRimappare } = confrontaArchivio(src, dst, sezioni, matricole, { colonneElenco: COLONNE_ELENCO.map(c => c.id) })
    const riepilogo = { variazioni: conteggi(variazioni), app: src.app, stessoAmbiente: src.ambiente === ambienteDi(request), daRimappare }
    const id = await repo.creaLotto({ origine: 'ARCHIVIO', file: b.file, ambiente: src.ambiente, esportato: src.esportato || null, sezioni, riepilogo }, variazioni, uid(request))
    await audit(request, 'CRAL_LOTTO_ARCHIVIO', id, { file: b.file, ambiente: src.ambiente, sezioni, variazioni: conteggi(variazioni) })
    return reply.code(201).send({ id, variazioni: variazioni.length })
  })

  app.post('/lotti/t6', { ...admin, bodyLimit: 20 * 1024 * 1024 }, async (request, reply) => {
    const b = z.object({ file: riga(200, 1), righe: z.array(rigaT6Schema).min(1).max(MAX_IDS * 4) }).parse(request.body)
    const st = await repo.stato()
    const anag = await repo.anagrafica()
    const nascita = new Map(anag.map(a => [a.matricola, a.nascita]))
    const oggi = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date())
    const variazioni = confrontaT6(b.righe, st.soci.map(personaDaRiga), new Set(st.sedi.map(s => s.id)), nascita, oggi, st.parametri.tessera)
    if (!variazioni.length) return reply.send({ id: null, variazioni: 0 })
    const riepilogo = { variazioni: conteggi(variazioni), righe: b.righe.length }
    const id = await repo.creaLotto({ origine: 'T6', file: b.file, ambiente: ambienteDi(request), esportato: null, sezioni: ['soci'], riepilogo }, variazioni, uid(request))
    await audit(request, 'CRAL_LOTTO_T6', id, { file: b.file, righe: b.righe.length, variazioni: variazioni.length })
    return reply.code(201).send({ id, variazioni: variazioni.length })
  })

  app.post('/lotti/t7', { ...admin, bodyLimit: 20 * 1024 * 1024 }, async (request, reply) => {
    const b = z.object({ file: riga(200, 1), righe: z.array(rigaT7Schema).min(1).max(MAX_IDS * 12) }).parse(request.body)
    const st = await repo.stato()
    const oggi = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date())
    const quote = Object.entries(st.quote).flatMap(([anno, perSocio]) => Object.entries(perSocio).map(([socio, q]) => ({ anno: +anno, socio, ...q })))
    const variazioni = confrontaT7(b.righe, st.soci.map(personaDaRiga), quote, new Map(st.quoteAnno.map(a => [a.anno, a.importo])), oggi)
    if (!variazioni.length) return reply.send({ id: null, variazioni: 0 })
    const riepilogo = { variazioni: conteggi(variazioni), righe: b.righe.length }
    const id = await repo.creaLotto({ origine: 'T7', file: b.file, ambiente: ambienteDi(request), esportato: null, sezioni: ['quote'], riepilogo }, variazioni, uid(request))
    await audit(request, 'CRAL_LOTTO_T7', id, { file: b.file, righe: b.righe.length, variazioni: variazioni.length })
    return reply.code(201).send({ id, variazioni: variazioni.length })
  })

  app.get('/lotti', admin, async (_request, reply) => reply.send({ lotti: await repo.lotti() }))

  app.get('/lotti/:id', admin, async (request, reply) => {
    const { id } = z.object({ id: UUID }).parse(request.params)
    const r = await repo.lotto(id)
    if (!r) return errore(reply, 'LOTTO_NON_TROVATO')
    return reply.send(r)
  })

  app.patch('/lotti/:id', admin, async (request, reply) => {
    const { id } = z.object({ id: UUID }).parse(request.params)
    const b = z.object({
      voci: z.array(z.object({ id: z.number().int().positive(), esito: z.enum(['ACCETTATA', 'SCARTATA', 'ATTESA']), accettati: z.array(z.string().max(40)).max(40).optional() })).max(200_000).optional(),
      sezione: z.enum(SEZIONI).optional(), azione: z.enum(['accettaTutte', 'accettaTutteComprese', 'scartaTutte', 'azzera']).optional(),
    }).parse(request.body)
    const r = await repo.decidiVariazioni(id, b)
    if (eErrore(r)) return errore(reply, r)
    // primo popolamento: chi ha accettato in blocco anche le delicate resta scritto
    if (b.azione === 'accettaTutteComprese') await audit(request, 'CRAL_LOTTO_ACCETTA_COMPRESE', id, { sezione: b.sezione, variazioni: r })
    return reply.send({ fatte: r })
  })

  app.post('/lotti/:id/applica', admin, async (request, reply) => {
    const { id } = z.object({ id: UUID }).parse(request.params)
    const r = await repo.applicaLotto(id, uid(request))
    if (eErrore(r)) return errore(reply, r)
    await audit(request, 'CRAL_LOTTO_APPLICATO', id, { ...r })
    return reply.send({ esito: r })
  })

  // 26.12.15 — Applica per intero un lotto da file cifrato: tutto o niente, con un codice OTP nuovo.
  // L'audit dell'applicazione riuscita e' scritto dal repository nella stessa transazione dei dati.
  app.post('/lotti/:id/applica-intero', admin, async (request, reply) => {
    const { id } = z.object({ id: UUID }).parse(request.params)
    const b = z.object({ otp: z.string().regex(/^\d{6}$/) }).strict().parse(request.body)
    const u = request.user!
    try { await app.authService.confermaOtp(u.id, u.username, b.otp, clientIp(request), 'CRAL_LOTTO_APPLICA_INTERO') }
    catch (e) {
      const codice = e instanceof Error ? e.message : ''
      // mai 401: il client lo prenderebbe per un token scaduto
      if (codice === 'ACCOUNT_LOCKED') return reply.code(423).send({ error: 'ACCOUNT_LOCKED' })
      if (codice === 'OTP_NON_VALIDO') return reply.code(403).send({ error: 'OTP_NON_VALIDO' })
      throw e
    }
    const r = await repo.applicaLottoIntero(id, uid(request), clientIp(request))
    if (eErrore(r)) return errore(reply, r)
    if (!r.applicato) {
      await audit(request, 'CRAL_LOTTO_APPLICA_ANNULLATA', id, {
        accettate: r.accettate, applicate: r.applicate, problemi: r.problemi.length,
        integrita: r.integrita.filter(c => !c.ok).map(c => c.controllo), quadratura: r.quadratura.filter(q => !q.ok).map(q => q.tabella),
      })
    }
    // 200 in entrambi i casi: la richiesta e' andata, l'esito dice se e' stato applicato o annullato tutto
    return reply.send({ esito: r })
  })

  // Prova: l'applicazione eseguita davvero e poi annullata. Non scrive nulla (26.11.14.4).
  app.post('/lotti/:id/prova', admin, async (request, reply) => {
    const { id } = z.object({ id: UUID }).parse(request.params)
    const r = await repo.provaLotto(id, uid(request))
    if (eErrore(r)) return errore(reply, r)
    await audit(request, 'CRAL_LOTTO_PROVA', id, { accettate: r.accettate, applicabili: r.applicabili, problemi: r.problemi.length, pulita: r.pulita })
    return reply.send({ esito: r })
  })

  app.post('/lotti/:id/scarta', admin, async (request, reply) => {
    const { id } = z.object({ id: UUID }).parse(request.params)
    const r = await repo.scartaLotto(id, uid(request))
    if (eErrore(r)) return errore(reply, r)
    await audit(request, 'CRAL_LOTTO_SCARTATO', id, {})
    return reply.send({ ok: true })
  })

  // ── Eventi ─────────────────────────────────────────────────
  async function salvaEvento(request: FastifyRequest, reply: FastifyReply, id: string | null) {
    const i = iniziativaSchema.parse(request.body)
    const err = erroreIniziativa(i, await repo.unitaElenco())
    if (err) return reply.code(400).send({ error: err })
    if (id) {
      const prima = await repo.iniziativa(id)
      if (!prima) return reply.code(404).send({ error: 'EVENTO_NON_TROVATO' })
      if (prima.archiviata) return reply.code(409).send({ error: 'EVENTO_ARCHIVIATO' })
      if (prima.modalita !== i.modalita && (Object.keys(prima.scelte).length || prima.richieste.length || prima.carichi.length)) {
        return reply.code(409).send({ error: 'MODALITA_IN_USO' })
      }
      const tolto = usiTolti(i.config, await repo.usiIniziativa(id))
      if (tolto) return reply.code(409).send({ error: tolto })
    }
    const r = await repo.salvaIniziativa(id, i, uid(request))
    if (r === 'TIPO_SCONOSCIUTO' || r === 'STATO_SCONOSCIUTO') return errore(reply, r)
    if (!r) return reply.code(404).send({ error: 'EVENTO_NON_TROVATO' })
    await audit(request, id ? 'CRAL_EVENTO_MODIFICATO' : 'CRAL_EVENTO_CREATO', r.id, { tipo: r.tipo, modalita: r.modalita, stato: r.stato })
    return reply.code(id ? 200 : 201).send({ iniziativa: r })
  }
  app.post('/iniziative', admin, async (request, reply) => salvaEvento(request, reply, null))
  app.put('/iniziative/:id', admin, async (request, reply) => salvaEvento(request, reply, z.object({ id: UUID }).parse(request.params).id))

  app.post('/iniziative/:id/archivia', admin, async (request, reply) => {
    const { id } = z.object({ id: UUID }).parse(request.params)
    const { archiviata } = z.object({ archiviata: z.boolean() }).parse(request.body)
    if (!(await repo.archivia(id, archiviata, uid(request)))) return reply.code(404).send({ error: 'EVENTO_NON_TROVATO' })
    await audit(request, archiviata ? 'CRAL_EVENTO_ARCHIVIATO' : 'CRAL_EVENTO_RIPRISTINATO', id, {})
    return reply.send({ ok: true })
  })

  // 26.11.23: copia di un evento. L'evento nuovo passa dalle stesse regole di «Nuovo evento»; partecipanti e
  // scelte riportate nascono nella stessa transazione. L'origine puo' essere archiviata (l'evento dell'anno prima).
  app.post('/iniziative/copia', admin, async (request, reply) => {
    const b = copiaEventoSchema.parse(request.body)
    const err = erroreIniziativa(b.evento, await repo.unitaElenco())
    if (err) return reply.code(400).send({ error: err })
    const r = await repo.copiaIniziativa(b.da, b.evento, b.partecipanti, b.scelte, uid(request))
    if (typeof r === 'string') return errore(reply, r)
    await audit(request, 'CRAL_EVENTO_COPIATO', r.iniziativa.id, { da: b.da, tipo: r.iniziativa.tipo, modalita: r.iniziativa.modalita, stato: r.iniziativa.stato, partecipanti: r.partecipanti, scelte: r.scelte, luoghi: r.luoghi })
    return reply.code(201).send(r)
  })

  /**
   * L'evento esiste, non è archiviato e il suo stato permette le azioni chieste (0030). Senza azioni:
   * solo esistenza e archiviazione (modifica dell'evento, cambio di stato).
   */
  async function eventoModificabile(reply: FastifyReply, id: string, azioni: Iterable<AzioneEvento> = []) {
    const i = await repo.iniziativa(id)
    if (!i) { reply.code(404).send({ error: 'EVENTO_NON_TROVATO' }); return null }
    if (i.archiviata) { reply.code(409).send({ error: 'EVENTO_ARCHIVIATO' }); return null }
    return (await permesso(reply, i, azioni)) ? i : null
  }
  /** La regola dello stato dell'evento (già letto) permette le azioni? Se no risponde 409 e dà false. */
  async function permesso(reply: FastifyReply, i: { stato: string }, azioni: Iterable<AzioneEvento>): Promise<boolean> {
    const elenco = [...azioni]
    if (!elenco.length) return true
    const no = azioneVietata(await repo.regolaStato(i.stato), elenco)
    if (no) { reply.code(409).send({ error: 'STATO_NON_PERMETTE', stato: i.stato, azione: no }); return false }
    return true
  }

  app.post('/iniziative/:id/partecipanti', admin, async (request, reply) => {
    const { id } = z.object({ id: UUID }).parse(request.params)
    const b = z.object({ aggiungi: z.array(ID_PERSONA).max(MAX_IDS).default([]), togli: z.array(ID_PERSONA).max(MAX_IDS).default([]) }).parse(request.body)
    if (!(await eventoModificabile(reply, id, ['raccolta']))) return
    const n = await repo.partecipanti(id, b.aggiungi, b.togli)
    await audit(request, 'CRAL_PARTECIPANTI', id, { aggiunti: b.aggiungi.length, tolti: b.togli.length })
    return reply.send({ fatte: n })
  })

  const FONTE = z.enum(['manuale', 'modulo', 'predefinita', 'copia'])
  /** I dati salvati di una persona, senza la fonte (che non e' un dato). */
  const senzaFonte = (x: Record<string, unknown> | undefined) => { if (!x) return undefined; const { fonte: _f, ...d } = x; return d }
  /** Unisce e valida i dati di una scelta contro la config dell'evento. */
  function datiValidi(prima: Record<string, unknown> | undefined, patch: DatiScelta, config: ConfigEvento, unita: readonly UnitaMisura[]): DatiScelta | string {
    const { fonte: _f, ...vecchi } = (prima ?? {}) as Record<string, unknown>
    const uniti = unisciDati(sceltaSchema.parse(vecchi), patch)
    return erroreDati(uniti, config, unita) ?? uniti
  }

  app.patch('/iniziative/:id/scelte/:socio', admin, async (request, reply) => {
    const { id, socio } = z.object({ id: UUID, socio: ID_PERSONA }).parse(request.params)
    const b = z.object({ dati: sceltaSchema, fonte: FONTE.default('manuale') }).parse(request.body)
    const i0 = await eventoModificabile(reply, id)
    if (!i0) return
    const d = datiValidi(i0.scelte[socio], b.dati, i0.config as ConfigEvento, await repo.unitaElenco())
    if (typeof d === 'string') return reply.code(400).send({ error: d })
    // 26.11.23.1: la sede di consegna e' una sede dell'elenco
    const eL = d.luogo ? erroreLuogo(d.luogo, (i0.scelte[socio] as { luogo?: unknown } | undefined)?.luogo, i0.modalita as Modalita, await repo.sediElenco()) : null
    if (eL) return reply.code(400).send({ error: eL })
    // 0030: la regola dello stato decide su che cosa cambia davvero (scelta, pagamento, consegna)
    if (!(await permesso(reply, i0, azioniScelta(senzaFonte(i0.scelte[socio]), d)))) return
    await repo.salvaScelte(id, [{ socio, dati: d, fonte: b.fonte }], uid(request))
    await audit(request, 'CRAL_SCELTA', id, { socio, campi: Object.keys(b.dati) })
    return reply.send({ dati: d })
  })

  app.post('/iniziative/:id/scelte', admin, async (request, reply) => {
    const { id } = z.object({ id: UUID }).parse(request.params)
    const b = z.object({
      voci: z.array(z.object({ socio: ID_PERSONA, dati: sceltaSchema, sostituisci: z.boolean().default(false) })).min(1).max(MAX_IDS),
      fonte: FONTE.default('modulo'),
    }).parse(request.body)
    const i = await eventoModificabile(reply, id)
    if (!i) return
    const voci = []
    const azioni = new Set<AzioneEvento>()
    const sedi = b.voci.some(v => v.dati.luogo) ? await repo.sediElenco() : []
    const unita = await repo.unitaElenco()
    for (const v of b.voci) {
      const d = datiValidi(v.sostituisci ? undefined : i.scelte[v.socio], v.dati, i.config as ConfigEvento, unita)
      if (typeof d === 'string') return reply.code(400).send({ error: d, socio: v.socio })
      const eL = d.luogo ? erroreLuogo(d.luogo, (i.scelte[v.socio] as { luogo?: unknown } | undefined)?.luogo, i.modalita as Modalita, sedi) : null
      if (eL) return reply.code(400).send({ error: eL, socio: v.socio })
      const prima = senzaFonte(i.scelte[v.socio])
      // assegnare l'opzione predefinita a chi non ha scelto e' un'operazione di chiusura, non di raccolta
      const soloPred = b.fonte === 'predefinita' && !prima?.['opz'] && Object.keys(v.dati).every(k => k === 'opz')
      for (const a of soloPred ? ['gestione' as const] : azioniScelta(prima, d)) azioni.add(a)
      voci.push({ socio: v.socio, dati: d, fonte: b.fonte })
    }
    if (!(await permesso(reply, i, azioni))) return
    await repo.salvaScelte(id, voci, uid(request))
    await audit(request, 'CRAL_SCELTE_IN_BLOCCO', id, { voci: voci.length, fonte: b.fonte })
    return reply.send({ fatte: voci.length })
  })

  app.post('/iniziative/:id/carichi', admin, async (request, reply) => {
    const { id } = z.object({ id: UUID }).parse(request.params)
    const b = z.object({ art: z.string().max(30), qta: z.number().int().min(1).max(100_000), data: DATA, note: riga(300).default('') }).parse(request.body)
    const i = await eventoModificabile(reply, id, ['gestione'])
    if (!i) return
    if (!(i.config as ConfigEvento).articoli?.some(a => a.id === b.art)) return reply.code(400).send({ error: 'ARTICOLO_SCONOSCIUTO' })
    const r = await repo.creaCarico(id, b, uid(request))
    await audit(request, 'CRAL_CARICO', id, { articolo: b.art, quantita: b.qta })
    return reply.code(201).send({ carico: r })
  })

  app.post('/iniziative/:id/richieste', admin, async (request, reply) => {
    const { id } = z.object({ id: UUID }).parse(request.params)
    const b = z.object({
      persona: ID_PERSONA, art: z.string().max(30), qta: z.number().int().min(1).max(1000), dataRich: DATA,
      modo: z.enum(['MANO', 'EMAIL']).default('MANO'), note: riga(300).default(''),
    }).parse(request.body)
    const i = await eventoModificabile(reply, id, ['raccolta'])
    if (!i) return
    if (!(i.config as ConfigEvento).articoli?.some(a => a.id === b.art)) return reply.code(400).send({ error: 'ARTICOLO_SCONOSCIUTO' })
    if (!(await repo.socio(b.persona))) return reply.code(404).send({ error: 'SOCIO_NON_TROVATO' })
    const r = await repo.creaRichiesta(id, b, uid(request))
    await audit(request, 'CRAL_RICHIESTA', id, { richiesta: r.id, socio: b.persona, quantita: b.qta })
    return reply.code(201).send({ richiesta: r })
  })

  app.patch('/iniziative/:id/richieste/:rid', admin, async (request, reply) => {
    const { id, rid } = z.object({ id: UUID, rid: UUID }).parse(request.params)
    const b = z.object({
      stato: z.enum(['ATTESA', 'CONSEGNATA', 'ANNULLATA']).optional(), dataCons: DATA.nullable().optional(),
      modo: z.enum(['MANO', 'EMAIL']).optional(), pagato: z.boolean().optional(), sconto: scontoPersonale.nullable().optional(),
      note: riga(300).optional(),
      // 0032: versato (null = torna al vecchio «pagato») e restituito, in centesimi
      versato: z.number().int().min(0).max(100_000_000).nullable().optional(), reso: z.number().int().min(0).max(100_000_000).nullable().optional(),
    }).parse(request.body)
    if (b.stato === 'CONSEGNATA' && !b.dataCons) return reply.code(400).send({ error: 'DATA_CONSEGNA_MANCANTE' })
    if (b.stato && b.stato !== 'CONSEGNATA') b.dataCons = null
    const i0 = await eventoModificabile(reply, id)
    if (!i0) return
    // consegnare o stornare una consegna e' consegna; il resto (annulla, pagato, sconto, note) e' gestione
    const primaRic = i0.richieste.find(x => x.id === rid)
    const consegna = (b.stato !== undefined && b.stato !== primaRic?.stato && (b.stato === 'CONSEGNATA' || primaRic?.stato === 'CONSEGNATA')) || (b.dataCons !== undefined && primaRic?.stato === 'CONSEGNATA')
    if (!(await permesso(reply, i0, [consegna ? 'consegna' : 'gestione']))) return
    const r = await repo.aggiornaRichiesta(id, rid, b, uid(request))
    if (!r) return reply.code(404).send({ error: 'RICHIESTA_NON_TROVATA' })
    await audit(request, 'CRAL_RICHIESTA_MODIFICATA', id, { richiesta: rid, campi: Object.keys(b), ...(b.stato ? { stato: b.stato } : {}) })
    return reply.send({ richiesta: r })
  })

  // ── Quote associative ─────────────────────────────────────
  app.put('/quote-anno/:anno', admin, async (request, reply) => {
    const { anno } = z.object({ anno: ANNO }).parse(request.params)
    const { importo } = z.object({ importo: z.number().int().min(1).max(10_000_000) }).parse(request.body)
    await repo.salvaQuotaAnno(anno, importo, uid(request))
    await audit(request, 'CRAL_QUOTA_ANNO', String(anno), { importo })
    return reply.send({ ok: true })
  })

  app.patch('/quote/:anno/:socio', admin, async (request, reply) => {
    const { anno, socio } = z.object({ anno: ANNO, socio: ID_PERSONA }).parse(request.params)
    const b = z.object({
      modo: z.enum(['UNICA', 'MENSILE', 'TRATTENUTA']).optional(), mesi: z.array(z.boolean()).length(12).optional(),
      pagataIl: DATA.nullable().optional(), note: riga(300).optional(),
      // 26.12.05: importi scritti a mano (anche parziali o in piu'), unica soluzione e restituito
      importi: z.array(z.number().int().min(0).max(10_000_000)).length(12).optional(),
      versatoUnica: z.number().int().min(0).max(10_000_000).nullable().optional(), reso: z.number().int().min(0).max(10_000_000).nullable().optional(),
    }).parse(request.body)
    const s = await repo.socio(socio)
    if (!s) return errore(reply, 'SOCIO_NON_TROVATO')
    if (s.tipo !== 'SD' && s.tipo !== 'SE') return reply.code(400).send({ error: 'NON_E_SOCIO' })
    if (b.modo === 'TRATTENUTA' && !s.matricola) return reply.code(400).send({ error: 'TRATTENUTA_SENZA_MATRICOLA' })
    const predef: CralQuotaRow['modo'] = s.matricola ? 'TRATTENUTA' : 'UNICA'
    const r = await repo.salvaQuota(anno, socio, b, predef, uid(request))
    if (!r) return reply.code(404).send({ error: 'ANNO_NON_IMPOSTATO' })
    if (r === 'QUOTA_NON_DOVUTA') return reply.code(409).send({ error: 'QUOTA_NON_DOVUTA' })
    await audit(request, 'CRAL_QUOTA_SOCIO', socio, { anno, campi: Object.keys(b) })
    return reply.send({ quota: r })
  })

  app.post('/quote/:anno/trattenuta', admin, async (request, reply) => {
    const { anno } = z.object({ anno: ANNO }).parse(request.params)
    const b = z.object({ mese: z.number().int().min(1).max(12), soci: z.array(ID_PERSONA).max(MAX_IDS) }).parse(request.body)
    const n = await repo.registraTrattenuta(anno, b.mese, b.soci, uid(request))
    await audit(request, 'CRAL_TRATTENUTA_MESE', String(anno), { mese: b.mese, soci: n })
    return reply.send({ fatte: n })
  })

  // «Allinea soci» (0028): le differenze approvate nella scheda Quote. Nel registro un rigo per socio,
  // con l'ID e il passaggio di stato; il motivo resta sulla quota e non va nel registro.
  app.post('/quote/:anno/allinea', admin, async (request, reply) => {
    const { anno } = z.object({ anno: ANNO }).parse(request.params)
    const b = allineaQuoteSchema.parse(request.body)
    const e = erroreAllinea(b.voci)
    if (e) return reply.code(400).send({ error: e })
    const r = await repo.allineaQuote(anno, b.voci, uid(request))
    if (r === 'ANNO_NON_IMPOSTATO') return reply.code(404).send({ error: r })
    if (r === 'SOCIO_NON_VALIDO') return reply.code(400).send({ error: r })
    for (const c of r) await audit(request, 'CRAL_QUOTA_STATO', c.socio, { anno, prima: c.prima, dopo: c.dopo })
    return reply.send({ fatte: r.length })
  })
}
