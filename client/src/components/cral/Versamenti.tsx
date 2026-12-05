// ============================================================
// PAYROLL GANG SUITE — Modulo CRAL · versato, restituito, saldo (26.12.05)
//
// Lo stesso campo in ordini, campi estivi, biglietti e quote: il versato
// è un totale unico («30» lo sostituisce, «+8» si somma), «Salda» scrive
// il dovuto; sotto, il saldo (da pagare, manca, saldato, in più,
// restituito). Il restituito si scrive quando c'è un versato in più.
// ============================================================

import { useState } from 'react'
import { fmtEuro, fmtImp, leggiImporto, testoSaldo, type Saldo } from './logica'
import { avviso, inputW } from './ui'

const TONO_SALDO: Record<Saldo['stato'], string> = {
  NULLA: 'text-slate-600',
  DA_PAGARE: 'bg-amber-950/60 text-amber-300 border-amber-800/70',
  PARZIALE: 'bg-amber-950/60 text-amber-300 border-amber-800/70',
  SALDATO: 'bg-emerald-950/60 text-emerald-300 border-emerald-800/70',
  IN_PIU: 'bg-sky-950/60 text-sky-300 border-sky-800/70',
  RESTITUITO: 'bg-slate-800 text-slate-300 border-slate-700',
}

/** Il saldo come etichetta: «manca 8,00 €», «saldato», «in più 5,00 €». */
export function ChipSaldo({ s, onClick, title }: { s: Saldo; onClick?: () => void; title?: string }) {
  if (s.stato === 'NULLA') return <span className="text-slate-600">—</span>
  const cls = `inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] whitespace-nowrap tabular-nums ${TONO_SALDO[s.stato]}`
  return onClick
    ? <button type="button" className={cls + ' hover:brightness-125'} onClick={onClick} title={title}>{testoSaldo(s)}</button>
    : <span className={cls} title={title}>{testoSaldo(s)}</span>
}

/** Campo di un importo in euro: «30» sostituisce, «+8» si somma, «-5» toglie. Si salva all'uscita o con Invio. */
export function CampoImporto({ valore, disabled, onSalva, etichetta, cls = 'w-24', placeholder = '0,00', title }: {
  valore: number; disabled?: boolean; onSalva: (n: number) => void; etichetta: string; cls?: string; placeholder?: string; title?: string
}) {
  const salva = (t: string) => {
    const n = leggiImporto(t, valore)
    if (n === null) { avviso('Importo non valido: scrivi es. 30,00 oppure +8 per aggiungere', 'error'); return false }
    if (n !== valore) onSalva(n)
    return true
  }
  return (
    <input inputMode="decimal" disabled={disabled} aria-label={etichetta} title={title ?? 'Importo in euro: «30» lo sostituisce, «+8» si somma, «-5» lo toglie'}
      className={`${inputW} py-1 ${cls} text-right tabular-nums`} defaultValue={valore ? fmtImp(valore) : ''} key={`${etichetta}-${valore}`} placeholder={placeholder}
      onBlur={e => { if (!salva(e.target.value)) e.target.value = valore ? fmtImp(valore) : '' }}
      onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
  )
}

/**
 * Versato e saldo di una persona (o di una richiesta): il campo, «Salda» quando manca qualcosa,
 * il saldo sotto e, quando è in più o c'è già un restituito, il campo del restituito.
 */
export function CellaVersato({ s, disabled, onVersato, onReso, etichetta, senzaChip }: {
  s: Saldo; disabled: boolean; onVersato: (n: number) => void; onReso: (n: number) => void; etichetta: string
  /** Dove il saldo ha già la sua colonna (campi estivi): solo il campo e, se serve, il restituito. */
  senzaChip?: boolean
}) {
  const [reso, setReso] = useState(false)
  const mostraReso = reso || s.reso > 0
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1">
        <CampoImporto valore={s.versato} disabled={disabled} onSalva={onVersato} etichetta={`Versato · ${etichetta}`} />
        {s.saldo > 0 && !disabled && <button type="button" className="rounded-md border border-emerald-800 px-1.5 py-1 text-[11px] text-emerald-300 hover:bg-emerald-950/60" title={`Versato = ${fmtEuro(s.dovuto + s.reso)}: tutto il dovuto`} onClick={() => onVersato(s.dovuto + s.reso)}>Salda</button>}
      </div>
      {!senzaChip && <ChipSaldo s={s} onClick={s.stato === 'IN_PIU' && !disabled && !mostraReso ? () => setReso(true) : undefined} title={s.stato === 'IN_PIU' ? 'Versato in più: clic per registrare quanto si restituisce' : undefined} />}
      {senzaChip && s.stato === 'IN_PIU' && !disabled && !mostraReso && <button type="button" className="text-[11px] text-sky-300 hover:text-sky-200" onClick={() => setReso(true)}>restituito…</button>}
      {mostraReso && <div className="flex items-center gap-1 text-[11px] text-slate-400">restituiti
        <CampoImporto valore={s.reso} disabled={disabled} onSalva={n => { onReso(n); if (!n) setReso(false) }} etichetta={`Restituito · ${etichetta}`} cls="w-20" title="Quanto si è restituito a chi ha versato in più" /></div>}
    </div>
  )
}
