// ============================================================
// PAYROLL GANG SUITE — CaricaPagina
// Error boundary della singola pagina, dentro Layout (il menu resta usabile).
//
// Caso tipico: PGS aperto da prima di un aggiornamento; la build ha cancellato
// i file vecchi e la pagina caricata a richiesta non si trova piu'. Si chiede
// di ricaricare, senza farlo da soli: si perderebbero modifiche non salvate.
// Usato con key={currentPage}: cambiando pagina l'errore si azzera.
// ============================================================

import { Component, type ReactNode } from 'react'

interface State { error: Error | null }

/** Messaggi dei browser per un modulo che non si carica (Chrome, Firefox, Safari). */
const MODULO_MANCANTE = /dynamically imported module|Importing a module script failed|error loading dynamically imported module/i

export function eModuloMancante(e: unknown): boolean {
  return e instanceof Error && MODULO_MANCANTE.test(e.message)
}

export class CaricaPagina extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const nuova = eModuloMancante(error)
    return (
      <div role="alert" className="p-6 sm:p-10 flex justify-center">
        <div className="max-w-md w-full bg-slate-900 border border-slate-700 rounded-xl p-6 text-center">
          <p className="text-white font-semibold">
            {nuova ? 'È uscita una versione nuova di PGS' : 'Questa pagina non si è caricata'}
          </p>
          <p className="text-slate-400 text-sm mt-2">
            {nuova
              ? 'Ricarica la pagina per continuare. Le altre pagine restano raggiungibili dal menu.'
              : error.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium text-white transition
                       focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Ricarica la pagina
          </button>
        </div>
      </div>
    )
  }
}
