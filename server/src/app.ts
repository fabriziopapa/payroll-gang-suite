// ============================================================
// PAYROLL GANG SUITE — Server Entry Point (Fastify v5)
// ============================================================

import Fastify, { type FastifyRequest, type FastifyReply } from 'fastify'
import cookie from '@fastify/cookie'
import helmet from '@fastify/helmet'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import { ZodError } from 'zod'

import { env } from './config/env.js'
import { clientIp } from './lib/clientIp.js'
import { perLog } from './lib/erroreDb.js'
import { chiaveRateLimit, creaRegistroSuperamenti, utenteDaChiave } from './lib/rateLimit.js'
import { db, closeDb } from './db/connection.js'
import { TOTPAuthModule } from './auth/modules/TOTPAuthModule.js'
import { AuthService } from './auth/AuthService.js'
import { MailerService } from './services/mailerService.js'
import { ambienteDaOrigin } from './lib/ambiente.js'
import { makeAuthMiddleware } from './middleware/authenticate.js'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import type * as schema from './db/schema.js'

// Estende il tipo FastifyInstance con i decorator custom
declare module 'fastify' {
  interface FastifyInstance {
    db:           PostgresJsDatabase<typeof schema>
    authService:  AuthService
    mailer:       MailerService
    authenticate: (req: FastifyRequest, rep: FastifyReply) => Promise<void>
  }
}

// --- Routes (da implementare nelle fasi successive) ---
import { authRoutes }         from './routes/auth.js'
import { usersRoutes }        from './routes/users.js'
import { anagraficheRoutes }  from './routes/anagrafiche.js'
import { vociRoutes }         from './routes/voci.js'
import { bozzeRoutes }        from './routes/bozze.js'
import { settingsRoutes }     from './routes/settings.js'
import { capitoliRoutes }     from './routes/capitoli.js'
import { certificatiRoutes }  from './routes/certificati.js'
import { templatiCertificatoRoutes } from './routes/templatiCertificato.js'
import { pdfRegionTemplatesRoutes } from './routes/pdfRegionTemplates.js'
import { cinecaRoutes }       from './routes/cineca.js'
import { verificaLiquidatoRoutes } from './routes/verificaLiquidato.js'
import { emolumentiRoutes }   from './routes/emolumenti.js'
import { tipiContoRoutes }    from './routes/tipiConto.js'
import { vociConfigRoutes }   from './routes/vociConfig.js'
import { auditRoutes } from './routes/audit.js'
import { areaContoRoutes, ricaricaElencoPaesi } from './routes/areaConto.js'
import { cralRoutes } from './routes/cral.js'
import { trasferimentoRoutes } from './routes/trasferimento.js'
import { versamentiRoutes } from './routes/versamenti.js'
import { PgPaesiContoRepository } from './db/repositories/PgPaesiContoRepository.js'

// ============================================================

const app = Fastify({
  logger: {
    ...(env.NODE_ENV === 'development'
      ? { transport: { target: 'pino-pretty', options: { colorize: true } } }
      : {}),
    // SEC (audit 2026-12-06): da drizzle-orm 0.44 il messaggio d'errore del
    // database contiene i valori della query (dati personali). Ogni argomento
    // passato al logger passa da perLog (lib/erroreDb.ts), che li toglie.
    hooks: {
      logMethod(args, method) {
        method.apply(this, args.map(perLog) as Parameters<typeof method>)
      },
    },
  },
  // SEC-A4 (audit 2026-08-17): la fiducia sugli header X-Forwarded-* è
  // limitata al loopback. `true` significava "fidati dell'INTERA catena XFF":
  // poiché sia nginx (`$proxy_add_x_forwarded_for`, nginx.conf.example:71) sia
  // Apache/mod_proxy APPENDONO l'IP reale a quello già inviato dal client, con
  // `true` Fastify prendeva l'elemento più a SINISTRA — cioè un valore scelto
  // dal client. Conseguenze: rate limit per-IP bypassabile e IP falsi in
  // audit_log. Con una lista di proxy fidati viene invece preso l'indirizzo
  // più a DESTRA non fidato: quello appeso dal proxy, non falsificabile.
  //
  // Perché il solo loopback è sufficiente E completo: il server ascolta solo
  // su 127.0.0.1 (app.listen più sotto), quindi il peer TCP può essere
  // soltanto un processo sulla stessa macchina. Le due impostazioni sono
  // ACCOPPIATE: se il proxy dovesse spostarsi su un altro host va cambiato
  // anche l'host di listen e va aggiunto qui l'IP di quel proxy, es.
  // ['127.0.0.1', '::1', '10.0.0.5']. Cambiarne una sola rompe il sistema.
  trustProxy: ['127.0.0.1', '::1'],
  // Limita dimensione payload a 10MB (sufficiente per file XML HR)
  bodyLimit: 10 * 1024 * 1024,
})

