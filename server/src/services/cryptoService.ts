// ============================================================
// PAYROLL GANG SUITE — CryptoService
// AES-256-GCM per dati sensibili a riposo (es. TOTP secrets)
// ============================================================

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { env } from '../config/env.js'

const ALGORITHM  = 'aes-256-gcm'
const IV_LENGTH  = 12   // 96 bit — standard GCM
const TAG_LENGTH = 16   // 128 bit auth tag

/** Chiave derivata dall'env (32 byte da hex 64 chars) */
const KEY = Buffer.from(env.ENCRYPTION_KEY, 'hex')

/**
 * Cifra un testo in chiaro con AES-256-GCM.
 * @returns stringa Base64 nel formato: iv:authTag:ciphertext
 */
export function encrypt(plaintext: string): string {
  const iv         = randomBytes(IV_LENGTH)
  const cipher     = createCipheriv(ALGORITHM, KEY, iv)
  const encrypted  = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const authTag    = cipher.getAuthTag()

  return [
    iv.toString('base64'),
    authTag.toString('base64'),
    encrypted.toString('base64'),
  ].join(':')
}

/**
 * Decifra un testo prodotto da `encrypt`.
 * Lancia un errore se l'auth tag non corrisponde (manomissione).
 */
export function decrypt(payload: string): string {
  const parts = payload.split(':')
  if (parts.length !== 3) throw new Error('Payload cifrato malformato')

  const [ivB64, tagB64, dataB64] = parts as [string, string, string]

  const iv         = Buffer.from(ivB64, 'base64')
  const authTag    = Buffer.from(tagB64, 'base64')
  const ciphertext = Buffer.from(dataB64, 'base64')

  // SEC (audit 2026-12-06): GCM accetta tag troncati (fino a 4 byte) se la
  // lunghezza non e' imposta: un tag corto si falsifica per tentativi. Si
  // accetta solo il tag da 16 byte prodotto da encrypt(). La lunghezza
  // dell'IV invece non si controlla: GCM lo autentica qualunque sia, e un
  // dato cifrato in passato con un IV diverso deve restare leggibile.
  if (authTag.length !== TAG_LENGTH) {
    throw new Error('Payload cifrato malformato')
  }

  const decipher = createDecipheriv(ALGORITHM, KEY, iv, { authTagLength: TAG_LENGTH })
  decipher.setAuthTag(authTag)

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()])
  return decrypted.toString('utf8')
}

// NOTA: generateSecureToken()/fingerprintRequest() sono state rimosse perché
// inutilizzate — codice morto (dead code). AuthService.#fingerprint() implementa
// la propria fingerprint (solo User-Agent, senza IP — SEC-H03) e i token grezzi
// vengono generati con randomBytes(32) direttamente in AuthService, senza
// passare da qui. Se in futuro serve un helper condiviso, ripristinarlo qui
// ed effettivamente farlo usare da entrambi i chiamanti.
