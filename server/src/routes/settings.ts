// ============================================================
// PAYROLL GANG SUITE — Routes Settings (/api/v1/settings)
// ============================================================

import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../middleware/authenticate.js'
import { PgSettingsRepository } from '../db/repositories/PgSettingsRepository.js'
import { PgAuditRepository } from '../db/repositories/PgAuditRepository.js'
import { setCinecaProxyMode } from '../services/cinecaService.js'
import { cinecaProxyConfigured } from '../config/env.js'
import { clientIp } from '../lib/clientIp.js'

// SEC-H04: whitelist delle chiavi consentite in app_settings.
// Chiavi scritte dal server (import): last_import_*
// Chiavi scritte dal client (impostazioni): coefficienti, csvDefaults, tags, rubrica, modelliComunicazione, turnstileEnabled, csvDecimaleVirgola
// Aggiungere nuove chiavi qui quando si estende il modello dati.
const ALLOWED_SETTINGS_KEYS: ReadonlySet<string> = new Set([
  // Scritte dal server durante gli import
  'last_import_anagrafiche',
  'last_import_voci',
  'last_import_capitoli_standard',
  'last_import_capitoli_locali',
  // Scritte dal client (impostazioni applicazione)
  'coefficienti',
  'coefficientiContoTerzi',
  'csvDefaults',
  'tags',
  'rubrica',
  'modelliComunicazione',
  'turnstileEnabled',
  'pdfRegionEditorEnabled',
  'bolloOpzioni',
  'cinecaUseProxy',
  'csvDecimaleVirgola',
])

/** Separatore decimale dei file HR: true/assente = virgola (default), false = punto. */
const CSV_DECIMALE = 'csvDecimaleVirgola'
const nomeSeparatore = (v: unknown): 'virgola' | 'punto' => (v === false ? 'punto' : 'virgola')

/**
 * Applica a runtime le chiavi con effetto lato server.
 * cinecaUseProxy: instrada le chiamate CSA-WS via proxy Italia (geo-block extra-UE).
 * Ritorna un messaggio d'errore se il valore non è applicabile, altrimenti null.
 */
function applyServerSideSetting(chiave: string, valore: unknown): string | null {
  if (chiave === CSV_DECIMALE && typeof valore !== 'boolean') {
    return 'csvDecimaleVirgola deve essere true o false'
  }
  if (chiave === 'cinecaUseProxy') {
    if (valore === true && !cinecaProxyConfigured) {
      return 'Proxy CINECA non configurato sul server (CINECA_PROXY_URL / CINECA_PROXY_SECRET in .env)'
    }
    setCinecaProxyMode(valore === true)
  }
  return null
}

// Chiavi esposte senza autenticazione (solo valori non sensibili)
const PUBLIC_SETTINGS_KEYS: ReadonlySet<string> = new Set([
  'turnstileEnabled',
])

export async function settingsRoutes(app: FastifyInstance): Promise<void> {

  const repo      = new PgSettingsRepository(app.db)
  const auditRepo = new PgAuditRepository(app.db)

  /**
   * Scrive la chiave; se e' il separatore decimale dei file HR e cambia
   * davvero, registra nell'audit una voce dedicata con il prima e il dopo
   * (oltre alla SETTINGS_UPDATED generica). Tocca solo l'esportazione.
   */
  async function salva(chiave: string, valore: unknown, userId: string, ip: string): Promise<void> {
    const prima = chiave === CSV_DECIMALE ? await repo.get<unknown>(chiave) : null
    await repo.set(chiave, valore)
    if (chiave === CSV_DECIMALE && nomeSeparatore(prima) !== nomeSeparatore(valore)) {
      await auditRepo.log({
        userId,
        azione:   'CSV_SEPARATORE_DECIMALE',
        entita:   'app_settings',
        entitaId: CSV_DECIMALE,
        dettagli: { da: nomeSeparatore(prima), a: nomeSeparatore(valore) },
        ip,
      })
    }
  }

  // GET /settings/public — senza autenticazione
  // Espone solo le chiavi in PUBLIC_SETTINGS_KEYS (valori non sensibili)
  // Usato da LoginPage prima dell'autenticazione (es. turnstileEnabled)
  app.get('/public', async (_req, reply) => {
    const all = await repo.getAll()
    const filtered = Object.fromEntries(
      Object.entries(all).filter(([k]) => PUBLIC_SETTINGS_KEYS.has(k)),
    )
    // Default espliciti per chiavi non ancora scritte in DB
    return reply.send({ turnstileEnabled: true, ...filtered })
  })

  // SEC-H04: GET filtra solo le chiavi in whitelist per non esporre chiavi spurie
  app.get('/', { preHandler: [app.authenticate] }, async (_req, reply) => {
    const all = await repo.getAll()
    const filtered = Object.fromEntries(
      Object.entries(all).filter(([k]) => ALLOWED_SETTINGS_KEYS.has(k)),
    )
    return reply.send(filtered)
  })

  /** Aggiornamento batch: { chiave1: valore1, chiave2: valore2, … } */
  app.put('/', { preHandler: [app.authenticate, requireAdmin] }, async (req, reply) => {
    const body = z.record(z.string(), z.unknown()).parse(req.body)
    for (const [chiave, valore] of Object.entries(body)) {
      // SEC-H04: rifiuta chiavi non in whitelist
      if (!ALLOWED_SETTINGS_KEYS.has(chiave)) {
        return reply.status(400).send({ error: 'Chiave non consentita' })
      }
      const err = applyServerSideSetting(chiave, valore)
      if (err) return reply.status(400).send({ error: err })
      await salva(chiave, valore, req.user!.id, clientIp(req))
    }
    await auditRepo.log({
      userId:   req.user!.id,
      azione:   'SETTINGS_UPDATED',
      entita:   'app_settings',
      dettagli: { chiavi: Object.keys(body) },
      ip:       clientIp(req),
    })
    return reply.send(await repo.getAll())
  })

  /** Aggiornamento singola chiave: PUT /:chiave { valore: … } */
  app.put('/:chiave', { preHandler: [app.authenticate, requireAdmin] }, async (req, reply) => {
    const { chiave } = z.object({ chiave: z.string().min(1) }).parse(req.params)
    // SEC-H04: rifiuta chiavi non in whitelist
    if (!ALLOWED_SETTINGS_KEYS.has(chiave)) {
      return reply.status(400).send({ error: 'Chiave non consentita' })
    }
    const { valore } = z.object({ valore: z.unknown() }).parse(req.body)
    const applyErr = applyServerSideSetting(chiave, valore)
    if (applyErr) return reply.status(400).send({ error: applyErr })
    await salva(chiave, valore, req.user!.id, clientIp(req))
    await auditRepo.log({
      userId:   req.user!.id,
      azione:   'SETTINGS_UPDATED',
      entita:   'app_settings',
      entitaId: chiave,
      ip:       clientIp(req),
    })
    return reply.send({ success: true })
  })
}