// ------------------------------------------------------------
// Plugin sicurezza
// ------------------------------------------------------------

await app.register(helmet, {
  contentSecurityPolicy: {
    directives: {
      defaultSrc:     ["'self'"],
      scriptSrc:      ["'self'", 'https://challenges.cloudflare.com'],
      workerSrc:      ["'self'"],                      // pdf.worker (pdfjs-dist, region editor)
      styleSrc:       ["'self'", "'unsafe-inline'"],  // Tailwind CSS
      imgSrc:         ["'self'", 'data:'],             // QR code data URL
      frameSrc:       ['https://challenges.cloudflare.com'],  // Turnstile iframe
      connectSrc:     ["'self'", 'https://challenges.cloudflare.com'],
      fontSrc:        ["'self'"],
      objectSrc:      ["'none'"],
      upgradeInsecureRequests: env.NODE_ENV === 'production' ? [] : null,
    },
  },
  hsts: env.NODE_ENV === 'production'
    ? { maxAge: 31536000, includeSubDomains: true, preload: true }
    : false,
})

await app.register(cors, {
  // Callback esplicita — supporta lista CLIENT_ORIGIN separata da virgole
  origin: (origin, cb) => {
    // Richieste senza Origin (es. curl, server-to-server) sempre consentite
    if (!origin) return cb(null, true)
    if ((env.CLIENT_ORIGIN as string[]).includes(origin)) return cb(null, true)
    cb(new Error('ORIGIN_NOT_ALLOWED'), false)
  },
  credentials: true,
  methods:     ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
})

await app.register(cookie, {
  // SEC-M4: chiave di firma cookie separata dalla chiave di cifratura PII.
  // Fallback a ENCRYPTION_KEY per retrocompatibilità con i .env esistenti.
  secret: env.COOKIE_SECRET ?? env.ENCRYPTION_KEY,
  hook:   'onRequest',
})

// Rate limiting globale: registrato piu' sotto, dopo la composition root
// (la chiave per utente usa authService) e prima delle routes.

// ------------------------------------------------------------
// Error handler globale
// ------------------------------------------------------------
// Audit Gate4 M1: le routes chiamano `schema.parse(req.body/query/params)` senza
// try/catch — uno ZodError non gestito risale al default handler di Fastify, che
// lo serializza con statusCode 500 ESPONENDO la struttura interna dello schema
// (nomi campi, vincoli, ecc.) nella risposta. Normalizziamo qui a 400 strutturato
// e teniamo i 500 reali generici (niente leak di stack/dettagli interni al client).
app.setErrorHandler((error, _req, reply) => {
  if (error instanceof ZodError) {
    return reply.code(400).send({
      error:  'VALIDATION_ERROR',
      issues: error.issues.map(i => ({ path: i.path, message: i.message })),
    })
  }
  // Errori con statusCode 4xx (es. rate-limit 429): NON sono errori interni.
  // Vanno restituiti col loro codice — altrimenti il client vede falsi 500
  // e gli error log si riempiono di rumore (es. RATE_LIMIT_EXCEEDED).
  const statusCode = (error as { statusCode?: number }).statusCode
  if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500) {
    if (statusCode === 429) {
      return reply.code(429).send({
        error:   'RATE_LIMIT_EXCEEDED',
        message: 'Troppe richieste. Riprova tra poco.',
      })
    }
    // Solo il codice d'errore — MAI error.message grezzo (può contenere
    // dettagli interni: path, query, matricola/PII, frammenti SQL).
    return reply.code(statusCode).send({
      error: (error as { code?: string }).code ?? 'REQUEST_ERROR',
    })
  }
  // 5xx reali: log + risposta generica (niente leak di stack/dettagli interni)
  app.log.error(error)
  return reply.code(500).send({ error: 'INTERNAL_SERVER_ERROR' })
})

