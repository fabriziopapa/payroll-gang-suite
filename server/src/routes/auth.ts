// ============================================================
// PAYROLL GANG SUITE — Routes Auth (/api/v1/auth)
// ============================================================

import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import type { AuthService } from '../auth/AuthService.js'
import { requireAdmin } from '../middleware/authenticate.js'
import { env, REFRESH_TOKEN_MS } from '../config/env.js'
import { PgSettingsRepository } from '../db/repositories/PgSettingsRepository.js'
import { clientIp } from '../lib/clientIp.js'
import { verifyTurnstile } from '../lib/turnstile.js'

// MailerService è accessibile tramite app.mailer (decorato in app.ts)

const REFRESH_COOKIE = 'pgs_refresh'
/** Codici d'errore di AuthService.refresh che il client puo' ricevere. */
const CODICI_REFRESH = new Set(['INVALID_REFRESH_TOKEN', 'TOKEN_THEFT_SUSPECTED', 'USER_INACTIVE'])

const COOKIE_OPTS = {
  httpOnly:  true,
  secure:    process.env['NODE_ENV'] === 'production',
  sameSite:  'strict' as const,
  path:      '/api/v1/auth',
  // FIX: derivato da JWT_REFRESH_EXPIRES — allineato alla scadenza del token in DB
  maxAge:    Math.floor(REFRESH_TOKEN_MS / 1000),
}

