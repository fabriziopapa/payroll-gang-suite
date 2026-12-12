// ============================================================
// PAYROLL GANG SUITE — Provvedimento
// Identificativo XOR estremi (tipo / numero / data)
// ============================================================

/**
 * Nel CSV HR i dati del provvedimento sono MUTUAMENTE ESCLUSIVI:
 *   - identificativo valorizzato -> `000025994;;;;`
 *   - estremi valorizzati        -> `;029;900006;2026-09-02;`
 * Non vengono mai esportati entrambi i blocchi sulla stessa riga.
 *
 * Se risultassero valorizzati entrambi, vince l'identificativo: e' il
 * dato che HR Suite risolve da solo.
 *
 * Dalla 26.10.13 la regola vale per l'EXPORT, non per il salvataggio:
 * con il flag di gruppo `conservaEstremiProvvedimento` (default ON) il
 * gruppo conserva ID + tipo/numero/data — servono alla comunicazione PDF —
 * ma nel CSV HR, da qualunque pulsante, esce solo l'ID.
 *
 * DALLA 26.12.12 nel file HR passa SOLO l'identificativo, mai gli estremi
 * (vedi provvedimentoPerFileHr piu' sotto). L'identificativo e' obbligatorio
 * quando il gruppo ha numero o data del provvedimento: HR vuole l'ID creato
 * in CSA, non gli estremi. Senza provvedimento le colonne restano vuote.
 *   - salvataggio -> normalizeProvvedimentoSalvataggio(p, true)
 *   - file HR     -> provvedimentoPerFileHr()  (buildCsvRows, unico punto)
 *   - blocco      -> gruppiSenzaIdProvvedimento()
 */

export type ProvvedimentoMode = 'identificativo' | 'estremi' | 'nessuno'

export interface ProvvedimentoFields {
  identificativoProvvedimento?: string
  tipoProvvedimento?:           string
  numeroProvvedimento?:         string
  dataProvvedimento?:           string
}

/** Tipo provvedimento precompilato all'inserimento del numero. */
export const TIPO_PROVVEDIMENTO_DEFAULT = '029'

/**
 * true se il campo contiene un valore reale.
 * Le stringhe di soli zeri ("000000000", "000") sono i placeholder storici
 * dei default di sistema e valgono come campo vuoto.
 */
export function hasValoreProv(v?: string): boolean {
  const s = (v ?? '').trim()
  return s !== '' && !/^0+$/.test(s)
}

/**
 * Identificativo provvedimento: sempre 9 cifre, completate con zeri a
 * sinistra (25994 -> "000025994"). Non cifre scartate, troncato a 9.
 * Vuoto o soli zeri -> stringa vuota (nessun identificativo).
 */
export function padIdentificativoProvvedimento(v?: string): string {
  const digits = (v ?? '').replace(/\D/g, '').slice(0, 9)
  if (digits === '' || /^0+$/.test(digits)) return ''
  return digits.padStart(9, '0')
}

/** Quale dei due blocchi e' attivo. */
export function provvedimentoMode(p: ProvvedimentoFields): ProvvedimentoMode {
  if (hasValoreProv(p.identificativoProvvedimento)) return 'identificativo'
  if (
    hasValoreProv(p.tipoProvvedimento) ||
    (p.numeroProvvedimento ?? '').trim() !== '' ||
    (p.dataProvvedimento   ?? '').trim() !== ''
  ) return 'estremi'
  return 'nessuno'
}

/**
 * Quadrupla da salvare / da scrivere nel CSV: solo il blocco attivo
 * resta valorizzato, l'altro viene azzerato.
 */
export function normalizeProvvedimento(p: ProvvedimentoFields): Required<ProvvedimentoFields> {
  switch (provvedimentoMode(p)) {
    case 'identificativo':
      return {
        identificativoProvvedimento: padIdentificativoProvvedimento(p.identificativoProvvedimento),
        tipoProvvedimento:           '',
        numeroProvvedimento:         '',
        dataProvvedimento:           '',
      }
    case 'estremi':
      return {
        identificativoProvvedimento: '',
        tipoProvvedimento:           (p.tipoProvvedimento   ?? '').trim(),
        numeroProvvedimento:         (p.numeroProvvedimento ?? '').trim(),
        dataProvvedimento:           (p.dataProvvedimento   ?? '').trim(),
      }
    default:
      return {
        identificativoProvvedimento: '',
        tipoProvvedimento:           '',
        numeroProvvedimento:         '',
        dataProvvedimento:           '',
      }
  }
}

/**
 * Il flag di gruppo: assente (gruppi salvati prima della 26.10.13) vale ON.
 * Quei gruppi sono gia' esclusivi, quindi il CSV non cambia finche' non
 * vengono modificati.
 */
export function conservaEstremi(p: { conservaEstremiProvvedimento?: boolean }): boolean {
  return p.conservaEstremiProvvedimento ?? true
}