// ------------------------------------------------------------
// Dipendenze (Composition Root)
// ------------------------------------------------------------

const totpModule  = new TOTPAuthModule()

// Le repository vengono iniettate qui — è l'UNICO punto dell'applicazione che
// conosce le implementazioni concrete PostgreSQL. Nessun modulo sopra questo
// layer (routes, services, middleware, auth) accede al database direttamente.
const { PgUsersRepository }         = await import('./db/repositories/PgUsersRepository.js')
const { PgAuditRepository }         = await import('./db/repositories/PgAuditRepository.js')
const { PgRefreshTokensRepository } = await import('./db/repositories/PgRefreshTokensRepository.js')
const { PgJwtBlocklistRepository }  = await import('./db/repositories/PgJwtBlocklistRepository.js')
const { PgFamiliariRepository }     = await import('./db/repositories/PgFamiliariRepository.js')

const usersRepo        = new PgUsersRepository(db)
const auditRepo        = new PgAuditRepository(db)
const refreshTokensRepo = new PgRefreshTokensRepository(db)
const jwtBlocklistRepo  = new PgJwtBlocklistRepository(db)
const familiariRepo     = new PgFamiliariRepository(db)

const authService = new AuthService(
  totpModule, usersRepo, auditRepo, refreshTokensRepo, jwtBlocklistRepo,
)
const authenticate = makeAuthMiddleware(authService)

const mailer = new MailerService({
  host:   env.SMTP_HOST,
  port:   env.SMTP_PORT,
  secure: env.SMTP_SECURE,
  user:   env.SMTP_USER,
  pass:   env.SMTP_PASS,
  from:   env.SMTP_FROM,
  // Fuori produzione oggetto e corpo delle email lo dichiarano (lib/ambiente.ts)
  ambiente: ambienteDaOrigin(env.CLIENT_ORIGIN[0]),
  origin:   env.CLIENT_ORIGIN[0],
})

// ------------------------------------------------------------
// Decorators Fastify (iniettano dipendenze nelle routes)
// ------------------------------------------------------------

app.decorate('authService', authService)
app.decorate('mailer',      mailer)
app.decorate('authenticate', authenticate)
app.decorate('db', db)

// ------------------------------------------------------------
// Rate limiting globale (26.12.09)
// ------------------------------------------------------------
// Chiave per UTENTE quando la richiesta porta un token d'accesso con firma
// valida (RATE_LIMIT_USER_MAX), altrimenti per IP reale, CF-Connecting-IP
// (RATE_LIMIT_MAX). Il keyGenerator verifica solo la firma: autenticazione e
// blocklist restano in `authenticate` (lib/rateLimit.ts).
// Deve restare PRIMA delle routes: il plugin si aggancia alle rotte
// registrate dopo di lui.
const superamentoDaRegistrare = creaRegistroSuperamenti(env.RATE_LIMIT_WINDOW_MS)