export async function authRoutes(app: FastifyInstance): Promise<void> {

  // SEC-A3: toggle runtime letto dal DB a ogni tentativo (endpoint già
  // rate-limitati). Default true: se la chiave non è mai stata scritta
  // il comportamento coincide con /settings/public.
  const settingsRepo = new PgSettingsRepository(app.db)
  const turnstileEnabled = async (): Promise<boolean> =>
    (await settingsRepo.get<boolean>('turnstileEnabled')) !== false

  // ----------------------------------------------------------
  // GET /api/v1/auth/me — identità utente corrente
  // NOTA: fuori dal rate limit auth stretto — ha già un JWT valido,
  // non è un tentativo di autenticazione. Coperto solo dal global RL (100/60s).
  // ----------------------------------------------------------
  app.get('/me', { preHandler: [app.authenticate] }, async (request, reply) => {
    return reply.send({ user: request.user })
  })

  // Rate limit stretto sugli endpoint di autenticazione critica
  await app.register(import('@fastify/rate-limit'), {
    max:          env.AUTH_RATE_LIMIT_MAX,
    timeWindow:   env.AUTH_RATE_LIMIT_WINDOW_MS,
    // SEC-A5: chiave per IP reale (CF-Connecting-IP), non la catena XFF falsificabile
    keyGenerator: (req: FastifyRequest) => clientIp(req),
  })

  // ----------------------------------------------------------
  // POST /api/v1/auth/register — solo admin
  // ----------------------------------------------------------
  app.post('/register', {
    preHandler: [app.authenticate, requireAdmin],
  }, async (request, reply) => {
    const schema = z.object({
      // Username = indirizzo email
      username: z.string().email().max(100),
      isAdmin:  z.boolean().default(false),
    })
    const body = schema.parse(request.body)

    const result = await app.authService.registerUser(
      body.username,
      body.isAdmin,
      clientIp(request),
    )

    // FIX L-3: invia la risposta prima dell'email — sendQrCode è fire-and-forget.
    // Il client riceve immediatamente il 201 senza attendere l'I/O SMTP.
    // QR code restituito UNA SOLA VOLTA — non viene mai riloggato.
    // emailSent = false in questa risposta; l'email è best-effort asincrono.
    reply.code(201).send({ ...result, emailSent: app.mailer.isConfigured() })

    // Invia QR via email dopo aver già risposto al client (truly fire-and-forget)
    if (app.mailer.isConfigured()) {
      // FIX #4: URL contiene il token opaco (non l'UUID utente)
      const activateUrl = `${env.CLIENT_ORIGIN[0]}?activate=${result.activationToken}`
      app.mailer.sendQrCode({
        to:          body.username,
        username:    body.username,
        qrCodeUrl:   result.qrCodeUrl,
        backupKey:   result.backupKey,
        activateUrl,
      }).catch((mailErr: unknown) => {
        app.log.warn({ mailErr }, 'Invio email QR fallito — l\'utente è stato creato ugualmente')
      })
    }
  })

  // ----------------------------------------------------------
  // POST /api/v1/auth/activate — primo OTP dopo scansione QR
  // FIX #4: accetta token opaco (non userId) con scadenza 24h
  // ----------------------------------------------------------
  app.post('/activate', async (request, reply) => {
    const schema = z.object({
      activationToken:  z.string().length(64).regex(/^[0-9a-f]{64}$/),
      token:            z.string().length(6).regex(/^\d{6}$/),
      cfTurnstileToken: z.string().optional(),
    })
    const { activationToken, token, cfTurnstileToken } = schema.parse(request.body)

    const captcha = await verifyTurnstile(
      env.TURNSTILE_SECRET_KEY, await turnstileEnabled(), cfTurnstileToken, clientIp(request),
    )
    if (!captcha.ok) {
      request.log.warn(
        { captcha: { route: 'activate', reason: captcha.reason, codes: captcha.codes, ms: captcha.ms } },
        'Turnstile: verifica rifiutata',
      )
      return reply.code(400).send({ error: 'CAPTCHA_FAILED' })
    }

    try {
      const ok = await app.authService.activateUser(activationToken, token)
      if (!ok) return reply.code(400).send({ error: 'ACTIVATION_FAILED' })
      return reply.send({ success: true })
    } catch (err: any) {
      if (err.message === 'ACTIVATION_TOKEN_EXPIRED') {
        return reply.code(400).send({ error: 'ACTIVATION_TOKEN_EXPIRED' })
      }
      throw err
    }
  })

  // ----------------------------------------------------------
  // POST /api/v1/auth/login
  // ----------------------------------------------------------
  app.post('/login', async (request, reply) => {
    const schema = z.object({
      username:         z.string().min(1).max(100),
      token:            z.string().length(6).regex(/^\d{6}$/),
      cfTurnstileToken: z.string().optional(),
    })
    const { username, token, cfTurnstileToken } = schema.parse(request.body)

    const captcha = await verifyTurnstile(
      env.TURNSTILE_SECRET_KEY, await turnstileEnabled(), cfTurnstileToken, clientIp(request),
    )
    if (!captcha.ok) {
      request.log.warn(
        { captcha: { route: 'login', reason: captcha.reason, codes: captcha.codes, ms: captcha.ms } },
        'Turnstile: verifica rifiutata',
      )
      return reply.code(400).send({ error: 'CAPTCHA_FAILED' })
    }

    let result
    try {
      result = await app.authService.login(
        username, token,
        request.headers['user-agent'] ?? '',
        clientIp(request),
      )
    } catch (err: any) {
      // SEC-M01: account bloccato — informazione differenziata
      if (err.message === 'ACCOUNT_LOCKED') {
        return reply.code(423).send({ error: 'ACCOUNT_LOCKED' })
      }
      // Errore imprevisto (DB, decifratura, …): la risposta resta il 401
      // generico, ma il dettaglio finisce nel log invece di sparire.
      if (err?.message !== 'AUTH_FAILED') {
        request.log.error({ err }, 'Login: errore imprevisto, risposto AUTH_FAILED')
      }
      // Risposta generica — non rivela se l'utente esiste
      return reply.code(401).send({ error: 'AUTH_FAILED' })
    }

    // Refresh token → HttpOnly cookie (non accessibile da JS)
    reply.setCookie(REFRESH_COOKIE, result.refreshToken, COOKIE_OPTS)

    return reply.send({
      accessToken: result.accessToken,
      user:        result.user,
    })
  })

  // ----------------------------------------------------------
  // POST /api/v1/auth/refresh
  // Limite dedicato generoso (override del RL auth stretto): chiamato a ogni
  // reload/multi-tab, cookie-gated con token ad alta entropia → 5/5min rompeva
  // la UX (5 F5 = logout apparente). /login resta a AUTH_RATE_LIMIT_MAX.
  // ----------------------------------------------------------
  app.post('/refresh', {
    config: {
      rateLimit: {
        max:        env.REFRESH_RATE_LIMIT_MAX,
        timeWindow: env.AUTH_RATE_LIMIT_WINDOW_MS,
      },
    },
  }, async (request, reply) => {
    const rawToken = request.cookies[REFRESH_COOKIE]
    if (!rawToken) return reply.code(401).send({ error: 'NO_REFRESH_TOKEN' })

    let tokens
    try {
      tokens = await app.authService.refresh(
        rawToken,
        request.headers['user-agent'] ?? '',
        clientIp(request),
      )
    } catch (err: any) {
      reply.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' })
      // SEC (audit 2026-12-06): al client solo i codici previsti. Un errore
      // imprevisto (es. del database) con drizzle-orm 0.45 ha nel messaggio la
      // query e i suoi valori, e si provoca anche senza login (un cookie con
      // %00): va nel log, ripulito da perLog, non nella risposta.
      const codice = CODICI_REFRESH.has(err?.message) ? err.message as string : 'REFRESH_FAILED'
      if (codice === 'REFRESH_FAILED') request.log.error({ err }, 'Refresh: errore imprevisto')
      return reply.code(401).send({ error: codice })
    }

    reply.setCookie(REFRESH_COOKIE, tokens.newRefreshToken, COOKIE_OPTS)
    return reply.send({ accessToken: tokens.accessToken, user: tokens.user })
  })

  // ----------------------------------------------------------
  // POST /api/v1/auth/logout
  // SEC-C02: estrae anche il JWT access token dall'Authorization header
  // per inserirlo nella blocklist ed evitare uso post-logout (finestra 15m)
  // ----------------------------------------------------------
  app.post('/logout', async (request, reply) => {
    const rawRefreshToken = request.cookies[REFRESH_COOKIE]
    // Estrai JWT grezzo dall'header Authorization (se presente)
    const authHeader      = request.headers.authorization
    const rawAccessToken  = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7)
      : undefined

    if (rawRefreshToken) {
      await app.authService.logout(rawRefreshToken, rawAccessToken)
    }

    reply.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' })
    return reply.send({ success: true })
  })

}
