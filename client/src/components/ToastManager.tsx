// ============================================================
// PAYROLL GANG SUITE — ToastManager
// Notifiche (warning, success, error, info)
// Usa un emitter a livello di modulo: showToast() da qualsiasi file
//
// Accessibilita' (guida persistent-toast-notifications):
//   · due regioni live sempre presenti (status per info/successo/avviso,
//     alert per gli errori) con il SOLO testo del messaggio;
//   · contenitore con nome «Notifiche», sempre nello stesso posto;
//   · errori e avvisi restano finche' non si chiudono; info e successi 8 s,
//     con il tempo fermo se il mouse e' sopra o il focus e' dentro;
//   · al massimo MAX_VISIBILI toast: oltre, si chiude il piu' vecchio.
// ============================================================

import { useState, useEffect, useCallback, useRef } from 'react'

// ── Emitter singleton ─────────────────────────────────────────

export type ToastLevel = 'warning' | 'success' | 'error' | 'info'

interface ToastPayload {
  message: string
  level:   ToastLevel
}

type ToastHandler = (t: ToastPayload) => void
const _handlers = new Set<ToastHandler>()

/**
 * Mostra un toast da qualsiasi file/componente.
 * Richiede che <ToastManager> sia montato nel DOM (main.tsx).
 */
export function showToast(message: string, level: ToastLevel = 'info'): void {
  _handlers.forEach(h => h({ message, level }))
}

// ── Stile per livello ─────────────────────────────────────────

const LEVEL_CLS: Record<ToastLevel, string> = {
  warning: 'bg-amber-950/95 border-amber-700 text-amber-100',
  success: 'bg-emerald-950/95 border-emerald-700 text-emerald-100',
  error:   'bg-red-950/95 border-red-700 text-red-100',
  info:    'bg-slate-800/95 border-slate-600 text-slate-100',
}

const LEVEL_ICON: Record<ToastLevel, string> = {
  warning: '⚠',
  success: '✓',
  error:   '✕',
  info:    'ℹ',
}

const LEVEL_ICON_CLS: Record<ToastLevel, string> = {
  warning: 'text-amber-400',
  success: 'text-emerald-400',
  error:   'text-red-400',
  info:    'text-slate-400',
}

const TOAST_DURATION_MS = 8000
const TICK_MS           = 250
const MAX_VISIBILI      = 5
/** Restano finche' non si chiudono (errori e avvisi). */
const PERSISTENTE: Record<ToastLevel, boolean> = { error: true, warning: true, success: false, info: false }

interface Toast extends ToastPayload {
  id:       string
  /** ms che mancano alla chiusura; null = resta finche' non si chiude */
  restante: number | null
}

export default function ToastManager() {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [annuncio, setAnnuncio] = useState('')
  const [allarme, setAllarme]   = useState('')
  const sopra   = useRef(false)   // mouse sopra le notifiche
  const dentro  = useRef(false)   // focus dentro le notifiche
  const lista   = useRef<HTMLDivElement>(null)

  const addToast: ToastHandler = useCallback(({ message, level }) => {
    const id = crypto.randomUUID()
    setToasts(prev => [...prev, { id, message, level, restante: PERSISTENTE[level] ? null : TOAST_DURATION_MS }].slice(-MAX_VISIBILI))
    // Svuota e riscrive: anche un messaggio uguale al precedente viene letto di nuovo
    const scrivi = level === 'error' ? setAllarme : setAnnuncio
    scrivi('')
    setTimeout(() => scrivi(message), 100)
  }, [])

  useEffect(() => {
    _handlers.add(addToast)
    return () => { _handlers.delete(addToast) }
  }, [addToast])

  // Un solo orologio, attivo solo se c'e' qualcosa che scade
  const scade = toasts.some(t => t.restante !== null)
  useEffect(() => {
    if (!scade) return
    const t = setInterval(() => {
      if (sopra.current || dentro.current) return
      setToasts(prev => prev
        .map(x => x.restante === null ? x : { ...x, restante: x.restante - TICK_MS })
        .filter(x => x.restante === null || x.restante > 0))
    }, TICK_MS)
    return () => clearInterval(t)
  }, [scade])

  // Se tutti i toast spariscono mentre il mouse o il focus erano dentro, non resta una pausa appesa
  useEffect(() => { if (toasts.length === 0) { sopra.current = false; dentro.current = false } }, [toasts.length])

  function chiudi(id: string) {
    const el = lista.current
    const aveFocus = !!el && el.contains(document.activeElement)
    const idx = toasts.findIndex(t => t.id === id)
    setToasts(prev => prev.filter(t => t.id !== id))
    if (aveFocus) {
      // il focus passa al × del toast successivo (o precedente); se non ce ne sono, al contenuto
      const altri = toasts.filter(t => t.id !== id)
      const prossimo = altri[Math.min(idx, altri.length - 1)]
      requestAnimationFrame(() => {
        const b = prossimo ? el?.querySelector<HTMLButtonElement>(`[data-toast="${prossimo.id}"]`) : null
        if (b) b.focus()
        else document.getElementById('contenuto')?.focus()
      })
    }
  }

  return (
    <>
      {/* Regioni live: presenti fin dal caricamento, solo testo (niente nomi dei pulsanti) */}
      <div role="status" className="sr-only">{annuncio}</div>
      <div role="alert" className="sr-only">{allarme}</div>

      <section
        aria-label="Notifiche"
        className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-4 sm:w-96 z-[200] pointer-events-none"
      >
        <div
          ref={lista}
          className="flex flex-col gap-2"
          onPointerEnter={() => { sopra.current = true }}
          onPointerLeave={() => { sopra.current = false }}
          onFocus={() => { dentro.current = true }}
          onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) dentro.current = false }}
        >
          {toasts.map(t => (
            <div
              key={t.id}
              className={`
                flex items-start gap-3 px-4 py-3 rounded-xl shadow-2xl border
                pointer-events-auto motion-safe:animate-[pgsToastIn_0.25s_ease-out]
                ${LEVEL_CLS[t.level]}
              `}
            >
              <span aria-hidden="true" className={`text-base shrink-0 mt-0.5 ${LEVEL_ICON_CLS[t.level]}`}>
                {LEVEL_ICON[t.level]}
              </span>
              <p className="text-sm leading-relaxed flex-1 min-w-0 break-words">{t.message}</p>
              <button
                type="button"
                data-toast={t.id}
                aria-label="Chiudi notifica"
                onClick={() => chiudi(t.id)}
                className="-mr-1 -mt-0.5 p-1 [@media(pointer:coarse)]:p-2.5 shrink-0 rounded-md opacity-60 hover:opacity-100
                           focus-visible:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 transition"
              >
                <svg aria-hidden="true" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"/>
                </svg>
              </button>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
