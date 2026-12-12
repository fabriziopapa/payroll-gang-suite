// ============================================================
// PAYROLL GANG SUITE — ProvvedimentoMancanteModal (26.12.12)
//
// Si apre al posto del file HR quando uno o piu' gruppi hanno numero o
// data del provvedimento ma non l'ID: nel file HR passa solo l'ID, che va
// creato in CSA. Elenca con precisione i gruppi e, nell'editor, apre la
// form del gruppo sulla scheda Provvedimento per inserirlo.
//
// L'elenco lo calcola il chiamante (gruppiSenzaIdProvvedimento) dallo
// stato corrente: dopo ogni inserimento la finestra si aggiorna da sola e,
// quando non manca piu' nulla, si abilita «Crea file HR».
// ============================================================

import { useId, useRef } from 'react'
import { useModalKeyboard } from '../../hooks/useFocusTrap'
import { formatCsvDate } from '../../utils/biz'
import type { GruppoSenzaIdProvvedimento } from '../../utils/provvedimento'

interface Props {
  /** Gruppi che bloccano il file, calcolati dal chiamante sullo stato corrente. */
  gruppi:        GruppoSenzaIdProvvedimento[]
  /** Gruppi coinvolti dal file (tutti, o il solo gruppo scaricato). */
  totaleGruppi:  number
  /** false nel Viewer: la liquidazione archiviata non si modifica da qui. */
  modificabile:  boolean
  onInserisciId?: (gruppoId: string) => void
  onCrea:        () => void
  onClose:       () => void
}

/** «numero 125810 del 02/09/2026» con quel che c'e'. */
function estremi(g: GruppoSenzaIdProvvedimento): string {
  const parti: string[] = []
  if (g.tipoProvvedimento)   parti.push(`tipo ${g.tipoProvvedimento}`)
  if (g.numeroProvvedimento) parti.push(`numero ${g.numeroProvvedimento}`)
  if (g.dataProvvedimento)   parti.push(`del ${formatCsvDate(g.dataProvvedimento)}`)
  return parti.join(' ')
}

export default function ProvvedimentoMancanteModal({
  gruppi, totaleGruppi, modificabile, onInserisciId, onCrea, onClose,
}: Props) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const titleId   = useId()
  useModalKeyboard(dialogRef, onClose)

  const pronto = gruppi.length === 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div ref={dialogRef}
        className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">

        <div className="px-5 pt-5 pb-3 border-b border-slate-800">
          <h2 id={titleId} className="text-white font-semibold flex items-center gap-2">
            {pronto ? (
              <span className="text-emerald-400" aria-hidden="true">✓</span>
            ) : (
              <span className="text-amber-400" aria-hidden="true">⚠</span>
            )}
            {pronto ? 'Ora il file HR si può creare' : 'File HR non creato: manca l’ID provvedimento'}
          </h2>
          <p className="mt-2 text-sm text-slate-400 leading-relaxed">
            Nel file HR passa solo l&apos;<strong className="text-slate-200">ID provvedimento</strong>.
            {' '}Quando un gruppo indica numero o data del provvedimento, l&apos;ID è obbligatorio:
            va creato in CSA e inserito nel gruppo. I gruppi senza provvedimento escono con le colonne vuote.
          </p>
        </div>

        <div className="px-5 py-3 overflow-y-auto">
          {pronto ? (
            <p className="text-sm text-emerald-300 py-2" aria-live="polite">
              Tutti i gruppi con numero o data del provvedimento hanno l&apos;ID.
            </p>
          ) : (
            <ul className="divide-y divide-slate-800 border border-slate-800 rounded-xl" aria-live="polite">
              {gruppi.map(g => (
                <li key={g.id} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 px-3 py-3">
                  <div className="flex items-start gap-2.5 flex-1 min-w-0">
                    <span className="mt-1.5 w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: g.colore || '#64748b' }} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white break-words">
                        {g.nomeDescrittivo || '(gruppo senza nome)'}
                      </p>
                      <p className="text-xs text-slate-400 break-words">
                        voce {g.voce || '—'} · {g.competenzaLiquidazione || '—'} · {g.nominativi} nominativ{g.nominativi === 1 ? 'o' : 'i'}
                      </p>
                      <p className="text-xs text-amber-300/90 break-words">
                        {estremi(g)} — manca l&apos;ID
                      </p>
                    </div>
                  </div>
                  {modificabile && onInserisciId && (
                    <button type="button" onClick={() => onInserisciId(g.id)}
                      className="shrink-0 w-full sm:w-auto px-3 py-2 rounded-lg text-sm font-medium
                                 bg-indigo-600 hover:bg-indigo-500 text-white transition">
                      Inserisci ID
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {!pronto && !modificabile && (
            <p className="mt-3 text-xs text-slate-400 leading-relaxed">
              La liquidazione è archiviata: per inserire l&apos;ID ripristinala in bozza dalla Dashboard,
              completa i gruppi indicati e crea il file dall&apos;editor.
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-4 border-t border-slate-800">
          <span className="text-xs text-slate-500">
            {pronto
              ? `${totaleGruppi} grupp${totaleGruppi === 1 ? 'o' : 'i'} pronti`
              : `${gruppi.length} grupp${gruppi.length === 1 ? 'o' : 'i'} su ${totaleGruppi} senza ID`}
          </span>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={onClose}
              className="px-4 py-2 rounded-lg text-slate-300 hover:text-white text-sm transition">
              Chiudi
            </button>
            {modificabile && (
              <button type="button" onClick={onCrea} disabled={!pronto}
                title={pronto ? 'Crea il file HR' : 'Inserisci prima l’ID nei gruppi indicati'}
                className="px-4 py-2 rounded-lg text-sm font-medium
                           bg-emerald-700/40 text-emerald-300 border border-emerald-800/60
                           hover:bg-emerald-700/60 transition
                           disabled:opacity-30 disabled:cursor-not-allowed">
                Crea file HR
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
