// ============================================================
// PAYROLL GANG SUITE — Modulo CRAL · scheda Quote associative
// Quota per anno solare, dovuta per intero anche da chi entra a novembre
// o recede prima. Unica soluzione, mensile o trattenuta in busta paga.
// ============================================================

import { useState } from 'react'
import { cralApi } from '../../api/endpoints'
import type { Persona, QuotaSocio } from './tipi'
import { MESI, MODI_QUOTA, fmtData, fmtEuro, fmtImp, leggiImporto, motivoQuota, nominativo, norm, oggi, quotaAnno, quotaSocio, quoteDovute, rataMese, saldoQuota, sociAnno, sociQuota, statoQuota, versatoDi, versatoQuota } from './logica'
import { ChipSaldo } from './Versamenti'
import { esportaQuoteExcel } from './ImportDati'
import { AllineaSoci } from './AllineaSoci'
import { Campo, D, Ico, Modale, Origine, Pill, avviso, btnPrimario, btnSecondario, cardCls, etichettaCls, inputCls, inputW, thCls, useCral, Scorrevole } from './ui'

export function QuoteTab() {
  const { db, esegui, quota, vaiA } = useCral()
  const anni = db.quoteAnno.map(q => q.anno).sort((a, b) => b - a)
  const annoOggi = +oggi().slice(0, 4)
  const [anno, setAnno] = useState(anni.includes(annoOggi) ? annoOggi : anni[0] ?? annoOggi)
  const [cerca, setCerca] = useState('')
  const [modo, setModo] = useState('')
  const [solo, setSolo] = useState('')
  const [meseTr, setMeseTr] = useState(Math.max(0, +oggi().slice(5, 7) - 1))
  const [allinea, setAllinea] = useState(false)
  const [importi, setImporti] = useState<Persona | null>(null)
  if (!anni.length) return <div className={`${cardCls} p-6 text-sm text-slate-400`}>Nessun anno impostato: aggiungilo in Parametri › Quota associativa.</div>
  const imp = quotaAnno(db, anno)
  // 0028: in elenco le quote dovute e le esenti (che non pagano); le «non dovute» ne restano fuori
  const tutti = sociQuota(db, anno)
  const dovute = quoteDovute(db, anno)
  const nEsenti = tutti.length - dovute.length, nNonDovute = sociAnno(db, anno).length - tutti.length
  const esente = (s: Persona) => statoQuota(db, anno, s) === 'ESENTE'
  const q = norm(cerca)
  const lista = tutti.filter(s => (!q || norm(`${nominativo(s)} ${s.id} ${s.tessera}`).includes(q)) && (!modo || quotaSocio(db, anno, s).modo === modo) &&
    (!solo || (solo === 'esenti' ? esente(s) : solo === 'saldo' ? saldoQuota(db, anno, s).saldo > 0 : solo === 'inpiu' ? saldoQuota(db, anno, s).saldo < 0 : saldoQuota(db, anno, s).saldo <= 0))).sort((a, b) => nominativo(a).localeCompare(nominativo(b)))
  const dovuto = dovute.length * imp, versato = tutti.reduce((a, s) => a + versatoQuota(db, anno, s), 0)
  // 26.12.05: in più e restituito (anche un esente che ha versato è «in più»)
  const saldi = tutti.map(s => saldoQuota(db, anno, s))
  const daIncassare = saldi.reduce((a, x) => a + Math.max(0, x.saldo), 0), inPiu = saldi.reduce((a, x) => a + Math.max(0, -x.saldo), 0), reso = saldi.reduce((a, x) => a + x.reso, 0)
  const agg = (s: Persona, patch: Partial<QuotaSocio>) => quota(anno, s.id, quotaSocio(db, anno, s), patch)
  const conTratt = dovute.filter(s => quotaSocio(db, anno, s).modo === 'TRATTENUTA')
  const riquadri: Array<[string, string, string]> = [['Soci tenuti', String(dovute.length), 'text-white'], ['Dovuto', fmtEuro(dovuto), 'text-white'], ['Versato', fmtEuro(versato), 'text-emerald-300'], ['Da incassare', fmtEuro(daIncassare), daIncassare ? 'text-amber-400' : 'text-white'],
    ['In più da restituire', fmtEuro(inPiu), inPiu ? 'text-sky-300' : 'text-slate-500'], ...(reso ? [['Restituito', fmtEuro(reso), 'text-slate-300'] as [string, string, string]] : [])]
  return (
    <div className="flex flex-col gap-4">
      <div className={`${cardCls} p-5 flex flex-wrap gap-4 items-end`}>
        <div className="w-32"><Campo label="Anno"><select className={inputCls} value={anno} onChange={e => setAnno(+e.target.value)}>{anni.map(a => <option key={a} value={a}>{a}</option>)}</select></Campo></div>
        <p className="text-sm text-slate-300 flex-1 min-w-[260px]">Quota {anno}: <b className="text-white tabular-nums">{fmtEuro(imp)}</b> per l'anno solare, oppure 12 rate da <b className="text-white tabular-nums">{fmtEuro(rataMese(imp, 0))}</b>. Si deve <b>per intero</b> anche da chi entra a novembre o recede prima. <button className="text-indigo-400 hover:text-indigo-300" onClick={() => vaiA('parametri')}>Cambia l'importo in Parametri</button></p>
      </div>
      <div className="pgs-griglia-auto">
        {riquadri.map(([l, n, k]) => <div key={l} className={`${cardCls} px-4 py-3`}><p className={etichettaCls}>{l}</p><p className={`text-xl font-semibold tabular-nums mt-1 ${k}`}>{n}</p></div>)}
      </div>
      <div className={`${cardCls} px-5 py-3 flex flex-wrap gap-3 items-center`}>
        <p className="text-sm text-slate-300 flex-1 min-w-[240px]">Quote {anno}: <b className="text-white tabular-nums">{dovute.length}</b> dovute · <b className="text-white tabular-nums">{nEsenti}</b> esenti · <b className="text-white tabular-nums">{nNonDovute}</b> non dovute. Un socio inserito per errore, o che quest'anno non deve pagare, si sistema qui: la sua scheda non cambia.</p>
        <button className={btnSecondario} onClick={() => setAllinea(true)}><Ico d={D.check} />Allinea soci</button>
      </div>
      {allinea && <AllineaSoci anno={anno} onClose={() => setAllinea(false)} />}
      {importi && <ImportiQuotaModal anno={anno} s={importi} onClose={() => setImporti(null)} onSalva={patch => { agg(importi, patch); setImporti(null) }} />}
      <div className={`${cardCls} px-5 py-3 flex flex-wrap gap-3 items-center`}>
        <p className="text-sm text-slate-300 flex-1 min-w-[240px]">Trattenute in busta paga: {conTratt.length} soci. Finché il confronto con i cedolini non è pronto, la rata del mese si registra qui.</p>
        <select className={inputW + ' w-32'} value={meseTr} onChange={e => setMeseTr(+e.target.value)}>{MESI.map((m, k) => <option key={m} value={k}>{m} {anno}</option>)}</select>
        <button className={btnSecondario} disabled={!conTratt.length} onClick={() => void esegui(() => cralApi.trattenuta(anno, meseTr + 1, conTratt.map(s => s.id)), `Trattenuta di ${MESI[meseTr]!.toLowerCase()} ${anno} registrata per ${conTratt.length} soci`)}><Ico d={D.check} />Registra la trattenuta del mese</button>
      </div>
      <div className={`${cardCls} overflow-hidden`}>
        <div className="px-5 py-3 border-b border-slate-800 flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[180px]"><input className={inputCls} placeholder="Cerca socio, matricola o tessera…" value={cerca} onChange={e => setCerca(e.target.value)} /></div>
          <button className={btnSecondario} title="Excel con le colonne del T7: si corregge e si ricarica da Importazione › Quote versate (T7)" onClick={() => void esportaQuoteExcel(anno, lista.map(s => s.id))}><Ico d={D.download} />Esporta Excel</button>
          <select className={inputCls + ' sm:w-56'} value={modo} onChange={e => setModo(e.target.value)}><option value="">Tutte le modalità</option>{(Object.keys(MODI_QUOTA) as Array<QuotaSocio['modo']>).map(k => <option key={k} value={k}>{MODI_QUOTA[k]}</option>)}</select>
          <select className={inputCls + ' sm:w-48'} value={solo} onChange={e => setSolo(e.target.value)}><option value="">Tutti</option><option value="saldo">Con saldo da versare</option><option value="inpiu">Con versato in più</option><option value="esenti">Esenti</option><option value="ok">In regola</option></select>
        </div>
        <Scorrevole className="max-h-[620px]"><table className="w-full text-sm">
          <thead className="sticky top-0 bg-slate-900 z-10 text-left text-[11px] uppercase tracking-wider text-slate-500"><tr>
            <th className="px-5 py-2.5 font-semibold">Tessera</th><th className={thCls}>Socio</th><th className={thCls}>Modalità</th><th className={thCls}>Pagamenti</th><th className={thCls + ' text-right'}>Versato</th><th className={thCls + ' text-right'}>Saldo</th><th className={thCls}>Note</th></tr></thead>
          <tbody className="divide-y divide-slate-800/70">
            {lista.map(s => {
              const qs = quotaSocio(db, anno, s), v = versatoQuota(db, anno, s)
              const es = esente(s), dov = es ? 0 : imp, mot = motivoQuota(db, anno, s)
              const entra = s.iscrittoIl.slice(0, 10) >= `${anno}-01-01`, esce = s.stato === 'CESSATO' || s.stato === 'ELIMINATO'
              return (
                <tr key={s.id} className="hover:bg-slate-800/30">
                  <td className="px-5 py-2 font-mono text-xs text-slate-400">{s.tessera || '—'}</td>
                  <td className="px-3 py-2 whitespace-nowrap"><span className="text-slate-100">{nominativo(s)}</span> {s.tipo === 'SE' && <Origine s={s} />}{es && <> <Pill tono="ok" title={mot ? `Esente: ${mot}` : 'Esente'}>Esente</Pill></>}
                    {(entra || esce) && <div className="text-[11px] text-amber-300/90">{entra ? `entrato il ${fmtData(s.iscrittoIl)}` : ''}{entra && esce ? ' · ' : ''}{esce ? (s.stato === 'ELIMINATO' ? `eliminato il ${fmtData(s.eliminatoIl)} (dovuta per gli anni prima)` : `cessato il ${fmtData(s.cessatoIl)}`) : ''} · quota intera</div>}</td>
                  <td className="px-3 py-1.5"><select className={inputW + ' py-1 text-xs w-48'} disabled={es} value={qs.modo} onChange={e => agg(s, { modo: e.target.value as QuotaSocio['modo'] })}>{(Object.keys(MODI_QUOTA) as Array<QuotaSocio['modo']>).map(k => <option key={k} value={k} disabled={k === 'TRATTENUTA' && !s.matricola}>{MODI_QUOTA[k]}</option>)}</select></td>
                  <td className="px-3 py-1.5">{es ? <span className="text-xs text-slate-400">Non paga nel {anno}{mot ? `: ${mot}` : ''}. Si cambia da «Allinea soci».</span> : qs.modo === 'UNICA'
                    ? <label className="inline-flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" className="accent-emerald-500" checked={!!qs.pagataIl} onChange={e => agg(s, { pagataIl: e.target.checked ? oggi() : null })} />{qs.pagataIl ? <>pagata il <input type="date" className="bg-transparent border-b border-slate-700 text-slate-200 text-xs" value={qs.pagataIl} onChange={e => { if (e.target.value) agg(s, { pagataIl: e.target.value }) }} /></> : (v > 0 ? <span className="text-amber-300">versati {fmtEuro(v)} su {fmtEuro(imp)}</span> : 'da pagare')}</label>
                    : <div className="flex gap-0.5">{MESI.map((m, k) => {
                      // importo registrato (T7): pieno = verde, parziale = ambra
                      const v = qs.importi?.[k] ?? 0, parziale = v > 0 && !qs.mesi[k]
                      return <button key={m} title={`${m} ${anno}: rata ${fmtEuro(rataMese(imp, k))}${v ? ` · versati ${fmtEuro(v)}` : ''}${parziale ? ' (da completare)' : ''}`} onClick={() => { const mesi = [...qs.mesi]; mesi[k] = !mesi[k]; agg(s, { mesi }) }}
                        className={`w-7 h-7 rounded text-[10px] font-semibold border ${qs.mesi[k] ? 'bg-emerald-700/70 border-emerald-600 text-white' : parziale ? 'bg-amber-900/50 border-amber-700 text-amber-200' : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-600'}`}>{m.slice(0, 1)}</button>
                    })}</div>}</td>
                  <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap text-slate-200">{fmtEuro(v)}
                    <div><button className="text-[11px] text-indigo-300 hover:text-indigo-200 disabled:text-slate-600" disabled={es && !v} title="Importi versati scritti a mano: anche meno o più della rata, e il restituito" onClick={() => setImporti(s)}>importi…</button></div></td>
                  <td className="px-3 py-2 text-right whitespace-nowrap"><span className={`tabular-nums ${dov - v + (qs.reso ?? 0) > 0 ? 'text-amber-400' : dov - v + (qs.reso ?? 0) < 0 ? 'text-sky-300' : 'text-slate-500'}`}>{fmtEuro(dov - v + (qs.reso ?? 0))}</span>
                    {saldoQuota(db, anno, s).stato !== 'SALDATO' && saldoQuota(db, anno, s).stato !== 'NULLA' && <div className="mt-0.5"><ChipSaldo s={saldoQuota(db, anno, s)} onClick={() => setImporti(s)} /></div>}</td>
                  <td className="px-3 py-1.5"><input maxLength={300} className={inputCls + ' py-1 text-xs min-w-[130px]'} defaultValue={qs.note} key={`${s.id}-${qs.note}`} onBlur={e => { if (e.target.value !== qs.note) agg(s, { note: e.target.value }) }} /></td>
                </tr>)
            })}
            {!lista.length && <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-500">Nessun socio con questi filtri.</td></tr>}
          </tbody></table></Scorrevole>
        <p className="px-5 py-3 border-t border-slate-800 text-xs text-slate-500">«Allinea soci» segna la quota di un anno come <b className="text-slate-400">esente</b> (il socio resta in elenco e non paga) o <b className="text-slate-400">non dovuta</b> (inserito per errore: esce dall'elenco di quell'anno), col motivo; «Dovuta» la rimette com'era. Tenuti alla quota: soci dipendenti e soci esterni iscritti entro il 31/12 e non cessati prima del 1/1. Gli eliminati non la devono dall'anno dell'eliminazione (gli anni prima restano dovuti, e quelli passati da eliminati restano esenti anche dopo il ripristino). Esterni e familiari non sono soci e non la pagano. «Trattenuta in busta paga» solo per chi ha la matricola. Il versato è la somma degli importi registrati: un mese è pagato quando l'importo copre la rata (in ambra se parziale), un solo versamento della quota annua paga tutto l'anno. «importi…» scrive gli importi a mano, anche meno o più della rata, e il restituito a chi ha versato in più (saldo in azzurro). A mano: un clic sul mese registra la rata o la toglie. In massa: Importazione › Quote versate (T7). Il confronto con le trattenute dei cedolini è tra i lavori da fare (voci da individuare).</p>
      </div>
    </div>
  )
}

// ── Importi a mano (26.12.05) ────────────────────────────────
/**
 * Gli importi versati di un socio per l'anno, scritti a mano: le dodici rate, l'unica soluzione (con la
 * data, se copre la quota) e il restituito. Un mese è pagato quando l'importo copre la rata.
 */
function ImportiQuotaModal({ anno, s, onClose, onSalva }: { anno: number; s: Persona; onClose: () => void; onSalva: (p: Partial<QuotaSocio>) => void }) {
  const { db } = useCral()
  const q = quotaSocio(db, anno, s), imp = quotaAnno(db, anno), esente = statoQuota(db, anno, s) !== 'DOVUTA'
  const [rate, setRate] = useState(() => (q.importi ?? []).map(v => (v ? fmtImp(v) : '')))
  const [unica, setUnica] = useState(q.versatoUnica ? fmtImp(q.versatoUnica) : '')
  const [data, setData] = useState(q.pagataIl ?? oggi())
  const [reso, setReso] = useState(q.reso ? fmtImp(q.reso) : '')
  const num = (t: string) => leggiImporto(t, 0)
  const valori = rate.map(num), vu = num(unica), vr = num(reso)
  const ok = valori.every(v => v !== null) && vu !== null && vr !== null
  const vers = ok ? versatoDi({ importi: valori as number[], versatoUnica: vu || null }) : 0
  const saldo = (statoQuota(db, anno, s) === 'ESENTE' ? 0 : imp) - vers + (vr ?? 0)
  function salva() {
    if (!ok) { avviso('Importi non validi', 'error'); return }
    // una quota esente non registra versamenti: solo il restituito di quanto era già stato versato
    onSalva(esente ? { reso: vr || null } : { importi: valori as number[], versatoUnica: vu || null, pagataIl: vu && vu >= imp ? data || oggi() : null, reso: vr || null })
  }
  return (
    <Modale titolo={`Importi ${anno} · ${nominativo(s)}`} sotto={`Quota ${fmtEuro(imp)} · rata ${fmtEuro(rataMese(imp, 0))}`} onClose={onClose}
      piedi={<><button className={btnSecondario} onClick={onClose}>Annulla</button><button className={btnPrimario} disabled={!ok} onClick={salva}>Salva</button></>}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {MESI.map((m, k) => <Campo key={m} label={m}><input inputMode="decimal" disabled={esente} className={inputCls + ' py-1.5 text-right tabular-nums ' + (valori[k] === null ? 'border-red-600' : valori[k] && valori[k]! < rataMese(imp, k) ? 'border-amber-700' : '')} value={rate[k] ?? ''} placeholder="0,00" onChange={e => setRate(rate.map((x, j) => (j === k ? e.target.value : x)))} /></Campo>)}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Campo label="Unica soluzione €"><input inputMode="decimal" disabled={esente} className={inputCls + ' text-right tabular-nums ' + (vu === null ? 'border-red-600' : '')} value={unica} placeholder="0,00" onChange={e => setUnica(e.target.value)} /></Campo>
          <Campo label="Pagata il" hint="Solo se l'unica soluzione copre la quota"><input type="date" disabled={!vu || vu < imp} className={inputCls} value={data} onChange={e => setData(e.target.value)} /></Campo>
          <Campo label="Restituito €" hint="A chi ha versato in più"><input inputMode="decimal" className={inputCls + ' text-right tabular-nums ' + (vr === null ? 'border-red-600' : '')} value={reso} placeholder="0,00" onChange={e => setReso(e.target.value)} /></Campo>
        </div>
        <p className="text-sm tabular-nums text-slate-300">Versato {fmtEuro(vers)} · {saldo > 0 ? <span className="text-amber-300">manca {fmtEuro(saldo)}</span> : saldo < 0 ? <span className="text-sky-300">in più {fmtEuro(-saldo)}</span> : <span className="text-emerald-300">saldato</span>}</p>
        <p className="text-xs text-slate-500">{esente ? "Quota esente: i versamenti non si toccano qui (si torna «Dovuta» con Allinea soci); si registra solo quanto si restituisce." : "Un mese è pagato quando l'importo copre la rata (in ambra se meno); un importo che copre la quota dell'anno paga tutti i mesi. Per un clic veloce sui mesi resta la griglia della tabella."}</p>
      </div>
    </Modale>
  )
}