/**
 * Quadrupla da SALVARE nel gruppo.
 *  - conserva = true  -> si tengono tutti i campi (ID completato a 9 cifre,
 *    placeholder di soli zeri azzerati). Il CSV restera' comunque esclusivo:
 *    ci pensa normalizeProvvedimento() in buildCsvRows.
 *  - conserva = false -> solo il blocco attivo, come prima della 26.10.13.
 */
export function normalizeProvvedimentoSalvataggio(
  p: ProvvedimentoFields,
  conserva: boolean,
): Required<ProvvedimentoFields> {
  if (!conserva) return normalizeProvvedimento(p)
  return {
    identificativoProvvedimento: padIdentificativoProvvedimento(p.identificativoProvvedimento),
    tipoProvvedimento:           hasValoreProv(p.tipoProvvedimento) ? (p.tipoProvvedimento ?? '').trim() : '',
    numeroProvvedimento:         (p.numeroProvvedimento ?? '').trim(),
    dataProvvedimento:           (p.dataProvvedimento   ?? '').trim(),
  }
}

// ── File HR (dalla 26.12.12) ─────────────────────────────────

/**
 * true se il gruppo indica numero o data del provvedimento: in quel caso
 * nel file HR serve l'identificativo (creato in CSA). Il solo tipo non
 * conta: 029 si precompila da solo all'inserimento del numero.
 */
export function idProvvedimentoRichiesto(p: ProvvedimentoFields): boolean {
  return (p.numeroProvvedimento ?? '').trim() !== '' || (p.dataProvvedimento ?? '').trim() !== ''
}

/** true se l'identificativo serve (numero o data presenti) e manca. */
export function idProvvedimentoMancante(p: ProvvedimentoFields): boolean {
  return idProvvedimentoRichiesto(p) && !hasValoreProv(p.identificativoProvvedimento)
}

/**
 * Le quattro colonne del provvedimento nel file HR: solo l'identificativo a
 * 9 cifre (o vuoto), tipo/numero/data SEMPRE vuoti. Gli estremi restano nel
 * gruppo per la comunicazione PDF, ma in HR non vanno mai.
 */
export function provvedimentoPerFileHr(p: ProvvedimentoFields): Required<ProvvedimentoFields> {
  return {
    identificativoProvvedimento: padIdentificativoProvvedimento(p.identificativoProvvedimento),
    tipoProvvedimento:           '',
    numeroProvvedimento:         '',
    dataProvvedimento:           '',
  }
}

/** Un gruppo che blocca il file HR: ha numero o data, non ha l'ID. */
export interface GruppoSenzaIdProvvedimento {
  id:                     string
  nomeDescrittivo:        string
  colore:                 string
  voce:                   string
  competenzaLiquidazione: string
  nominativi:             number
  tipoProvvedimento:      string
  numeroProvvedimento:    string
  dataProvvedimento:      string
}

type GruppoPerFileHr = ProvvedimentoFields & {
  id: string; nomeDescrittivo?: string; colore?: string; voce?: string; competenzaLiquidazione?: string
}

/**
 * Gruppi che bloccano il file HR, nell'ordine dei gruppi. Contano solo i
 * gruppi con almeno un nominativo: gli altri non producono righe.
 */
export function gruppiSenzaIdProvvedimento(
  dettagli:   GruppoPerFileHr[],
  nominativi: { dettaglioId: string }[],
): GruppoSenzaIdProvvedimento[] {
  const perGruppo = new Map<string, number>()
  for (const n of nominativi) perGruppo.set(n.dettaglioId, (perGruppo.get(n.dettaglioId) ?? 0) + 1)
  return dettagli
    .filter(d => (perGruppo.get(d.id) ?? 0) > 0 && idProvvedimentoMancante(d))
    .map(d => ({
      id:                     d.id,
      nomeDescrittivo:        d.nomeDescrittivo ?? '',
      colore:                 d.colore ?? '',
      voce:                   d.voce ?? '',
      competenzaLiquidazione: d.competenzaLiquidazione ?? '',
      nominativi:             perGruppo.get(d.id) ?? 0,
      tipoProvvedimento:      hasValoreProv(d.tipoProvvedimento) ? (d.tipoProvvedimento ?? '').trim() : '',
      numeroProvvedimento:    (d.numeroProvvedimento ?? '').trim(),
      dataProvvedimento:      (d.dataProvvedimento ?? '').trim(),
    }))
}

/**
 * Lanciato da buildCsvRows se gli arriva un gruppo che blocca il file HR:
 * seconda barriera, dopo il controllo fatto dai pulsanti. Nessun file HR
 * puo' uscire con numero/data e senza ID, nemmeno da un punto dimenticato.
 */
export class IdProvvedimentoMancanteError extends Error {
  constructor(public readonly gruppi: GruppoSenzaIdProvvedimento[]) {
    super(`ID_PROVVEDIMENTO_MANCANTE: ${gruppi.map(g => g.nomeDescrittivo || g.id).join(', ')}`)
    this.name = 'IdProvvedimentoMancanteError'
  }
}
