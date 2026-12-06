// ============================================================
// PAYROLL GANG SUITE — Rilevazione del riuso di un refresh token
//
// Un refresh token viene revocato a ogni rotazione. Se più tardi qualcuno
// presenta di nuovo quello stesso token, le possibilità sono due:
//   · due schede dello stesso browser hanno fatto refresh quasi insieme:
//     la seconda arriva un istante dopo la rotazione → è innocuo;
//   · il token è stato copiato e lo sta usando qualcun altro (o lo usa
//     ancora l'utente legittimo dopo che il ladro l'ha già ruotato).
// Nel secondo caso non si può sapere quale delle due copie sia quella
// buona: si revocano TUTTE le sessioni dell'utente, che rifarà il login.
//
// La revoca di massa cancella le righe dei token (PgRefreshTokensRepository):
// qui arrivano solo token revocati da una rotazione o da un logout. Se
// restassero, l'altro dispositivo dell'utente, ripresentando il suo token
// revocato in massa, farebbe scattare una nuova revoca di massa, e cosi' via
// a catena tra i dispositivi.
//
// La finestra di tolleranza separa i due casi. Qui c'è solo la decisione,
// senza database né env, così è verificabile con un test puro.
// ============================================================

/** Tolleranza per le richieste concorrenti della stessa sessione (multi-scheda). */
export const TOLLERANZA_RIUSO_MS = 60_000

export type EsitoRiuso =
  /** Nessun token con quel selector, oppure non revocato o scaduto: niente da fare. */
  | 'nessuno'
  /** Revocato da pochissimo: refresh concorrente legittimo, si rifiuta e basta. */
  | 'tolleranza'
  /** Revocato da tempo e ripresentato: riuso, si revocano tutte le sessioni. */
  | 'riuso'

export interface TokenRevocato {
  revokedAt: Date | null
  expiresAt: Date
}

export function esitoRiuso(
  token: TokenRevocato | null,
  adesso: Date,
  tolleranzaMs: number = TOLLERANZA_RIUSO_MS,
): EsitoRiuso {
  if (!token || !token.revokedAt) return 'nessuno'
  // Un token scaduto non autentica più nessuno: ripresentarlo non dà accesso.
  if (token.expiresAt.getTime() <= adesso.getTime()) return 'nessuno'
  const trascorsi = adesso.getTime() - token.revokedAt.getTime()
  return trascorsi < tolleranzaMs ? 'tolleranza' : 'riuso'
}
