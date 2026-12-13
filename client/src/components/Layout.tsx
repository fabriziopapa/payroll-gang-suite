// ============================================================
// PAYROLL GANG SUITE — Layout principale (sidebar + topbar)
// ============================================================

import React, { useState, useEffect, useRef, useCallback, useSyncExternalStore } from 'react'
import { useStore, type PageId } from '../store/useStore'
import { authApi } from '../api/endpoints'
import { APP_NAME, APP_VERSION } from '../types'
import PrivacyCookieModal from './PrivacyCookieModal'
import { useScorrimento } from './Scorrevole'
import EasterEggCredits from './easter-egg/EasterEggCredits'

// ── Easter Egg: sequenza tastiera "ALESSIO" ───────────────────
const EE_SEQUENCE = ['a', 'l', 'e', 's', 's', 'i', 'o']
const EE_TIMEOUT  = 3000  // ms — reset sequenza dopo inattività
// ── Easter Egg: long press su badge versione (3 secondi) ──────
const EE_HOLD_MS  = 3000

interface NavItem {
  id:    PageId
  label: string
  icon:  React.ReactNode
  /** Intestazione di sezione mostrata SOPRA questa voce (prima di un gruppo). */
  section?: string
}

const NAV_ITEMS: NavItem[] = [
  {
    id:    'dashboard',
    label: 'Dashboard',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
  },
  {
    id:    'anagrafiche',
    label: 'Anagrafiche',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    id:    'voci',
    label: 'Voci HR',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
  },
  {
    id:    'capitoli',
    label: 'Capitoli',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M4 6h16M4 10h16M4 14h10M4 18h6" />
      </svg>
    ),
  },
  {
    id:    'ricerca',
    label: 'Ricerca',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
    ),
  },
  {
    id:    'certificati',
    label: 'Certificati',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M9 12h6m-6 4h6m2 5l-3-2-3 2V5a2 2 0 012-2h2a2 2 0 012 2v16z" />
      </svg>
    ),
  },
  {
    id:    'verifica-liquidato',
    label: 'Verifica liquidato',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
  },
  {
    id:    'pdf-region-templates',
    label: 'Certificati PDF',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M7.5 3.75H6a2.25 2.25 0 00-2.25 2.25v1.5M16.5 3.75H18a2.25 2.25 0 012.25 2.25v1.5m0 9V18a2.25 2.25 0 01-2.25 2.25h-1.5m-9 0H6a2.25 2.25 0 01-2.25-2.25v-1.5M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    id:      'emolumenti',
    label:   'Dottorandi e borse',
    section: 'Modulo Emolumenti',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M12 14l9-5-9-5-9 5 9 5z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M12 14l6.16-3.422A12.083 12.083 0 0112 21.5a12.083 12.083 0 01-6.16-10.922L12 14z" />
      </svg>
    ),
  },
  {
    id:      'versamenti',
    label:   'Versamenti enti',
    section: 'Modulo Versamenti',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    id:      'cral',
    label:   'Soci e iniziative',
    section: 'Modulo CRAL',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
      </svg>
    ),
  },
  {
    id:      'impostazioni',
    label:   'Impostazioni',
    section: 'Amministrazione',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    id:    'utenti',
    label: 'Utenti',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
      </svg>
    ),
  },
  {
    id:    'audit',
    label: 'Audit',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
]

// ── Desktop = soglia lg di Tailwind (1024 px): sotto, la barra e' un cassetto ──
const MQ_DESKTOP = '(min-width: 1024px)'
function iscriviDesktop(cb: () => void) {
  const mq = window.matchMedia(MQ_DESKTOP)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}
const isDesktop = () => window.matchMedia(MQ_DESKTOP).matches

interface LayoutProps {
  children: React.ReactNode
}