await app.register(rateLimit, {
  timeWindow: env.RATE_LIMIT_WINDOW_MS,
  keyGenerator: (req: FastifyRequest) =>
    chiaveRateLimit(req.headers.authorization, clientIp(req), t => authService.verifyAccessToken(t)),
  max: (_req: FastifyRequest, key: string) =>
    utenteDaChiave(key) ? env.RATE_LIMIT_USER_MAX : env.RATE_LIMIT_MAX,
  // `statusCode` nel corpo: il plugin LANCIA questo oggetto e l'error handler
  // lo restituisce col suo codice (429). Senza, finiva come 500
  // INTERNAL_SERVER_ERROR (incidente del 2026-12-09).
  errorResponseBuilder: (_req, ctx) => ({
    statusCode: ctx.statusCode,
    error:      'RATE_LIMIT_EXCEEDED',
    message:    'Troppe richieste. Riprova tra poco.',
  }),
  // Chi ha sforato finisce nella pagina Audit: al massimo una riga per
  // chiave e per finestra. Il percorso e' quello della rotta (`/bozze/:id`),
  // senza query string ne' valori: nessun dato personale nel dettaglio.
  // L'audit non blocca la risposta: un suo errore resta un avviso nel log.
  onExceeded: (req: FastifyRequest, key: string) => {
    if (!superamentoDaRegistrare(key)) return
    const userId   = utenteDaChiave(key)
    const percorso = req.routeOptions?.url ?? '(nessuna rotta)'
    // Una rotta col suo limite (es. /auth/refresh: REFRESH_RATE_LIMIT_MAX su
    // AUTH_RATE_LIMIT_WINDOW_MS) passa anche da qui: si scrive il SUO limite.
    const daRotta  = req.routeOptions?.config?.rateLimit || undefined
    const limite   = typeof daRotta?.max === 'number' ? daRotta.max
                   : userId ? env.RATE_LIMIT_USER_MAX : env.RATE_LIMIT_MAX
    const finestra = typeof daRotta?.timeWindow === 'number' ? daRotta.timeWindow : env.RATE_LIMIT_WINDOW_MS
    req.log.warn({ rlKey: key, metodo: req.method, percorso, limite }, 'Rate limit superato')
    auditRepo.log({
      userId:   userId ?? undefined,
      azione:   'RATE_LIMIT_SUPERATO',
      entita:   'http',
      dettagli: {
        metodo:          req.method,
        percorso,
        limite,
        finestraSecondi: Math.round(finestra / 1000),
      },
      ip:       clientIp(req),
    }).catch(err => req.log.warn({ err }, 'Rate limit: riga di audit non scritta'))
  },
})

// ------------------------------------------------------------
// Routes — versionate sotto /api/v1
// ------------------------------------------------------------

await app.register(authRoutes,        { prefix: '/api/v1/auth' })
await app.register(usersRoutes,       { prefix: '/api/v1/users' })
await app.register(anagraficheRoutes, { prefix: '/api/v1/anagrafiche' })
await app.register(vociRoutes,        { prefix: '/api/v1/voci' })
await app.register(capitoliRoutes,    { prefix: '/api/v1/capitoli' })
await app.register(bozzeRoutes,       { prefix: '/api/v1/bozze' })
await app.register(settingsRoutes,    { prefix: '/api/v1/settings' })
await app.register(certificatiRoutes, { prefix: '/api/v1/certificati' })
await app.register(templatiCertificatoRoutes, { prefix: '/api/v1/templati-certificato' })
await app.register(pdfRegionTemplatesRoutes, { prefix: '/api/v1/pdf-region-templates' })
await app.register(cinecaRoutes,      { prefix: '/api/v1/cineca' })
await app.register(verificaLiquidatoRoutes, { prefix: '/api/v1/verifica-liquidato' })
await app.register(emolumentiRoutes,   { prefix: '/api/v1/emolumenti' })
await app.register(tipiContoRoutes,    { prefix: '/api/v1/emolumenti/tipi-conto' })
await app.register(vociConfigRoutes,  { prefix: '/api/v1/voci-config' })
await app.register(auditRoutes,       { prefix: '/api/v1/audit' })
await app.register(areaContoRoutes,   { prefix: '/api/v1/area-conto' })
await app.register(versamentiRoutes,  { prefix: '/api/v1/versamenti' })
await app.register(cralRoutes,        { prefix: '/api/v1/cral' })
await app.register(trasferimentoRoutes, { prefix: '/api/v1/trasferimento' })

// L'elenco dei paesi SEPA / EXTRA_UE (paesi_conto) si carica in memoria
// all'avvio; da li' in poi si ricarica a ogni cambio da Impostazioni.
await ricaricaElencoPaesi(new PgPaesiContoRepository(db), app.log)

// Health check (no auth) — SEC-M07: solo status minimale, nessuna info di versione/sistema
app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }))

// ------------------------------------------------------------
// Proxy CINECA — ripristina al boot il toggle 'cinecaUseProxy' salvato
// in app_settings (le PUT successive lo aggiornano a runtime in settings.ts).
// ------------------------------------------------------------
{
  const { PgSettingsRepository } = await import('./db/repositories/PgSettingsRepository.js')
  const { setCinecaProxyMode }   = await import('./services/cinecaService.js')
  const { cinecaProxyConfigured } = await import('./config/env.js')
  try {
    const saved = await new PgSettingsRepository(db).get('cinecaUseProxy')
    const wanted = saved === true
    setCinecaProxyMode(wanted)
    if (wanted && !cinecaProxyConfigured) {
      app.log.warn('cinecaUseProxy=true in DB ma CINECA_PROXY_URL/SECRET assenti in .env — chiamate CSA-WS restano dirette')
    }
  } catch (err) {
    app.log.warn({ err }, 'Lettura cinecaUseProxy fallita — chiamate CSA-WS dirette')
  }
}

