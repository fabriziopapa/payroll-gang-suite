// ============================================================
// PAYROLL GANG SUITE — Modulo CRAL · importazioni dentro un evento
// T2 risposte del modulo (scelte) · T3 ordini (anche fogli senza
// intestazione, es. le mele) · T4 partecipanti singoli · T8 pesi e
// importi definitivi di chi ha ordinato (26.12.05).
// Il file lo legge il server (/cral/file/leggi): qui solo l'aggancio.
// ============================================================

import { useMemo, useRef, useState, type ReactNode } from 'react'
import { cralApi } from '../../api/endpoints'
import type { Db, Iniziativa, PatchScelta, Persona } from './tipi'
import {
  destinatari, nomeTipologia, fmtEuro, fmtQ, nominativo, norm, normNome, parseEuro, prodLabel, spezzaNominativo, tipNome,
  fissaPagato, fmtImp, haOrdinato, importoMano, leggiImporto, nettoSocio, prezzoDi, qta, qtaReale, versatoOrdine,
} from './logica'
import { leggiMisura, simbolo } from './unita'
import { agganciaRiga } from './aggancio'
import { Modelli, type VoceModello } from './ImportDati'
import { CellaAggancio, ColonneChiave, PropostaTelefoni, chiaviDi, daProporre, nelFile, proponiTelefoni, useColonne } from './Aggancio'
import { Campo, D, Ico, Interruttore, Modale, Origine, Pill, avviso, btnPrimario, btnSecondario, fileBase64, inputCls, messaggioErrore, useCral, Scorrevole } from './ui'

/** Primo foglio di un file letto dal server. */
export function useFoglio() {
  const [righe, setRighe] = useState<string[][] | null>(null)
  const [leggo, setLeggo] = useState(false)
  async function apri(f: File) {
    setLeggo(true)
    try {
      const { fogli } = await cralApi.leggiFile(f.name, await fileBase64(f))
      const primo = Object.values(fogli)[0]
      if (!primo?.length) avviso('Il file è vuoto.', 'error'); else setRighe(primo)
    } catch (e) { avviso(messaggioErrore(e), 'error') }
    finally { setLeggo(false) }
  }
  return { righe, apri, leggo }
}

/** I modelli di un'importazione dentro un evento: vuoto e, se ci sono persone, con una riga per partecipante. */
export function modelliEvento(tracciato: 'T2' | 'T3' | 'T4' | 'T5' | 'T8', ini: Iniziativa, persone: Persona[] = []): VoceModello[] {
  const t8 = tracciato === 'T8'
  return [
    { etichetta: 'Modello Excel vuoto', tracciato, iniziativa: ini.id, titolo: 'Con le colonne di questo evento' },
    ...(persone.length ? [{ etichetta: t8 ? `Modello con chi ha ordinato (${persone.length})` : `Modello con i partecipanti (${persone.length})`, tracciato, iniziativa: ini.id, ids: persone.map(s => s.id), titolo: t8 ? 'Una riga per chi ha ordinato, con quanto ha ordinato: scrivi pesi o importi e ricarica' : 'Una riga per persona, con ID e nominativo: completi le altre colonne e ricarichi' }] : []),
  ]
}

export function SceltaFile({ apri, leggo, spiega, modelli }: { apri: (f: File) => Promise<void>; leggo: boolean; spiega: ReactNode; modelli?: VoceModello[] }) {
  const inp = useRef<HTMLInputElement>(null)
  if (modelli?.length) return <div className="flex flex-col gap-4"><SceltaFile apri={apri} leggo={leggo} spiega={spiega} /><Modelli voci={modelli} /></div>
  return (
    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
      <button className={btnPrimario} disabled={leggo} onClick={() => inp.current?.click()}><Ico d={D.upload} />{leggo ? 'Lettura…' : 'Scegli il file'}</button>
      <input ref={inp} type="file" accept=".csv,.xlsx,.xls" className="sr-only" onChange={e => { const f = e.target.files?.[0]; if (f) void apri(f); e.target.value = '' }} />
      <p className="text-xs text-slate-500">{spiega}</p>
    </div>
  )
}

const ordinaNomi = (xs: Persona[]) => xs.slice().sort((a, b) => nominativo(a).localeCompare(nominativo(b)))

