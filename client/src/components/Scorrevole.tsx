// ============================================================
// PAYROLL GANG SUITE — aree che scorrono, senza barre in vista
//
// Dove il contenuto non entra: il bordo sfuma dal lato in cui ce n'è
// ancora, compaiono «‹ ›» per scorrere di lato e «altre righe ↓» in basso;
// la barra è sottile e si vede solo passando col mouse (o con il focus da
// tastiera). Le tabelle con colonne a priorità (classi pgs-p2, pgs-p3)
// nascondono prima le colonne meno importanti e scorrono di lato solo se
// non basta. Stili in index.css (.pgs-*).
// Una colonna ferma a sinistra (th sticky left-0 nell'intestazione, es. il
// nominativo) non sfuma: la «‹» si mette subito dopo, per non coprirla, e lo
// scorrimento di lato si aggancia all'inizio delle colonne (.pgs-snap).
// ============================================================

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

/** `fermo`: larghezza in px della colonna ferma a sinistra (0 se non c'è). */
export interface StatoScorrimento { sx: boolean; dx: boolean; su: boolean; giu: boolean; fermo: number }
const FERMO: StatoScorrimento = { sx: false, dx: false, su: false, giu: false, fermo: 0 }

/**
 * Segue un'area che scorre: dove c'è altro contenuto (per le sfumature e i
 * segnali) e, se `adatta`, quante colonne a priorità nascondere (0, 1, 2).
 */
export function useScorrimento<T extends HTMLElement>(adatta = false): { ref: RefObject<T>; stato: StatoScorrimento; stretta: 0 | 1 | 2 } {
  const ref = useRef<T>(null)
  const [stato, setStato] = useState<StatoScorrimento>(FERMO)
  const [stretta, setStretta] = useState<0 | 1 | 2>(0)
  // larghezza che servirebbe per mostrare tutto (0) e per mostrare tutto meno le pgs-p3 (1)
  const serve = useRef<[number, number]>([0, 0])
  const livello = useRef<0 | 1 | 2>(0)
  useEffect(() => {
    const el = ref.current; if (!el) return
    let af = 0
    const misura = () => {
      const testaFissa = !!el.querySelector('thead.sticky')
      if (adatta) {
        const fuori = el.scrollWidth > el.clientWidth + 1
        let l = livello.current
        if (fuori && l < 2) { serve.current[l as 0 | 1] = el.scrollWidth; l = (l + 1) as 1 | 2 }
        else if (!fuori && l > 0 && el.clientWidth >= serve.current[l - 1]!) l = (l - 1) as 0 | 1
        if (l !== livello.current) { livello.current = l; setStretta(l); return } // si rimisura dopo il ridisegno
      }
      // colonna ferma: fin dove arriva, dal bordo sinistro dell'area che scorre
      const thF = el.querySelector<HTMLElement>('thead th.sticky.left-0')
      const fermo = thF ? Math.max(0, Math.round(thF.getBoundingClientRect().right - el.getBoundingClientRect().left)) : 0
      const n: StatoScorrimento = {
        sx: el.scrollLeft > 2, dx: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
        su: el.scrollTop > 2, giu: el.scrollTop + el.clientHeight < el.scrollHeight - 2, fermo,
      }
      // con la colonna ferma lo scorrimento di lato si ferma all'inizio di una colonna (mai un importo
      // mezzo coperto) e il campo raggiunto col Tab non finisce sotto la colonna ferma
      el.classList.toggle('pgs-snap', fermo > 0); el.style.scrollPaddingLeft = fermo ? `${fermo}px` : ''
      // in fondo a destra la fine dello scorrimento cadrebbe a meta' di una colonna: si aggiunge lo spazio
      // che manca perche' anche l'ultima posizione sia l'inizio di una colonna
      let extra = 0
      if (fermo && thF) {
        const prima = parseFloat(el.style.paddingRight) || 0
        const fine = el.scrollWidth - prima - el.clientWidth
        if (fine > 0) {
          const inizi = Array.from(el.querySelectorAll<HTMLElement>('thead tr:last-child > th:not(.sticky)')).map(h => h.offsetLeft - fermo).filter(x => x >= fine - 1)
          if (inizi.length) extra = Math.max(0, Math.ceil(Math.min(...inizi) - fine))
        }
      }
      const pr = extra ? `${extra}px` : ''
      if (el.style.paddingRight !== pr) el.style.paddingRight = pr
      el.style.setProperty('--fl', n.sx && !fermo ? '40px' : '0px'); el.style.setProperty('--fr', n.dx ? '40px' : '0px')
      el.style.setProperty('--ft', n.su && !testaFissa ? '24px' : '0px'); el.style.setProperty('--fb', n.giu ? '36px' : '0px')
      setStato(p => (p.sx === n.sx && p.dx === n.dx && p.su === n.su && p.giu === n.giu && p.fermo === n.fermo ? p : n))
    }
    const poi = () => { cancelAnimationFrame(af); af = requestAnimationFrame(misura) }
    poi()
    el.addEventListener('scroll', poi, { passive: true })
    const ro = new ResizeObserver(poi)
    ro.observe(el); for (const c of Array.from(el.children)) ro.observe(c)
    // righe aggiunte o tolte (filtri, familiari aperti)
    const mo = new MutationObserver(poi); mo.observe(el, { childList: true, subtree: true })
    return () => { cancelAnimationFrame(af); el.removeEventListener('scroll', poi); ro.disconnect(); mo.disconnect() }
  }, [adatta, stretta])
  return { ref, stato, stretta }
}