// ------------------------------------------------------------
// SEC-A3 (audit 2026-08-17): avviso di configurazione, non un blocco.
// verifyTurnstile() è già fail-closed QUANDO attivo, ma resta
// silenziosamente disattivato se TURNSTILE_SECRET_KEY manca. In
// produzione ciò lascia /login e /activate protetti dal solo rate limit
// + lockout: deve essere una scelta esplicita, non una svista di deploy.
// NON blocca l'avvio: un'installazione può legittimamente non usarlo.
// ------------------------------------------------------------
if (env.NODE_ENV === 'production' && !env.TURNSTILE_SECRET_KEY) {
  app.log.warn(
    'TURNSTILE_SECRET_KEY assente in produzione — verifica CAPTCHA DISATTIVATA '
    + 'su /auth/login e /auth/activate. Difese residue: rate limit per-IP e '
    + 'lockout per-account. Vedi .env.example §CLOUDFLARE TURNSTILE.',
  )
}

// ------------------------------------------------------------
// SEC-C02: pulizia periodica jwt_blocklist — ogni ora
// Rimuove i record scaduti per evitare crescita illimitata della tabella
// ------------------------------------------------------------
{
  const cleanupJwtBlocklist = async (): Promise<void> => {
    try {
      await jwtBlocklistRepo.purgeExpired(new Date())
    } catch (err) {
      app.log.warn({ err }, 'Cleanup jwt_blocklist fallito')
    }
  }

  // Prima pulizia dopo 1 minuto dall'avvio, poi ogni ora.
  // FIX D: conserva il riferimento all'interval e lo cancella nell'hook onClose
  // per permettere a Node.js di drenare l'event loop durante il graceful shutdown
  // (PM2 kill_timeout non deve scattare per un setInterval fantasma).
  let cleanupInterval: ReturnType<typeof setInterval> | undefined

  setTimeout(() => {
    void cleanupJwtBlocklist()
    cleanupInterval = setInterval(() => { void cleanupJwtBlocklist() }, 60 * 60 * 1000)
  }, 60 * 1000)

  app.addHook('onClose', async () => {
    if (cleanupInterval !== undefined) {
      clearInterval(cleanupInterval)
      cleanupInterval = undefined
    }
  })
}

// ------------------------------------------------------------
// H1: retention cache familiari (PII) — purge righe oltre 30 giorni.
// La cache (cod_fisc cifrato) non deve crescere/persistere illimitatamente.
// ------------------------------------------------------------
{
  const PII_RETENTION_MS = 30 * 24 * 60 * 60 * 1000

  const purgeFamiliariCache = async (): Promise<void> => {
    try {
      const cutoff = new Date(Date.now() - PII_RETENTION_MS)
      await familiariRepo.purgeOlderThan(cutoff)
    } catch (err) {
      app.log.warn({ err }, 'Purge familiari_cache fallito')
    }
  }

  let purgeInterval: ReturnType<typeof setInterval> | undefined
  setTimeout(() => {
    void purgeFamiliariCache()
    purgeInterval = setInterval(() => { void purgeFamiliariCache() }, 6 * 60 * 60 * 1000)
  }, 90 * 1000)

  app.addHook('onClose', async () => {
    if (purgeInterval !== undefined) {
      clearInterval(purgeInterval)
      purgeInterval = undefined
    }
  })
}

// ------------------------------------------------------------
// Avvio
// ------------------------------------------------------------

const start = async (): Promise<void> => {
  try {
    await app.listen({ port: env.PORT, host: '127.0.0.1' })
    app.log.info(`Payroll Gang Suite server avviato su porta ${env.PORT}`)
  } catch (err) {
    app.log.error(err)
    process.exit(1)
  }
}

// Graceful shutdown
const shutdown = async (): Promise<void> => {
  app.log.info('Graceful shutdown in corso...')
  await app.close()
  await closeDb()
  process.exit(0)
}

process.on('SIGTERM', shutdown)
process.on('SIGINT',  shutdown)

await start()