// ── T2 · risposte del modulo ─────────────────────────────────
export function ModuloRisposteModal({ ini, onClose }: { ini: Iniziativa; onClose: () => void }) {
  const { db, esegui } = useCral()
  const { righe, apri, leggo } = useFoglio()
  const [manuali, setManuali] = useState<Record<number, string>>({})
  const [proponi, setProponi] = useState(true)
  const dest = useMemo(() => destinatari(db, ini), [db, ini])
  const { col, imposta } = useColonne('T2', righe?.[0] ?? null)
  const tutte = useMemo(() => {
    if (!righe) return []
    const h = righe[0] ?? []
    const chiavi = new Set(Object.values(col).filter(j => j >= 0))
    const cScelta = h.findIndex((x, k) => !chiavi.has(k) && !/cronolog|^data|^ora|timestamp|informazioni/i.test(x) && x.trim())
    return righe.slice(1).map((r, i) => {
      const k = chiaviDi(r, col)
      const testo = cScelta >= 0 ? (r[cScelta] ?? '') : ''
      const opz = ini.opzioni.find(o => norm(o.etichetta) === norm(testo)) ?? ini.opzioni.find(o => !!norm(testo) && (norm(o.etichetta).includes(norm(testo)) || norm(testo).includes(norm(o.etichetta))))
      return { i, k, testo, opz, a: agganciaRiga(dest, k, { prefisso: db.prefissoTel, tessera: db.tessera }) }
    }).filter(e => e.k.email || e.k.nominativo || e.k.telefono || e.k.id || e.testo.trim())
  }, [righe, dest, ini, col, db])
  // righe con la persona ma senza scelta (il modello con i partecipanti, dove qualcuno non ha risposto): non sono errori
  const senzaScelta = tutte.filter(e => !e.testo.trim()).length
  const esiti = tutte.filter(e => e.testo.trim())
  const finale = (e: (typeof esiti)[number]) => e.a.socio ?? dest.find(s => s.id === manuali[e.i])
  const pronte = esiti.filter(e => finale(e) && e.opz)
  const nonAgg = esiti.filter(e => !finale(e))
  const telefoni = pronte.flatMap(e => daProporre(e.a, finale(e), db.soci, e.i + 2))
  async function applica() {
    const voci = new Map<string, PatchScelta>()
    for (const e of pronte) voci.set(finale(e)!.id, { opz: e.opz!.id })
    const r = await esegui(async () => {
      await cralApi.scelteInBlocco(ini.id, [...voci].map(([socio, dati]) => ({ socio, dati })), 'modulo')
      return proponi ? proponiTelefoni(`risposte «${ini.titolo}»`, telefoni) : 0
    }, n => `${voci.size} scelte registrate dal modulo${n ? ` · ${n} numeri di telefono in «Da validare»` : ''}`)
    if (r !== null) onClose()
  }
  return (
    <Modale largo titolo="Importa risposte del modulo" sotto="Export del modulo online (CSV o XLSX): data/ora, scelta, email e, se c'è, nominativo (tracciato T2)." onClose={onClose}
      piedi={righe && <><span className="text-sm text-slate-400 mr-auto self-center">{pronte.length} da registrare · {nonAgg.length} non agganciate{senzaScelta ? ` · ${senzaScelta} senza scelta, saltate` : ''}</span><button className={btnSecondario} onClick={onClose}>Annulla</button><button className={btnPrimario} disabled={!pronte.length} onClick={() => void applica()}>Registra {pronte.length} scelte</button></>}>
      {!righe ? <SceltaFile apri={apri} leggo={leggo} modelli={modelliEvento('T2', ini, dest)} spiega="Basta una chiave: matricola/tessera, telefono, email o nominativo. Le righe ambigue o in conflitto le scegli tu, con il motivo accanto." /> : <div className="flex flex-col gap-3">
        <ColonneChiave intest={righe[0] ?? []} col={col} imposta={imposta} />
        <PropostaTelefoni n={telefoni.length} on={proponi} onChange={setProponi} />
        <Scorrevole><table className="w-full text-sm">
          <thead><tr className="text-left text-[11px] uppercase tracking-wider text-slate-500"><th className="px-3 py-2 font-semibold">Email / nominativo nel file</th><th className="px-3 py-2 font-semibold">Scelta nel file</th><th className="px-3 py-2 font-semibold">Persona</th></tr></thead>
          <tbody className="divide-y divide-slate-800/70">{esiti.map(e => (
            <tr key={e.i}>
              <td className="px-3 py-2 text-xs text-slate-300">{nelFile(e.k)}</td>
              <td className="px-3 py-2 text-xs">{e.opz ? <span className="text-slate-200">{e.opz.etichetta}</span> : <span className="text-red-300">«{e.testo}» non è tra le opzioni</span>}</td>
              <td className="px-3 py-2"><CellaAggancio e={e.a} scelta={manuali[e.i] ?? ''} onScelta={id => setManuali({ ...manuali, [e.i]: id })} elenco={dest} /></td>
            </tr>))}</tbody>
        </table></Scorrevole></div>}
    </Modale>
  )
}

// ── T3 · ordini (anche senza intestazione) ───────────────────
const ruoliPos = (db: Db, ini: Iniziativa): Array<[string, string]> => [['', 'Ignora'], ['cog', 'Cognome'], ['nome', 'Nome'], ['nom', 'Nominativo (cognome e nome)'], ['id', 'Matricola / ID / tessera'], ['tel', 'Telefono'], ['email', 'Email'],
  ...ini.prodotti.map(p => [`q:${p.id}`, `Quantità · ${prodLabel(db, p)}`] as [string, string]), ['imp', 'Importo € (solo controllo)'], ['pag', 'Pagato'], ['note', 'Note']]
/** Ipotesi per un file senza intestazione: colonne di testo = cognome, nome; colonne di numeri = quantità, importo. */
function posIniziale(righe: string[][], ini: Iniziativa): string[] {
  const nCol = Math.max(0, ...righe.map(r => r.length)); const testo: number[] = [], numeri: number[] = []
  for (let j = 0; j < nCol; j++) {
    const v = righe.map(r => r[j] ?? '').filter(x => x.trim() !== ''); if (!v.length) continue
    ;(v.filter(x => /^\d+([.,]\d+)?$/.test(x.trim())).length > v.length / 2 ? numeri : testo).push(j)
  }
  const pos = Array<string>(nCol).fill('')
  if (testo.length >= 2) { pos[testo[0]!] = 'cog'; pos[testo[1]!] = 'nome' } else if (testo.length === 1) pos[testo[0]!] = 'nom'
  if (numeri[0] != null && ini.prodotti[0]) pos[numeri[0]] = `q:${ini.prodotti[0].id}`
  if (numeri[1] != null) pos[numeri[1]] = 'imp'
  return pos
}