const freccia = 'absolute top-1.5 z-10 w-7 h-7 rounded-full bg-slate-800/95 border border-slate-600 text-slate-200 hover:bg-slate-700 hover:text-white shadow-lg flex items-center justify-center text-base leading-none'
const pillola = 'absolute left-1/2 -translate-x-1/2 z-10 pointer-events-none text-[11px] px-2 py-0.5 rounded-full bg-slate-800/95 border border-slate-600 text-slate-300 shadow-lg whitespace-nowrap'

/**
 * Contenitore che scorre al posto di <div className="overflow-x-auto …">.
 * Le classi `max-h-*` vanno all'area che scorre, le altre (bordo, angoli) alla cornice.
 */
export function Scorrevole({ children, className = '', adatta = false, etichetta = 'altre righe ↓' }: { children: ReactNode; className?: string; adatta?: boolean; etichetta?: string }) {
  const { ref, stato, stretta } = useScorrimento<HTMLDivElement>(adatta)
  const classi = className.split(/\s+/).filter(Boolean)
  const dentro = classi.filter(c => /^(max-h-|h-)/.test(c)).join(' ')
  const fuori = classi.filter(c => !/^(max-h-|h-|overflow-)/.test(c)).join(' ')
  const vai = (d: -1 | 1) => { const el = ref.current; if (el) el.scrollBy({ left: d * Math.max(160, el.clientWidth * 0.7), behavior: 'smooth' }) }
  return (
    <div className={`relative min-w-0 ${fuori}`} data-stretta={stretta || undefined}>
      <div ref={ref} tabIndex={stato.sx || stato.dx || stato.su || stato.giu ? 0 : undefined} className={`pgs-discreto pgs-sfuma overflow-auto focus:outline-none focus-visible:ring-1 focus-visible:ring-indigo-500/60 ${dentro}`}>{children}</div>
      {stato.sx && <button type="button" className={`${freccia} ${stato.fermo ? '' : 'left-1.5'}`} style={stato.fermo ? { left: stato.fermo + 6 } : undefined} aria-label="Scorri a sinistra" onClick={() => vai(-1)}>‹</button>}
      {stato.dx && <button type="button" className={`${freccia} right-1.5`} aria-label="Scorri a destra: ci sono altre colonne" onClick={() => vai(1)}>›</button>}
      {stato.giu && <span className={`${pillola} bottom-1.5`} aria-hidden="true">{etichetta}</span>}
    </div>
  )
}
