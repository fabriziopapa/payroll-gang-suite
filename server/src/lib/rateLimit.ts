// ============================================================
// PAYROLL GANG SUITE — Chiave e registro del rate limit globale (26.12.09)
//
// Il limite globale conta per UTENTE quando la richiesta porta un token
// d'accesso con firma valida, altrimenti per IP reale (CF-Connecting-IP).
// Qui si verifica solo la firma: autenticazione e blocklist dei token
// revocati restano nel middleware `authenticate`. Un token falso o scaduto
// finisce sul contatore dell'IP, quindi nessuno puo' consumare il contatore
// di un altro utente.
//
// Il registro dei superamenti decide quando scrivere nell'audit: al massimo
// una riga per chiave in ogni finestra, perche' una raffica respinta (es. un
// incolla elenco da 100 righe) non riempia `audit_log`, che e' append-only.
// ============================================================

export const PREFISSO_UTENTE = 'u:'
export const PREFISSO_IP     = 'ip:'

/** Chiave del contatore: `u:<userId>` con token valido, altrimenti `ip:<ip>`. */
export function chiaveRateLimit(
  authorization: string | undefined,
  ip:            string,
  verificaFirma: (token: string) => { sub?: unknown },
): string {
  if (authorization?.startsWith('Bearer ')) {
    try {
      const sub = verificaFirma(authorization.slice(7)).sub
      if (typeof sub === 'string' && sub !== '') return PREFISSO_UTENTE + sub
    } catch {
      // firma non valida o token scaduto: si conta per IP
    }
  }
  return PREFISSO_IP + ip
}

/** userId contenuto nella chiave, `null` se la chiave e' per IP. */
export function utenteDaChiave(chiave: string): string | null {
  return chiave.startsWith(PREFISSO_UTENTE) ? chiave.slice(PREFISSO_UTENTE.length) : null
}

/**
 * Restituisce una funzione che dice se un superamento va registrato:
 * true la prima volta per una chiave, poi false finche' non e' passata
 * `finestraMs` da quella registrazione.
 */
export function creaRegistroSuperamenti(
  finestraMs: number,
  adesso: () => number = Date.now,
): (chiave: string) => boolean {
  const ultimo = new Map<string, number>()
  return function daRegistrare(chiave: string): boolean {
    const t    = adesso()
    const prec = ultimo.get(chiave)
    if (prec !== undefined && t - prec < finestraMs) return false
    ultimo.set(chiave, t)
    // Pulizia delle chiavi scadute, solo se la mappa cresce
    if (ultimo.size > 1000) {
      for (const [k, v] of ultimo) if (t - v >= finestraMs) ultimo.delete(k)
    }
    return true
  }
}