export function OrdiniImportModal({ ini, onClose }: { ini: Iniziativa; onClose: () => void }) {
  const { db, esegui } = useCral()
  const { righe, apri, leggo } = useFoglio()
  const [manuali, setManuali] = useState<Record<number, string>>({})
  const [pos, setPos] = useState<string[] | null>(null)
  const [diffSconto, setDiffSconto] = useState(true)
  const [proponi, setProponi] = useState(true)
  const dest = useMemo(() => destinatari(db, ini), [db, ini])
  const unico = (nome: string) => ini.prodotti.filter(x => normNome(x.nome) === normNome(nome)).length === 1
  const eProd = (x: string, p: Iniziativa['prodotti'][number]) => normNome(x) === normNome(`${tipNome(db, p.tipologia)} ${p.nome}`) || (unico(p.nome) && normNome(x) === normNome(p.nome))
  const senza = !!righe && !(righe[0] ?? []).some(x => /nominativo|cognome|^nome$|matricola|mail|tessera|^id|^tel|^cell|whatsapp|^n\.? ?(tel|cell)|numero di (tel|cell)/i.test(x.trim()) || ini.prodotti.some(p => eProd(x, p)))
  const posEff = righe && senza ? (pos ?? posIniziale(righe, ini)) : null
  const { col, imposta } = useColonne('T3', righe && !senza ? righe[0] ?? null : null)
  const calcolo = useMemo(() => {
    if (!righe) return { esiti: [], colProd: [] as Array<[Iniziativa['prodotti'][number], number]>, mancanti: [] as string[], nTot: 0, cImp: -1 }
    let c: { id: number; tel: number; email: number; nom: number; cog: number; nome: number; pag: number; note: number; imp: number; prod: Array<[Iniziativa['prodotti'][number], number]> }
    if (senza && posEff) {
      const k = (r: string) => posEff.indexOf(r)
      c = { id: k('id'), tel: k('tel'), email: k('email'), nom: k('nom'), cog: k('cog'), nome: k('nome'), pag: k('pag'), note: k('note'), imp: k('imp'), prod: ini.prodotti.map(p => [p, k(`q:${p.id}`)]) }
    } else {
      const h = righe[0] ?? []; const ci = (re: RegExp) => h.findIndex(x => re.test(x.trim()))
      c = { id: col.id, tel: col.telefono, email: col.email, nom: col.nominativo, cog: col.cognome, nome: col.nome, pag: ci(/^pagato$/i), note: ci(/^note$/i), imp: ci(/importo|^totale|euro|€/i), prod: ini.prodotti.map(p => [p, h.findIndex(x => eProd(x, p))]) }
    }
    const v = (r: string[], j: number) => (j >= 0 ? (r[j] ?? '').trim() : '')
    let nTot = 0
    const esiti = (senza ? righe : righe.slice(1)).map((r, i) => ({ r, i })).filter(({ r }) => {
      const nom = v(r, c.nom) || [v(r, c.cog), v(r, c.nome)].filter(Boolean).join(' ')
      if (nom || v(r, c.id) || v(r, c.email) || v(r, c.tel)) return true
      if (r.some(x => x.trim() !== '')) nTot++ // riga senza persona ma con numeri: il totale in fondo al foglio
      return false
    }).map(({ r, i }) => {
      const nom = v(r, c.nom) || [v(r, c.cog), v(r, c.nome)].filter(Boolean).join(' ')
      const a = agganciaRiga(dest, { id: v(r, c.id), telefono: v(r, c.tel), email: v(r, c.email), nominativo: nom }, { prefisso: db.prefissoTel, tessera: db.tessera })
      const q: Record<string, number> = {}; const errori: string[] = []
      for (const [p, j] of c.prod) {
        if (j < 0) continue
        const t = v(r, j); if (!t) continue
        // 0032: l'unità del prodotto decide i decimali; si accetta anche l'unità accanto (500 g)
        const l = leggiMisura(t, p)
        if ('errore' in l) { errori.push(`«${t}» non è una quantità valida (${prodLabel(db, p)}: ${l.errore})`); continue }
        const n = l.n
        if (p.max && n > p.max) errori.push(`${p.nome}: ${fmtQ(n)} oltre il massimo di ${p.max}`); else if (n) q[p.id] = n
      }
      const calc = ini.prodotti.reduce((a, p) => a + Math.round((q[p.id] ?? 0) * prezzoDi(p)), 0)
      const impFile = c.imp >= 0 && v(r, c.imp) ? parseEuro(v(r, c.imp)) : null
      const avviso2 = impFile !== null && impFile !== calc ? `importo nel file ${fmtEuro(impFile)}, calcolato ${fmtEuro(calc)}` : ''
      return { i, a, q, errori, calc, impFile, avviso: avviso2, nomeFile: nom || v(r, c.email) || v(r, c.tel) || v(r, c.id) || '—', pagato: c.pag >= 0 && /^(SI|SÌ|S|X|1|TRUE)$/i.test(v(r, c.pag)), note: v(r, c.note) }
    })
    return { esiti, colProd: c.prod, mancanti: c.prod.filter(([, j]) => j < 0).map(([p]) => prodLabel(db, p)), nTot, cImp: c.imp }
  }, [righe, posEff?.join('|'), senza, dest, ini, db, col])
  const { colProd, mancanti, nTot, cImp } = calcolo
  // righe con la persona ma senza quantità (il modello con i partecipanti, per chi non ha ordinato): si saltano
  const senzaQta = calcolo.esiti.filter(e => !Object.keys(e.q).length && !e.errori.length).length
  const esiti = calcolo.esiti.filter(e => Object.keys(e.q).length > 0 || e.errori.length > 0)
  const finale = (e: (typeof esiti)[number]) => e.a.socio ?? dest.find(s => s.id === manuali[e.i])
  const pronte = esiti.filter(e => finale(e) && !e.errori.length && Object.keys(e.q).length)
  const telefoni = pronte.flatMap(e => daProporre(e.a, finale(e), db.soci, e.i + 1))
  const nAvvisi = esiti.filter(e => e.avviso).length
  async function applica() {
    const voci = pronte.map(e => {
      const id = finale(e)!.id
      const comeSconto = diffSconto && !!e.avviso && e.impFile !== null && e.impFile < e.calc
      const nota = [e.note || ini.scelte[id]?.note || '', e.avviso && !comeSconto ? `Nel file: ${fmtEuro(e.impFile ?? 0)} (calcolato ${fmtEuro(e.calc)})` : ''].filter(Boolean).join(' · ').slice(0, 500)
      const scontoPers = comeSconto ? { tipo: '€' as const, val: e.calc - (e.impFile ?? 0), nota: `dal file: ${fmtEuro(e.impFile ?? 0)} invece di ${fmtEuro(e.calc)}` } : null
      const dati: PatchScelta = { q: e.q, note: nota, scontoPers }
      // 26.12.05: PAGATO = versato il dovuto di questo ordine (con lo sconto): un importo, non più una spunta
      if (e.pagato) {
        const { scontoPers: _x, ...prima } = ini.scelte[id] ?? {}
        const sim = { ...ini, scelte: { ...ini.scelte, [id]: { ...prima, q: e.q, ...(scontoPers ? { scontoPers } : {}) } } }
        dati.versato = nettoSocio(db, sim, id); dati.pagato = null
      }
      return { socio: id, dati }
    })
    const r = await esegui(async () => { await cralApi.scelteInBlocco(ini.id, voci, 'modulo'); return proponi ? proponiTelefoni(`ordini «${ini.titolo}»`, telefoni) : 0 },
      n => `${voci.length} ordini registrati${nAvvisi ? ` · ${nAvvisi} con importo diverso` : ''}${n ? ` · ${n} numeri di telefono in «Da validare»` : ''}`)
    if (r !== null) onClose()
  }
  const nCol = righe ? Math.max(0, ...righe.map(r => r.length)) : 0
  return (
    <Modale largo titolo="Importa ordini" sotto="Una riga per persona, una colonna per prodotto con la quantità (tracciato T3). Va bene anche un foglio senza intestazione." onClose={onClose}
      piedi={righe && <><span className="text-sm text-slate-400 mr-auto self-center">{pronte.length} da registrare · {esiti.filter(e => e.errori.length).length} con errori · {esiti.filter(e => !finale(e)).length} non agganciate{senzaQta ? ` · ${senzaQta} senza quantità, saltate` : ''}{nAvvisi ? ` · ${nAvvisi} con importo diverso` : ''}{nTot ? ` · ${nTot === 1 ? 'riga di totale ignorata' : `${nTot} righe senza persona ignorate`}` : ''}</span><button className={btnSecondario} onClick={onClose}>Annulla</button><button className={btnPrimario} disabled={!pronte.length} onClick={() => void applica()}>Registra {pronte.length} ordini</button></>}>
      {!righe ? <SceltaFile apri={apri} leggo={leggo} modelli={modelliEvento('T3', ini, dest)} spiega="Un ordine importato sostituisce quello già presente per la stessa persona." /> : <div className="flex flex-col gap-3">
        {senza && posEff && <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-3 flex flex-col gap-2">
          <p className="text-xs text-slate-300">Il file <b>non ha la riga di intestazione</b>: indica cosa c'è in ogni colonna. L'ipotesi viene dai contenuti (testo = cognome e nome, numeri = quantità e importo).</p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{Array.from({ length: nCol }).map((_, j) => {
            const es = righe.map(r => r[j] ?? '').find(x => x.trim() !== '')
            return (
              <Campo key={j} label={`Colonna ${String.fromCharCode(65 + j)} · es. «${(es ?? '').slice(0, 14)}»`}><select className={inputCls + ' py-1.5 text-sm'} value={posEff[j] ?? ''} onChange={e => { const n = [...posEff]; n[j] = e.target.value; setPos(n) }}>{ruoliPos(db, ini).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Campo>)
          })}</div>
        </div>}
        {!senza && <ColonneChiave intest={righe[0] ?? []} col={col} imposta={imposta} ruoli={['id', 'telefono', 'email', 'nominativo', 'cognome', 'nome']} />}
        <PropostaTelefoni n={telefoni.length} on={proponi} onChange={setProponi} />
        {mancanti.length > 0 && <p className="text-xs text-amber-400">Colonne non trovate nel file (quantità 0): {mancanti.join(' · ')}.{!senza && " L'intestazione deve essere «Tipologia - Prodotto», es. «LECCINO - ALU DA 5 LT»."}</p>}
        {cImp >= 0 && <div className="flex flex-col gap-1.5"><p className="text-xs text-slate-400">La colonna dell'importo serve da <b>controllo</b>: il totale si calcola da quantità × prezzo. Se nel file l'importo è più basso, la differenza è uno sconto.</p>
          {nAvvisi > 0 && <Interruttore on={diffSconto} onChange={setDiffSconto} label="Registra le differenze in meno come sconto personale (€)" />}</div>}
        <Scorrevole><table className="w-full text-sm">
          <thead><tr className="text-left text-[11px] uppercase tracking-wider text-slate-500"><th className="px-3 py-2 font-semibold">Nel file</th>{colProd.map(([p]) => <th key={p.id} className="px-3 py-2 font-semibold text-right normal-case tracking-normal">{prodLabel(db, p)}</th>)}<th className="px-3 py-2 font-semibold text-right">Totale</th>{cImp >= 0 && <th className="px-3 py-2 font-semibold text-right">Nel file €</th>}<th className="px-3 py-2 font-semibold">Persona</th></tr></thead>
          <tbody className="divide-y divide-slate-800/70">{esiti.map(e => (
            <tr key={e.i} className={e.errori.length ? 'bg-red-950/20' : e.avviso ? 'bg-amber-950/10' : ''}>
              <td className="px-3 py-2 text-xs text-slate-300 whitespace-nowrap">{e.nomeFile}{e.pagato && <span className="ml-2"><Pill tono="ok">pagato</Pill></span>}</td>
              {colProd.map(([p]) => <td key={p.id} className="px-3 py-2 text-right tabular-nums text-slate-200">{e.q[p.id] != null ? fmtQ(e.q[p.id]!) : <span className="text-slate-600">0</span>}</td>)}
              <td className="px-3 py-2 text-right tabular-nums text-white whitespace-nowrap">{fmtEuro(e.calc)}</td>
              {cImp >= 0 && <td className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${e.avviso ? 'text-amber-400' : 'text-slate-500'}`} title={e.avviso}>{e.impFile !== null ? fmtEuro(e.impFile) : '—'}{e.avviso && ' ≠'}</td>}
              <td className="px-3 py-2">{e.errori.length ? <span className="text-xs text-red-300">{e.errori.join(' · ')}</span> : <CellaAggancio e={e.a} scelta={manuali[e.i] ?? ''} onScelta={id => setManuali({ ...manuali, [e.i]: id })} elenco={dest} />}</td>
            </tr>))}</tbody>
        </table></Scorrevole></div>}
    </Modale>
  )
}

// ── T4 · partecipanti singoli ─────────────────────────────────
const EMAIL_OK = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[A-Za-z]{2,}$/
export function PartecipantiImportModal({ ini, onClose }: { ini: Iniziativa; onClose: () => void }) {
  const { db, esegui } = useCral()
  const { righe, apri, leggo } = useFoglio()
  const [scelte, setScelte] = useState<Record<number, string>>({})
  const pool = useMemo(() => db.soci.filter(s => s.stato === 'ATTIVO' || s.stato === 'DA_VALIDARE'), [db])
  const gia = new Set(ini.partecipanti)
  const [proponi, setProponi] = useState(true)
  const { col, imposta } = useColonne('T4', righe?.[0] ?? null)
  const esiti = useMemo(() => {
    if (!righe) return []
    return righe.slice(1).map((r, i) => {
      const k = chiaviDi(r, col)
      const a = agganciaRiga(pool, k, { prefisso: db.prefissoTel, tessera: db.tessera })
      return { i, k, nom: k.nominativo, email: k.email, a, p: a.socio, via: a.via }
    }).filter(e => e.nom || e.email || e.k.telefono || e.p)
  }, [righe, pool, col, db])
  // conflitto o ambiguità: la riga resta ferma («ignora») finché non scegli; chi non c'è e ha un nome diventa un nuovo esterno
  const azione = (e: (typeof esiti)[number]) => scelte[e.i] ?? (e.p ? (gia.has(e.p.id) ? 'gia' : 'aggiungi') : e.a.stato === 'IGNOTA' && e.nom ? 'esterno' : 'ignora')
  const finale = (e: (typeof esiti)[number]) => { const a = azione(e); return a.startsWith('id:') ? db.perId.get(a.slice(3)) : a === 'aggiungi' || a === 'gia' ? e.p : null }
  const telefoni = esiti.flatMap(e => daProporre(e.a, finale(e), db.soci, e.i + 2))
  const daDecidere = esiti.filter(e => !e.p && e.a.stato !== 'IGNOTA' && !scelte[e.i]).length
  const n = (k: string) => esiti.filter(e => azione(e) === k).length
  async function applica() {
    const ids = new Set<string>(); const nuovi: Array<{ cognome: string; nome: string; email: string; contatti?: { telefono: string } }> = []
    for (const e of esiti) {
      const a = azione(e)
      if (a === 'aggiungi' && e.p) ids.add(e.p.id)
      else if (a.startsWith('id:')) ids.add(a.slice(3))
      else if (a === 'esterno') { const [cognome, nome] = spezzaNominativo(e.nom); nuovi.push({ cognome: cognome || e.nom.toUpperCase(), nome, email: EMAIL_OK.test(e.email) ? e.email : '', ...(e.a.telefono ? { contatti: { telefono: e.a.telefono } } : {}) }) }
    }
    const r = await esegui(async () => {
      if (ids.size) await cralApi.partecipanti(ini.id, [...ids])
      for (const x of nuovi) await cralApi.creaPersona({ tipo: 'EST', ...x, perIniziativa: ini.id })
      if (proponi) await proponiTelefoni(`partecipanti «${ini.titolo}»`, telefoni)
      return ids.size
    }, k => `${k} partecipanti aggiunti${nuovi.length ? `, ${nuovi.length === 1 ? '1 nuovo esterno' : `${nuovi.length} nuovi esterni`} da validare` : ''}`)
    if (r !== null) onClose()
  }
  return (
    <Modale largo titolo="Importa partecipanti" sotto="Una riga per persona: basta una chiave fra matricola o ID, telefono, email, nominativo (tracciato T4)." onClose={onClose}
      piedi={righe && <><span className="text-sm text-slate-400 mr-auto self-center">{n('aggiungi')} da aggiungere · {n('gia')} già presenti · {n('esterno')} nuovi esterni{daDecidere ? ` · ${daDecidere} da decidere` : ''}</span><button className={btnSecondario} onClick={onClose}>Annulla</button><button className={btnPrimario} onClick={() => void applica()}>Aggiungi all'evento</button></>}>
      {!righe ? <SceltaFile apri={apri} leggo={leggo} modelli={modelliEvento('T4', ini)} spiega="Anche con il solo numero di telefono. Chi non c'è e ha un nome diventa un nuovo esterno da validare; ambiguità e conflitti li decidi tu." /> : <div className="flex flex-col gap-3">
        <ColonneChiave intest={righe[0] ?? []} col={col} imposta={imposta} />
        <PropostaTelefoni n={telefoni.length} on={proponi} onChange={setProponi} />
        <Scorrevole><table className="w-full text-sm">
          <thead><tr className="text-left text-[11px] uppercase tracking-wider text-slate-500"><th className="px-3 py-2 font-semibold">Nel file</th><th className="px-3 py-2 font-semibold">Persona</th><th className="px-3 py-2 font-semibold">Cosa succede</th></tr></thead>
          <tbody className="divide-y divide-slate-800/70">{esiti.map(e => (
            <tr key={e.i}>
              <td className="px-3 py-2 text-xs text-slate-300">{nelFile(e.k)}</td>
              <td className="px-3 py-2">{e.p ? <span className="inline-flex items-center gap-2 flex-wrap text-slate-100">{nominativo(e.p)} <Origine s={e.p} /><span className="text-[11px] text-slate-500">per {e.via}</span>{e.a.avvisi.length > 0 && <span className="text-[11px] text-amber-400">{e.a.avvisi.join(' · ')}</span>}</span>
                : <span className="flex flex-col items-start gap-0.5">{e.a.stato === 'CONFLITTO' ? <Pill tono="err">Conflitto</Pill> : e.a.stato === 'AMBIGUA' ? <Pill tono="warn">Da scegliere</Pill> : <Pill tono="warn">Non agganciata</Pill>}<span className={`text-[11px] ${e.a.stato === 'CONFLITTO' ? 'text-red-300' : 'text-slate-500'}`}>{e.a.motivo}</span></span>}</td>
              <td className="px-3 py-2"><select className={inputCls + ' py-1 text-xs'} value={azione(e)} onChange={ev => setScelte({ ...scelte, [e.i]: ev.target.value })}>
                {e.p && <option value={gia.has(e.p.id) ? 'gia' : 'aggiungi'}>{gia.has(e.p.id) ? 'Già partecipante' : 'Aggiungi'}</option>}
                {!e.p && e.nom && <option value="esterno">Crea nuovo esterno (da validare)</option>}
                {!e.p && e.a.candidati.length > 0 && <optgroup label="Possibili">{e.a.candidati.map(s => <option key={s.id} value={`id:${s.id}`}>Assegna a {nominativo(s)} ({s.id})</option>)}</optgroup>}
                {!e.p && ordinaNomi(pool.filter(s => !e.a.candidati.some(c => c.id === s.id))).map(s => <option key={s.id} value={`id:${s.id}`}>Assegna a {nominativo(s)} ({nomeTipologia(db, s)})</option>)}
                <option value="ignora">Ignora</option></select></td>
            </tr>))}</tbody>
        </table></Scorrevole></div>}
    </Modale>
  )
}

// ── T8 · pesi e importi definitivi (26.12.05) ────────────────
/** Una colonna del T8: «Tipologia - Prodotto · reale (kg)», «… · €», «Versato». L'ordinato è solo per riferimento. */
type ColT8 = { k: 'reale' | 'eur'; p: Iniziativa['prodotti'][number] } | { k: 'versato' }
function colonneT8(db: Db, ini: Iniziativa, intest: string[]): Array<ColT8 | null> {
  const unico = (nome: string) => ini.prodotti.filter(x => normNome(x.nome) === normNome(nome)).length === 1
  const eProd = (x: string, p: Iniziativa['prodotti'][number]) => normNome(x) === normNome(`${tipNome(db, p.tipologia)} ${p.nome}`) || (unico(p.nome) && normNome(x) === normNome(p.nome))
  return intest.map(h0 => {
    const h = h0.trim()
    if (/^versato$/i.test(h)) return { k: 'versato' }
    const k = /\b(reale|peso|pesato)\b/i.test(h) ? 'reale' : /€|\beuro\b|\bimporto\b/i.test(h) ? 'eur' : null
    if (!k) return null
    const base = h.replace(/\([^)]*\)/g, ' ').replace(/[·€]/g, ' ').replace(/\b(reale|peso|pesato|importo|euro|definitivo)\b/gi, ' ')
    const p = ini.prodotti.find(x => eProd(base, x))
    return p ? { k, p } : null
  })
}

export function PesiImportModal({ ini, onClose }: { ini: Iniziativa; onClose: () => void }) {
  const { db, esegui } = useCral()
  const { righe, apri, leggo } = useFoglio()
  const [manuali, setManuali] = useState<Record<number, string>>({})
  const dest = useMemo(() => destinatari(db, ini), [db, ini])
  const chiHaOrdinato = useMemo(() => dest.filter(s => haOrdinato(ini, s.id)), [dest, ini])
  const { col, imposta } = useColonne('T8', righe?.[0] ?? null)
  const cols = useMemo(() => (righe ? colonneT8(db, ini, righe[0] ?? []) : []), [righe, db, ini])
  const esiti = useMemo(() => {
    if (!righe) return []
    return righe.slice(1).map((r, i) => {
      const k = chiaviDi(r, col)
      const a = agganciaRiga(dest, k, { prefisso: db.prefissoTel, tessera: db.tessera })
      const reale: Record<string, number> = {}, eur: Record<string, number> = {}, errori: string[] = []
      let versato: string | null = null
      cols.forEach((c, j) => {
        const t = (r[j] ?? '').trim()
        if (!c || !t) return
        if (c.k === 'versato') { versato = t; return }
        if (c.k === 'reale') {
          if (!c.p.aMisura) { errori.push(`${c.p.nome} non è a misura`); return }
          const l = leggiMisura(t, c.p)
          if ('errore' in l) errori.push(`${c.p.nome}: ${l.errore}`); else if (l.n > 0) reale[c.p.id] = l.n
          return
        }
        const n = parseEuro(t)
        if (n === null) errori.push(`${c.p.nome}: «${t}» non è un importo`); else eur[c.p.id] = n
      })
      return { i, k, a, reale, eur, versato: versato as string | null, errori }
    }).filter(e => e.k.email || e.k.nominativo || e.k.telefono || e.k.id)
  }, [righe, dest, cols, col, db])
  const finale = (e: (typeof esiti)[number]) => e.a.socio ?? dest.find(s => s.id === manuali[e.i])
  // vale solo per chi ha ordinato quel prodotto: il resto si mostra e si scarta
  const calcola = (e: (typeof esiti)[number]) => {
    const s = finale(e)
    if (!s) return null
    const qr: Record<string, number> = {}, ir: Record<string, number> = {}, scartati: string[] = []
    for (const [pid, n] of Object.entries(e.reale)) { const p = ini.prodotti.find(x => x.id === pid)!; if (qta(ini, s.id, pid) > 0) qr[pid] = n; else scartati.push(p.nome) }
    for (const [pid, n] of Object.entries(e.eur)) { const p = ini.prodotti.find(x => x.id === pid)!; if (qta(ini, s.id, pid) > 0) ir[pid] = n; else scartati.push(p.nome) }
    const v = e.versato !== null ? leggiImporto(e.versato, versatoOrdine(db, ini, s.id)) : undefined
    return { s, qr, ir, scartati: [...new Set(scartati)], versato: v }
  }
  const pronte = esiti.flatMap(e => { const c = !e.errori.length ? calcola(e) : null; return c && c.versato !== null && (Object.keys(c.qr).length || Object.keys(c.ir).length || c.versato !== undefined) ? [{ e, c }] : [] })
  const nNonAgg = esiti.filter(e => !finale(e)).length
  const nErr = esiti.filter(e => e.errori.length || calcola(e)?.versato === null).length
  const nCol = cols.filter(Boolean).length
  async function applica() {
    const perFonte = new Map<string, Array<{ socio: string; dati: PatchScelta }>>()
    for (const { c } of pronte) {
      const sc = ini.scelte[c.s.id]
      const dati: PatchScelta = {
        ...fissaPagato(db, ini, c.s.id),
        ...(Object.keys(c.qr).length ? { qr: { ...(sc?.qr ?? {}), ...c.qr } } : {}),
        ...(Object.keys(c.ir).length ? { ir: { ...(sc?.ir ?? {}), ...c.ir } } : {}),
        ...(c.versato !== undefined && c.versato !== null ? { versato: c.versato, pagato: null } : {}),
      }
      const k = sc?.fonte ?? 'manuale'
      perFonte.set(k, [...(perFonte.get(k) ?? []), { socio: c.s.id, dati }])
    }
    const r = await esegui(async () => { let n = 0; for (const [fonte, voci] of perFonte) { await cralApi.scelteInBlocco(ini.id, voci, fonte as 'manuale'); n += voci.length } return n },
      n => `Pesi e importi registrati per ${n} persone`)
    if (r !== null) onClose()
  }
  const cella = (e: (typeof esiti)[number], p: Iniziativa['prodotti'][number]) => {
    const s = finale(e)
    const n = e.reale[p.id], m = e.eur[p.id]
    if (n === undefined && m === undefined) return <span className="text-slate-600">—</span>
    const fuori = s && !(qta(ini, s.id, p.id) > 0)
    const prima = s ? (importoMano(ini, s.id, p.id) !== undefined ? `€ ${fmtImp(importoMano(ini, s.id, p.id)!)}` : qtaReale(ini, s.id, p) !== undefined ? `${fmtQ(qtaReale(ini, s.id, p)!)} ${simbolo(p.unita)}` : '') : ''
    return <span className={fuori ? 'text-slate-500 line-through' : 'text-slate-100'} title={fuori ? 'Non ha ordinato questo prodotto: si scarta' : prima ? `Prima: ${prima}` : undefined}>
      {n !== undefined && `${fmtQ(n)} ${simbolo(p.unita)}`}{n !== undefined && m !== undefined && ' · '}{m !== undefined && `€ ${fmtImp(m)}`}
      {s && !fuori && <span className="block text-[10px] text-slate-500">ordinati {fmtQ(qta(ini, s.id, p.id))}{prima ? ` · prima ${prima}` : ''}</span>}</span>
  }
  return (
    <Modale largo titolo="Importa pesi e importi definitivi" sotto="Per chi ha ordinato: quantità reale (peso dopo il taglio) e/o importo per prodotto, e se serve il versato (tracciato T8)." onClose={onClose}
      piedi={righe && <><span className="text-sm text-slate-400 mr-auto self-center">{pronte.length} da registrare · {nErr} con errori · {nNonAgg} non agganciate</span><button className={btnSecondario} onClick={onClose}>Annulla</button><button className={btnPrimario} disabled={!pronte.length} onClick={() => void applica()}>Registra {pronte.length}</button></>}>
      {!righe ? <SceltaFile apri={apri} leggo={leggo} modelli={modelliEvento('T8', ini, chiHaOrdinato)} spiega="Colonne «Tipologia - Prodotto · reale» (con l'unità, anche 1047 g o 1,047+0,488) e «… · €». Vale solo per chi ha ordinato quel prodotto. Versato: un importo lo sostituisce, «+5» si somma." /> : <div className="flex flex-col gap-3">
        <ColonneChiave intest={righe[0] ?? []} col={col} imposta={imposta} />
        {!nCol && <p className="text-xs text-amber-400">Nessuna colonna di pesi, importi o versato riconosciuta: le intestazioni sono come nel modello («Tipologia - Prodotto · reale (kg)», «Tipologia - Prodotto · €», «Versato»).</p>}
        <Scorrevole><table className="w-full text-sm">
          <thead><tr className="text-left text-[11px] uppercase tracking-wider text-slate-500"><th className="px-3 py-2 font-semibold">Nel file</th>{ini.prodotti.filter(p => cols.some(c => c && c.k !== 'versato' && c.p.id === p.id)).map(p => <th key={p.id} className="px-3 py-2 font-semibold normal-case tracking-normal">{prodLabel(db, p)}</th>)}{cols.some(c => c?.k === 'versato') && <th className="px-3 py-2 font-semibold text-right">Versato</th>}<th className="px-3 py-2 font-semibold">Persona</th></tr></thead>
          <tbody className="divide-y divide-slate-800/70">{esiti.map(e => {
            const c = calcola(e)
            return (
              <tr key={e.i} className={e.errori.length ? 'bg-red-950/20' : ''}>
                <td className="px-3 py-2 text-xs text-slate-300 whitespace-nowrap">{nelFile(e.k)}</td>
                {ini.prodotti.filter(p => cols.some(x => x && x.k !== 'versato' && x.p.id === p.id)).map(p => <td key={p.id} className="px-3 py-2 tabular-nums text-xs">{cella(e, p)}</td>)}
                {cols.some(x => x?.k === 'versato') && <td className="px-3 py-2 text-right tabular-nums text-xs text-slate-200">{e.versato === null ? '—' : c?.versato === null ? <span className="text-red-300">«{e.versato}»?</span> : c ? fmtEuro(c.versato ?? 0) : e.versato}</td>}
                <td className="px-3 py-2">{e.errori.length ? <span className="text-xs text-red-300">{e.errori.join(' · ')}</span>
                  : <><CellaAggancio e={e.a} scelta={manuali[e.i] ?? ''} onScelta={id => setManuali({ ...manuali, [e.i]: id })} elenco={chiHaOrdinato} />{c?.scartati.length ? <span className="block text-[11px] text-amber-400">non ha ordinato: {c.scartati.join(', ')} (scartato)</span> : null}</>}</td>
              </tr>)
          })}</tbody>
        </table></Scorrevole></div>}
    </Modale>
  )
}