export default function Layout({ children }: LayoutProps) {
  const { currentPage, navigate, user, clearAuth, isDirty, currentBozzaNome, viewerBozza, settings } = useStore()

  // Nav items dinamici:
  // - "Utenti" visibile solo agli admin
  // - "Certificati PDF" dietro kill-switch pdfRegionEditorEnabled (default off — modulo in rollout)
  const visibleNavItems = NAV_ITEMS.filter(item =>
    ((item.id !== 'utenti' && item.id !== 'audit' && item.id !== 'verifica-liquidato' && item.id !== 'emolumenti' && item.id !== 'cral') || user?.isAdmin) &&
    (item.id !== 'pdf-region-templates' || (settings.pdfRegionEditorEnabled ?? false)),
  )
  const [loggingOut, setLoggingOut]   = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const navScorre = useScorrimento<HTMLElement>()
  const [showPrivacy, setShowPrivacy] = useState(false)
  const [showEasterEgg, setShowEasterEgg] = useState(false)

  // ── Barra laterale come cassetto (sotto lg) ─────────────────
  // Chiusa: invisible (fuori dal Tab e dagli screen reader). Aperta: il resto
  // della pagina e' inerte, Esc chiude, il focus entra e torna all'hamburger.
  const desktop      = useSyncExternalStore(iscriviDesktop, isDesktop)
  const cassetto     = sidebarOpen && !desktop
  const hamburgerRef = useRef<HTMLButtonElement>(null)
  const principaleRef = useRef<HTMLDivElement>(null)
  const mainRef      = useRef<HTMLElement>(null)

  // passando a desktop il cassetto si chiude (niente contenuto inerte rimasto)
  useEffect(() => { if (desktop) setSidebarOpen(false) }, [desktop])

  // inert e' una proprieta' DOM: @types/react 18 non conosce l'attributo
  useEffect(() => {
    if (principaleRef.current) principaleRef.current.inert = cassetto
  }, [cassetto])

  // all'apertura il focus va sulla prima voce
  useEffect(() => {
    if (cassetto) navScorre.ref.current?.querySelector<HTMLButtonElement>('button')?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cassetto])

  const chiudiCassetto = useCallback((fuoco: 'hamburger' | 'contenuto') => {
    setSidebarOpen(false)
    // dopo il render: l'hamburger non e' piu' dentro un blocco inerte
    requestAnimationFrame(() => (fuoco === 'hamburger' ? hamburgerRef.current : mainRef.current)?.focus())
  }, [])

  useEffect(() => {
    if (!cassetto) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudiCassetto('hamburger') }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [cassetto, chiudiCassetto])

  // ── Easter Egg: sequenza tastiera ─────────────────────────
  const eeSeqRef      = useRef<string[]>([])
  const eeSeqTimer    = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // Ignora se si sta scrivendo in un input
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

      const key = e.key.toLowerCase()
      eeSeqRef.current.push(key)

      // Reset timeout
      if (eeSeqTimer.current) clearTimeout(eeSeqTimer.current)
      eeSeqTimer.current = setTimeout(() => { eeSeqRef.current = [] }, EE_TIMEOUT)

      // Controlla se la coda termina con la sequenza
      const seq  = eeSeqRef.current
      const tail = seq.slice(-EE_SEQUENCE.length)
      if (tail.length === EE_SEQUENCE.length && tail.every((c, i) => c === EE_SEQUENCE[i])) {
        eeSeqRef.current = []
        setShowEasterEgg(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // ── Easter Egg: long press badge versione ─────────────────
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const holdStart = useRef<number>(0)

  const onVersionPointerDown = useCallback(() => {
    holdStart.current = Date.now()
    holdTimer.current = setTimeout(() => setShowEasterEgg(true), EE_HOLD_MS)
  }, [])

  const onVersionPointerUp = useCallback(() => {
    if (holdTimer.current) clearTimeout(holdTimer.current)
  }, [])

  async function handleLogout() {
    setLoggingOut(true)
    try { await authApi.logout() } catch (e) { console.warn('logout server failed', e) }
    clearAuth()
  }

  const isEditor = currentPage === 'editor'
  const isViewer = currentPage === 'viewer'

  return (
    <div className="pgs-h-schermo bg-slate-950 flex overflow-hidden">

      {/* Collegamento per saltare il menu: visibile solo col focus da tastiera.
          Sposta il focus senza cambiare l'indirizzo (PGS non usa l'hash). */}
      {!cassetto && <a
        href="#contenuto"
        onClick={e => { e.preventDefault(); mainRef.current?.focus() }}
        style={{ top: 'calc(var(--pgs-env-h, 0px) + 0.5rem)' }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:z-[300] focus:px-3 focus:py-2
                   focus:rounded-lg focus:bg-indigo-600 focus:text-white focus:text-sm focus:font-medium
                   focus:outline-none focus:ring-2 focus:ring-white"
      >
        Vai al contenuto
      </a>}

      {/* ── Sidebar ─────────────────────────────────────────── */}
      <aside
        id="pgs-menu-laterale"
        role={cassetto ? 'dialog' : undefined}
        aria-modal={cassetto ? true : undefined}
        aria-label={cassetto ? 'Menu' : undefined}
        className={`
        fixed bottom-0 pgs-sotto-banner left-0 z-40 w-60 bg-slate-900 border-r border-slate-800
        flex flex-col duration-200
        ${sidebarOpen
          // aprendo: visibile subito (si puo' dare il focus alla prima voce);
          // chiudendo: resta visibile per i 200 ms dello scorrimento, poi esce dal Tab
          ? 'translate-x-0 visible transition-transform'
          : '-translate-x-full invisible transition-[transform,visibility]'}
        lg:visible lg:translate-x-0 lg:static lg:inset-auto
      `}>
        {/* Brand */}
        <div className="flex items-center gap-3 px-4 py-5 border-b border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{APP_NAME}</p>
            <p
              className="text-xs text-slate-500 cursor-default select-none"
              onPointerDown={onVersionPointerDown}
              onPointerUp={onVersionPointerUp}
              onPointerLeave={onVersionPointerUp}
              title=""
            >v{APP_VERSION}</p>
          </div>
        </div>

        {/* Nav */}
        {/* senza barra: sfuma dove ci sono altre voci, con il segnale in basso */}
        <div className="relative flex-1 min-h-0 flex flex-col">
        {navScorre.stato.giu && <span aria-hidden="true" className="absolute bottom-1.5 left-1/2 -translate-x-1/2 z-10 pointer-events-none text-[11px] px-2 py-0.5 rounded-full bg-slate-800/95 border border-slate-600 text-slate-300 shadow-lg whitespace-nowrap">altre voci ↓</span>}
        <nav ref={navScorre.ref} aria-label="Menu principale" className="flex-1 min-h-0 px-3 py-4 space-y-0.5 overflow-y-auto pgs-senza-barra pgs-sfuma">
          {visibleNavItems.map(item => (
            <React.Fragment key={item.id}>
            {item.section && (
              <p className="px-3 pt-4 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                {item.section}
              </p>
            )}
            <button
              aria-current={currentPage === item.id || ((isEditor || isViewer) && item.id === 'dashboard') ? 'page' : undefined}
              onClick={() => { navigate(item.id); if (cassetto) chiudiCassetto('contenuto'); else setSidebarOpen(false) }}
              className={`
                w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                transition-colors text-left
                ${currentPage === item.id || ((isEditor || isViewer) && item.id === 'dashboard')
                  ? 'bg-indigo-600/20 text-indigo-400'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'}
              `}
            >
              {item.icon}
              {item.label}
            </button>
            </React.Fragment>
          ))}
        </nav>
        </div>

        {/* User + logout */}
        <div className="px-3 py-4 border-t border-slate-800">
          <div className="flex items-center gap-3 px-3 py-2 mb-1">
            <div className="w-7 h-7 rounded-full bg-indigo-700 flex items-center justify-center text-xs font-bold text-white">
              {user?.username?.[0]?.toUpperCase() ?? 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-white truncate">{user?.username}</p>
              {user?.isAdmin && <p className="text-xs text-indigo-400">Admin</p>}
            </div>
          </div>
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm
                       text-slate-400 hover:text-red-400 hover:bg-red-950/30
                       transition-colors disabled:opacity-50"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            {loggingOut ? 'Uscita…' : 'Esci'}
          </button>

          <button
            onClick={() => { setSidebarOpen(false); setShowPrivacy(true) }}
            className="w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-xs
                       text-slate-600 hover:text-slate-400 hover:bg-slate-800/50
                       transition-colors mt-0.5"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            Privacy & Cookie
          </button>
        </div>

      </aside>

      {/* Overlay mobile */}
      {sidebarOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => chiudiCassetto('hamburger')}
        />
      )}

      {/* ── Main ────────────────────────────────────────────── */}
      <div ref={principaleRef} className="flex-1 flex flex-col min-w-0">

        {/* Topbar */}
        <header className="sticky top-0 z-20 h-14 bg-slate-900/80 backdrop-blur
                           border-b border-slate-800 flex items-center px-4 gap-3">
          {/* Hamburger mobile */}
          <button
            ref={hamburgerRef}
            type="button"
            aria-label="Apri il menu"
            aria-expanded={sidebarOpen}
            aria-controls="pgs-menu-laterale"
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2.5 [@media(pointer:coarse)]:p-3 -ml-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <svg aria-hidden="true" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          {/* Breadcrumb / titolo pagina */}
          <div className="flex-1 min-w-0">
            {isEditor ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigate('dashboard')}
                  className="text-slate-400 hover:text-white text-sm transition"
                >
                  Dashboard
                </button>
                <span className="text-slate-600">/</span>
                <span className="text-white text-sm font-medium truncate">{currentBozzaNome || 'Nuova liquidazione'}</span>
                {isDirty && (
                  <span className="text-xs bg-amber-900/50 text-amber-400 border border-amber-800
                                   px-1.5 py-0.5 rounded-full shrink-0">
                    Non salvato
                  </span>
                )}
              </div>
            ) : isViewer ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigate('dashboard')}
                  className="text-slate-400 hover:text-white text-sm transition"
                >
                  Dashboard
                </button>
                <span className="text-slate-600">/</span>
                <span className="text-white text-sm font-medium truncate">{viewerBozza?.nome || 'Liquidazione'}</span>
                <span className="text-xs bg-slate-800 text-slate-400 border border-slate-700
                                 px-1.5 py-0.5 rounded-full shrink-0">
                  Sola lettura
                </span>
              </div>
            ) : (
              <h1 className="text-white font-semibold text-sm">
                {NAV_ITEMS.find(n => n.id === currentPage)?.label
                  ?? (currentPage === 'certificati-template' ? 'Certificati · Template'
                    : currentPage === 'pdf-region-editor'    ? 'Template estrazione PDF'
                    : currentPage)}
              </h1>
            )}
          </div>
        </header>

        {/* Content */}
        <main id="contenuto" ref={mainRef} tabIndex={-1} className="flex-1 overflow-auto outline-none">
          {children}
        </main>
      </div>
      {showPrivacy && <PrivacyCookieModal onClose={() => setShowPrivacy(false)} />}
      {showEasterEgg && (
        <EasterEggCredits onClose={() => setShowEasterEgg(false)} />
      )}
    </div>
  )
}
