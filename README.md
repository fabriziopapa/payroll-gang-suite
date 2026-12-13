# Payroll Gang Suite

[![License](https://img.shields.io/badge/license-Proprietary%20%C2%A9%202026%20Fabrizio%20Papa-ef4444?style=flat-square)](./LICENSE)
[![Version](https://img.shields.io/badge/version-26.12.13.1-0ea5e9?style=flat-square)]()
[![Status](https://img.shields.io/badge/status-active-22c55e?style=flat-square)]()

[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)]()
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)]()
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite&logoColor=white)]()
[![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)]()
[![Zustand](https://img.shields.io/badge/Zustand-5-433e38?style=flat-square)]()

[![Node.js](https://img.shields.io/badge/Node.js-20_LTS-339933?style=flat-square&logo=nodedotjs&logoColor=white)]()
[![Fastify](https://img.shields.io/badge/Fastify-5-000000?style=flat-square&logo=fastify&logoColor=white)]()
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15+-4169E1?style=flat-square&logo=postgresql&logoColor=white)]()
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-0.45-C5F74F?style=flat-square&logoColor=black)]()
[![npm workspaces](https://img.shields.io/badge/monorepo-npm_workspaces-cb0000?style=flat-square&logo=npm&logoColor=white)]()

[![Auth](https://img.shields.io/badge/Auth-Passwordless_TOTP-7c3aed?style=flat-square&logo=authy&logoColor=white)]()
[![JWT](https://img.shields.io/badge/JWT-ES256-000000?style=flat-square&logo=jsonwebtokens&logoColor=white)]()
[![Argon2](https://img.shields.io/badge/Refresh_Tokens-Argon2id-dc2626?style=flat-square)]()

Applicazione web per la gestione delle liquidazioni variabili del personale universitario.
Interfaccia operativa alternativa al portale HR Suite: genera CSV conformi al tracciato ufficiale,
gestisce comunicazioni ai destinatari e archivia le liquidazioni per ateneo.

---

## Tech Stack

| Layer | Tecnologie |
|---|---|
| Frontend | React 18, Vite, TypeScript, TailwindCSS, Zustand |
| Backend | Node.js 20, Fastify 5, TypeScript, Drizzle ORM |
| Database | PostgreSQL 15+ |
| Auth | Passwordless TOTP (RFC 6238), JWT ES256, refresh token rotanti Argon2id |

---

## Struttura monorepo

```
payroll-gang-suite/
├── client/                      # SPA React/Vite
│   └── src/
│       ├── api/                 # Client API tipizzati (endpoints.ts, client.ts — JWT + auto-refresh;
│       │                        #   client.test.ts: niente refresh dopo un 401 di login/attivazione)
│       ├── components/          # Componenti React (ConfirmDialog, ToastManager, Layout,
│       │                        #   ModaleContiCsa, PaesiContoCard, TipiContoPage, …)
│       │                        #   CaricaPagina.tsx: errore della singola pagina dentro il guscio
│       │                        #   («versione nuova» se un file a richiesta non c'e' piu' dopo un deploy)
│       │   ├── editor/          #   DettaglioCard, DettaglioFormModal, ComunicazioneModal,
│       │   │                    #   ProvvedimentoMancanteModal (file HR fermo se manca l'ID provvedimento)
│       │   ├── versamenti/      #   Versamenti enti: RubricaEntiTab, ModelliMailTab, Modali
│       │   │                    #   (dettaglio ente, anteprima EML), genera.ts, ui.tsx
│       │   ├── cral/            #   Modulo CRAL: schede Soci, Sedi, Importazione, Da validare, Eventi
│       │   │                    #   (Turni, Magazzino, Sconti, ImportEvento, CopiaEvento), Quote (AllineaSoci.tsx), Report, Guide, Parametri;
│       │   │                    #   tipi.ts (modello), logica.ts (+ test: conti, sconti, turni, quote),
│       │   │                    #   unita.ts (unità di misura: conversioni, lettura «500 g», 26.12.05),
│       │   │                    #   Versamenti.tsx (versato, restituito, saldo: ordini, campi, biglietti, quote),
│       │   │                    #   report.ts (CSV/PDF nel browser), ui.tsx (contesto e componenti)
│       │   └── certificatoTemplate/  # Editor template certificato
│       │   ├── VistaFluida.tsx  # contenitore di pagina «Vista Fluida» (tutta larghezza, margine fluido; per ora solo CRAL)
│       │   ├── AmbienteBanner.tsx  # linea d'ambiente in alto con linguetta «PRE» / «TEST»; nulla in produzione
│       ├── constants/           # csvDefaults, scorporoCoefficients, palette gruppi
│       ├── hooks/               # useDebounce, usePdfDocument, …
│       ├── pages/               # Dashboard, Editor, Viewer, Ricerca, Anagrafiche, Voci,
│       │                        # Capitoli, Certificati, Emolumenti (EmolumentiArea: due schede), PdfRegionEditor,
│       │                        # Impostazioni, Utenti, VersamentiEnti (stampa versamenti → EML per ente),
│       │                        # CralPage (Modulo CRAL, solo admin, caricata a richiesta);
│       │                        # dalla 26.12.16 a richiesta anche Impostazioni, Utenti, Audit, Certificati,
│       │                        # template certificati, Verifica liquidato, Certificati PDF, Emolumenti, Versamenti
│       ├── store/               # Stato globale Zustand (useStore.ts); paginaRicordata.ts: pagina da riaprire dopo un aggiornamento del browser
│       ├── types/               # Interfacce TypeScript + APP_VERSION
│       └── utils/               # CSV / PDF / EML builder, calcoli scorporo (biz.ts),
│                                # ambiente.ts (+ test): ambiente dall'host della pagina, titolo e favicon
│                                # provvedimentiRiga.ts (+ test): piu' provvedimenti per persona in Emolumenti
│                                # meseNome.ts (+ test): mese di liquidazione nel nome della lavorazione
│                                #   e pillola «liquidazione …» (mese scelto o, in mancanza, dalla data)
│                                # csvDecimale.test.ts: separatore decimale dei file HR (virgola/punto)
│                                # perPagina.ts (+ test): righe per pagina scritte a mano (Dashboard), numeri di pagina
│                                # provvedimento.ts (+ test): ID e estremi del provvedimento; nel file HR solo l'ID,
│                                #   obbligatorio con numero o data (gruppiSenzaIdProvvedimento)
│                                # versamentiCsv.ts (+ test): lettura STAMPA_VERSAMENTI (mesi, importi, data di nascita)
│                                # versamentiModelli.ts / versamentiAllegati.ts / versamentiEml.ts
│                                #   (+ versamentiDocumenti.test.ts): segnaposto, CSV/PDF allegati, EML per Outlook
│                                # versamentiRubrica.ts (+ test): import della rubrica enti (es. dal Java), anteprima
│                                # versamentiConsultazione.ts (+ test): ricerca, persone, selezione, somme, export
│                                # zipStore.ts (+ test): ZIP senza compressione per «un file per ente»
├── server/                      # API REST Fastify
│   ├── sql/
│   │   ├── proprieta_postgres.sql  # Proprieta' oggetti al superutente (serve dopo un restore da pannello)
│   │   ├── permessi.sql            # Privilegi + autoverifica: rilanciato da pgs-migra.sh dopo ogni migrazione
│   │   └── setup.sql            # ★ Setup DB CONSOLIDATO: unico file per installazione da zero
│   │                            #   (ruolo + database + tutte le tabelle + indici + grants + proprieta + seed)
│   └── src/
│       ├── idFissi.test.ts      # gli id si validano con z.guid(), mai .uuid(): gli id fissi di
│       │                        #   setup.sql (template certificato …0c0001/…0c0002) non sono RFC
│       ├── config/              # env.ts — variabili ambiente validate Zod (fail-fast)
│       ├── auth/                # TOTP (RFC 6238) + JWT ES256 + refresh rotante Argon2id
│       ├── db/
│       │   ├── schema.ts        # ★ Schema Drizzle — fonte di verità del DB
│       │   ├── migrations/      # 0001…0032 — applicate da ./pgs-migra.sh, registrate in schema_migrations
│       │   │                    #   (già incluse in setup.sql: NON eseguire su install nuova)
│       │   └── repositories/    # Repository pattern (PgBozze, PgUsers, PgCertificati, …)
│       ├── lib/                 # clientIp.ts (IP reale dietro Cloudflare) ·
│       │                        # ambiente.ts (ambiente dal primo CLIENT_ORIGIN, segno nelle email, con test) ·
│       │                        # turnstile.ts (verifica Turnstile con motivo del rifiuto, con test) ·
│       │                        # refreshRiuso.ts (riuso di un refresh token gia' ruotato: tolleranza
│       │                        #   multi-scheda o revoca di tutte le sessioni, con test) ·
│       │                        # erroreDb.ts (errori del database senza i valori della query, per
│       │                        #   log e import_log: drizzle >= 0.44 li mette nel messaggio, con test) ·
│       │                        # rateLimit.ts (chiave del limite globale per utente o per IP, una
│       │                        #   riga d'audit per chiave e finestra, con test) ·
│       │                        # areaConto.ts (regola IT/SEPA/EXTRA_UE — elenco EPC v8.0, con test;
│       │                        #   unica fonte dell'area del conto, anche per GET /area-conto) ·
│       │                        # versamenti.ts (email degli enti, schema dei modelli mail, con test) ·
│       │                        # cral.ts (config degli eventi, scelte, sconti, tessera, abbinamento
│       │                        #   del libro soci all'anagrafica, con test)
│       │                        # trasferimento.ts (file cifrato .pgsx, frase, manifesto, impronta dello
│       │                        #   schema, con test)
│       ├── middleware/          # authenticate.ts (JWT preHandler)
│       ├── routes/              # /api/v1: auth, bozze, anagrafiche, voci, capitoli,
│       │                        # settings, users, certificati, emolumenti, emolumenti/tipi-conto (tipiConto.ts),
│       │                        # pdf-region, cineca, area-conto (areaConto.ts), versamenti (versamenti.ts),
│       │                        # cral (cral.ts, solo admin), trasferimento (trasferimento.ts, solo admin:
│       │                        #   esporta e importa in file cifrato .pgsx)
│       ├── schemas/             # Zod validazione (BozzaDatiSchema, …)
│       └── services/            # cryptoService, importService, mailerService, cinecaService
│           ├── emolumenti/      #   risoluzione nominativi → matricole, testate CSA → conto
│           │                    #   per matricola, tipi conto → TXT (logica pura + test)
│           ├── rubrica/         #   rubrica d'Ateneo (servizio riusabile): ricerca per cognome, dettaglio per idAb,
│           │                    #   abbinamento (idAb / CF / nome, il CF non esce mai dal server), certificato
│           │                    #   intermedio GEANT TLS ECC 1 e controllo delle scadenze (+ test)
│           ├── cral/            #   fogli.ts: lettura xlsx/xls/csv del libro soci e dei file degli eventi
│           ├── cedolino/        #   parser PDF cedolino + calculator
│           ├── certificato/     #   stampa unione DOCX (+ assets)
│           └── pdfRegion/       #   estrazione via template regioni
├── shared/                      # Tipi condivisi client ↔ server
├── ecosystem.config.cjs         # Process manager (produzione)
├── .env.example                 # Variabili d'ambiente, documentate una per una
├── .githooks/pre-commit         # Guardrail PII e segreti (CF, matricole, idAb, chiavi)
├── pgs-diagnosi-trasferimento.sh # Diagnosi di sola lettura e soli conteggi (pesi, cifratura, orfani, limiti del proxy): `bash pgs-diagnosi-trasferimento.sh` da root
├── pgs-diagnosi-ordini.sh       # Diagnosi di sola lettura degli eventi CRAL a ordine (prodotti, quantita', pagati/consegnati), senza persone: `bash pgs-diagnosi-ordini.sh [TITOLO]` da root
├── pgs-verifica-client.sh       # Verifica di sola lettura del client pubblicato (cache di index.html, file JS/CSS a richiesta): `bash pgs-verifica-client.sh https://indirizzo`
└── LICENSE
```

> Le guide di installazione, gli script di aggiornamento e i file di
> configurazione dei singoli ambienti non fanno parte del repository: sono il
> runbook di una specifica installazione e restano nella documentazione
> operativa interna.


---

## Funzionalità principali

- **Dashboard** — lista bozze paginate (6 per pagina), bozze attive e archiviate separate, multi-utente con badge creatore
- **Editor** — gruppi di liquidazione, nominativi HR, importi, ruoli storici
  - **Badge importo** — scomposizione dell'importo lordo in voci singole (floating panel), memorizzazione persistente in `importoBudget[]`
  - **Navigazione Excel** — `Enter` su importo passa al nominativo successivo, frecce su/giù disabilitate sul campo numerico
  - **Provvedimento del gruppo** (dalla 26.12.12) — nel file HR passa **solo l'ID provvedimento** a 9 cifre (`000025994;;;`), mai tipo, numero o data, da qualunque pulsante: *CSV HR* (in alto e nella barra in fondo), download del singolo gruppo, Viewer. L'ID è **obbligatorio quando il gruppo indica numero o data**: va creato in CSA. Se manca, il file non si crea e si apre la finestra *File HR non creato* con l'elenco preciso dei gruppi (nome, voce, competenza, nominativi, numero e data) e **Inserisci ID**, che apre la form del gruppo sulla scheda *Provvedimento* con il cursore sull'ID; completati i gruppi, *Crea file HR*. Nel Viewer (archiviate) la finestra spiega di ripristinare la liquidazione. Senza provvedimento le colonne restano vuote; il solo tipo (029 precompilato) non conta e non esce. Il gruppo si salva anche senza ID e conserva sempre tipo/numero/data per la comunicazione PDF; sulla card compare il badge *ID provv. mancante*. Regola in `utils/provvedimento.ts`: `provvedimentoPerFileHr()` e `gruppiSenzaIdProvvedimento()`; `buildCsvRows` rifiuta un gruppo da bloccare (`IdProvvedimentoMancanteError`) come seconda barriera.
  - **Incolla lista** — parsing intelligente di righe incollate: rileva automaticamente importo in formato italiano (`1.200,00`) o inglese (`1,200.00`), ricerca fuzzy con normalizzazione accenti e fallback per token parziali
- **Viewer** — visualizzazione read-only delle liquidazioni archiviate con export CSV/TXT attivi
- **Ricerca** — ricerca fulltext cross-bozza (per nome o testo libero), report aggregati per matricola / voce / periodo con export CSV; caricamento dati in singola query (no N+1)
- **Import XML** — anagrafiche e voci da file DATAPACKET HR (max 5 MB, max 5.000 righe)
- **Import XLSX** — anagrafiche SGE (max 10 MB, max 10.000 righe, import differenziale con hash SHA-256); include `NAZ_IBAN`, la nazione del conto, che entra nell'hash: senza, un cambio di conto non verrebbe mai aggiornato. L'area del conto (IT / SEPA / EXTRA_UE / NON_NOTO) non si importa: si calcola dalla nazione
- **Export CSV** — tracciato HR ufficiale (header camelCase, `codiceStatoVoce=E`), calcolo scorporo automatico, CSV injection prevention
- **Separatore decimale dei file HR** — interruttore *Virgola come separatore decimale* in *Impostazioni → Generali → Parametri CSV default* (chiave `csvDecimaleVirgola` in `app_settings`; attivo di default = `1234,56`, disattivo = `1234.56`). Vale per `aliquota`, `parti` e `importo` in **tutti** gli export CSV HR (CSV HR della liquidazione, download del singolo gruppo, Viewer, area Emolumenti), che passano tutti da `serializeCsv(rows, separatoreDecimale(settings))`. Agisce **solo sull'esportazione**: in memoria e nel database i valori restano numeri, nessun dato salvato cambia. Lo modifica solo un amministratore; ogni cambio registra nell'audit `CSV_SEPARATORE_DECIMALE` con il prima e il dopo. Restano col punto gli export di *Ricerca* (report, non tracciato HR).
- **Export TXT Ruoli** — file per ruolo con deduplicazione matricole
- **Comunicazioni** — generazione email con allegato PDF nominale
- **Gestione utenti** — admin panel, TOTP onboarding, ruoli admin/base, lockout anti-brute-force
- **Certificati giuridico-stipendiali** — **doppia sorgente**: (a) upload cedolino Cineca (PDF) → parsing dinamico per-sezione; (b) **Recupera cedolino da API** (anno/mese/matricola) → costruzione dagli aggregati del liquidato CINECA. In entrambi i casi ricalcolo per categoria (verificato al centesimo) → generazione DOCX con stampa unione (segnaposto `{{path}}`, tag genere `[[m|f]]`), protocollo progressivo atomico per anno, template editabili (CRUD)
- **Verifica liquidato** *(admin)* — confronto del liquidato CINECA (`/liquidazioni/liquidato/dettaglio`) con gli invii PGS ricostruiti (join per `matricola|voce|capitolo|dataCompVoce|riferimento`), classificazione NUOVO / CONGUAGLIO / STORNO / RETTIFICA; ogni lettura è auditata
- **Dottorandi e borse (area Emolumenti)** *(admin)* — elenco lavorazioni con bozze/archiviate, caricamento nominativi per incollato o ricerca in anagrafica, lettura di cio' che e' **gia' in CSA** (i mesi presenti non sono selezionabili: la competenza doppia non nasce), abbinamenti d'ufficio tipo→voce→capitolo (DR `09834`/`000601`, BS `09947`/`000706`, BE `09766`/`000602`), export CSV per HR Suite e **TXT matricole divise per area del conto**
- **Versamenti enti** (dalla 26.10.26) — porting strutturato del Java *GestioneSaldiEnti*: si carica la stampa versamenti di CSA (`STAMPA_VERSAMENTI_*.CSV`, anche con **piu' mesi**), e per ogni ente si scarica l'**EML da aprire in Outlook** (bozza `X-Unsent`) con CSV e PDF di dettaglio, ora con la **data di nascita**. Il file si elabora **solo nel browser**: PGS salva soltanto la rubrica degli enti (email anche multiple, abilitato, modello) e i **modelli mail** con i loro allegati personalizzabili. Vedi *Sezione Versamenti enti*
- **Modulo CRAL** (dalla 26.10.28) *(admin)* — soci dipendenti, soci esterni, esterni e familiari; import annuale del **libro soci** abbinato all'anagrafica PGS per nominativo (mai il codice fiscale); eventi con scelta, consegna, **ordini a pagamento**, **campi estivi a settimane** e **biglietti a magazzino**; sconti per tipologia e personali; **quote associative** per anno solare; report CSV/PDF. Dalla 26.10.29: stato **Eliminato** (esente dalla quota, reversibile), passaggio da **socio dipendente a socio esterno**, **aggiornamento massivo** da Excel (T6) e modifiche in blocco, **archivio fra ambienti** (produzione ↔ pre-produzione) con lotto di variazioni da validare; dalla 26.10.29.1 **quote versate in massa** (T7) con l'importo di ogni rata; dalla 26.11.11 **telefono** (formato API WhatsApp) con **consenso GDPR** e stato WhatsApp, **esigenze alimentari**, importazioni che agganciano anche col **solo numero di telefono**, **esportazione a scelta** (lista WhatsApp, modelli salvati). Vedi *Sezione Modulo CRAL*
- **PDF Region Editor** *(in rollout, kill-switch off)* — strumento admin: disegno regioni di riconoscimento layout direttamente sul cedolino renderizzato (canvas), template versionati e immutabili riusabili per l'estrazione automatica delle voci

---

## Sezione Certificati

Genera certificati a partire dai cedolini Cineca, replicando le regole di calcolo dell'ufficio.

- **Parsing dinamico** (`server/src/services/cedolino/parser.ts`) — estrae testo dal PDF con `pdfjs-dist` (build legacy Node) ricostruendo le righe per coordinate, poi classifica ogni voce per sezione (`Retribuzioni`, `Accessorie`, `Contributi`, `Ritenute fiscali in/da`, `Ritenute sindacali`, `Altre Ritenute`). Nessun elenco fisso di voci: le voci non previste entrano automaticamente nella categoria corretta.
- **Ricalcolo** (`calculator.ts`) — aritmetica `decimal.js` (ROUND_HALF_UP, 2 decimali): ritenute fiscali/previdenziali, netto di legge, extra-erariali, netto a pagare, quinto/settimo. Banco di prova al centesimo nel test.
- **Privacy** — il parser NON estrae IBAN/banca né i codici fiscali del nucleo familiare (non necessari al certificato).
- **Stampa unione + DOCX** (`server/src/services/certificato/`) — template-come-dato (`templati_certificato`), segnaposto e tag genere dedotto dal CF (override manuale da UI), generazione `docx` server-side.
- **Protocollo atomico** — `AAAA/NNN` assegnato in transazione via `certificato_progressivi` (UPSERT `ultimo+1`), nessuna collisione in concorrenza.
- **Audit** — `CERTIFICATO_CREATO/SCARICATO`, `TEMPLATE_*` nell'audit log append-only.

- **Sorgente API (liquidato)** (`liquidatoAggregatiToCedolino.ts` + `certificatoDaAggregati.ts`) — in alternativa al PDF, il cedolino è ricostruito dagli **aggregati** del liquidato CINECA (`01096` lordo, `00990` previdenziali, `00991` fiscali, `00994` extraerariali), **indipendenti dal ruolo**, con inglobamento addizionali (`00816/01797/02787`) nelle fiscali e Abb.TFR (`01323`, 2,5% sull'80% dell'imponibile) nelle previdenziali. Selezione del mese corrente = capitolo `000100` **e** `flagc=0`. Auto-controllo di **quadratura** col netto in busta (voce `03003`) esposto in UI. La matematica del certificato resta `computeCertificato()` (identica al percorso PDF).

**API** (tutte sotto `/api/v1`, JWT): `POST /certificati/parse` (PDF base64, validazione magic bytes `%PDF`, mai su disco), `POST /certificati/da-liquidato` (anno/mese/matricola → CedolinoParsed dagli aggregati, **admin + audit**), `POST /certificati` (crea + DOCX), `GET /certificati`, `GET /certificati/:id/docx`, CRUD `/templati-certificato` (scrittura admin).

**Schema DB**: tabelle e seed template inclusi in `server/sql/setup.sql` (consolidato). La migrazione storica `0005_certificati.sql` resta solo come riferimento del DB di produzione esistente.

**Test parser**: il test end-to-end è gated da env (il cedolino contiene PII e non è committato):
```bash
CEDOLINO_SAMPLE="/percorso/Cedolino_....pdf" npm run test --workspace=server
```

**Test del client** (logica pura, senza browser — `utils/provvedimentiRiga.ts`, `utils/meseNome.ts`, `utils/provvedimento.ts`). Si lanciano su Linux o su Windows, non dalla cartella condivisa con la VM: `node_modules` installato da Windows contiene l'esbuild per Windows.
```bash
npm run test --workspace=client
```

---

## Sezione Verifica liquidato

*(admin)* Riconcilia ciò che l'ateneo ha **inviato** (PGS) con ciò che CINECA ha **liquidato**.

- **Proxy server-side** (`server/src/routes/verificaLiquidato.ts`) verso `GET /v1/liquidazioni/liquidato/dettaglio` — nessuna credenziale CINECA lato client; **solo admin**; ogni lettura logga `CINECA_LIQUIDATO_LOOKUP` nell'audit.
- **Ricostruzione invii** (`services/verificaLiquidato/riconciliazione.ts`) — il liquidato è denormalizzato (voci input + righe derivate contributi/ritenute): si filtra alle voci input, si nettano conguagli tariffa (`flagc 5/6`) e storni, e si ricostruiscono gli invii PGS. Chiave di join: `matricola | voce | capitolo | dataCompVoce | riferimento-normalizzato` (la competenza è `dataCompVoce`, **non** anno/mese di erogazione; `idContrattoCsa` è sempre 0 → inutilizzabile).
- **Encoding-safe** — i `riferimento` arrivano in mojibake: `normRiferimento` applica NFD + rimozione diacritici/non-ASCII prima del confronto.
- **Classi**: NUOVO, CONGUAGLIO_TARIFFA, STORNO, RETTIFICA_ANNULLO, RETTIFICA.

**API** (`/api/v1/verifica-liquidato`, JWT + admin): `GET /dettaglio?anno&mese&matricola` (dettaglio + ricostruzione), `POST /riconcilia` (`{…, righePGS[]}` → abbinamenti value-aware, soli-PGS, soli-CINECA, ambigui).

---

## Sezione Dottorandi e borse (area Emolumenti)

*(admin)* Area separata dalle Liquidazioni: `bozze`, `EditorPage` e i gruppi di liquidazione **non vengono toccati**. Da `utils/biz.ts` si importano `serializeCsv` / `downloadCsv` / `lastDayOfMonth` in **sola lettura**: il tracciato HR resta uno solo.

**Il flusso.** Si incollano i nominativi (o si cercano uno per uno in anagrafica), si legge da CSA che cosa c'e' **gia'** per quella voce, si scelgono i mesi da aggiungere — quelli gia' presenti non sono selezionabili — e si esporta.

- **Caricamento** — scheda *Incolla lista* (`Cognome Nome`, numero provvedimento e, facoltativa, data in `GG/MM/AAAA`; separatori: tabulazione, `;` o spazi) oppure *Manuale*, con ricerca per nominativo o matricola. Il codice fiscale non passa di qui: la rotta `/anagrafiche` non lo espone (SEC-C2). Le righe si aggiungono a piu' riprese; **una persona resta una riga sola**: lo stesso nominativo con un **altro numero** diventa un provvedimento in piu' di quella riga, con lo stesso numero non si duplica.
- **Piu' provvedimenti per persona** (dalla 26.10.10, `utils/provvedimentiRiga.ts`, logica pura con test) — una persona puo' avere un provvedimento per agosto e un altro per settembre e ottobre, ognuno con numero e data suoi. Ogni mese scelto appartiene a **un solo** provvedimento (due sullo stesso mese sarebbero la competenza doppia). Con piu' provvedimenti ognuno ha una lettera e un colore: i mesi cliccati vanno al provvedimento attivo, la lettera sotto un mese lo passa al successivo, *+ provvedimento* ne aggiunge uno, *−* toglie quello che non ha mesi. Nel CSV ogni mese esce con gli estremi del suo provvedimento. *a tutte* della data predefinita compila solo le date vuote.
- **Risoluzione nominativi** (`services/emolumenti/nominativi.ts`, logica pura con test) — tre grafie per gli apostrofi (`D'Angelo` / `D Angelo` / `DAngelo`), ordine invertito, tier esatto che batte il parziale. **Mai una scelta a indovinare**: con piu' candidati la riga resta ambigua e decide l'operatore, che puo' anche cercare in anagrafica direttamente dalla riga.
- **Abbinamenti d'ufficio** — scegliendo il tipo (o la voce) si compilano voce e capitolo: DR `09834`/`000601` (maggiorazioni, a **parti** = 30), BS `09947`/`000706` (borse non esenti, IRAP, a **importo**), BE `09766`/`000602` (borse esenti, a **importo**). Restano modificabili a mano; se divergono compare un avviso che dice cosa, senza bloccare.
- **Controlli bloccanti prima dell'export** — mesi non selezionati, tipo/voce mancanti, numero o data mancanti su un provvedimento che concede mesi, **provvedimento senza mesi** accanto ad altri, mese senza provvedimento, stesso numero due volte sulla stessa persona, **stesso numero di provvedimento su matricole diverse** (sbloccabile solo con una **conferma esplicita** che e' lo stesso atto, vedi sotto), stessa matricola su piu' righe, importo assente o non valido sulle voci a importo, righe con mesi ma CSA mai letto.
- **Stesso provvedimento su piu' persone** (dalla 26.10.10.1) — di norma e' un refuso, quindi blocca. Se l'atto copre davvero piu' dottorandi, in *Esportazione* si preme **«Confermo: e' lo stesso atto»**: la conferma vale per **quel numero, quelle matricole e quella data**, si salva nella lavorazione (`provvCondivisi`) e resta visibile con data e ora, annullabile. Se cambia l'insieme delle matricole o la data decade da sola e va ridata. Stesso numero con **date diverse** non e' confermabile.
- **Date dei provvedimenti da verificare** (dalla 26.10.10.1) — una data **futura**, o lontana **piu' di 60 giorni** dalla mediana delle date della lavorazione (con almeno tre date), blocca l'export. Il caso tipico e' giorno e mese invertiti nel copia-incolla da Excel (`10/05` letto come 10 maggio in mezzo a provvedimenti di ottobre): se lo scambio torna plausibile compare **«Correggi in 05/10/2026»**. Altrimenti **«La data e' giusta»**: la conferma vale per quella data di quell'atto (`dateConfermate`), resta visibile e decade se la data cambia.
- **Export CSV per HR Suite** — stesso tracciato a 24 colonne delle liquidazioni; `dataProvvedimento` in ISO, `dataCompetenzaVoce` in `GG/MM/AAAA`; la colonna inattiva (parti o importo) va a **0**, non vuota.
- **Export TXT matricole per area del conto** — un file per `ITALIA` / `SEPA` / `EXTRA_UE`, oppure Italia + estero, oppure uno solo. Ci finisce **solo chi ha mesi selezionati**; chi non ha una coordinata CSA nota resta fuori, e' segnalato con un pallino rosso sulla riga ed elencato per nome sotto il pulsante — e da li' si puo' assegnargli l'area a mano (vedi *Dettagli anagrafici per riga*).
- **Dettagli anagrafici per riga** — il pulsante con ruolo e area del conto, in testa a ogni persona, apre l'elenco **di tutti i rapporti** che PGS conosce per quella matricola (`GET /emolumenti/storico-ruoli/:matricola`, letto solo quando si apre il pannello). Serve perche' l'elenco ne mostra **uno solo**, quello con la decorrenza piu' alta: per i docenti basta, per dottorandi e borsisti no — sono contratti brevi in catena, e la stessa persona puo' essere stata `DR` fino all'anno scorso ed essere `BS` adesso. Da li' si sceglie il ruolo giusto per il mese liquidato, e si assegna a mano l'area del conto a chi in anagrafica non ce l'ha. Le due scelte restano **nella lavorazione** (`ruoloScelto`, `areaContoScelta`), sono marcate *a mano* in interfaccia e **non tornano in anagrafica**: quella si corregge solo re-importando da SGE. Il ruolo scelto e' quello che finisce nel CSV.
- **Liquidazione di** (dalla 26.10.10.2) — il mese in cui si paga si sceglie con i chip (`‹ anno ›` + `gen … dic`, il mese di oggi bordato, ricliccando si toglie) e compare come etichetta accanto a *Bozza* nell'intestazione e nell'elenco delle lavorazioni (ambra se manca o se il nome dice un altro mese; l'elenco legge dal payload il solo `meseLiquidazione`). Se il nome contiene un mese diverso compare una riga ambra e *Genera nome* si colora: il pulsante cambia **solo mese e anno** nel nome (`utils/meseNome.ts`), il resto resta com'e'. Nessun blocco.
- **Lavorazioni salvate** (`emolumenti_lavorazioni`) — nome, stato bozza/archiviata, data di liquidazione e ID liquidazione CSA all'archiviazione (**stesso modale delle liquidazioni**). Il payload JSONB conserva l'input **e lo snapshot di cio' che CSA mostrava**: riaprendo si rivede lo stesso quadro senza rileggere, e premendo di nuovo *Leggi da CSA* si vede cosa e' cambiato. Ciclo di vita (apri, duplica, archivia, riapri, elimina) governato **solo dall'elenco**; l'eliminazione e' ammessa sulle sole bozze, e il vincolo sta nel repository, non nell'interfaccia.

**Sicurezza**: tutte le rotte `/api/v1/emolumenti` sono admin + audit **awaited**, letture comprese — il payload contiene nominativi, matricole e importi.

**Area del conto: in anagrafica c'e' solo la nazione.** L'estrazione SGE porta `NAZ_IBAN` (due lettere, mai un IBAN), l'import la salva in `anagrafiche.naz_iban`, e l'area — `IT` / `SEPA` / `EXTRA_UE`, oppure `NON_NOTO` se la nazione manca o non si riconosce — si **calcola** ogni volta con `server/src/lib/areaConto.ts`. La stessa funzione risponde a `GET /api/v1/area-conto?naz=IT,LT,BE` (utente autenticato; restituisce anche la versione dell'elenco EPC). La colonna `area_conto` non esiste piu' (migrazione `0018`). Le **Liquidazioni** non usano l'area del conto: queste modifiche non le toccano.

**Import dell'anagrafica e nazione.** La colonna `NAZ_IBAN` e' facoltativa, e i tre casi sono distinti di proposito:

| Nel file | Cosa succede a `naz_iban` |
|---|---|
| colonna assente (file SGE vecchio) | non si tocca |
| colonna presente, cella vuota | diventa `NULL` → area `NON_NOTO` |
| due lettere (`IT`, ` lt `) | si scrive, maiuscola |
| valore non valido (`ITA`) | non si tocca; errore di riga nel referto |

Un file con `AREA_CONTO` e senza `NAZ_IBAN` (la vecchia estrazione) si importa, ma quella colonna si ignora e il referto lo dice. Le altre colonne dell'estrazione (`COORD_ATTIVE`, `COORD_NON_CSA`, …) si ignorano.

**La nazione e' della persona, non del rapporto.** Dopo l'upsert, la nazione del file si scrive su **tutte** le righe della matricola, anche quelle che il file non porta (ruoli fuori lista, BE usciti dalla finestra dei 3 anni, avanzi di import vecchi): altrimenti la riga piu' recente di una persona poteva risultare `NON_NOTO`. Questo allineamento **non tocca `updated_at`**, cosi' "non scritta dall'import di oggi" continua a identificare le righe che il file non contiene. Se il file porta due nazioni diverse per la stessa matricola, non si estende nulla e il referto lo segnala.

**La chiave di `anagrafiche` e' `(matricola, decor_inq, ruolo)`** (migrazione `0017`). Due rapporti veri che iniziano lo stesso giorno con ruoli diversi (ND e NM, DR e BE) ora convivono: dove si sovrappongono, *Aggiorna Ruolo* e il pannello Emolumenti li mostrano entrambi e sceglie l'operatore. Prima ne entrava uno a caso. Resta "chiave duplicata" solo lo stesso ruolo nello stesso giorno.

**Bonifica dopo l'import: cosa NON togliere.** L'import non cancella. Fra le righe non scritte dall'import:
- i **ruoli fuori lista** restano (sono l'unica traccia di quelle persone);
- i **BE finiti prima di oggi − 36 mesi** restano: l'estrazione li esclude per la finestra mobile, non perche' siano sbagliati;
- una riga si toglie solo se l'estrazione **dovrebbe** contenerla e non la contiene, e dopo aver controllato che non sia l'unica a rispondere per qualche data.

**Il primo import dopo il rilascio riscrive tutte le righe del file, una volta.** L'impronta di ogni riga contiene ora la nazione con un'etichetta (`naz:IT`): senza, per i conti italiani sarebbe rimasta identica a quella vecchia (che finiva con l'area `IT`), l'import avrebbe saltato quelle righe e `naz_iban` non sarebbe mai stata scritta. Il referto del primo import mostra quindi quasi tutto come *aggiornato*: e' atteso. Dal secondo torna differenziale.

**Mese della liquidazione** (sotto il nome della lavorazione: *Liquidazione di* mese e anno). E' il mese in cui si paga, non una data di competenza: propone anno e mese a *Verifica conti da CSA* e al nome generato; si salva con la lavorazione e non si copia duplicandola. La data esatta di liquidazione si scrive all'archiviazione. Le **date di competenza** restano una per ogni mese aggiunto, perche' sono quelle che vanno nel CSV (`dataCompetenzaVoce`) e a cui si legge il ruolo.

**Paesi e area del conto** (tabella `paesi_conto`, migrazione `0019`; scheda *Impostazioni → Paesi e area del conto*). L'elenco dei paesi SEPA / EXTRA_UE non sta piu' solo nel codice: lo tiene PGS, una riga per paese e per periodo. Un paese ha **una sola riga in vigore** (indice unico parziale), quindi non puo' essere insieme SEPA ed EXTRA_UE; un cambio **chiude** la riga in vigore al giorno prima e ne apre una nuova, e la storia resta. Si parte dai 42 prefissi EPC409-09 v8.0; un paese che l'elenco non conosce vale EXTRA_UE, come prima; IT fa gruppo a se' e non si modifica. Tutti vedono l'elenco, solo un amministratore lo cambia (`POST /api/v1/area-conto/paesi`, motivo obbligatorio, audit `PAESI_CONTO_CAMBIO`). `GET /api/v1/area-conto?naz=…&data=AAAA-MM-GG` risponde con l'elenco in vigore quel giorno. L'elenco si carica in memoria all'avvio e si ricarica a ogni cambio; se la tabella non e' leggibile vale quello scritto in `lib/areaConto.ts`, e lo dice il log. **Aggiornamento automatico: non ancora.** Misurato il 2026-09-24: la pagina dell'EPC e' dietro Cloudflare (403 agli script), il PDF si scarica solo conoscendone l'indirizzo, e l'elenco "SEPA" delle Pubblicazioni UE (SPARQL) non ha AL MD ME MK RS. La card porta il link alla fonte primaria, da consultare a mano.

**Verifica conti da CSA** (pulsante nella lavorazione, accanto a *Aggiorna ruoli e conti*). La nazione dell'anagrafica e' una stima; il conto su cui CSA ha **pagato** e' un fatto. Il pulsante chiede anno e mese della liquidazione (proposti dalla data di liquidazione, se la lavorazione ce l'ha), i ruoli (quelli presenti nelle righe, comparto 1) e, facoltativo, il progressivo di una liquidazione precisa; legge `GET /v1/liquidazioni/liquidato/testate` (`POST /api/v1/emolumenti/conti-da-csa`, admin + audit) e confronta riga per riga. Regole: le testate con progressivo `000` (non liquidate) non classificano; chi ha solo quelle, chi ha una testata liquidata senza nazione, nazioni diverse o un progressivo malformato e' **da chiarire**, con il motivo. **Ogni differenza con la riga si conferma una per una**; dove CSA coincide la riga e' marcata *CSA ✓ MM/AAAA*. Il risultato si salva sulla riga (`contoCsa`) e resta anche quando la liquidazione in CSA viene cancellata — e' il flusso della liquidazione "a mazza secca" fatta apposta per sapere su quale conto CSA paga ciascuno. Della risposta CSA restano tre campi per testata (matricola, progressivo, nazione): IBAN, intestazioni e ABI/CAB si scartano in `normalizzaTestate` e non escono dal server.

**Nelle lavorazioni l'area si fotografa.** Ogni riga salva area **e nazione** quando nasce, e non si ricalcola da sola. *Aggiorna ruoli e conti* aggiorna l'area in automatico solo se non si perde nulla: se una riga passerebbe da un'area nota a `NON_NOTO`, lo chiede.

**Procedura di rilascio** (dopo il deploy, subito): importare in *Anagrafiche* un file prodotto con `RU_TAB` **nella versione con `NAZ_IBAN`**. Fino a quell'import tutte le nazioni sono vuote e ogni anagrafica risulta `NON_NOTO`; le lavorazioni gia' salvate non cambiano. Verifica, sul server:

```bash
psql -d <database> -X -c "SELECT (naz_iban IS NOT NULL) AS con_nazione, count(*) FROM anagrafiche GROUP BY 1;"
```

**Schema DB**: `emolumenti_lavorazioni` e `anagrafiche.naz_iban` sono in `server/sql/setup.sql` (consolidato); `anagrafiche.area_conto` non c'e' piu'. La chiave `(matricola, decor_inq, ruolo)` e' gia' nella `CREATE TABLE`. `paesi_conto` (0019) e' nella stessa `setup.sql`, con l'elenco iniziale. `emolumenti_tipiconto_*` (0020) pure. Le migrazioni `0011`…`0020` restano come riferimento del DB di produzione esistente.

---

## Sezione Tipi conto (area Emolumenti)

*(admin)* Seconda scheda dell'area Emolumenti (*Dottorandi e borse* | *Emolumenti · Tipi conto*); la prima resta montata quando si passa all'altra, cosi' una lavorazione a meta' non si perde. Rotte: `/api/v1/emolumenti/tipi-conto` (`routes/tipiConto.ts`), admin + audit **awaited**; tabelle `emolumenti_tipiconto_elab` e `emolumenti_tipiconto_righe` (migrazione `0020`).

**Il flusso.** In CSA si fa la liquidazione "a mazza secca" del mese; qui *Nuova elaborazione* chiede mese, anno e (facoltativo) il progressivo, e legge le testate del liquidato **DR, comparto 1** (fissi). Ogni matricola finisce in **ITA**, **SEPA**, **EXTRA UE** o **DA CHIARIRE** con le stesse regole di *Verifica conti da CSA* (`contiDaTestate` + `lib/areaConto.ts`, elenco dei paesi in vigore; l'elaborazione registra quale elenco ha usato). Si salva in **anteprima**; dopo *Conferma* si scaricano i TXT. In CSA la liquidazione si puo' poi cancellare: l'elaborazione resta.

- **Una sola confermata per mese** (e ruolo/comparto): la seconda conferma risponde 409 (indice unico parziale). Per rifarla si elimina la vecchia (eliminazione logica, `archiviata_il`).
- **TXT**: un file per tipo non vuoto, `DR_MM_AA_ITA.txt` / `_SEPA` / `_EXTRA_UE`; una matricola per riga, in ordine crescente, CRLF, UTF-8 senza BOM, nient'altro. Si rigenerano ogni volta dalle righe salvate, solo da un'elaborazione confermata. Le DA CHIARIRE non finiscono in nessun file.
- **Riclassifica da CSA** rilegge lo stesso mese e sostituisce le righe (l'elaborazione torna in anteprima). Se CSA non restituisce piu' nulla, le righe salvate non si toccano.
- **DA CHIARIRE**: accanto alla riga si vede, **solo come suggerimento**, la nazione dell'anagrafica PGS in vigore l'ultimo giorno del mese. La nazione si inserisce a mano con una nota obbligatoria: la riga prende il badge *manuale*, il tipo si calcola con la regola, e l'elaborazione torna in anteprima. Una nazione manuale sopravvive alla riclassifica finche' CSA continua a non darla. Le righe classificate da CSA non si correggono a mano.
- **Privacy**: delle testate restano matricola, progressivi e due lettere di nazione; nessun IBAN arriva al database o al client.

## Sezione Versamenti enti

Menu *Modulo Versamenti → Versamenti enti*, **per tutti gli utenti**. Porting strutturato del programma Java desktop *GestioneSaldiEnti* (stesso EML, migliorato). Rotte `/api/v1/versamenti` (`routes/versamenti.ts`, audit **awaited**); tabelle `versamenti_enti` e `versamenti_modelli` (migrazione `0021`).

**Privacy, prima di tutto.** La stampa versamenti si legge e si elabora **nel browser**: nominativi, matricole, codici fiscali, date di nascita e importi **non arrivano al server e non si salvano**. Al server vanno solo codice e descrizione degli enti (per la rubrica) e, quando si generano gli EML, i **conteggi** per l'audit (enti, EML, righe, mesi). Il mittente facoltativo resta nel browser della postazione (`localStorage`), non in PGS.

### Guida

0. **Estrarre la stampa da CSA**: nella pagina, riquadro *«Come estrarre la stampa da CSA»* (`components/versamenti/GuidaStampaCsa.tsx`): uno **schema** della finestra *Stampa versamenti* con le opzioni da usare evidenziate — stampa *di controllo*, Anno e mesi *da / a*, **Dettaglio nominativo**, **Dettaglio codice fiscale**, **Dettaglio aliquota/parti/imp.**, *Suddivisione per mese* facoltativa, *Ruoli* e *Accrediti/liquidazioni*, ordinamento *Ente/voce*, nome del file proposto lasciato com'e'. E' ricostruito in HTML: le schermate di CSA non vanno nel repository.
1. **Carica il file** (trascinandolo o con un clic). Colonne obbligatorie: `ENTE`, `ENTE_DESCR`, `VOCE`, `MATRICOLA`, `NOME`, `IMP_TOT`. Facoltative: `DATA_NASC` e `COD_FISC`. Separatore `;`, `,` o TAB, codifica UTF-8 o Windows-1252, campi tra virgolette: tutto riconosciuto da solo. Il riquadro delle colonne le colora: verdi le obbligatorie, viola quelle della data di nascita, azzurra quella del mese, grigie le ignorate.
2. **Il mese.** Dipende da come e' stata fatta la *Stampa versamenti* in CSA:
   - **con «Suddivisione per mese»** il file ha la colonna `MESE` con il **solo numero** del mese (`01`…`12`): l'**anno** si legge dal nome del file (`STAMPA_VERSAMENTI_20260706_GEN_DIC_2025` → 2025) e compare il campo *Anno* per correggerlo. I chip dei mesi filtrano totali, allegati ed EML; si puo' fare un EML per mese;
   - **senza «Suddivisione per mese»** la colonna non c'e': appena caricato il file si apre la finestra **«Il file non indica il mese dei versamenti»** (dalla 26.10.26.5). Si sceglie **un mese** (tutte le righe sono di quel mese; la mail dice «nel mese di …») o **un periodo** *da … a …* (ogni importo e' la somma dei mesi; la mail dice «nei mesi da … a …»). I campi arrivano compilati dal nome del file (`GEN_DIC_2025` → gennaio–dicembre 2025; `NOV_2025` → novembre) o, con la sola data di stampa, con il mese precedente segnato come **stima da controllare**; senza nulla da proporre restano vuoti e *Conferma* non si attiva. Finche' non si conferma il file **non e' caricato** e al server non va niente; *Annulla* (o Esc) lo scarta. Dopo, il riquadro del file mostra il mese o il periodo con **Cambia**, che riapre la stessa finestra; la stessa finestra si apre scegliendo «nessuna» come colonna del mese.
   Riconosciute anche `ANNO`+`MESE` e colonne come `ANNO_MESE`, `COMPETENZA`, `PERIODO`, `MESE_RIF` (formati `202503`, `2025-03`, `03/2025`, `15/03/2025`, `MAR 2025`); la colonna del mese si puo' sempre scegliere a mano.
   Le altre colonne della stampa (IBAN, `ABI`, `CAB`, `CONTO_CORR`, `RUOLO`, `ALIQUOTA`, `PARTI`, `IMPONIBILE`) si ignorano.
3. **Data di nascita**: prima `DATA_NASC` del CSV (`12/03/1968`, `1968-03-12`, `19680312`); se manca o non si legge, dal **codice fiscale** (omocodia compresa, carattere di controllo verificato; un anno che darebbe meno di 14 anni e' del Novecento). Senza entrambi: «—». Sotto le colonne: quante persone da CSV, quante dal CF, quante senza.
4. **Enti nuovi**: al caricamento gli enti mai visti entrano in rubrica **abilitati, senza email** (come nel Java). Il riquadro **«Da controllare»** mostra gli enti abilitati senza indirizzo: si scrivono le email (**piu' indirizzi separati da virgola** o punto e virgola) oppure si disabilita l'ente. Ogni modifica si salva subito.
   **Importa rubrica** (scheda *Rubrica enti*): carica un CSV `codice;descrizione;email;abilitato` (riconosciute anche le intestazioni del Java: `ENTE`, `ENTE_DESCR`, `MAIL`, `ATTIVO`; `abilitato` vale `1/0`, `si/no`, `true/false`, vuoto = abilitato). Prima di scrivere mostra l'**anteprima**: nuovi, completati, non toccati, invariati, quanti arrivano con email e quanti disabilitati, le righe scartate con il motivo e — da aprire — **l'elenco degli indirizzi che verranno scritti**, da controllare a occhio. La regola, uguale nel client e nel server (`pianoImport`): un ente **nuovo** si crea con email e abilitazione del file; un ente **gia' presente senza email** prende email e abilitazione del file (la descrizione resta quella di CSA); un ente che in PGS **ha gia' un'email non si tocca**, nemmeno l'abilitazione; una riga che non cambierebbe nulla resta *invariata*, quindi reimportare lo stesso file non riscrive niente. Un indirizzo non valido ferma l'import e dice in quale ente si trova.
5. **Enti con molte righe** (INPDAP, Agenzia delle Entrate: decine di migliaia in un anno): nel dettaglio a schermo compare il riepilogo per mese oltre le 1.000 righe; gli allegati contengono sempre tutto (un ente da ~14.000 righe da' un PDF di ~9 MB in pochi secondi). Gli enti fiscali e previdenziali che non devono ricevere la mail si **disabilitano** una volta sola in rubrica.
6. **Genera**: «Genera» su un ente o «Scarica tutti gli EML». Opzioni: *uno per ente con tutti i mesi* oppure *uno per ente per ciascun mese*; modello di ciascun ente o uno per tutti; anteprima di ogni EML (testo, allegati, intestazioni) con la possibilita' di cambiare modello solo per quell'ente o *usarlo sempre*. Esclusi da «Scarica tutti»: enti senza email, disabilitati, con totale ≤ 0 (evidenziati in ambra). Clic sulla riga: dettaglio dell'ente con subtotali per mese e *Solo CSV* / *Solo PDF*.
7. **Outlook**: si apre l'`.eml` scaricato; e' una bozza (`X-Unsent: 1`) con destinatari, oggetto, testo e allegati, da controllare e inviare.

### Consultazione (dalla 26.10.26.3)

Scheda *Consultazione* (`components/versamenti/ConsultazioneTab.tsx`, logica in `utils/versamentiConsultazione.ts`): si cercano, si selezionano e si esportano i versamenti del file caricato. Come il resto del modulo lavora **solo nel browser**.

- **Enti** (colonna a sinistra): ricerca per codice o descrizione, filtri *Abilitati / Con email / Senza email*, *Seleziona i visibili* / *Nessuno*; per ciascuno persone, righe e totale. Nessun ente scelto = tutti.
- **Persone e versamenti**: ricerca per nominativo, matricola o codice fiscale (piu' parole, senza accenti: «nicolo» trova «NICOLÒ»), mesi (gli stessi dell'Elaborazione), voce. Due viste: **per persona** (matricola, nascita, enti, mesi, versamenti, totale; si espande per vedere e scegliere i singoli versamenti) e **per versamento**. Colonne ordinabili, pagine da 50, codice fiscale nascosto finche' non si spunta *Mostra codice fiscale*.
- **Selezione**: casella su riga, persona, pagina o *tutti i risultati* (anche delle pagine non visibili). La selezione resta cambiando filtro e scheda; la barra dice quanti selezionati non si vedono con i filtri attuali (*togli*). Cambiando file riparte da zero.
- **Somme** nella barra in basso: risultati del filtro e selezionati (versamenti, persone, enti, **totale**), in centesimi interi. *Riepilogo*: totali per ente e per mese della selezione.
- **Esportazione dei soli selezionati**:
  - **CSV** o **PDF**, **file unico** (righe ordinate per ente; nel PDF il subtotale di ogni ente e il totale) oppure **un file per ente** in uno **ZIP** (`zipStore.ts`, nessuna libreria in piu'). Colonne a scelta in ordine fisso (codice ente, ente, nominativo, data di nascita, matricola, codice fiscale, mese, voce, importo); il **codice fiscale parte spento** e accenderlo mostra un avviso. CSV con separatore e codifica a scelta, protezione dalle formule (F-10) dello stesso motore degli allegati;
  - **EML dei selezionati**: uno per ente (o uno per ente per mese), col modello dell'ente; testo, totale, CSV e PDF contengono **solo i versamenti scelti**. Esclusi, con il motivo, gli enti disabilitati o senza email.
- **Audit prima del download** (se non si registra, non si scarica): `VERSAMENTI_ESPORTAZIONE` con nome del file, formato, file unico o per ente, codici degli enti, numero di righe, persone e file, e **se c'era il codice fiscale**; per gli EML il solito `VERSAMENTI_EML_GENERATI` con `selezione: true`. Mai nominativi, matricole o codici fiscali.
- Sul file reale (89.808 righe, 743 persone, 77 enti): ricerca ~0,1 s dopo la pausa di battitura, selezione di tutto ~0,2 s, CSV unico o ZIP di 77 CSV ~1,3 s.

### L'EML

`MIME-Version`, `X-Unsent: 1`, `From` solo se indicato (altrimenti Outlook usa l'account di chi apre), `To` con tutti gli indirizzi dell'ente, oggetto in UTF-8 (RFC 2047). Corpo `multipart/alternative` con testo e HTML **uguali** (nel Java l'HTML era vuoto e finiva tra gli allegati), poi gli allegati. Il modello predefinito riproduce oggetto, testo e firma del Java, con «{PERIODO}» al posto di «nel mese scorso» (il testo identico al Java e' il secondo modello iniziale).

### Modelli mail

Scheda *Modelli mail*: **piu' messaggi predefiniti**, ognuno con nome, oggetto, testo e configurazione degli allegati; uno e' il **predefinito** (indice unico parziale: uno solo, lo garantisce il database). Segnaposto in oggetto, testo e titolo PDF: `{DESCRIZIONE_ENTE}`, `{CODICE_ENTE}`, `{PERIODO}` («nei mesi da gennaio a dicembre 2025»), `{PERIODO_BREVE}`, `{TOTALE}`, `{RIGHE}`; nei nomi dei file solo `{CODICE_ENTE}` e `{PERIODO_FILE}`. Un segnaposto sconosciuto blocca il salvataggio (client e server, `lib/versamenti.ts`). Il modello di ogni ente si sceglie in *Rubrica enti* (vuoto = predefinito); eliminando un modello, gli enti che lo usavano tornano al predefinito.

**Allegati personalizzabili** (per modello): CSV e/o PDF; nome dell'EML e degli allegati; colonne *Nominativo, Data di nascita, Matricola, Codice fiscale, Mese, Voce, Importo* con ordine e intestazioni CSV/PDF proprie (il mese, di default, solo se l'EML copre piu' mesi; il codice fiscale spento, con avviso se lo si accende); ordine delle righe; CSV con separatore, decimali (virgola/punto), codifica Windows-1252 come il Java o UTF-8 con BOM, riga d'intestazione; PDF con titolo, A4 verticale/orizzontale, subtotali per mese e totale. Nel CSV le celle di testo che inizierebbero con `= + - @` sono neutralizzate con l'apostrofo (F-10). Nell'editor: anteprima con un ente del file, nomi dei file e prime righe del CSV, *CSV di prova* e *PDF di prova*.

### Cosa salva PGS

| tabella | contenuto |
|---|---|
| `versamenti_enti` | codice, descrizione, email (elenco, max 20), abilitato, modello (vuoto = predefinito), ultimo file e giorno in cui l'ente e' comparso, chi e quando ha modificato |
| `versamenti_modelli` | nome (unico), oggetto, testo, allegati (JSON validato), predefinito, chi e quando |

Audit: `VERSAMENTI_ENTI_SINCRONIZZATI` (enti nuovi e descrizioni cambiate), `VERSAMENTI_ENTI_IMPORTATI` (nome del file, righe, codici degli enti nuovi e completati, quanti non toccati e invariati: **nessun indirizzo**), `VERSAMENTI_ENTE_MODIFICATO` (prima → dopo), `VERSAMENTI_MODELLO_CREATO` / `_MODIFICATO` / `_PREDEFINITO` / `_ELIMINATO`, `VERSAMENTI_EML_GENERATI` (solo conteggi; `selezione: true` se dalla Consultazione), `VERSAMENTI_ESPORTAZIONE` (CSV/PDF dalla Consultazione: formato, enti, righe, persone, file, codice fiscale sì/no).

**Regole di sicurezza della rubrica** (audit 26.10.26.2). Gli indirizzi si accettano **solo in ASCII** (parte locale RFC 5322, dominio `[A-Za-z0-9-]`, un dominio con accenti si scrive `xn--…`): niente spazi, a capo, caratteri di controllo o invisibili, e niente **omografi** (una «і» cirillica che fa sembrare giusto un dominio sbagliato: gli EML portano dati personali). Nomi file, descrizioni e testi dei modelli si **ripuliscono** sul server da NUL, caratteri di controllo, invisibili e override bidirezionali prima di finire nel database o nell'audit. Sincronizzazione e import scrivono la rubrica **in fila** (lucchetto di transazione `pg_advisory_xact_lock`), cosi' due caricamenti contemporanei dello stesso ente nuovo non vanno in errore.

## Sezione Modulo CRAL

Menu *Modulo CRAL → Soci e iniziative*, **solo amministratori** (voce di menu nascosta e rotte respinte per gli altri). Rotte `/api/v1/cral` (`routes/cral.ts`, audit **awaited**: se non si registra, l'operazione risponde errore); regole pure in `lib/cral.ts` (con test); lettura dei file in `services/cral/fogli.ts`; repository `PgCralRepository`; migrazioni `0022_cral.sql` (14 tabelle `cral_*`), `0023_cral_eliminati_lotti.sql` (stato Eliminato, ex matricola, 2 tabelle dei lotti) e `0024_cral_quote_importi.sql` (importo versato per rata), gia' incluse in `setup.sql`. Motore dei lotti (T6 e archivio) in `lib/cralLotti.ts` (con test), export Excel in `services/cral/esporta.ts`. Client in `components/cral/` e `pages/CralPage.tsx` (caricata a richiesta).

**Privacy.** Il modulo **non raccoglie il codice fiscale**: le persone si distinguono con **cognome, nome e data di nascita**. La colonna *CODICE FISCALE* del libro soci si ignora e non si salva. L'audit registra solo ID e conteggi, mai nominativi.

### Le persone

| tipologia | ID | cosa e' |
|---|---|---|
| Socio dipendente (SD) | matricola PGS | dipendente iscritto al CRAL, nome e nascita dall'anagrafica PGS |
| Socio esterno (SE) | `EXT-nnnn` | iscritto non dipendente; entra **da validare** |
| Esterno (EST) | `EXT-nnnn` o matricola | non socio; con la matricola e' un **dipendente non socio** |
| Familiare (FAM) | `FAM-nnnn` | coniuge o figlio/figlia di **uno o piu'** soci (SD o SE) **o esterni** (EST, dalla 26.11.11.3); vale finche' almeno uno e' attivo |

- *Soci*: elenco di soci ed esterni, i familiari come sottovoce del loro socio; scheda della persona (tipologia, tessera, sede, email, nascita, familiari, storico tessere, cessazione e riammissione).
- *Sedi*: la **sede di lavoro** di ciascuno (fino alla 26.11.23 detta «sede di consegna»), che di partenza e' anche dove ritira; negli eventi si puo' dare una sede di consegna diversa (vedi *Eventi*). «Esterni» e' una sede come le altre.
- *Da validare*: soci esterni ed esterni si correggono (tipologia, sede, **tessera dal libro soci**, nominativo, nascita, email) e si validano o rifiutano; **«Trova in anagrafica PGS»** da' la matricola: il socio esterno diventa socio dipendente, l'esterno resta esterno; scelte, ordini e familiari seguono il nuovo ID.
- **Tessera** (*Parametri*): solo progressivo (default, `0042`) o parte testuale + progressivo (`CRAL-0042`); chi rientra dopo la cessazione prende un **numero nuovo** (default) oppure lo stesso con un suffisso (`0042/01`). Deve essere unica. La validazione non la assegna: viene dal libro soci o si scrive a mano. **Formato obbligatorio** (dalla 26.11.11.2, spento di partenza): acceso, anche le tessere scritte a mano (scheda, nuova persona, *Da validare*) e quelle dei file (T1, T6) devono rispettare il formato. Il solo numero si completa da se' (`175` → `0175`, `1` → `0001`), il resto si rifiuta; il controllo lo fa il server e vale solo per una tessera che **cambia** (quelle gia' assegnate restano come sono e la card elenca quelle fuori formato). Il ripristino da archivio non lo applica.
- **Familiari di esterni** (dalla 26.11.11.3): un familiare i cui riferimenti attivi sono tutti esterni (non soci) e' un **«Familiare di esterno»** (etichetta azzurra tratteggiata, in elenco, nei report e nelle esportazioni). Negli eventi e' un gruppo a se', **«Familiari di esterni»** (`FEX`), distinto da «Familiari dei soci»: si sceglie con gli altri gruppi (es. campi estivi aperti ai figli degli esterni). Negli sconti conta la categoria dell'esterno di riferimento (esterno o dipendente non socio), mai quella dei «Familiari». Un socio con familiari puo' diventare esterno: i familiari restano e diventano familiari di esterno (la scheda e il T6 lo avvisano).
- **Rubrica d'Ateneo** (dalla 26.11.11.3): con l'email vuota, nella scheda c'e' **«Cerca nella rubrica d'Ateneo»**; in *Nuova persona* l'email si propone da sola quando si sceglie un dipendente dall'anagrafica. Si cerca per `id_ab` (quello dell'anagrafica PGS), poi per codice fiscale (solo nel server, mai mostrato ne' salvato) e infine per cognome e nome; con piu' omonimi si sceglie dalla lista (ruolo e afferenza). Si propone solo l'email pubblicata: si salva solo premendo *Salva*. Audit `CRAL_RUBRICA_CONSULTATA` (esito, mai l'email). *Parametri › Rubrica d'Ateneo*: ultimo contatto, scadenza del certificato del server e dell'intermedio, avvisi, «Verifica ora».
- **ATIPICO** del libro soci: per ora solo un'etichetta.
- In alto il riquadro **Totale soci** (soci dipendenti + soci esterni attivi), cliccabile come gli altri: filtra l'elenco sui soci.

### Stati, eliminazione e passaggio a socio esterno

Stati della persona: *Attivo*, *Da validare*, *Rifiutato*, *Cessato* e **Eliminato** (dalla 26.10.29).

- **Elimina** (scheda o selezione multipla): da qualunque stato. La persona esce da elenchi, eventi e report; i suoi familiari restano sospesi. **Non deve la quota dall'anno dell'eliminazione**: gli anni prima restano dovuti. Non si cancella nulla (scelte, ordini, quote, storico, tessera). Visibile solo col filtro *Stato: Eliminati*. Lo stato di prima resta salvato (`stato_prima`).
- **Ripristina**: torna allo stato di prima con la **stessa tessera**. Gli anni passati da eliminato restano **esenti** (`anni_esenti`); la quota torna dovuta dall'anno del ripristino.
- **Passa a socio esterno** (scheda di un socio dipendente attivo): chi lascia l'Ateneo e resta socio prende un nuovo ID `EXT-nnnn` e resta attivo. La matricola va in **`ex_matricola`** (unica): il libro soci successivo lo riconosce come il socio esterno che c'e' gia' e non crea un doppione, e la matricola non si puo' riusare per un nuovo socio dipendente. Tessera, iscrizione, familiari, eventi, scelte, ordini, richieste e quote seguono il nuovo ID (`ON UPDATE CASCADE`, piu' il riferimento nei campi estivi). La trattenuta in busta paga dell'anno in corso diventa mensile; i mesi registrati restano.
- **Trova in anagrafica PGS** e' disponibile anche per soci esterni ed esterni gia' attivi (riassunto, o dipendente mai collegato), con la scorciatoia «Usa l'ex matricola».
- **Selezione multipla** nella scheda *Soci*: sede di lavoro, tipologia (con le regole della scheda: chi non puo' si salta), cessa, elimina, ripristina, riattiva; **Esporta Excel** dell'elenco filtrato o dei selezionati.

### Telefono, consensi, WhatsApp, esigenze alimentari (dalla 26.11.11)

Per ogni persona (soci, esterni, familiari), nella scheda e in tutti i tracciati:

- **Telefono**: scritto come si vuole, conservato nel formato delle **API di WhatsApp** — `telefono` in E.164 (`+393331234567`) e `wa_id` con le sole cifre (`393331234567`). Senza prefisso prende quello di *Parametri › Numeri di telefono* (39): i cellulari italiani iniziano per 3, i fissi tengono lo 0 (con l'avviso «WhatsApp improbabile»); un numero estero va scritto col suo prefisso. Lo stesso numero puo' stare su piu' persone (familiari): viene segnalato, non bloccato.
- **Consenso all'uso del numero** (GDPR): `NO`, `SI` (con data e origine: modulo cartaceo, modulo online, email, a voce), `REVOCATO` (con data). Senza un `SI` valido il numero resta in scheda ma **non esce in nessun elenco di contatto**. Un numero nuovo fa ripartire il consenso; dopo una revoca il `SI` torna solo con una nuova data di consenso, successiva alla revoca (un file o un archivio piu' vecchi non la scavalcano).
- **WhatsApp**: `SI`, `NO`, `NV` (non verificato), con data e fonte della verifica (a mano, da file). Dalla scheda, con consenso e WhatsApp, si apre `wa.me/<wa_id>`. PGS **non chiama le API di WhatsApp**: prepara le liste nel loro formato.
- **Esigenze alimentari**: elenco fisso (Vegetariano, Vegano, Celiaco, Senza lattosio) + **allergie** a testo libero. Sono dati relativi alla salute: si conservano **solo con il loro consenso** (un vincolo del database lo garantisce) e togliendolo si cancellano.
- **Audit**: mai il numero ne' le esigenze, solo che cosa e' cambiato e quante persone.
- **In elenco**: colonna *Contatti* (WhatsApp, telefono con o senza consenso, revocato, esigenze), filtro *Contatti ed esigenze*, ricerca per numero, *Consensi e WhatsApp…* sui selezionati.
- **Eventi**: in testa all'evento i conteggi delle esigenze dei partecipanti (chi ha ordinato, chi e' iscritto), report *Esigenze alimentari*.

Regole pure in `server/src/lib/cralContatti.ts` e, identiche, in `client/src/components/cral/contatti.ts` (stessi test).

### Aggancio nelle importazioni (dalla 26.11.11)

Un solo motore (`client/src/components/cral/aggancio.ts`) per T2–T7: **ID → tessera → telefono → email → nominativo (+ data di nascita)**. Basta una chiave: un file con il **solo numero di telefono** si importa.

- Numero di una persona sola, nome compatibile o assente → agganciata; numero **condiviso** → decide il nome, altrimenti si sceglie fra chi ha quel numero; numero del socio con il nome di un suo **familiare** (il figlio iscritto col telefono del genitore) → il familiare; numero di una persona e nome di un'altra → **conflitto**, la riga resta ferma finche' non si sceglie; numero sconosciuto → si assegna a mano o si ignora.
- Ogni riga non agganciata dice **perche'**; il menu propone prima i candidati.
- Un numero nuovo di chi non ne ha uno si puo' **proporre in anagrafica**: diventa un lotto in *Da validare*, sempre senza consenso.
- **Intestazioni**: sinonimi («cell», «cellulare», «mobile», «tel», «n. telefono», «whatsapp», «e-mail», «cognome e nome»…); una colonna non riconosciuta si indica a mano e la scelta si ricorda per tracciato (nel browser).
- Nel T6 telefono ed email sono dati da aggiornare: fanno da chiave solo per le righe senza ID, tessera e nominativo.

### Esportazioni (dalla 26.11.11)

- **Esporta Excel** (*Soci*): le colonne del T6, comprese quelle di contatto, per correggere e ricaricare.
- **Esporta elenco…** (*Soci* sull'elenco filtrato o sui selezionati, *Eventi* sui partecipanti): colonne e ordine a scelta, chi entra (tutti, con consenso al numero, lista WhatsApp, con esigenze alimentari), Excel o CSV (virgola o punto e virgola). Modelli pronti — *Lista WhatsApp* (`wa_id`, telefono, nome, cognome, sede), *Rubrica telefonica*, *Esigenze alimentari*, *Elenco con email* — e **modelli salvati**, condivisi fra gli amministratori. Qui il numero esce **solo per chi ha dato il consenso**; le celle sono testo e protette dalle formule.

### Modelli dei tracciati (dalla 26.11.11.1)

Ogni importazione ha il suo **modello Excel**, accanto al punto in cui si sceglie il file: in *Importazione* per T1, T6 e T7 (per socio e per versamento); dentro l'evento per T2, T3, T4 e T5; in *Guide* per quelli che non dipendono da un evento. Il primo foglio ha le sole intestazioni, scritte come l'importazione le riconosce, e le celle in **formato testo** (numeri di telefono, tessere e date restano come si scrivono); il foglio *Esempio* mostra righe di fantasia e non viene letto. I modelli degli eventi sono costruiti sull'evento — le opzioni (T2), una colonna per prodotto (T3), una per settimana (T5) — e a richiesta arrivano con **una riga per partecipante** (ID e nominativo, nessun numero di telefono): si completa e si ricarica, l'aggancio e' per ID e le righe lasciate vuote si saltano. Generati dal server (`services/cral/modelli.ts`, rotta `/export/modello`).

### Aggiornamento massivo (tracciato T6)

*Importazione › Aggiornamento dati (T6)*: un Excel con persone **gia' presenti** (il piu' comodo e' l'export della scheda *Soci*, che ha le stesse colonne e un secondo foglio *Familiari*). Aggancio per ID (anche l'ex matricola), tessera o nominativo (la data di nascita decide fra gli omonimi); chi non si aggancia si sceglie a mano o si ignora. Colonne aggiornabili, da spuntare una per una: **sede, data di nascita, email, tessera, note, tipologia, stato** (Attivo/Cessato/Eliminato con *Data stato*). Cella vuota = non cambia; `-` = svuota. La data di nascita di chi ha la matricola si scrive **solo se in PGS manca** (se c'e' ed e' diversa si segnala). Il server prepara un **lotto** di variazioni prima → dopo da validare (vedi sotto).

### Quote versate (tracciato T7)

*Importazione › Quote versate (T7)*: carica, aggiorna e corregge in massa i versamenti delle quote associative, in attesa della lettura delle trattenute da CINECA (che usera' la stessa strada). Due forme, riconosciute dalle intestazioni: **una riga per socio** (colonne `Gen … Dic`, `Unica`, `Pagata il`: e' la forma di *Quote associative › Esporta Excel*, da correggere e ricaricare) oppure **una riga per versamento** (`Mese` 1–12 o `UNICA`, `Importo`, `Data versamento`: la forma degli elenchi delle trattenute; piu' righe dello stesso socio si uniscono). Aggancio come nel T6 (ID anche ex matricola, tessera, nominativo e nascita). Si registra l'**importo versato** (migrazione 0024: `importi[12]` e `versato_unica` in `cral_quote`): se copre la rata il mese e' pagato, se un versamento copre la **quota dell'anno** e' pagato tutto l'anno, un importo minore resta registrato e il mese «da completare» (in ambra nella scheda). `X`/`SI` = la rata intera; vuoto = non cambia. **Le rate pagate non si tolgono da file** (decisione del 29/10): un `-` si ignora, un importo minore su un mese pagato si segnala e si salta; si tolgono solo a mano con un clic sul mese. Importi diversi dalla rata: avviso, conferma una per una. Bloccati: chi in quell'anno non deve la quota, anno non impostato, stesso mese con importi diversi. Il versato e' ora la **somma reale** degli importi (la 0024 ha portato il pregresso alla rata teorica, quindi i totali di prima non cambiano); a mano un clic sul mese registra la rata o la toglie, «Registra la trattenuta del mese» registra la rata.

### Archivio fra ambienti e lotti da validare

**Dalla 26.12.15 il CRAL fra ambienti si porta solo col file cifrato** (*Impostazioni › Esporta e importa*, vedi sotto): l'**export in chiaro e' disattivato** (`GET /cral/export/archivio` risponde `410 EXPORT_IN_CHIARO_DISATTIVATO`), perche' i dati personali viaggiavano leggibili. In *Importazione › Archivio fra ambienti* resta **Carica un vecchio archivio in chiaro** (`.json` gia' esportati, formato v1): si scelgono le sezioni e il server prepara un lotto, come prima.

Il **lotto** (stesso motore per T6 e archivio, `lib/cralLotti.ts`) non scrive nulla finche' non si decide: per ogni record *nuovo*, *modificato* o *in conflitto* si vede *qui → in arrivo*, si accetta o si scarta, una modifica anche **un campo alla volta**; «Accetta tutte» per sezione salta le **delicate** (cambi di stato, nuovi ID, matricole che qui non sono in anagrafica, possibili doppioni), che si confermano una per una. Le **bloccate** non si accettano (tessera gia' di un altro, ex dipendente passato a socio esterno in un solo ambiente, tipo di evento o persona mancanti). Regole: **niente si cancella in arrivo**, un valore vuoto non svuota, un mese di quota pagato qui resta pagato, legami e partecipanti si aggiungono soltanto. Gli **ID restano gli stessi**; un `EXT-`/`FAM-` che qui e' di un'altra persona e' un conflitto: accettato, entra con un nuovo ID e le sue quote, scelte e legami lo seguono (la corrispondenza resta nel lotto anche fra un'applicazione e l'altra); non accettato, chi lo cita si salta. Le sedi si ritrovano per codice o per nome; gli utenti per username (chi non c'e' resta scritto nella provenienza). All'**applicazione** ogni variazione accettata va nel suo savepoint dentro una transazione e un campo si scrive solo se qui vale ancora quel che il lotto ha mostrato («cambiato nel frattempo» → saltato). I contatori `EXT-`/`FAM-` e il prossimo numero di tessera si alzano da soli. Il lotto resta in *Da validare* finche' tutto non e' deciso; alla chiusura (o se lo si scarta) i dati copiati si cancellano e restano i conteggi.

### Importazione del libro soci (tracciato T1)

Il foglio *LIBRO SOCI* va al server, che lo legge (`.xlsx`, `.xls`, `.csv`, max 5 MB) e abbina ogni riga all'anagrafica PGS (cessati compresi): prima la **matricola**, se c'e', poi il **nominativo** con la regola di Emolumenti (`risolviNominativo`, mai indovinare). Esiti: *trovato*, *da verificare* (un solo candidato con nomi in piu'), *omonimi* (scegli tu; la **data di nascita** del file decide fra gli omonimi e si segnala se e' diversa da PGS), *non in anagrafica* (nuovo socio esterno da validare). Riga di titolo sopra l'intestazione e intestazione ripetuta a meta' foglio si saltano. `N.ISCR.SOCIO` diventa la tessera; un numero diverso da quello in PGS si segnala e, con l'interruttore, si prende quello del file. Colonna `ESTERNI`: vuota = socio da cercare in PGS, `ESTERNO` = socio esterno, `ATIPICO` = etichetta.

**Soci assenti dal file**: per ogni socio attivo che il file non trova si decide a mano *Cessato*, *Resta attivo* o *È nel file come…* (nome scritto male: si associa la riga giusta, proposta per stesso numero d'iscrizione o nome simile). Finche' non si decide, e finche' ci sono omonimi aperti o tessere doppie, la conferma e' bloccata. La conferma scrive tutto in **una transazione**. Gli altri tracciati (T2 risposte del modulo, T3 ordini anche senza intestazione, T4 partecipanti, T5 iscrizioni ai campi) sono nella scheda *Guide* con esempio e modello CSV; T4 e T5 sono provvisori.

### Eventi

Cinque modalita': **Scelta** di un'opzione (con opzione predefinita per chi non risponde, da contare nel riepilogo o da assegnare alla chiusura), **Nessuna scelta** (solo consegna), **Ordine a pagamento** (prodotti per tipologia con prezzo, vendita al pezzo, a cassetta o al kg, contenuto lt/kg, massimo a testa; quantita' per sede, ordine al fornitore con subtotali), **Turni a quota fissa** (campi estivi: settimane *Prenotata / Frequentata / Tolta*, quota piena a settimana, versato e saldo; prima il socio o dipendente di riferimento, sotto i suoi iscritti, con il totale della famiglia) e **Magazzino** (biglietti cinema: carichi con data, richieste con data servite in ordine, consegna a mano o via email che scala la giacenza, registro di magazzino). Partecipanti **per gruppi** (tipologie e sedi) o **singoli** (da file o uno per uno, anche persone nuove). Un evento si archivia (si chiude e diventa di sola lettura) e si ripristina.

**Stati degli eventi** (dalla 26.11.23, *Parametri › Stati degli eventi*). Oltre all'archiviazione, che resta una cosa a parte, un evento ha uno **stato**: di partenza *Bozza*, *Raccolta aperta*, *Raccolta chiusa* (era «Chiusa»), *In consegna*, *Sospeso*, *Concluso*, *Annullato*. Nome, colore e ordine sono liberi e se ne aggiungono altri (es. «Ordine inviato»); uno stato in uso non si cancella, si disattiva. Che cosa si puo' fare lo decide la **regola** dello stato, una fra sei fisse, controllata **anche dal server** (`STATO_NON_PERMETTE`, 409, con stato e azione):

| regola | scelte, ordini, iscrizioni, partecipanti, richieste | pagamenti, versamenti, note, sconti personali, carichi, predefinita | consegne (consegnato, frequentata/tolta, richiesta consegnata) |
|---|---|---|---|
| Preparazione (*Bozza*) | si' | si' | no |
| Raccolta (*Raccolta aperta*) | si' | si' | si' |
| Raccolta chiusa (*Raccolta chiusa*, *In consegna*) | no | si' | si' |
| Sospeso, Concluso, Annullato | no | no | no |

Il server guarda che cosa **cambia davvero**: reimportare la stessa risposta non e' una nuova scelta, assegnare la predefinita a chi non ha scelto si fa anche a raccolta chiusa, una settimana nuova e' raccolta mentre *Prenotata → Frequentata* e' consegna. Lo stato si cambia sempre con «Modifica». L'annullato e' barrato in elenco, esce dalla scheda della persona e nei report porta «ANNULLATO». L'elenco degli eventi e' in ordine di stato (l'ordine di *Parametri*) e si filtra per stato. Nell'archivio fra ambienti gli stati viaggiano con *Parametri e tabelle*: un evento in uno stato che dall'altra parte non c'e' resta bloccato, e una regola cambiata e' una variazione *delicata*.

**Copia di un evento** (dalla 26.11.23, pulsante **«Copia»** nella pagina dell'evento, anche archiviato). Primo passo (`CopiaEvento.tsx`): titolo (l'anno si aggiorna da se'), **stato iniziale**, **tipo** e **modalita'** (anche diversi da quelli di prima), date (un anno dopo, di N giorni, come sono: anche scadenza e settimane), quali impostazioni riportare (opzioni o prodotti o settimane o articoli, predefinita, sconti per tipologia, quota, fornitore, note, sedi) e **chi partecipa**: la stessa regola ricalcolata oggi, le persone di quell'evento come lista fissa, solo una parte di loro (chi ha scelto, ordinato, si e' iscritto, ha ricevuto, ha chiesto) o nessuno. Negli eventi a scelta si possono riportare le **scelte delle persone** come punto di partenza, con la corrispondenza opzione per opzione (o «nessuna»). Secondo passo: la maschera normale dell'evento, gia' compilata, dove si cambia tutto. Il salvataggio passa dalle stesse regole di «Nuovo evento» ed e' **una sola operazione** (`POST /iniziative/copia`): evento, partecipanti e scelte, o niente. Non si copiano mai consegne, pagamenti, versamenti, note e sconti personali, iscrizioni alle settimane, carichi e richieste. Le scelte riportate hanno la fonte `copia` e in elenco il segno «da copia»; l'evento nuovo ricorda da dove viene (`copiato_da`, «Copia di «…»» nella pagina).

**Sede di consegna** (dalla 26.11.23.1, eventi *Scelta*, *Nessuna scelta* e *Ordine*). Nella pagina dell'evento, accanto alla **sede di lavoro** (quella della scheda, non modificabile da qui) c'e' la **sede di consegna**: un menu con le sedi attive dell'elenco, vuoto di partenza. Vuota, la persona ritira nella sua sede di lavoro; scelta, vale solo per quell'evento e la scheda non cambia. **«Sede di consegna…»** la da' a tutti i destinatari o all'elenco filtrato, o la toglie; le fonti delle scelte («modulo», «predef.», «da copia») restano. Chi entra nell'evento dopo un'assegnazione in blocco parte dalla sua sede di lavoro. Riepilogo per sede, quantita' per sede (ordine al fornitore), filtro e ordinamento dell'elenco, report ed *Esporta elenco* usano la **sede di consegna se c'e', altrimenti la sede di lavoro**; **«Sedi coinvolte»** continua a scegliere chi partecipa per sede di lavoro. Una sede disattivata non si propone piu' ma resta dove e' gia' usata. Cambiarla conta come «pagamenti e note» nelle regole dello stato (si fa anche a raccolta chiusa, non da sospeso, concluso o annullato). Si salva nei dati della persona per l'evento (`cral_scelte.dati.luogo`), controllata dal server (`SEDE_SCONOSCIUTA`, `SEDE_NON_ATTIVA`; `LUOGO_NON_AMMESSO` nei campi estivi e al magazzino, che non consegnano per sede). Nella **copia** di un evento: «Sede di lavoro di ciascuno» (di partenza) o «Come nell'evento di prima», che riporta le sedi di consegna di chi entra nel nuovo evento verso sedi ancora attive. Nell'**archivio fra ambienti** viaggia con la scelta, ritrovata per codice o per nome; verso una sede che di la' non c'e' (ne' arriva con la sezione *Sedi*) la scelta resta fuori, con l'avviso.

**Confezioni** (dalla 26.11.25, eventi *Ordine*). Un prodotto venduto al pezzo, al kg o al litro (nuovo, con i decimali come al kg) puo' avere dei **formati di confezione**: nella maschera dell'evento, colonna «Confezioni», tipo e quanto contiene nell'unita' di vendita (es. castagne in *Sacco 1 kg* e *Sacco 2 kg*). I **tipi** (Sacco, Pacco, Latta, Cartone, Bottiglia, Vaschetta di partenza) si gestiscono in *Parametri › Confezioni*: nome, attivo, aggiunta; uno usato non si cancella, si disattiva. Il **prezzo resta quello del prodotto** (al kg, al litro, al pezzo). Per un prodotto **al pezzo con un contenuto** (es. castagne al pezzo da 1 kg) i formati si scrivono e si leggono nell'unita' del contenuto («Sacco 2 kg»), e devono fare un numero intero di pezzi; nei dati restano in pezzi (dalla 26.11.25.3). Nella pagina dell'evento, sotto la quantita' di ogni persona, un tag: grigio = **calcolo automatico**, il minimo di confezioni che fa esattamente la quantita' (4 kg → 2×2 kg), che non si salva e segue i formati; rosa con la matita = **scelte a mano**. Clic sul tag: + e − per formato (la quantita' diventa la loro somma) e «Automatico» per tornare al calcolo. Una quantita' che non si compone (3 kg con soli sacchi da 2) mostra il tag ambra **«non confez.»** con il resto: si propongono le confezioni possibili e il resto si paga come il resto dell'ordine. Riscrivere la quantita', a mano o da file (*Importa ordini*, tracciato invariato), torna al calcolo automatico. **Quantita' per sede** (pagina e report) e **Ordini per persona**: per ogni prodotto con formati il totale (kg, litri o pezzi), poi una colonna per formato con il numero di confezioni e «non confezionato» se qualcosa resta fuori, per **sede di consegna**; negli ordini per persona una riga di totale (per sede, se si raggruppa: le confezioni da preparare in quella sede). Report *Ordine al fornitore*: sotto ogni prodotto una riga per formato, con le confezioni («26 sacchi») e quanto fanno (52 kg), e il resto non confezionato (dalla 26.11.25.1). Dati: formati in `cral_iniziative.config.prodotti[].confezioni` (`{id, tipo, q}`), scelta a mano in `cral_scelte.dati.conf` (prodotto → formato → numero), validati dal server (`CONFEZIONI_NON_AMMESSE` a cassetta, `CONFEZIONE_SCONOSCIUTA`, `CONFEZIONI_NON_TORNANO`, `CONFEZIONE_IN_USO` se la maschera toglie o cambia di misura un formato scelto a mano da qualcuno). I tipi viaggiano nell'archivio fra ambienti con *Parametri e tabelle*.

**Unita' di misura** (dalla 26.12.05, migrazione 0032). Le unita' dei prodotti stanno in *Parametri › Unita' di misura*: nome, simbolo, **grandezza** (peso, volume, lunghezza, conteggio), quanto vale nell'unita' base della grandezza (1 hg = 0,1 kg; quintale = 100 kg) e quanti **decimali** si accettano (0 = solo interi), piu' «ammette confezioni». Quelle di partenza (pezzo, cassetta, kg, etto, grammo, litro, centilitro, millilitro) si rinominano soltanto; una in uso negli eventi non cambia grandezza ne' valore e i decimali possono solo crescere (`UNITA_IN_USO`). I codici di prima (`pz`, `cas`, `kg`, `lt`) sono rimasti: gli eventi salvati non cambiano. Fra unita' della stessa grandezza si converte: quantita' ordinate, pesi reali, file T3 e T8 si possono scrivere con l'unita' accanto («500 g» su un prodotto al kg, «3 etti», «2 kg» di castagne al pezzo da 1 kg = 2 pezzi); si salva sempre nell'unita' di vendita. Report, intestazioni dei modelli e tag usano il simbolo e i decimali dell'unita'.

**Versato in parte, in piu', restituito** (dalla 26.12.05). In ordini, campi estivi, biglietti e quote il pagamento non e' piu' una spunta: c'e' il **versato** (un totale: «30» lo sostituisce, «+8» si somma, «-5» toglie; «Salda» scrive il dovuto) e sotto il **saldo**: *da pagare*, *manca …* (ambra), *saldato* (verde), *in piu' …* (azzurro), *restituiti …*. Su un saldo in piu' si registra il **restituito**, che lo riporta a zero. Riquadri dell'evento: versato, da incassare, in piu' da restituire; filtri «saldo aperto» e «versato in piu'». Quote: «importi…» sulla riga scrive le dodici rate, l'unica soluzione (anche meno o piu' della quota; la data solo se la copre) e il restituito. Il vecchio «pagato» degli ordini e dei biglietti vale «versato = dovuto» finche' non si scrive un importo; *Importa ordini* (T3) con PAGATO = SI scrive il versato pari al totale dell'ordine. Dati: `versato` e `reso` in `cral_scelte.dati`, colonne `versato` e `reso` in `cral_richieste`, `reso` in `cral_quote`.

**Prezzo a misura e prezzo definitivo** (dalla 26.12.05, eventi *Ordine*). Nella maschera dell'evento un prodotto venduto a peso, a volume o a lunghezza puo' essere **«a misura»**: dopo il taglio o la pesatura si scrive la **quantita' reale** di ogni persona (anche come somma dei pezzi, 1,047+0,488, o in un'altra unita', 1047 g) e l'importo segue. Colonna **«Definitivo €»**: il prezzo della fattura, se diverso dal previsto, vale per tutti. Per un singolo collo che non torna c'e' l'**importo a mano** (vince sul calcolo; per qualunque prodotto). Nella pagina dell'evento, sotto la quantita', il tag ambra **«da pesare»** o verde «reale 1,535 kg» / «€ … a mano»: clic per scriverli (riquadro con previsto, definitivo e differenza). La riga senza peso resta **a stima** (tag «stima» sul totale). Riquadri: totale definitivo con il previsto e la differenza, righe da pesare. Quantita' per sede e ordini per persona: accanto all'ordinato la colonna **«reale»** (pesata dove c'e'); ordine al fornitore con «Reale» e importi definitivi; nuovo report **«Conguagli»** (solo chi ha un saldo: da dare e da restituire, per sede, con la firma). Prima di cambiare prezzi o pesi, chi aveva solo la spunta «pagato» riceve il versato del dovuto di quel momento: dopo il conguaglio risulta «manca …» o «in piu' …», non «saldato». In una copia il prezzo definitivo non si riporta. Da file: **tracciato T8** (*Importa pesi e importi*, modello «con chi ha ordinato»): per prodotto «· reale» e/o «· €», e «Versato»; vale solo per chi ha ordinato quel prodotto (le altre righe si mostrano barrate e si scartano). Dati: `aMisura` e `prezzoDef` nei prodotti della config, `qr` (quantita' reale) e `ir` (importo a mano) nei dati della persona, validati dal server (`A_MISURA_NON_AMMESSO`, `NON_A_MISURA`, `NON_ORDINATO`, `MISURA_IN_USO` se la maschera toglie «a misura» a un prodotto con pesi gia' scritti).

**Persone aggiunte a un evento per gruppi** (dalla 26.11.14.2): nella pagina dell'evento **«Aggiungi persona»** fa entrare anche chi e' fuori dai gruppi o dalle sedi scelte (es. un esterno a cui fare un omaggio in un evento per soci dipendenti e soci esterni). La persona **resta della sua tipologia** in elenco, report ed esportazioni, ha il segno «aggiunto» e si toglie con la «x»; chi e' «da validare» entra solo dopo la validazione. Gli aggiunti stanno in `cral_iniziative_partecipanti`, la stessa tabella degli eventi *Singoli*. Per vedere quali eventi per gruppi hanno persone in quella tabella (da lanciare come superutente del database, prima di passare alla 26.11.14.2):

```sql
SELECT i.titolo, count(*) AS aggiunti
FROM cral_iniziative i
JOIN cral_iniziative_partecipanti p ON p.iniziativa_id = i.id
WHERE i.partecipanti = 'GRUPPI'
GROUP BY i.titolo;
```

Nessuna riga: nessun evento ne ha. Se ne escono, sono persone rimaste da quando l'evento era *Singoli*: dalla 26.11.14.2 compaiono con il segno «aggiunto» e, se non servono, si tolgono con la «x».

**Sconti** in ogni attivita' con un prezzo: regola per tipologia (soci dipendenti, soci esterni, dipendenti non soci, esterni, familiari; percentuale o euro a ordine / a settimana / a biglietto) e **sconto personale** sulla persona o sulla richiesta (percentuale, importo fisso o «nessuno», con il motivo), che sostituisce la regola. Nei campi conta la persona di riferimento, con la categoria **bloccata il giorno dell'iscrizione**. Nell'import ordini l'importo del file e' solo un controllo: se e' piu' basso, la differenza diventa uno sconto personale.

### Quote associative

Quota per **anno solare** (es. 60,00 €, parametrizzabile anno per anno), dovuta **per intero** anche da chi entra a novembre o recede prima. Pagamento in un'unica soluzione, mensile o con **trattenuta in busta paga** (solo con matricola; «Registra la trattenuta del mese»). Esterni e familiari non la pagano. Dalla 26.10.29.1 il versato e' la somma degli importi registrati per rata (T7). Gli **eliminati** non la devono dall'anno dell'eliminazione (gli anni prima restano dovuti) e gli anni passati da eliminati restano esenti anche dopo il ripristino. Il confronto con le trattenute dei cedolini e' **tra i lavori da fare** (voci stipendiali da individuare): il report *Quote associative* e' la base.

**«Allinea soci»** (dalla 26.11.14.3, `client/src/components/cral/AllineaSoci.tsx`). I tenuti alla quota non sono una lista salvata: si ricavano dall'anagrafica, quindi un socio inserito per errore resta fra i tenuti anche dopo la cessazione (quota intera). Dalla scheda *Quote*, per l'anno scelto, la quota di un socio si segna:

- **Esente** — socio vero che il CRAL non fa pagare: resta nell'elenco dell'anno con l'etichetta, non entra nel dovuto;
- **Non dovuta** — inserito per errore, quell'anno non andava contato: esce dall'elenco e dal dovuto;
- **Dovuta** — il caso normale, e il modo per rimettere tutto com'era.

Serve il **motivo** (resta sulla quota e si vede in elenco e nella scheda della persona). Prima si guardano le differenze — chi cambia, quote dovute prima → dopo, variazione del dovuto, eventuali versamenti gia' registrati — poi si approvano: nulla si scrive prima. La persona non cambia in *Soci* e negli eventi, i versamenti restano, e vale **anno per anno** (gli esenti dell'anno prima si ripropongono con un clic). Su una quota esente o non dovuta non si registrano pagamenti: ne' a mano, ne' con la trattenuta del mese, ne' dal T7. Nell'archivio fra ambienti stato e motivo viaggiano insieme, come variazione *delicata*. Gli «anni esenti» di chi e' stato eliminato e poi ripristinato (`anni_esenti`) restano un meccanismo a parte.

### Report

Elenco soci, quote associative e, per ogni evento, riepilogo per sede, scelte/ordini/consegne per persona, ordine al fornitore, iscritti e quote per famiglia, elenco per settimana (foglio presenze), giacenze, richieste e registro di magazzino. Interruttori per colonna (tessera, firma, note, pagato, consegnato, **età**: a oggi per gli elenchi, alla data dell'evento o della richiesta per gli eventi), raggruppamento per sede, una pagina per sede. Dalla 26.11.23.1 i report di un evento raggruppano, filtrano e contano per **sede di consegna** (la sede di lavoro se non c'e'); per chi ritira altrove un interruttore aggiunge accanto l'altra sede (la sede di lavoro se si raggruppa, se no quella di consegna). Elenco soci e quote restano per sede di lavoro. **CSV** (`;`, UTF-8 con BOM) e **PDF** A4 generati nel browser.

**Griglia** (dalla 26.11.25.2): interruttore «Griglia (linee verticali fra le colonne)» in tutti i report, spento di partenza e ricordato nel browser. Acceso, l'anteprima e il PDF hanno le linee verticali fra le colonne e il bordo della tabella (anche intestazioni a due livelli, totali e subtotali; con la colonna «Firma» la casella e' chiusa sui quattro lati). Il CSV non ha linee.

**Numero progressivo** (dalla 26.11.23): interruttore «Numero progressivo (1, 2, 3…)» nei report a elenco (persone, settimane, richieste, movimenti, soci, quote), spento di partenza e ricordato nel browser. Aggiunge la colonna «N.» in anteprima, CSV e PDF; con i raggruppamenti ricomincia da 1 in ogni sede (o settimana, o famiglia), a scelta; totali e subtotali non si contano. Lo stesso in *Esporta elenco…*: colonna «N.» (numerica nell'Excel).

### Cosa salva PGS

`cral_sedi`, `cral_stati_evento` (0030: nome, colore, regola, attivo, ordine), `cral_parametri` (tessera e progressivi; dalla 0025 prefisso dei numeri e modelli di esportazione; dalla 0026 `tessera_vincolante`), `cral_tipi`, `cral_tipologie_prodotto`, `cral_soci` (nessun codice fiscale; dalla 0025 telefono, consensi, WhatsApp, esigenze alimentari), `cral_familiari_legami`, `cral_soci_tessere`, `cral_iniziative` (config in JSON validato dal server; `gruppi` fra SD, SE, EST, FAM e, dalla 0027, FEX; dalla 0030 `stato` riferito a `cral_stati_evento` e `copiato_da`), `cral_iniziative_partecipanti`, `cral_scelte` (dati in JSON validato contro la config; dalla 0030 anche la fonte `copia`), `cral_carichi`, `cral_richieste`, `cral_quote_anno`, `cral_quote` (dalla 0028 `stato` — dovuta, esente, non dovuta — e `motivo`), `cral_lotti` e `cral_lotti_variazioni` (0023; le variazioni si svuotano alla chiusura del lotto). Importi in centesimi interi.

Audit (entita' `cral`): `CRAL_FILE_LETTO`, `CRAL_IMPORT_ABBINAMENTO`, `CRAL_IMPORT_CONFERMATO`, `CRAL_PERSONA_CREATA` / `_MODIFICATA`, `CRAL_LEGAMI_FAMILIARE`, `CRAL_PERSONE_VALIDA` / `_RIFIUTA` / `_RIMETTI` / `_CESSA` / `_RIATTIVA`, `CRAL_SOCIO_RIAMMESSO`, `CRAL_TROVATO_IN_PGS`, `CRAL_SEDE_ASSEGNATA`, `CRAL_SEDE_*`, `CRAL_TIPO_*`, `CRAL_TIPOLOGIA_*`, `CRAL_PARAMETRI_TESSERA`, `CRAL_EVENTO_CREATO` / `_MODIFICATO` / `_ARCHIVIATO` / `_RIPRISTINATO`, `CRAL_PARTECIPANTI`, `CRAL_SCELTA`, `CRAL_SCELTE_IN_BLOCCO`, `CRAL_CARICO`, `CRAL_RICHIESTA` / `_MODIFICATA`, `CRAL_QUOTA_ANNO`, `CRAL_QUOTA_SOCIO`, `CRAL_TRATTENUTA_MESE`, `CRAL_QUOTA_STATO` (dalla 26.11.14.3: un rigo per socio, con l'ID e il passaggio di stato della quota); dalla 26.10.29 `CRAL_PERSONE_ELIMINA` / `_RIPRISTINA`, `CRAL_TIPOLOGIA_IN_BLOCCO`, `CRAL_PASSAGGIO_SOCIO_ESTERNO`, `CRAL_EXPORT_SOCI`, `CRAL_EXPORT_ARCHIVIO` (ambiente, sezioni, conteggi), `CRAL_LOTTO_T6`, `CRAL_LOTTO_T7`, `CRAL_EXPORT_QUOTE`, `CRAL_LOTTO_ARCHIVIO`, `CRAL_LOTTO_APPLICATO`, `CRAL_LOTTO_SCARTATO`; dalla 26.11.14.4 `CRAL_LOTTO_PROVA` (accettate, applicabili, problemi: l'applicazione provata e annullata); dalla 26.11.23 `CRAL_STATO_EVENTO_CREATO` / `_MODIFICATO`, `CRAL_STATI_EVENTO_ORDINE`, `CRAL_EVENTO_COPIATO` (origine, partecipanti e scelte riportate: solo conteggi).

## Sezione PDF Region Editor

*(in rollout — dietro kill-switch, non ancora attivo in produzione)*

Strumento admin per costruire **template di riconoscimento layout** dei cedolini: l'operatore disegna le regioni (anagrafica, voci) direttamente sul PDF renderizzato; il sistema le salva come template-come-dato riusabile dal parser per l'estrazione automatica.

- **Disegno regioni su canvas** (`PdfRegionEditorPage.tsx` + hook `usePdfDocument`) — render PDF via `pdfjs-dist` (canvas, pagina lazy/code-split: niente nel bundle principale finché un admin non apre lo strumento), coordinate salvate in **percentuale** — mai bytes/binary del PDF persistiti
- **Template versionati e immutabili** (tabella `templati_pdf_region`) — ogni modifica = nuova riga (versione+1) auto-attivata, predecessore disattivato in transazione (mai `UPDATE` in-place sui campi geometrici); `template_family_id` = lineage stabile fra versioni, indipendente dal nome (sopravvive a rinomina)
- **Vincolo "1 versione attiva per famiglia"** garantito a doppio livello — lock applicativo (`SELECT ... FOR UPDATE` su tutte le righe della famiglia, ordine deterministico per `id`: serializza i `PUT` concorrenti senza deadlock) **+** indice unico parziale DB-level `idx_pdf_region_one_active_per_family` (migrazione `0007`, garanzia strutturale indipendente dal codice applicativo)
- **Preview/estrazione** (`POST /:id/extract`) — testa il template su un PDF caricato senza persistere nulla; stesso hardening anti-abuso di `/certificati/parse` (validazione magic bytes `%PDF`, cap dimensione, mai scritto su disco)
- **Kill-switch** — `pdfRegionEditorEnabled` in `AppSettings` (default `false`), toggle admin in Impostazioni → Moduli; voce di navigazione e route nascoste finché disattivato (pattern identico a `turnstileEnabled`)
- **Accesso** — lista template in sola lettura per tutti (`pdf-region-templates`); editor di disegno regioni riservato agli admin (`pdf-region-editor`, route guard `user?.isAdmin`)

**API** (tutte sotto `/api/v1/pdf-region-templates`, JWT): `GET /` (lista, `?all=true` per includere versioni storiche), `GET /:id`, `POST /` (nuova famiglia), `PUT /:id` (nuova versione), `DELETE /:id` (admin, header `X-Confirm-Delete` — se elimini la versione attiva riattiva automaticamente quella restante con numero più alto, mai famiglie orfane), `POST /:id/extract` (preview, nessuna persistenza).

**Schema DB**: tabella, indici (incluso l'unico parziale "1 versione attiva per famiglia") e seed inclusi in `server/sql/setup.sql` (consolidato). Le migrazioni storiche `0006`/`0007` restano come riferimento del DB di produzione (nota: la `0007` usava `CREATE UNIQUE INDEX CONCURRENTLY`, da eseguire fuori transazione — irrilevante su installazione nuova).

**Nginx (deploy)**: il rendering PDF carica un Web Worker da `pdfjs-dist` — la CSP servita da Nginx per la SPA deve includere `worker-src 'self';` (assente di default, va aggiunta manualmente alla direttiva `Content-Security-Policy` nel vhost — il CSP di `@fastify/helmet` lato server **non** governa gli asset statici serviti da Nginx).

---

## Esporta e importa (file cifrato fra ambienti, dalla 26.11.14.4)

*Impostazioni → Esporta e importa*, **solo amministratori**. Porta i dati da un'installazione di PGS a un'altra (produzione ↔ pre-produzione, nei due versi) in un file cifrato `.pgsx`. Rotte `/api/v1/trasferimento` (`routes/trasferimento.ts`), regole pure in `server/src/lib/trasferimento.ts`, scheda in `client/src/components/trasferimento/EsportaImporta.tsx`. **In questa versione si trasferisce il CRAL**; le altre sezioni arrivano nei prossimi rilasci.

### Il file `.pgsx`

- **Cifrato per intero**: AES-256-GCM, chiave derivata dalla frase con Argon2id (64 MiB, 3 passate). In chiaro restano 33 byte tecnici (sigla, versione, sale, nonce), anch'essi protetti dal sigillo: ne' l'ambiente ne' il contenuto si leggono senza la frase.
- **La frase la genera il server** (5 gruppi di 5 caratteri, circa 123 bit), la mostra **una volta** e non la conserva: non c'e' modo di recuperarla. File e frase non vanno tenuti insieme.
- **Parametri di derivazione fissati dalla versione del formato**, mai letti dal file: un file ostile non puo' chiedere gigabyte di memoria prima di essere verificato. La decompressione ha un tetto (64 MB), il file anche (16 MB).
- Un bit cambiato, un file troncato o la frase sbagliata danno lo **stesso** rifiuto.
- `*.pgsx` e' in `.gitignore` e fra i file che il pre-commit rifiuta: sono dati, anche se cifrati.

### Esportare

Si scelgono le parti (sedi, parametri e tabelle, soci e familiari, quote, eventi) e si conferma con un **codice OTP nuovo**: un token di accesso rubato non basta a portarsi via i dati. Stesse difese del login (blocco dopo 5 errori, codice non riusabile); il codice usato per entrare non vale una seconda volta.

### Importare

1. Il file si carica **a pezzi** (384 kB): non dipende dai limiti di dimensione di nginx, Apache, ModSecurity o Cloudflare. Pezzi e contenuto vivono **in memoria**, per 15 minuti al massimo, visibili solo a chi li ha caricati; nulla tocca il disco.
2. Il server lo apre con la frase e verifica: **integrita'** (sigillo, impronta di ogni sezione contro il manifesto) e **schema**. Lo schema del file e quello di qui devono coincidere in due cose: le migrazioni registrate (versione e checksum) e la struttura reale del database letta dal catalogo (tabelle, colonne, tipi, chiavi, nomi dei vincoli). Se non coincidono il file e' **rifiutato** con la spiegazione, prima di leggere qualunque dato.
3. Il confronto prepara un **lotto da validare** nel modulo CRAL (provenienza *File cifrato*): record nuovi, modificati, in conflitto, bloccati; si accetta o si scarta anche un campo alla volta. Niente si cancella in arrivo, un valore vuoto non svuota.
4. **Prova** (`POST /cral/lotti/:id/prova`, disponibile per ogni lotto): il server applica **davvero** le variazioni accettate e poi **annulla tutto**. Dice in anticipo quali passano per intero, quali no e perche', e confronta prima e dopo i controlli che il database non fa da se' (soci dipendenti senza matricola in anagrafica, sedi citate dagli eventi, progressivi). Non scrive nulla, nemmeno l'esito sulle variazioni. Se un collega tiene occupati gli stessi dati rinuncia in 5 secondi (`OCCUPATO`).

5. **Applica tutto** (dalla 26.12.15, `POST /cral/lotti/:id/applica-intero` con `{ otp }`): un lotto da file cifrato si applica **solo per intero, in una sola transazione**. Prima va deciso tutto (nessuna variazione in attesa, le bloccate restano fuori: altrimenti `LOTTO_DA_DECIDERE`); poi serve un **codice OTP nuovo** (`403 OTP_NON_VALIDO`, `423 ACCOUNT_LOCKED`). Nella transazione: tempi massimi locali (`lock_timeout` 5 s, `statement_timeout` 40 s, sotto i 60 s del proxy), lucchetto del CRAL e **anagrafica bloccata in scrittura** fino al COMMIT (i controlli sulle matricole valgono fino alla fine), lo stesso motore della Prova, poi tre verifiche. **Tutte le variazioni passano per intero** (un errore o un campo cambiato nel frattempo annullano tutto); **nessun controllo di integrita' peggiora**; **quadratura**: per ogni tabella le righe aggiunte sono esattamente le variazioni *nuovo*/*conflitto* accettate. Se tutto torna: lotto chiuso e riga d'audit `CRAL_LOTTO_APPLICATO_INTERO` **nella stessa transazione dei dati** (o ci sono entrambi o nessuno). Se no: `ROLLBACK`, risposta `200` con `applicato: false` e il dettaglio (problemi, controlli, quadratura), lotto ancora aperto e decisioni intatte, audit `CRAL_LOTTO_APPLICA_ANNULLATA`. Collega che tiene occupati gli stessi dati: `409 OCCUPATO` dopo 5 s, nulla scritto. Un arresto del server a meta' (anche `kill -9`) non lascia nulla: lo fa PostgreSQL. Il vecchio *Applica* (parziale) resta vietato sui file cifrati (`LOTTO_SOLO_PROVA`); l'*Applica tutto* e' vietato sugli altri lotti (`SOLO_FILE_CIFRATO`).
6. **Primo popolamento**: se qui *Soci e familiari*, *Quote* o *Eventi* sono **vuote**, per quella sezione compare **Accetta tutte, comprese le delicate** (si conferma scrivendo `ACCETTO`; azione `accettaTutteComprese`, solo per file cifrati, la sezione vuota e' ricontrollata dentro la transazione: altrimenti `DESTINAZIONE_NON_VUOTA`; audit `CRAL_LOTTO_ACCETTA_COMPRESE`). Le bloccate restano fuori e si puo' ancora scartare una per una.

**Formato v2 dell'archivio** (dalla 26.12.15): in *Parametri e tabelle* viaggiano anche il **prefisso telefonico** e i **modelli di esportazione** (una variazione *Contatti · prefisso telefonico e modelli di esportazione*; un modello con colonne che qui non esistono non si accetta). Un file **v1** (26.12.12 e prima) si legge e si applica ancora e non tocca quei parametri; un file **v2** la 26.12.12 lo **rifiuta** (`CONTENUTO_NON_VALIDO`): si aggiornano **entrambi** gli ambienti prima di trasferire.

**Il trasferimento e' additivo**: niente si cancella in arrivo, un valore vuoto non svuota, un mese di quota o un importo gia' registrati qui restano (la correzione di un pagamento si fa a mano nei due ambienti).

**Procedura fra produzione e pre-produzione**: backup del database di arrivo → *Esporta* (OTP) nell'ambiente di partenza → *Importa* nell'altro con la frase → in *Da validare* decidere tutto (primo popolamento: *Accetta tutte, comprese le delicate*) → **Prova** → **Applica tutto** (OTP) → reimportare lo stesso file: **zero variazioni** = ambienti allineati → `pgs-diagnosi-trasferimento.sh`.

L'impronta dello schema non guarda il **testo** dei vincoli `CHECK` ne' le estensioni: PostgreSQL riscrive i `CHECK` a ogni dump e ripristino, e due ambienti identici risulterebbero diversi (verificato sui due server). Il modulo non usa funzioni XML ne' estensioni: il PostgreSQL di produzione e' compilato senza `libxml`.

Audit (entita' `trasferimento`): `TRASFERIMENTO_EXPORT` (file, dimensione, impronta, conteggi; mai la frase), `TRASFERIMENTO_FILE_APERTO`, `TRASFERIMENTO_FILE_RIFIUTATO`, `TRASFERIMENTO_CONFRONTO`; `OTP_CONFERMA_FALLITA` (entita' `users`); `CRAL_LOTTO_PROVA` (entita' `cral`).

`pgs-diagnosi-trasferimento.sh` (da root, sola lettura, stampa solo numeri) dice in che stato e' un ambiente prima di un trasferimento: pesi, cifratura dei campi protetti, riferimenti gia' orfani, contatori, limiti del proxy.

`pgs-diagnosi-ordini.sh` (da root, sola lettura, nessun nome ne' matricola) mostra gli eventi CRAL in modalita' Ordine: come sono impostati i prodotti, ordini e totali per prodotto, quali quantita' sono state chieste e da quante persone, pagati e consegnati, chiavi presenti nei dati delle scelte. Con un argomento filtra per titolo: `bash pgs-diagnosi-ordini.sh OLIO`.

---

## Setup sviluppo (da zero al `dev` in 5 passi)

**Prerequisiti:** Node.js ≥ 20, PostgreSQL ≥ 15

```bash
# 1. Clone + dipendenze (tutti i workspaces)
git clone <repo-url> payroll-gang-suite && cd payroll-gang-suite
npm install

# 2. Database — UN SOLO comando (setup.sql consolidato: ruolo, DB, 18 tabelle, seed)
psql -U postgres -v app_password='<password-sicura>' -f server/sql/setup.sql

# 3. Configura ambiente
cp .env.example .env
# compila: DB_PASSWORD (quella del passo 2), chiavi JWT, ENCRYPTION_KEY
# → generazione chiavi: sezione sotto. DB_SSL=false in locale.

# 4. Primo utente admin (genera admin-qr.html → scansiona → elimina il file)
npm run db:seed

# 5. Avvia (client :5173 + server :3001)
npm run dev
```

> Le migrazioni in `server/src/db/migrations/` sono **storico** del DB di produzione:
> già incluse in `setup.sql`, NON vanno eseguite su un'installazione nuova.
> Verificato colonna per colonna: le migrazioni `0001`–`0013` sono tutte dentro
> `setup.sql`, quindi **un fork parte operativo con quel solo comando**.
>
> `setup.sql` assegna anche la **proprietà** degli oggetti a `payroll_user`.
> Senza, le tabelle resterebbero di `postgres` e la prima migrazione con un
> `ALTER TABLE` verrebbe rifiutata con *must be owner of table*. Unica eccezione
> `audit_log`, che resta del superutente: il `REVOKE` sulla sua immutabilità vale
> solo finché l'applicazione non ne è proprietaria.
> (`npm run db:migrate` è deprecato: drizzle-kit non è configurato — il flusso è `setup.sql`.)

### Generazione chiavi

```bash
# JWT ES256 — chiave privata
openssl ecparam -genkey -name prime256v1 -noout | \
  openssl pkcs8 -topk8 -nocrypt -out /tmp/jwt_priv.pem
echo "JWT_PRIVATE_KEY_BASE64=$(base64 -w 0 /tmp/jwt_priv.pem)"

# JWT ES256 — chiave pubblica
openssl ec -in /tmp/jwt_priv.pem -pubout | base64 -w 0
# → JWT_PUBLIC_KEY_BASE64

# ENCRYPTION_KEY AES-256 (32 byte hex)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

rm /tmp/jwt_priv.pem
```

---

## Build produzione

```bash
npm run build           # Build client + server → dist/
npm run build:server    # Solo server
npm run build:client    # Solo client
npm run typecheck       # TypeScript check (no emit)
```

---

## Deploy

L'applicazione gira dietro reverse proxy, con PostgreSQL e un process manager
Node. **Le guide di installazione, gli script di aggiornamento e la
configurazione dei singoli ambienti non fanno parte di questo repository**:
sono il runbook di una specifica installazione e vivono nella documentazione
operativa interna. Chi vuole eseguire il progetto trova tutto il necessario in
*Setup sviluppo* e in `.env.example`.

**Dopo ogni aggiornamento**: `bash pgs-verifica-client.sh https://indirizzo-di-pgs`
(sola lettura, da qualunque macchina con `curl`). Controlla due cose:
- che `index.html` non resti a lungo nella cache del browser (consigliato
  `Cache-Control: no-cache`: altrimenti chi ricarica dopo un deploy riprende la
  versione vecchia);
- che tutti i file JavaScript e CSS, comprese le pagine caricate a richiesta,
  rispondano `200` con il tipo giusto.

Chi aveva PGS aperto da prima dell'aggiornamento, alla prima pagina caricata a
richiesta vede «È uscita una versione nuova di PGS» e ricarica.

---

## Banner d'ambiente (dalla 26.11.14)

Fuori produzione una linea colorata di 3 px sul bordo superiore, con una piccola linguetta al centro, dice dove ci si trova; host, versione e nota sui dati sono nel suggerimento della linguetta. Non si chiude. Nessuna configurazione: l'ambiente si ricava dall'host.

| Host | Ambiente | Cosa si vede |
|---|---|---|
| `fabriziopapa.com`, `www.fabriziopapa.com` | produzione | niente (nessun elemento nel DOM) |
| `pre.fabriziopapa.com` | pre-produzione | linea ambra con linguetta «PRE», `[PRE]` nel titolo della scheda, bollino ambra sulla favicon |
| qualsiasi altro (mirror, `*.cpanel.site`, `localhost`) | non identificato | linea rossa con linguetta «TEST», `[TEST]` nel titolo, bollino rosso |

- **Regola prudente**: e' produzione *solo* un host dell'elenco; un host sconosciuto mostra il banner.
- **Client** (`utils/ambiente.ts`, `components/AmbienteBanner.tsx`): guarda `window.location.hostname` prima del primo render, quindi il banner c'e' gia' nella pagina di login e non provoca salti. Lo spazio e' riservato con la variabile CSS `--pgs-env-h` (0 in produzione) e le classi `.pgs-h-schermo`, `.pgs-min-h-schermo`, `.pgs-sotto-banner`.
- **Server** (`lib/ambiente.ts`): applica la stessa tabella al **primo `CLIENT_ORIGIN`**, cioe' l'host dei link nelle email. Fuori produzione l'oggetto inizia con `[PRE-PRODUZIONE]` (o `[NON PRODUZIONE]`) e il corpo ha una fascia d'avviso.
- Le due tabelle (client e server) devono restare identiche: lo verifica un test del client. Per aggiungere un host si modificano entrambe.
- Non c'entra con `PGS_AMBIENTE`, che resta solo il nome dell'ambiente negli archivi CRAL.

---


## Variabili Ambiente

Copiare `.env.example` → `.env`. Valori obbligatori:

| Variabile | Descrizione |
|---|---|
| `DB_HOST/PORT/NAME/USER/PASSWORD` | Connessione PostgreSQL |
| `DB_SSL` | `true` in produzione (default), `false` per dev locale senza TLS |
| `DB_POOL_MAX` | Numero massimo connessioni pool (default 10) |
| `JWT_PRIVATE_KEY_BASE64` | Chiave privata ES256 (Base64) |
| `JWT_PUBLIC_KEY_BASE64` | Chiave pubblica ES256 (Base64) |
| `JWT_ACCESS_EXPIRES` | Scadenza access token (default `15m`) |
| `JWT_REFRESH_EXPIRES` | Scadenza refresh token (default `7d`) |
| `ENCRYPTION_KEY` | 32 byte hex — AES-256-GCM per TOTP secret e cache CF familiari |
| `CLIENT_ORIGIN` | URL frontend, virgola-separati per multi-origine (CORS) |
| `SMTP_HOST/PORT/USER/PASS` | Credenziali server email (opzionale) |
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile (opzionale) |
| `CINECA_BASE_URL/TENANT/USER/PASSWORD` | Integrazione CINECA CSA-WS (opzionale — le route `/cineca/*` rispondono `503` se assenti) |
| `CINECA_GROUPS` | Gruppi richiesti nel token CSA-WS (default `familiari,sge`) |
| `PARENTELA_FIGLIO` | Codice `rapportoParentela` per figlio/figlia (default `FG`) |
| `CINECA_PROXY_URL` | Reverse proxy in Italia per CSA-WS (opzionale) — necessario se il server è fuori UE (CINECA geo-blocca gli IP extra-UE). Attivazione runtime dal toggle *Proxy Italia per API CINECA* in Impostazioni → Moduli. Il setup del proxy e' nella documentazione operativa interna. |
| `CINECA_PROXY_SECRET` | Secret condiviso (≥32 char) inviato al proxy come header `X-Proxy-Auth` |
| `RATE_LIMIT_USER_MAX` | Richieste al minuto per utente autenticato (default 300, dalla 26.12.09). Le anonime restano a `RATE_LIMIT_MAX` per IP (default 100) |
| `PGS_AMBIENTE` | Nome dell'ambiente negli archivi CRAL esportati e nei nomi dei file (opzionale; senza, il dominio). Es. `PROD`, `PRE` |

---

## Sicurezza

- Auth passwordless: TOTP (RFC 6238) + JWT ES256 asimmetrico
- Replay OTP prevenuto con `claimOtpToken()` — UPDATE atomico su DB (no race condition)
- Brute-force TOTP: lockout 15 min dopo 5 tentativi, contatore incrementato atomicamente
- Refresh token: Argon2id hash (32 MB, timeCost 2), selector O(1) per lookup, rotazione ad ogni uso
- Cookie: `HttpOnly` + `Secure` + `SameSite=Strict`
- TOTP secret cifrati a riposo con AES-256-GCM
- Rate limiting globale per **utente** con token valido (`RATE_LIMIT_USER_MAX`, default 300 req/60s) e per **IP reale** sulle richieste anonime (`RATE_LIMIT_MAX`, 100 req/60s), con risposta 429 e riga `RATE_LIMIT_SUPERATO` nell'Audit (dalla 26.12.09); auth invariato (5 req/300s per IP, refresh 30 req/300s)
- Cloudflare Turnstile su login e attivazione (fail-closed): ogni rifiuto finisce nel log PM2 come `Turnstile: verifica rifiutata` con il motivo (`missing_token`, `http_<n>`, `rejected` + `error-codes`, `timeout_<ms>ms`, `network:<codice>`)
- Audit log append-only per login, CRUD bozze, import, settings, gestione utenti
- Validazione strutturale JSONB `dati` bozze con `BozzaDatiSchema` (Zod) lato server
- Whitelist chiavi `app_settings` — rifiuta chiavi non consentite (SEC-H04); `csvDecimaleVirgola` accetta solo `true`/`false` (400 altrimenti)
- MIME injection prevention su corpo email (strip `\r`)
- CSV injection prevention su export ricerca (neutralizzazione `=`, `+`, `-`, `@`)
- `clearAuth` resetta tutti i campi PII dallo store client al logout/scadenza token

---

## Changelog


> Convenzione versioni: **AA.MM.GG del giorno di rilascio** (es. `26.12.13`); i rilasci successivi nello stesso giorno aggiungono un progressivo: `.1`, `.2`, `.3` (es. `26.12.13.1`). Gli aggiornamenti di **sicurezza** usano il suffisso **`.S`** (es. `26.08.08.S`) per distinguerli dai rilasci funzionali. Il numero e' solo informativo: nessuna parte di PGS confronta le versioni (il server lo scrive nei file di trasferimento e negli archivi CRAL solo per mostrarlo). Fra il 12 e il 13/12/2026 quattro versioni sono uscite con un numero non legato alla data: il numero corretto e' indicato accanto al titolo.

### 26.12.13.1
**Contrasto del testo: i grigi «di servizio» si leggono (WCAG 1.4.3)**

- **Due grigi ridefiniti solo come colore del testo e dei segnaposto** (`client/tailwind.config.ts`, `textColor` e `placeholderColor`): `text-slate-500` → `#8999ae`, `text-slate-600` → `#8292a7`, sulla stessa tinta di prima. Almeno 4,5:1 su tutti gli sfondi scuri dei riquadri (`slate-950`, `slate-900`, `slate-800`). Prima: da 1,93 a 4,24:1. Sfondi e bordi `slate-500`/`600` (367 usi) restano identici; i 803 punti del codice non cambiano. **Su fondo bianco questi due grigi non vanno usati** (2,9 e 3,2:1).
- Quattro ritocchi: frase sui cookie nella pagina di accesso (`slate-700`, 1,95:1 → `slate-500`); frecce ⇅ delle colonne ordinabili inattive (`slate-700` → `slate-600`); «Oggetto:» nell'anteprima mail dei Versamenti, unico grigio su bianco (`slate-500` → `gray-500`, 4,83:1 come prima); conteggio della scheda attiva dei Capitoli (sfondo `slate-700`, → `slate-300`). `text-slate-700` resta tenue per i separatori decorativi.
- Cosa si vede: titoli di sezione del menu, versione, «Privacy & Cookie», note sotto i titoli, etichette dei campi, segnaposto e valori a zero piu' leggibili; i livelli di grigio sono piu' vicini fra loro.
- Verifiche, confronto con la 26.12.16: testi sotto soglia **209 → 0** in 29 schermate vuote e **462 → 4** in 26 scenari con dati inventati e modali aperte (i 4 restanti non dipendono dai grigi e sono identici prima e dopo); CSS compilato diverso solo in 14 regole di colore del testo (+1 nuova, `text-gray-500`); posizioni e dimensioni di ogni elemento identiche; analisi di tutti i file col compilatore TypeScript (sfondi possibili anche condizionali e al passaggio del mouse: nessuna combinazione peggiorata; 33 stati che cambiano solo il colore, tutti con un altro segnale gia' presente); PDF invariati. Typecheck, test client 155, build. Server e database invariati, nessuna migrazione.

### 26.12.16 (13/12/2026; secondo la convenzione: 26.12.13)
**Accessibilita' e caricamento delle pagine (dal report Modern Web Guidance del 13/12)**

- **Accesso**: etichette collegate ai campi Email e Codice OTP (anche nel primo accesso); l'aiuto «Il codice si aggiorna ogni 30 secondi» e' associato al campo; gli errori si annunciano (`role="alert"`). Focus iniziale, invio automatico a 6 cifre e `autocomplete` invariati.
- **Barra laterale sul telefono** (`Layout.tsx`): a menu chiuso le voci non sono piu' raggiungibili col Tab (prima si attraversavano 13 voci invisibili); aperto, il resto della pagina e' inerte, il focus va sulla prima voce, Esc o un tocco sul fondo chiudono e riportano il focus sull'hamburger, scelta una voce il focus va sul contenuto. Hamburger con nome, `aria-expanded`, 40 px (44 al tocco). Allargando la finestra col menu aperto il menu si chiude (prima si riapriva da solo restringendo). *Privacy & Cookie* dal menu chiude il menu. Desktop invariato.
- **Navigazione**: «Vai al contenuto» come primo Tab (visibile solo da tastiera, sotto il banner d'ambiente), `aria-current` sulla voce attiva, nomi ai due `<nav>` (*Menu principale*, *Percorso*).
- **Notifiche** (`ToastManager.tsx`, stessa `showToast`): annunciate dagli screen reader con due regioni live sempre presenti; **errori e avvisi restano finche' non si chiudono**, info e successi 8 s con il tempo fermo col mouse sopra o il focus dentro; al massimo 5 visibili; × con nome. Sul telefono non sono piu' tagliate a sinistra. Montate in `main.tsx`: l'avviso «Errore server temporaneo» all'avvio ora si vede (prima andava perso perche' la pagina di accesso non le aveva).
- **Caricamento**: Impostazioni, Utenti, Audit, Certificati, template certificati, Verifica liquidato, Certificati PDF, Emolumenti e Versamenti si caricano a richiesta. Blocco iniziale **719 → 341 kB (185 → 86 kB gzip)**; per aprire la Dashboard si scaricano 480 kB invece di 850. Nuovo `CaricaPagina.tsx`: se dopo un aggiornamento un file a richiesta non c'e' piu', «E' uscita una versione nuova di PGS» col menu ancora usabile (prima «Errore imprevisto» a tutto schermo); anche un errore in una pagina resta dentro il guscio.
- **Tema e movimento**: `color-scheme: dark` (caselle di spunta, pulsanti di scelta, elenchi dei menu a tendina, caricamento file e barre di scorrimento ora scuri), `theme-color`; con *movimento ridotto* attivo nel sistema niente animazioni ne' transizioni, gli indicatori di attesa continuano a girare; altezza del guscio in `dvh` (sul telefono il fondo non finisce sotto la barra del browser). Il foglio del PDF resta chiaro (`color-scheme: light`, PDF identico).
- Nuovo `pgs-verifica-client.sh` (sola lettura): cache di `index.html` e risposta di tutti i file JS/CSS.
- `pgs-verifica-client.sh`, correzione dopo il rilascio: lo stato HTTP si legge dalla risposta del sito anche dietro un proxy (prima un 403 del filtro d'accesso risultava OK, con «0 file controllati»). Se `index.html` non risponde 200, o non cita nessun file `/assets/`, lo script lo segnala ed esce con errore.
- Verifiche: typecheck, test client 155/155, build. Confronto in Chrome della 26.12.15 e della 26.12.16 con le stesse risposte simulate del server: 13 pagine a 1280 e 390 px con testo e chiamate identici e nessun errore; pagina di accesso e PDF identici pixel per pixel; 45 prove di comportamento (accesso, menu, tastiera, notifiche, movimento ridotto, file a richiesta mancante). Server e database invariati, nessuna migrazione.

### 26.12.15 (12/12/2026; secondo la convenzione: 26.12.12.2)
**CRAL fra produzione e pre-produzione: applicazione per intero in una transazione, export in chiaro disattivato**

- **Applica tutto** per i lotti arrivati da file cifrato (*Impostazioni › Esporta e importa* → *Da validare*): una sola transazione, tutto o niente, con codice OTP nuovo. Si annulla tutto se una variazione non passa per intero, se un controllo di integrita' peggiora o se le righe aggiunte non tornano con quelle attese (quadratura per tabella). Chiusura del lotto e audit nella stessa transazione dei dati. Anagrafica bloccata in scrittura fino al COMMIT; lucchetto del CRAL; tempi massimi locali (5 s / 40 s). Esito a video con problemi, controlli e quadratura, leggibile anche sul telefono.
- **Primo popolamento**: *Accetta tutte, comprese le delicate* per soci, quote ed eventi solo se qui la sezione e' vuota e il lotto viene da file cifrato; si conferma scrivendo `ACCETTO`.
- **Archivio v2**: viaggiano anche prefisso telefonico e modelli di esportazione. I file v1 restano leggibili; la 26.12.12 non legge i v2.
- **Export in chiaro disattivato** (`410`): fra ambienti si passa solo dal file cifrato. Il caricamento dei vecchi `.json` resta.
- **Prova**: il messaggio dice anche quando il problema e' un controllo di integrita' (prima diceva «0 variazioni non passano»).
- Server: `PgCralRepository.applicaLottoIntero`, `POST /cral/lotti/:id/applica-intero`, azione `accettaTutteComprese`, `vuote` in `GET /cral/lotti/:id`, codici `SOLO_FILE_CIFRATO`, `LOTTO_DA_DECIDERE`, `NIENTE_DA_APPLICARE`, `DESTINAZIONE_NON_VUOTA`. Nessuna migrazione.
- Verifiche su PostgreSQL vero con due database e dati inventati (274 persone, 210 quote, 6 eventi): pre → prod vuota applicato per intero (491 variazioni in 2 s) e contenuto identico colonna per colonna; reimportazione con zero variazioni; verso opposto; errore forzato all'ultimo passo, dato cambiato nel frattempo, collega col lucchetto, anagrafica in scrittura, `kill -9` del server a meta', schema diverso, matricole assenti dall'anagrafica: in tutti i casi nulla scritto e lotto intatto. Regressione con la 26.12.12 affiancata: 47 GET su 49 identiche (le 2 differenze sono quelle volute), archivio in chiaro, T6, T7 e file cifrato v1 con lotti, Prova, Applica e dati identici. Test: server 221 (220 superati, 1 saltato), client 155, typecheck e build; Chromium a 390 e 1366 px.

### 26.12.12 (12/12/2026; secondo la convenzione: 26.12.12.1)
**Nel file HR solo l'ID provvedimento, obbligatorio con numero o data**

- **File HR** (voci variabili: *CSV HR* in alto e nella barra in fondo, download del gruppo, Viewer): nelle colonne del provvedimento esce **solo l'ID** a 9 cifre; tipo, numero e data **mai**. Restano salvati nel gruppo per la comunicazione PDF.
- **ID obbligatorio con numero o data**: se un gruppo con nominativi ha numero o data del provvedimento e non l'ID, il file non si crea. Si apre *File HR non creato: manca l'ID provvedimento* con l'elenco preciso dei gruppi (colore, nome, voce, competenza, nominativi, «tipo 029 numero 125811 del 03/09/2026 — manca l'ID») e **Inserisci ID** per ciascuno: apre la form del gruppo sulla scheda *Provvedimento* con il cursore sull'ID. La finestra si aggiorna a ogni inserimento; a elenco vuoto, *Crea file HR*. Nel Viewer (liquidazioni archiviate) la finestra spiega di ripristinare la liquidazione dalla Dashboard e non crea il file.
- **Senza provvedimento**: colonne vuote, nessun blocco, come prima. I gruppi senza nominativi non bloccano (non producono righe).
- **Form del gruppo, scheda Provvedimento**: nota fissa che spiega la regola; etichetta *obbligatorio: ci sono numero o data* accanto all'ID quando serve, con avviso se manca; riga di stato su cosa uscirà nel file. ID e tipo/numero/data sempre modificabili insieme: **sparisce** l'interruttore *Conserva numero e data insieme all'ID* (si conserva sempre; `conservaEstremiProvvedimento` resta nei dati, sempre `true`). Il gruppo si salva anche senza ID.
- **Card del gruppo**: badge *ID provv. mancante* quando il file sarebbe bloccato; cliccandolo si apre la form sull'ID.
- **Cosa cambia rispetto alla 26.12.09**: un gruppo con numero e/o data e senza ID prima usciva con gli estremi (`;029;125810;2026-09-02`), ora blocca il file. Un gruppo con il **solo tipo** prima usciva `;029;;`, ora `;;;`. Tutti gli altri casi (ID, ID con estremi, nessun provvedimento, placeholder di soli zeri) danno un file **identico byte per byte**.
- Regola unica in `client/src/utils/provvedimento.ts` (`idProvvedimentoRichiesto`, `idProvvedimentoMancante`, `provvedimentoPerFileHr`, `gruppiSenzaIdProvvedimento`, `IdProvvedimentoMancanteError`); `buildCsvRows` rifiuta un gruppo da bloccare come seconda barriera. Nuovo `components/editor/ProvvedimentoMancanteModal.tsx`; il file HR dell'editor e del gruppo si crea in un solo punto (`EditorPage.richiediFileHr`). Area Emolumenti invariata (file proprio, solo estremi). Server e database invariati, nessuna migrazione.
- Test: client 155 (nuovi casi in `provvedimento.test.ts`; `csvDecimale.test.ts` aggiornato: il gruppo di prova ha ora l'ID), server 217 (216 superati, 1 saltato), typecheck e build. Confronto con la 26.12.09 su 9 casi di provvedimento. Prova in Chromium con dati inventati, 22 controlli: badge, scarico del gruppo senza blocco e con blocco, elenco preciso, *Crea file HR* disabilitato, form sulla scheda giusta con il cursore sull'ID, file letto (solo ID o colonne vuote, 14 righe), estremi conservati, Viewer senza file, telefono a 390 px.

### 26.12.09 (12/12/2026; secondo la convenzione: 26.12.12)
**Rate limit per utente, 429 vero e incolla elenco in una sola richiesta**

Nasce dall'errore `INTERNAL_SERVER_ERROR` di stamattina su una bozza da 105 nominativi: l'incolla elenco chiedeva il ruolo alla data **una richiesta per nominativo**, superava il limite di 100 richieste al minuto e i salvataggi del minuto successivo venivano respinti, mostrati come errore interno.

- **Incolla elenco** (finestra Nominativo, `NominativoFormModal.tsx`): il ruolo alla data di competenza si chiede con **una sola** `POST /anagrafiche/ruolo-at-bulk`, come fa gia' *Aggiorna Ruolo*, invece di una `GET /ruolo-at` per riga. Regole invariate (un risultato aggiorna il ruolo, nessuno lascia quello dell'anagrafica, piu' di uno si ignora). Se la richiesta fallisce non si tace piu': avviso «Ruoli alla data non verificati: dopo l'inserimento usa «Aggiorna Ruolo»» e le righe restano col ruolo dell'anagrafica.
- **Limite superato = 429**, non piu' 500: l'`errorResponseBuilder` del limite globale non restituiva `statusCode`, `@fastify/rate-limit` 10 lancia quell'oggetto e l'error handler lo trattava come errore interno (`log.error` e `INTERNAL_SERVER_ERROR`). Ora 429 `RATE_LIMIT_EXCEEDED` con `Retry-After`. Nel salvataggio della bozza il messaggio dice «Troppe richieste in poco tempo: la bozza non e' stata salvata. Riprova fra N secondi».
- **Limite per utente**: con un token d'accesso dalla firma valida il contatore e' per utente, `RATE_LIMIT_USER_MAX` (nuova, default **300 al minuto**); senza token, o con token falso o scaduto, per IP reale (`CF-Connecting-IP`) a `RATE_LIMIT_MAX` (100). Qui si verifica solo la firma: autenticazione e blocklist restano in `authenticate`. Il plugin e' registrato dopo la composition root (serve `authService`) e sempre prima delle rotte (`lib/rateLimit.ts`, `app.ts`).
- **Chi sfora finisce nell'Audit**: azione `RATE_LIMIT_SUPERATO` («Limite richieste superato») con utente (vuoto per le anonime), IP reale, metodo, percorso della rotta (es. `/api/v1/bozze/:id`, senza query string ne' valori), limite e finestra. Al massimo **una riga per utente o IP al minuto**, perche' una raffica non riempia `audit_log`; la scrittura non blocca la risposta. Anche un avviso nel log PM2.
- Login e refresh: **stessi limiti** (5 ogni 5 minuti per il login, 30 ogni 5 minuti per il refresh, per IP). Unica differenza: oltre il limite del refresh la risposta era **500** (la regola dedicata passa anche dal limite globale, col suo builder difettoso) e ora e' **429** con `Retry-After`, che il client gestisce gia' con l'avviso e il nuovo tentativo invece di «Errore server temporaneo».
- Database invariato (nessuna migrazione). Nessuna variabile obbligatoria nuova nel `.env`.
- Test: server 217 (216 superati, 1 saltato, 0 falliti; nuovo `lib/rateLimit.test.ts`), typecheck e build. Prova del plugin con la configurazione di `app.ts`: 100 anonime poi 429 con `Retry-After`; utente a 300 poi 429; un secondo utente dallo stesso IP non ne risente; token falso sul contatore dell'IP; una sola riga d'audit per chiave. Nella riga d'audit, limite e finestra sono quelli della rotta quando ne ha uno suo (refresh: 30 / 300 s).
- **Regressione end-to-end** contro la 26.12.06.S sullo stesso database (dati inventati, PostgreSQL 16): 50 `GET` confrontate, identiche a meno del numero di versione; stessa bozza dopo la stessa `PUT` da 105 nominativi; `ruolo-at` e `ruolo-at-bulk` identici per 120 persone, con e senza data; login identico. Nel browser (Chromium) l'incolla da 105 righe sulla 26.12.06.S rifa' l'incidente (105 richieste, 14 respinte in silenzio, salvataggio 500, e al salvataggio successivo un ruolo attuale al posto di quello alla data); sulla 26.12.09 una sola richiesta, salvataggio 200, 105 ruoli giusti alla data; con il contatore esaurito apposta compaiono l'avviso sui ruoli e il messaggio «Riprova fra N secondi».

### 26.12.06.S
**Sicurezza: dipendenze vulnerabili aggiornate, riuso dei refresh token, IP reale nell'audit, tag GCM**

Esito dell'audit del 2026-12-06, condotto su una copia locale con dati inventati.

- **Dipendenze** (`npm audit --omit=dev`: da 1 critica, 5 alte, 1 media, 1 bassa a **0**):
  - server: `xlsx` 0.18.5 → **0.20.3** dal CDN ufficiale SheetJS (Prototype Pollution e ReDoS; npm non ha versioni corrette), `drizzle-orm` 0.40 → **0.45.4** (SQL injection negli identificatori), `nodemailer` 6 → **10.6.3** (SMTP command injection, destinatario su dominio errato), `zod` 3 → **4.6.7** (esaurimento memoria), `fastify` 5.12.5 → **5.12.8**, `fast-uri` (transitiva) aggiornata;
  - client: `jspdf` 2.5 → **4.2.1** (DoS/ReDoS, porta con se' `dompurify` corretto).
  - Adattamenti per drizzle-orm 0.45: dalla 0.44 ogni errore del database arriva come `DrizzleQueryError`, con **i valori della query nel messaggio** (matricola, nominativo, periodo…) e il codice SQLSTATE spostato in `cause`. `lib/erroreDb.ts` lo riporta al messaggio di PostgreSQL con codice e query senza valori: il logger lo applica a ogni chiamata (`app.ts`, hook `logMethod`), `import_log` lo usa per il messaggio dell'import anagrafiche fallito, e la nota d'errore dei lotti CRAL riprende il codice da `cause`. Si toglie anche `detail` di PostgreSQL, che contiene i valori della riga («Key (…)=(…) already exists»): restano codice, vincolo e tabella. `POST /auth/refresh` risponde solo con i suoi codici (`INVALID_REFRESH_TOKEN`, `TOKEN_THEFT_SUSPECTED`, `USER_INACTIVE`, altrimenti `REFRESH_FAILED`): rimandava il messaggio dell'errore, che con drizzle 0.45 conteneva la query SQL, e bastava un cookie con `%00`, senza login, per ottenerlo.
  - Adattamenti per zod 4: `z.record()` vuole la chiave esplicita (`trasferimento.ts`, `emolumenti.ts`, `settings.ts`). Gli id si validano con **`z.guid()`** al posto di `z.string().uuid()` (37 punti in 13 file): in zod 4 `.uuid()` accetta solo UUID conformi alla RFC e avrebbe rifiutato i template di certificato predefiniti di `setup.sql` (`…0c0001`, `…0c0002`), bloccando `GET /templati-certificato/:id`, `POST /certificati` e `POST /pdf-region-templates`. `z.guid()` ripete il controllo di zod 3; `idFissi.test.ts` vieta `.uuid(` nei sorgenti e verifica tutti gli id fissi degli SQL. I tre `.partial()` (stati evento, unita' CRAL, templati) non hanno `.default()`, quindi il cambio di zod 4 sui default nei campi opzionali non li tocca. Per nodemailer 10: tipo `Transporter` importato per nome (`mailerService.ts`).
- **Riuso dei refresh token** (`lib/refreshRiuso.ts`, `AuthService.#rilevaRiuso`, `IRefreshTokensRepository.findBySelector`): un token gia' ruotato e ripresentato oltre **60 s** (tolleranza per le schede aperte insieme) revoca **tutte** le sessioni dell'utente e scrive `REFRESH_TOKEN_REUSE_DETECTED` nell'audit. Serve la verifica Argon2 del token: un selector indovinato non basta a far scattare la revoca. La revoca di massa (anche quella gia' esistente per il furto sospetto) ora **cancella** le righe dei token: se restassero revocate, l'altro dispositivo dell'utente ripresentando il suo token farebbe scattare una nuova revoca di massa, e cosi' via a catena.
- **IP reale nel registro di audit**: tutte le rotte usano `clientIp()` (`CF-Connecting-IP`) al posto di `request.ip`, che dietro Cloudflare e' pilotabile con `X-Forwarded-For` (60 punti in 13 file di `routes/`; prima la correzione SEC-A5 copriva solo l'autenticazione).
- **AES-256-GCM**: `cryptoService.decrypt` accetta solo tag da 16 byte (`authTagLength`), cosi' un tag troncato non si puo' falsificare per tentativi; stessa opzione in `lib/trasferimento.ts`. La lunghezza dell'IV non si controlla: un dato cifrato in passato con un IV diverso resta leggibile.
- **`PUT /templati-certificato/:id`** con id inesistente risponde **404** `TEMPLATE_NON_TROVATO`, come `GET /:id` (prima 500).
- Database invariato (nessuna migrazione). Nessun cambiamento visibile nell'interfaccia.
- Test: server 212 (211 superati, 1 saltato, 0 falliti; nuovi `refreshRiuso.test.ts`, `idFissi.test.ts` e `erroreDb.test.ts`), client 147, typecheck e build in Node 24 su Linux. Su copia locale: login, rotazione e riuso del refresh token (entro e oltre la tolleranza, senza revoche a catena tra dispositivi), audit con `CF-Connecting-IP`, tag GCM da 4 byte rifiutato e IV da 16 byte ancora leggibile, scansione OWASP ZAP autenticata senza esiti negativi. Confronto con la 26.12.05.2 sullo stesso database: stesse risposte delle API (cambiano solo i testi dei messaggi di validazione, che il client non mostra), stessi fogli Excel/CSV letti e scritti, stessi PDF degli allegati versamenti, stessa email di attivazione (MIME identico), stesso certificato .docx dal template predefinito, stessa configurazione da `.env`; nei log nessun valore delle query.

### 26.12.05.2
**Modulo CRAL: nominativo sempre in vista, anche sul computer, mentre si scrivono quantita' e versato**

- **Colonna del nominativo ferma a sinistra** su computer e telefono nelle tabelle in cui si scrive: persone degli eventi (scelta, senza scelta, ordine: quantita', versato, restituito, consegnato), iscritti dei campi estivi (settimane, versato; anche la riga del socio o dipendente di riferimento, con i suoi tag che scorrono) e richieste del cinema (persona ferma, la data scorre sotto). L'intestazione resta ferma in alto come prima.
- **Riga evidenziata**: quella sotto il mouse e quella in cui si sta scrivendo si colorano per intero, nome compreso (sul telefono, dove il mouse non c'e', conta la seconda).
- **Mai un importo mezzo coperto**: scorrendo di lato (dito, rotella, «‹ ›») la tabella si ferma sempre all'inizio di una colonna, subito dopo il nome, anche in fondo a destra (si aggiunge lo spazio che manca). Un campo raggiunto col Tab o col fuoco viene portato in vista fuori dalla colonna ferma. Il bordo sinistro non sfuma piu' (c'e' l'ombra della colonna ferma) e la «‹» sta subito dopo il nome.
- Client: `components/Scorrevole.tsx` (colonna ferma: aggancio alle colonne, spazio in fondo, freccia), `index.css` (`.pgs-snap`), `cral/ui.tsx` (`thFermo`, `rigaFerma`, `rigaFerma2`), `IniziativeTab.tsx`, `Turni.tsx`, `Magazzino.tsx`. Le altre tabelle di PGS non cambiano (l'aggancio si accende solo se c'e' una colonna ferma). Server e database invariati.
- Test: client 147, typecheck e build. Ordini, campi estivi e cinema provati in Chrome a 390 e 1280 px con dati inventati: nome fermo, nessuna colonna mezza coperta a varie posizioni e in fondo, campo col fuoco fuori dalla colonna ferma, riga evidenziata, pagina senza scorrimento orizzontale.

### 26.12.05.1
**Modulo CRAL: righe degli ordini allineate, pagina dell'evento e unita' di misura sul telefono**

- **Righe degli ordini** (pagina dell'evento *Ordine*): tutte le celle partono dall'alto e nome, tessera, sede e totale stanno sulla linea delle caselle della quantita', anche quando sotto ci sono i tag (da pesare, reale, € a mano, confezioni) o il restituito. «€ a mano…» sotto il tag delle confezioni. Nel totale prima il netto e sotto, barrato, il lordo prima dello sconto.
- **Telefono** (sotto i 768 px): nella tabella delle persone degli eventi a scelta, senza scelta e a ordine la colonna del nome resta ferma a sinistra mentre si scorre di lato; tessera e sede di lavoro non si mostrano (restano nella scheda del socio); casella «Consegnato» piu' grande (24 px). *Parametri › Unita' di misura*: senza la colonna del codice (mostrato accanto al nome se diverso dal simbolo), «attiva» e «di partenza» sotto la descrizione. Schermo da computer invariato.
- Client: `IniziativeTab.tsx`, `ParametriTab.tsx`. Server e database invariati (nessuna migrazione).
- Test: client 147, typecheck e build. Pagina dell'evento, riquadro del peso, quote e *Parametri* provati in Chrome a 390, 768 e 1600 px con dati inventati: nessuno scorrimento orizzontale della pagina, solo la tabella scorre.

### 26.12.05
**Modulo CRAL: unita' di misura flessibili, versato in parte o in piu' con il restituito, prezzo a misura e prezzo definitivo, conguagli, tracciato T8**

- **Unita' di misura in Parametri**: grandezza, valore nell'unita' base, decimali, confezioni. Pezzo, cassetta, kg, etto, grammo, litro, centilitro e millilitro di partenza; se ne aggiungono altre (quintale, bottiglia, metro…). Le quantita' si scrivono anche con l'unita' accanto e si convertono nella stessa grandezza (maschera, pagina dell'evento, T3, T8). I codici di prima restano: nessun evento cambia.
- **Versato, restituito, saldo** in ordini, campi estivi, biglietti e quote: totale unico (`+8` si somma), «Salda», saldo colorato (manca / saldato / in piu' / restituiti), restituito su chi ha versato in piu'. Riquadri e filtri nuovi. Quote: «importi…» per rate e unica soluzione a mano (anche parziali o in piu') e restituito. Il vecchio «pagato» vale «versato = dovuto».
- **A misura**: quantita' reale dopo il taglio (somma dei pezzi, altra unita'), tag «da pesare» / «reale», totale «stima» finche' manca. **Prezzo definitivo** della fattura nel prodotto. **Importo a mano** per collo. Previsto e definitivo nei riquadri, nella tabella e nei report.
- **Report**: «Conguagli» (nuovo: da dare e da restituire, per sede); *Ordini per persona* con previsto, versato e saldo al posto di «Pagato»; *Ordine al fornitore* con «Reale» e importi definitivi; colonna «reale» nelle quantita' per sede; quote, campi e biglietti con versato, restituito e saldo.
- **Tracciato T8** «Pesi e importi definitivi» (*Eventi › apri › Importa pesi e importi*), con il modello Excel «con chi ha ordinato» (l'ordinato gia' scritto, per riferimento) e la voce nelle *Guide*. T3: PAGATO = SI scrive il versato.
- **Migrazione `0032_cral_unita_versamenti.sql`**: tabella `cral_unita` con le otto unita' di partenza; colonne `versato` e `reso` in `cral_richieste`, `reso` in `cral_quote`. Additiva e idempotente; `setup.sql` allineato (stessa struttura, colonna per colonna). Pesi, importi a mano, versato e restituito di ordini e campi stanno nei dati JSON della persona: nessuna colonna. **Il file cifrato `.pgsx` richiede lo stesso schema**: migrare entrambi i server.
- **Server**: `lib/cral.ts` (unita' `UNITA_DI_SISTEMA`, `unitaSchema`, `erroreModificaUnita`, `unitaUsate`; `aMisura` e `prezzoDef` nei prodotti; `reso`, `qr`, `ir` nella scelta, puliti da `unisciDati` quando il prodotto non e' piu' ordinato; decimali dall'unita' in `erroreDati`; `misureUsate` e `MISURA_IN_USO`; quote con `versatoUnica` e `reso` a mano), rotte `POST /unita`, `PATCH /unita/:id`, PATCH di richieste e quote con versato/restituito/importi, modello T8; `PgCralRepository` (unita', versato e restituito, archivio); archivio fra ambienti (`unita` in *tabelle*, delicata se cambia grandezza, fattore o decimali; un evento con un'unita' che non c'e' resta fermo). Audit `CRAL_UNITA_CREATA` / `_MODIFICATA`.
- **Client**: `unita.ts` (nuovo: registro, conversioni, `leggiMisura`, `fmtMisura`), `Versamenti.tsx` (nuovo: `CellaVersato`, `ChipSaldo`, `CampoImporto`), `logica.ts` (importo della riga, previsto, saldi, conti, colonna «reale»), `IniziativeTab.tsx` (maschera, quantita' con l'unita', riquadro del peso, versato), `Turni.tsx`, `Magazzino.tsx`, `QuoteTab.tsx` (importi a mano), `ParametriTab.tsx` (unita'), `ImportEvento.tsx` (T3 con le unita', T8), `report.ts` e `ReportTab.tsx`, `GuideTab.tsx`, `CralPage.tsx`.
- Test: server 198 (+1 saltato), client 147; typecheck e build. Migrazione provata due volte su uno schema 26.11.25.3: struttura identica a un'installazione nuova da `setup.sql`. Repository provato su PostgreSQL 16 con l'utente dell'applicazione (unita' create, di partenza, in uso; pesi; biglietti con versato e restituito; quote con importi a mano). Pagina dell'evento, riquadro del peso, versato e restituito, maschera, *Parametri*, quote, biglietti, campi, report (anche PDF), T3 e T8 provati in Chrome con dati inventati.

### 26.11.25.3
**Modulo CRAL: confezioni di un prodotto al pezzo nell'unita' del contenuto; «?» nel PDF**

- **Prodotto al pezzo con un contenuto** (es. castagne «al pezzo» da 1 kg, latte da 5 lt): i formati si scrivono e si leggono nell'unita' del contenuto, non piu' in «pz». *Sacco 2 kg* invece di *Sacco 2 pz*; nella maschera la misura si scrive in kg (o litri) e deve fare un numero intero di pezzi («deve fare un numero intero di pezzi da 1 kg»). Lo stesso nel tag sotto la quantita', nel riquadro delle confezioni, nelle colonne per formato e nei report (riga per formato dell'ordine al fornitore: «Sacco 2 kg … 52 kg»). Nei dati i formati restano in pezzi: nessuna migrazione, gli eventi salvati non cambiano.
- **PDF**: la freccia delle righe per formato («↳ Sacco 2 kg») usciva come «?», perche' fuori dai caratteri del PDF; ora e' «›». Anteprima e CSV invariati.
- Client: `logica.ts` (`umFormato`, `misura`), `IniziativeTab.tsx`, `report.ts` (`testoPdf`). Server invariato.
- Test: client 142, typecheck e build. Maschera, errore della misura e report provati in Chrome con dati inventati.

### 26.11.25.2
**Modulo CRAL: griglia nei report**

- **Interruttore «Griglia (linee verticali fra le colonne)»** nella scheda *Report*, per tutti i tipi di report (quantita' per sede, scelte/ordini per persona, ordine al fornitore, elenco soci, quote, esigenze alimentari, campi estivi, magazzino). Spento di partenza, ricordato nel browser come il numero progressivo.
- **Acceso**: in anteprima e nel PDF linee verticali fra tutte le colonne e bordo della tabella, anche sull'intestazione a due livelli (tipologia sopra il prodotto), sulle righe di totale e subtotale e nei report raggruppati per sede. Con la colonna «Firma» la casella e' chiusa su quattro lati. Il CSV non cambia.
- Client: `report.ts` (`CfgReport.griglia`, linee nel PDF), `ReportTab.tsx` (interruttore, griglia in anteprima). Nessuna migrazione, server invariato.
- Test: client 141, typecheck e build. Anteprima provata in Chrome; PDF generato e controllato a vista, raggruppato e no, con la firma.

### 26.11.25.1
**Modulo CRAL: confezioni nei report, col totale e per persona**

- **Quantita' per sede** (pagina dell'evento e report): per i prodotti con le confezioni torna la colonna del totale (kg, litri o pezzi), seguita da una colonna per formato e da «non confezionato» se serve. Nella 26.11.25 il totale era stato sostituito dai formati.
- **Ordine al fornitore** (report): sotto ogni prodotto con le confezioni una riga per formato, con il numero di confezioni nella colonna Quantita' («26 sacchi», «1 pacco»; per i tipi aggiunti a mano «3 × Rete») e quanto fanno nella colonna Contenuto, piu' la riga «non confezionato» se qualcosa resta fuori. Al posto della colonna di testo «Confezioni».
- **Ordini per persona** (report, anteprima, CSV, PDF): le stesse colonne del report per sede, con i numeri per persona; in fondo la riga di totale, e con il raggruppamento per sede di consegna il «Totale sede» di ogni sede (le confezioni da preparare li').
- Client: `logica.ts` (`colonneOrdine` con la colonna del totale, `sottoColonna`, `cellaColonna`, `contaConfezioni`), `report.ts`, `IniziativeTab.tsx`. Nessuna migrazione, server invariato.
- Test: client 140, typecheck e build. Pagina dell'evento e i tre report provati in Chrome con dati inventati.

### 26.11.25
**Modulo CRAL: confezioni nei prodotti a ordine (sacchi, pacchi, latte…), vendita al litro**

- **Formati di confezione** per i prodotti al pezzo, al kg e al litro (maschera dell'evento, colonna «Confezioni»): tipo e quanto contiene. Il prezzo resta quello del prodotto. Senza formati il prodotto funziona come prima.
- **Tipi di confezione** in *Parametri › Confezioni* (Sacco, Pacco, Latta, Cartone, Bottiglia, Vaschetta di partenza): rinomina, attiva/disattiva, aggiungi.
- **Pagina dell'evento**: sotto la quantita' il tag delle confezioni, automatico (il minimo che fa esattamente la quantita') o scelto a mano (+ e −, la quantita' segue; «Automatico» per tornare). Quantita' non componibile: tag ambra «non confez.» con il resto. Una quantita' riscritta, a mano o da file, torna al calcolo automatico.
- **Ordine al fornitore** (pagina e report per sede): una colonna per formato e «non confezionato» se serve, per sede di consegna. Report *Ordine al fornitore*: colonna «Confezioni». *Ordini per persona*: le confezioni accanto alla quantita'.
- **«Al litro»** fra le unita' di vendita, con i decimali come «al kg» (anche in *Importa ordini* e nel modello del tracciato T3).
- **Migrazione `0031_cral_confezioni.sql`**: tabella `cral_confezioni` (codice, nome, attiva, ordine) con i sei tipi di partenza. Additiva e idempotente, i dati non si toccano; `setup.sql` allineato. I formati stanno nella config JSON dell'evento e la scelta a mano nei dati della persona (`conf`): nessuna colonna nuova. **Il file cifrato `.pgsx` richiede lo stesso schema**: migrare entrambi i server.
- **Server**: schema in `lib/cral.ts` (`confezioni` nei prodotti, unita' `lt`, `conf` nella scelta; `unisciDati` toglie la scelta a mano quando la quantita' cambia; `erroreDati` e `erroreIniziativa` con i nuovi controlli; `confezioniUsate` e `usiTolti` con `CONFEZIONE_IN_USO`); rotte `POST /confezioni`, `PATCH /confezioni/:id`; `PgCralRepository` (stato, crea/aggiorna, usi dell'evento, applicazione dall'archivio); archivio (`cralLotti.ts`: tipi in *tabelle*, entita' `confezione`). Audit `CRAL_CONFEZIONE_CREATA` / `_MODIFICATA`.
- **Client**: `logica.ts` (`componi`, `confezioniDi`, `colonneOrdine`, `valoreColonna`, `sommaConfezioni`, testi), `IniziativeTab.tsx` (maschera, tag, riquadro «Confezioni», tabella per sede), `report.ts`, `ParametriTab.tsx`, `CralPage.tsx` (stessa regola del server sulla scelta a mano), `ImportEvento.tsx`, voce nelle *Guide*.
- **La sede di consegna (26.11.23.1) resta com'era**: colonna, «Sede di consegna…», filtro e ordinamento; le colonne per formato si contano per sede di consegna.
- Test: server 188 (+1 saltato), client 140; typecheck e build. Migrazione provata due volte su uno schema 26.11.23.1, struttura identica a un'installazione nuova da `setup.sql`. Rotte provate su PostgreSQL 16 con l'utente dell'applicazione (formati, cassetta, al litro, scelta a mano, quantita' che non torna, importazione in blocco, formato in uso, «Automatico», evento salvato prima della 26.11.25) e archivio applicato fra due database. Pagina dell'evento, riquadro, maschera, *Parametri* e report provati in Chrome con dati inventati.

### 26.11.23.1
**Modulo CRAL: sede di consegna negli eventi; la sede della persona diventa «Sede di lavoro»**

- **Sede di consegna** negli eventi a scelta, senza scelta e a ordine: accanto alla sede di lavoro, un menu con le sedi dell'elenco, vuoto di partenza; vale solo per quell'evento. **«Sede di consegna…»** la da' a tutti o all'elenco filtrato, o la toglie, senza toccare le fonti delle scelte.
- **Report ed esportazioni dell'evento** usano la sede di consegna se c'e', altrimenti la sede di lavoro: riepilogo per sede, quantita' per sede e ordine al fornitore, scelte/ordini/consegne per persona (raggruppamento, filtro, «una pagina per sede», progressivo per sede), esigenze alimentari. Per chi ritira altrove l'altra sede compare accanto, con un interruttore. In *Esporta elenco…* dall'evento le colonne «Sede di consegna» e «Sede di consegna (nome)». «Sedi coinvolte» decide ancora chi partecipa per sede di lavoro.
- **«Sede di lavoro»** e' il nuovo nome della sede della persona (scheda, *Soci*, *Sedi*, *Da validare*, importazioni, elenco soci, quote, *Esporta elenco*); in *Parametri* l'elenco si chiama «Sedi». **Le intestazioni dei tracciati non cambiano** (la colonna «Sede» del T6, il libro soci): i file di prima si ricaricano come prima.
- **Copia evento**: «Sede di lavoro di ciascuno» (di partenza) o «Come nell'evento di prima», con il conteggio di quelle non riportabili (persona che non entra, sede disattivata).
- **Server**: `luogo` nei dati della scelta (codice di sede), regola `erroreLuogo` in `lib/cral.ts` (sede esistente e attiva per un valore nuovo, solo nelle modalita' che consegnano per sede), controllo nelle rotte delle scelte (una per una e in blocco); `luogo` conta come «gestione» per le regole dello stato. Copia: `scelte` con `opz` e/o `luogo`, conteggio `luoghi` nella risposta e nell'audit `CRAL_EVENTO_COPIATO`. *Esporta elenco* accetta `iniziativa` (anche nell'audit `CRAL_EXPORT_ELENCO`). Archivio: sede ritrovata per codice o per nome, scelta lasciata fuori se la sede non c'e'; all'applicazione la stessa verifica.
- **Nessuna migrazione**: il dato sta in `cral_scelte.dati` (JSON validato). Rilascio semplice (push → aggiornamento).
- **Client**: `IniziativeTab.tsx` (colonne, menu, filtro, ordinamento, «Sede di consegna…»), `logica.ts` (`sedeConsegna`, `consegnaAltrove`, `luoghiCopia`), `report.ts` e `ReportTab.tsx`, `CopiaEvento.tsx`, `Esporta.tsx`, etichette in `SociTab`, `SediTab`, `ValidareTab`, `ParametriTab`, `ImportTab`; voce nelle *Guide*.
- Test: server 183 (+1 saltato), client 137; typecheck e build. Rotte provate su PostgreSQL 16 con l'utente dell'applicazione (sede attiva, disattivata, inesistente; in blocco con la fonte che resta; regole dello stato; campi estivi; copia; *Esporta elenco* dall'evento) e archivio applicato fra due database. Pagina dell'evento, assegnazione in blocco, esportazione, report, copia e *Soci* provati con i clic in un DOM simulato, non in un browser vero.

### 26.11.23
**Modulo CRAL: copia degli eventi, stati degli eventi configurabili, numero progressivo negli elenchi**

- **Copia di un evento** (pulsante «Copia» nella pagina dell'evento, anche archiviato): in due passi. Nel primo si decide titolo, stato iniziale, tipo e modalita' (anche diversi), come spostare le date, quali impostazioni riportare, **chi partecipa** (stessa regola ricalcolata, le persone di quell'evento come lista fissa, solo una parte di loro, nessuno) e, negli eventi a scelta, se riportare le **scelte delle persone** con la corrispondenza fra le opzioni. Nel secondo la maschera normale dell'evento, gia' compilata. Il salvataggio e' una sola operazione (evento, partecipanti e scelte, o niente). Non si copiano mai consegne, pagamenti, versamenti, note e sconti personali, iscrizioni, carichi e richieste. Le scelte riportate portano il segno «da copia»; l'evento nuovo dice da quale viene.
- **Stati degli eventi** in *Parametri*: oltre a Bozza, Raccolta aperta e Raccolta chiusa (era «Chiusa») ci sono *In consegna*, *Sospeso*, *Concluso*, *Annullato*, e se ne aggiungono altri. Nome, colore e ordine liberi; cosa si puo' fare lo decide la **regola** dello stato, una fra sei fisse (Preparazione, Raccolta, Raccolta chiusa, Sospeso, Concluso, Annullato). Elenco degli eventi in ordine di stato e filtro per stato; nella pagina dell'evento una frase dice che cosa lo stato non permette. L'annullato e' barrato, esce dalla scheda della persona e nei report porta «ANNULLATO». L'archiviazione resta com'era.
- **Le regole le controlla anche il server** (`STATO_NON_PERMETTE`, 409): prima le applicava solo la pagina. Il server guarda che cosa cambia davvero (reimportare la stessa risposta non e' una scelta nuova; la predefinita a chi non ha scelto si assegna anche a raccolta chiusa).
- **Che cosa cambia per gli eventi che ci sono**: nessun dato si tocca e gli stati restano gli stessi (Bozza, Raccolta aperta, Raccolta chiusa). Cambia solo cosa si puo' fare, ora uguale in tutte le modalita': a **raccolta chiusa** consegne e pagamenti si registrano anche nei campi estivi e al magazzino (prima era tutto fermo) e negli ordini si segnano pagato e note; in **bozza** le consegne non si registrano piu' (campi e magazzino le permettevano).
- **Numero progressivo** negli elenchi: interruttore nei report a elenco (spento di partenza, ricordato nel browser), colonna «N.» in anteprima, CSV e PDF, che ricomincia da 1 in ogni gruppo (sede, settimana, famiglia) a scelta; totali e subtotali non si contano. In *Esporta elenco…* la colonna «N.».
- **Migrazione `0030_cral_stati_copia.sql`**: tabella `cral_stati_evento` con i sette stati di partenza; `cral_iniziative.stato` passa da un vincolo fisso a un riferimento a quella tabella (`ON UPDATE CASCADE`); colonna `copiato_da` (si azzera se l'evento d'origine si cancella); fonte `copia` nel vincolo di `cral_scelte.fonte`. Additiva e idempotente, i dati non si toccano; `setup.sql` allineato. **Il file cifrato `.pgsx` fra ambienti richiede lo stesso schema**: migrare entrambi i server prima di usarlo.
- **Archivio fra ambienti**: gli stati viaggiano con *Parametri e tabelle*, gli eventi con `copiato_da`. Un evento in uno stato che di la' non c'e' resta bloccato; una regola cambiata e' una variazione *delicata*. Un archivio di una versione precedente si legge come prima.
- **Server**: rotte `POST /stati-evento`, `PATCH /stati-evento/:id`, `PUT /stati-evento/ordine`, `POST /iniziative/copia`; regole in `lib/cral.ts` (`REGOLE_STATO`, `PERMESSI_REGOLA`, `azioniScelta`, schemi di stato e copia); `PgCralRepository.copiaIniziativa` (una transazione; si saltano persone che non esistono e scelte per opzioni tolte); colonna «N.» in `services/cral/esporta.ts`. Audit `CRAL_STATO_EVENTO_CREATO` / `_MODIFICATO`, `CRAL_STATI_EVENTO_ORDINE`, `CRAL_EVENTO_COPIATO`.
- **Client**: `components/cral/CopiaEvento.tsx` (nuovo), `IniziativeTab.tsx`, `ParametriTab.tsx` (stati), `ReportTab.tsx` e `report.ts` (progressivo), `Esporta.tsx`, `Turni.tsx` e `Magazzino.tsx` (permessi dello stato), `logica.ts`, voci nelle *Guide*.
- **Rilascio con migrazione**: backup → push → pull senza deploy → migrazione → deploy.
- Test: server 180 (+1 saltato), client 136; typecheck e build. Migrazione provata due volte su uno schema 26.11.14.4 con eventi nei tre stati di prima, confrontata con `setup.sql`; struttura del file cifrato identica fra database migrato e installazione nuova. Rotte provate su PostgreSQL 16 con l'utente dell'applicazione (regole di ogni stato in scelta, campi e magazzino; copia con persone e opzioni mancanti; errori senza eventi a meta') e archivio applicato fra due database. Copia, stati in *Parametri*, regole a video e progressivo provati con i clic in un DOM simulato, non in un browser vero.

### 26.11.14.4
**Esporta e importa: file cifrato `.pgsx` fra ambienti (primo rilascio: il CRAL, senza scrittura)**

- **Il problema**: i dati del CRAL vivono in pre-produzione e devono arrivare in produzione; l'archivio fra ambienti di oggi e' un JSON **in chiaro** con telefoni, consensi ed esigenze alimentari, e la sua applicazione conferma le variazioni riuscite lasciando in errore le altre (importazione parziale).
- **Scheda *Impostazioni → Esporta e importa*** (solo amministratori). **Esporta**: parti del CRAL a scelta, conferma con un codice OTP nuovo, file `.pgsx` cifrato per intero (AES-256-GCM, chiave da Argon2id) e frase generata dal server, mostrata una volta. **Importa**: file caricato a pezzi, aperto con la frase, verificato (integrita' e schema identico: migrazioni e struttura reale), confronto con i dati di qui in un lotto da validare nel modulo CRAL.
- **Prova** su ogni lotto (*Da validare*): il server applica davvero le accettate e poi annulla tutto; dice quali variazioni passano per intero, quali no e perche', e se i controlli sul database reggono. Nulla viene scritto.
- **Da qui non si scrive ancora**: un lotto arrivato da file cifrato non si applica con la strada degli altri (`LOTTO_SOLO_PROVA`); si applichera' solo per intero col prossimo rilascio. L'archivio in chiaro e i tracciati Excel funzionano come prima.
- **Migrazione `0029_cral_lotti_pgsx.sql`**: aggiunge la provenienza `PGSX` al vincolo di `cral_lotti.origine`. Non tocca i dati; idempotente; `setup.sql` allineato.
- **Server**: `lib/trasferimento.ts` (file cifrato, frase, manifesto, impronta dello schema), `routes/trasferimento.ts`, `PgTrasferimentoRepository` (catalogo, sola lettura), `AuthService.confermaOtp`, `PgCralRepository.provaLotto` (il cuore dell'applicazione ora e' condiviso da «Applica» e dalla Prova: per «Applica» il comportamento non cambia).
- **Client**: `components/trasferimento/EsportaImporta.tsx` (nuovo), scheda in `ImpostazioniPage.tsx`, pulsante «Prova» e riquadro dell'esito in `components/cral/Lotto.tsx`.
- **`pgs-diagnosi-trasferimento.sh`** (gia' pubblicato): diagnosi di sola lettura e soli conteggi dei due ambienti. Ha fatto trovare 176 codici fiscali in chiaro nei riferimenti cedolino di due bozze storiche, cifrati il 14/11 con `encrypt-bozze-cf-backfill.ts` su entrambi i server.
- **File vietati**: `*.pgsx` in `.gitignore` e nel pre-commit.
- **Test**: server +10 (file cifrato, frase, manifesto, impronta dello schema).

### 26.11.14.3
**Modulo CRAL: «Allinea soci» nelle Quote associative — quota dovuta, esente o non dovuta**

- **Il problema**: i soci tenuti alla quota di un anno si ricavano dall'anagrafica (iscritto entro il 31/12, non cessato prima del 1/1). Un socio inserito per errore restava fra i tenuti anche dopo «Cessa iscrizione» (quota intera), e l'unico rimedio era eliminarlo, cioe' toglierlo anche da elenchi, eventi e report.
- **«Allinea soci»** (scheda *Quote*, per l'anno scelto): la quota di un socio si segna **Esente** (socio vero che il CRAL non fa pagare: resta nell'elenco dell'anno con l'etichetta, non entra nel dovuto) o **Non dovuta** (inserito per errore: esce dall'elenco e dal dovuto di quell'anno), con il **motivo obbligatorio**. «Dovuta» rimette tutto com'era. La persona non cambia in *Soci* e negli eventi; i versamenti gia' registrati restano, e se ce ne sono il riepilogo lo dice in rosso.
- **Verifica e approvazione**: per ogni socio la finestra mostra perche' e' tenuto e quanto ha versato; «Da guardare» mette in cima chi e' entrato o uscito nell'anno e gli esenti dell'anno prima; nulla si scrive finche' non si approva il riepilogo delle differenze (chi cambia, quote dovute prima → dopo, variazione del dovuto). Vale **anno per anno**: gli esenti dell'anno prima si ripropongono con un clic, col loro motivo.
- **Scheda Quote**: riga «N dovute · N esenti · N non dovute», filtro «Esenti», riga dell'esente con etichetta, motivo e saldo zero. «Soci tenuti», «Dovuto», «Versato» e «Da incassare» contano solo le quote dovute; la trattenuta del mese salta esenti e non dovute. Report *Quote associative*: l'esente c'e' con dovuto 0,00, la non dovuta no. Scheda della persona: gli anni esenti o non dovuti, col motivo.
- **Nessun pagamento su una quota esente o non dovuta**: a mano (`QUOTA_NON_DOVUTA`, 409), con la trattenuta del mese e dal T7 (la riga resta bloccata, con la spiegazione). La nota si puo' sempre correggere.
- **Migrazione `0028_cral_quote_stato.sql`**: due colonne su `cral_quote`, `stato` (`DOVUTA` predefinito, `ESENTE`, `NON_DOVUTA`, con vincolo) e `motivo`. Additiva e idempotente; `setup.sql` allineato. Gli «anni esenti» di chi e' stato eliminato e ripristinato (`cral_soci.anni_esenti`) non si toccano.
- **Server**: rotta `POST /api/v1/cral/quote/:anno/allinea` (tutto o niente: anno impostato, solo soci dipendenti ed esterni, motivo per esente e non dovuta), `allineaQuote` nel repository, regole in `lib/cral.ts`. Audit `CRAL_QUOTA_STATO`: un rigo per socio con l'ID e il passaggio di stato; il motivo resta sulla quota. **Archivio fra ambienti**: stato e motivo viaggiano insieme come variazione *delicata* («Accetta tutte» non la prende); un archivio piu' vecchio si legge e vale «dovuta».
- **Client**: `components/cral/AllineaSoci.tsx` (nuovo), `QuoteTab.tsx`, regole in `logica.ts` (`sociAnno`, `statoQuota`, `quoteDovute`, `differenzeQuote`), voce nelle *Guide*.
- **Rilascio con migrazione**: backup → push → pull senza deploy → migrazione → deploy.
- Test: server 165 (+1 saltato), client 132; typecheck e build. Migrazione provata due volte su uno schema 26.11.14.2 e confrontata con `setup.sql`; repository provato su PostgreSQL 16 con l'utente dell'applicazione (allineamento, tutto o niente, pagamenti rifiutati, trattenuta, ritorno a dovuta, vincolo) e archivio applicato fino al database. Finestra provata con i clic in un DOM simulato, non in un browser vero: differenze, motivo obbligatorio, riproposta degli esenti, chiamata al server.

### 26.11.14.2
**Modulo CRAL: persone aggiunte a mano negli eventi per gruppi**

- **«Aggiungi persona»** nella pagina di un evento *Per gruppi*: fa entrare anche chi e' fuori dai gruppi o dalle sedi scelte, per esempio un esterno a cui fare un omaggio in un evento per soci dipendenti e soci esterni. Si cerca fra chi e' gia' nel CRAL o si crea una persona nuova. Prima un evento era o *Per gruppi* o *Singoli*: per un solo esterno bisognava accendere tutto il gruppo «Esterni».
- **La persona resta della sua tipologia**: «Esterno» in elenco, nei report e nelle esportazioni, con il segno tratteggiato **«aggiunto»** e la «x» per toglierla. Non passa dal filtro delle sedi dell'evento; chi e' «da validare» entra solo dopo la validazione; chi rientra gia' nei gruppi conta una volta sola. Negli eventi a pagamento vale la regola di sconto della sua tipologia, con lo sconto personale per le eccezioni.
- Intestazione dell'evento ed elenco eventi: «… tutte le sedi · + 2 aggiunti». Nella maschera dell'evento il conteggio delle persone aggiunte a mano, calcolato sui gruppi e sulle sedi scelti in quel momento. Voce nelle *Guide*.
- Riepilogo per sede, report, «Esporta elenco», importazioni e scheda della persona seguono da soli: passano tutti da `destinatari()` (`client/src/components/cral/logica.ts`), che ora conta i gruppi piu' gli aggiunti; nuovi `nelGruppo()` e `aggiunti()`. Gli eventi *Singoli* non cambiano.
- **Solo client**: nessuna migrazione, nessuna modifica al server. La tabella `cral_iniziative_partecipanti` e la rotta `POST /api/v1/cral/iniziative/:id/partecipanti` c'erano gia' e non guardano la modalita'.
- **Da controllare prima del rilascio**: un evento passato da *Singoli* a *Per gruppi* puo' avere righe rimaste in `cral_iniziative_partecipanti`, che ora ricompaiono come «aggiunti» (si tolgono con la «x»). La query di controllo e' in *Sezione Modulo CRAL › Eventi*.
- Test: server 162 (+1 saltato), client 131; typecheck e build. Pagina dell'evento resa con dati inventati: per gruppi con e senza aggiunti, aggiunto ancora da validare, *Singoli*, evento chiuso, elenco eventi. Da provare nel browser, in pre-produzione: «Aggiungi persona» (ricerca e persona nuova) e la «x».

### 26.11.14.1
**Banner d'ambiente piu' discreto**

- Al posto della barra a strisce alta 28 px: **linea colorata di 3 px** sul bordo superiore (ambra in pre-produzione, rossa per un host non riconosciuto) e una **piccola linguetta** al centro, «PRE» o «TEST». Host, versione e nota «i dati sono una copia della produzione» passano nel suggerimento della linguetta. La pagina scende di soli 3 px. Titolo della scheda, favicon, email e regola di riconoscimento invariati; produzione invariata (nulla).

### 26.11.14
**Banner d'ambiente: la pre-produzione si riconosce a colpo d'occhio, anche nelle email**

- **Barra fissa in alto, non chiudibile**, solo fuori produzione: strisce ambra con «PRE-PRODUZIONE · pre.fabriziopapa.com · v26.11.14 — i dati sono una copia della produzione»; per un host non riconosciuto strisce rosse con «AMBIENTE NON DI PRODUZIONE». La pagina scende sotto la barra invece di esserne coperta. Anche `[PRE]`/`[TEST]` nel titolo della scheda e un bollino sulla favicon. In produzione non compare nulla.
- **Riconoscimento automatico dall'host**, senza variabili da impostare: produzione solo `fabriziopapa.com` e `www.fabriziopapa.com`, pre-produzione `pre.fabriziopapa.com`, ogni altro host e' segnalato come non di produzione (`client/src/utils/ambiente.ts`, `server/src/lib/ambiente.ts`, test su entrambi i lati e controllo che le due tabelle coincidano).
- **Email di attivazione fuori produzione**: oggetto con `[PRE-PRODUZIONE]` e fascia d'avviso nel corpo (HTML e testo), deciso dal primo `CLIENT_ORIGIN`.
- Nessuna migrazione, nessuna variabile nuova.

### 26.11.11.3
**Modulo CRAL: rubrica d'Ateneo, familiari di esterni, Vista Fluida; Dashboard con le liquidazioni per pagina a scelta**

- **Rubrica d'Ateneo** (`server/src/services/rubrica/`, servizio riusabile, per ora usato solo dal CRAL): ricerca per cognome e dettaglio per `id_ab` sulle API del portale d'Ateneo; abbinamento per `id_ab`, codice fiscale (che resta nel server e non esce mai) o nome; memoria di 12 ore, un nuovo tentativo su errore di rete/429/5xx. Rotte `GET /api/v1/cral/rubrica/cerca` e `/rubrica/stato`, errore `RUBRICA_NON_RAGGIUNGIBILE` (502), audit `CRAL_RUBRICA_CONSULTATA`. Nel CRAL: «Cerca nella rubrica d'Ateneo» con l'email vuota, proposta automatica in *Nuova persona*.
- **Certificato intermedio**: il server della rubrica non invia l'intermedio **GEANT TLS ECC 1** (HARICA). PGS lo contiene (`certificati.ts`, impronta SHA-256 controllata a ogni avvio) e lo aggiunge **solo per quell'host**: la verifica TLS resta sempre attiva. **Controllo delle scadenze** in *Parametri › Rubrica d'Ateneo*: certificato del server (avviso a 30 giorni) e intermedio (avviso a 180), emittente inatteso, ultimo contatto fallito con il motivo; se l'intermedio non e' integro o e' scaduto non si usa.
- **Familiari di esterni**: un familiare puo' essere collegato anche a un esterno; etichetta «Familiare di esterno», gruppo evento **«Familiari di esterni»** (`FEX`), sconti con la categoria dell'esterno. Un socio con familiari puo' diventare esterno (prima era bloccato): i familiari restano. **Migrazione `0027_cral_familiari_esterni.sql`** (solo il vincolo sui gruppi di `cral_iniziative`, idempotente; `setup.sql` allineato).
- **Vista Fluida** (`client/src/components/VistaFluida.tsx`, stili `.pgs-fluida` in `index.css`): la pagina CRAL usa tutta la larghezza con un margine che cresce con lo schermo (niente vuoto ai lati su monitor larghi o con zoom ridotto), testo lungo limitato a ~75 caratteri, riquadri che vanno a capo da soli, schede scorrevoli sotto 48rem, bersagli da 44 px e campi a 16 px sui dispositivi a tocco. Caratteri mai in `vw` (lo zoom del browser continua a funzionare). **Per ora solo il CRAL**: le altre pagine non cambiano.
- **Dashboard**: il numero di liquidazioni per pagina si scrive nel campo **«Per pagina»** (1–200, iniziale 10, oltre 200 diventa 200) e si ricorda in questo browser; i numeri di pagina si accorciano con «…».
- Test: server 159 (+1 saltato), client 127. Migrazione provata su uno schema 26.11.11.2 (due volte) e confrontata con `setup.sql`. Provato nel browser: rubrica (trovata, omonimi, non raggiungibile), familiare di esterno creato e in elenco, socio con familiari passato a esterno, evento col solo gruppo «Familiari di esterni», scheda Parametri, Dashboard (10, 25, 3, ricordato dopo il riavvio), CRAL a 320/390/768/1280/1920/2732/3840 px senza scorrimento orizzontale, finestre a tutto schermo, nessun errore in console. Rubrica reale provata dalla rete d'Ateneo.

### 26.11.11.2
**Modulo CRAL: si resta sul modulo dopo l'aggiornamento della pagina; formato della tessera obbligatorio**

- **Aggiornamento del browser**: dentro il modulo CRAL si resta sul CRAL, nella stessa scheda (Soci, Importazione, Parametri…), invece di tornare alla dashboard. La pagina e la scheda si ricordano nella memoria della scheda del browser (`sessionStorage`: solo il nome, nessun dato; sparisce chiudendola). Si riaprono solo le pagine elencate in `client/src/store/paginaRicordata.ts` (per ora il CRAL, solo per gli admin); il login porta sempre alla dashboard. Lo stato interno della scheda (evento aperto, file caricato) non si conserva.
- **Formato della tessera obbligatorio** (*Parametri › Tessera CRAL*, interruttore spento di partenza): acceso, il solo numero si completa da se' (`175` → `0175`, `1` → `0001`, `CRAL-0175` con la parte testuale; col suffisso del rientro anche `0042/01`), il resto si rifiuta con il formato da usare. Vale per la scheda della persona, *Nuova persona*, *Da validare*, il T1 (la riga entra senza tessera e il riepilogo lo dice) e il T6 (variazione bloccata col motivo). Il controllo e' nel **server** e riguarda solo una tessera che **cambia**: quelle gia' assegnate fuori formato non impediscono di salvare la scheda, e la card le elenca. Il ripristino da archivio non lo applica.
- **Regola unica** `tesseraNelFormato` in `server/src/lib/cral.ts`, uguale in `client/src/components/cral/logica.ts` (stessi test); nuovo errore `TESSERA_FORMATO` (400). **Migrazione `0026_cral_tessera_vincolante.sql`** (una colonna, additiva, idempotente; `setup.sql` allineato).
- Test: server 151 (+1 saltato), client 123. Migrazione provata su uno schema 26.11.11.1 (due volte) e confrontata con `setup.sql` (tutte le colonne uguali); regola provata sul database (nuova persona, modifica, tessera gia' assegnata, doppione scritto diverso, libro soci).

### 26.11.11.1
**Modulo CRAL: un modello Excel per ogni tracciato di importazione**

- **Scarica modello** accanto a ogni importazione: *Importazione* (T1 libro soci, T6 aggiornamento dati, T7 quote per socio e per versamento), dentro l'evento (T2 risposte, T3 ordini, T4 partecipanti, T5 iscrizioni) e in *Guide*.
- Primo foglio con le intestazioni riconosciute dall'importazione e celle in **formato testo**; foglio **Esempio** separato, che l'importazione non legge.
- **Modelli degli eventi** costruiti sull'evento (opzioni, prodotti, settimane, con un foglio di promemoria) e, a richiesta, **con una riga per partecipante** (ID e nominativo). Al rientro le righe senza scelta o senza quantita' si saltano e si contano, non sono errori.
- **Server**: `services/cral/modelli.ts` (con test di andata e ritorno sul lettore dei file), rotta `/export/modello`, audit `CRAL_MODELLO_SCARICATO`; il lettore dei file toglie le righe vuote in coda. Nessuna migrazione.
- Test: server 149, client 118. Provato nel browser: scaricati tutti i modelli, compilati e ricaricati quelli di T2, T3 e T5, nessun errore in console.

### 26.11.11
**Modulo CRAL: telefono (formato API WhatsApp) con consenso GDPR, esigenze alimentari, importazioni col solo numero di telefono, esportazione a scelta, scorrimento senza barre**

- **Telefono e WhatsApp** per ogni persona: numero in E.164 (`+393331234567`) e `wa_id` (`393331234567`), consenso all'uso del numero con data, origine e **revoca**, stato WhatsApp con data e fonte della verifica. Senza consenso il numero resta ma non esce negli elenchi di contatto. Lo stesso numero su piu' persone e' ammesso e segnalato.
- **Esigenze alimentari**: Vegetariano, Vegano, Celiaco, Senza lattosio + allergie, solo con il consenso ai dati alimentari. Conteggi in testa a ogni evento e nuovo report *Esigenze alimentari*.
- **Scheda, elenco, blocco**: sezioni *Telefono e WhatsApp* ed *Esigenze alimentari* nella scheda e in *Nuova persona*; colonna *Contatti*, filtro *Contatti ed esigenze*, ricerca per numero; *Consensi e WhatsApp…* sui selezionati; prefisso dei numeri in *Parametri*.
- **Importazioni**: un solo motore di aggancio per T2–T7 (**ID → tessera → telefono → email → nominativo**), anche col **solo numero di telefono**, con controlli di congruita' (numero condiviso, telefono del genitore per il figlio, numero e nome in disaccordo = conflitto da decidere), motivo su ogni riga non agganciata, sinonimi delle intestazioni e colonne correggibili che si ricordano, proposta in *Da validare* dei numeri nuovi. **T6** e *Esporta Excel* con le colonne `Telefono`, `Consenso telefono`, `Data consenso`, `Origine consenso`, `Data revoca`, `WhatsApp`, `WA ID`, `Consenso dati alimentari`, `Esigenze alimentari`, `Allergie`; **T1** con `Telefono` facoltativo; **T7** aggancia anche per telefono ed email; **archivio fra ambienti** con contatti e dati alimentari (un archivio precedente resta leggibile).
- **Esporta elenco…**: colonne, ordine, filtro e formato a scelta, modelli pronti (*Lista WhatsApp*, *Rubrica telefonica*, *Esigenze alimentari*, *Elenco con email*) e modelli salvati condivisi; da *Soci* e da ogni evento.
- **Scorrimento**: nell'area CRAL le barre non restano in vista. Le tabelle sfumano dal lato in cui c'e' altro contenuto, con «‹ ›» e «altre righe ↓»; barra sottile solo al passaggio del mouse o col focus; l'elenco *Soci* nasconde prima le colonne meno importanti («Dal», poi la tipologia, che resta come pallino colorato). Menu laterale senza barra, con «altre voci ↓».
- **Server**: `lib/cralContatti.ts` (regole pure, con test), rotte `/soci/:id/contatti`, `/soci/contatti`, `/parametri/contatti`, `/parametri/modelli-export`, `/export/elenco`; lotti T6 e archivio con i campi `contatti` e `alimentari`. Audit: `CRAL_CONTATTI_MODIFICATI`, `CRAL_CONTATTI_IN_BLOCCO`, `CRAL_PARAMETRI_CONTATTI`, `CRAL_MODELLI_EXPORT`, `CRAL_EXPORT_ELENCO` (mai numeri ne' esigenze). **Migrazione `0025_cral_contatti_alimentari.sql`** (additiva, idempotente).
- **Guide**: tracciati aggiornati con esempi e modelli, *Come una riga trova la sua persona*, *Telefono, consensi, esigenze alimentari ed esportazioni*.
- Test: server 146, client 118. Provato su database (migrazione applicata due volte, stesso schema di un'installazione nuova) e nel browser (scheda, filtri, export WhatsApp, T6 con contatti, partecipanti col solo telefono, lotto dei numeri proposti, nessun errore in console).

### 26.10.29.1
**Modulo CRAL: quote versate in massa (T7) con l'importo di ogni rata**

- **Tracciato T7** (*Importazione › Quote versate*): una riga per socio (`Gen … Dic`, `Unica`, `Pagata il`) o una riga per versamento (`Mese`, `Importo`, `Data versamento`), aggancio come nel T6, lotto di variazioni da validare. Si registra l'importo versato: copre la rata = mese pagato, copre la quota dell'anno = anno pagato, minore = registrato e da completare. Le rate pagate si tolgono **solo a mano**. Prima strada per le trattenute, in attesa delle API CINECA che useranno lo stesso lotto.
- **Quote associative**: *Esporta Excel* nel formato del T7; mesi parziali in ambra con l'importo nel suggerimento; il versato e' la somma reale.
- **Server**: `confrontaT7` e `quotaDopoModifica` (regole pure, con test), rotte `/lotti/t7` e `/export/quote`, quote a mano e trattenuta del mese con l'importo della rata, archivio fra ambienti con gli importi (un archivio della 26.10.29 resta leggibile). **Migrazione `0024_cral_quote_importi.sql`** (additiva, idempotente: `importi`, `versato_unica`, pregresso alla rata teorica cosi' i totali non cambiano; lotti con provenienza `T7`), consolidata in `setup.sql`.
- **Guide**: tracciati **T7** (per socio) e **T7-V** (per versamento) con esempio e modello CSV.
- Test: server 138, client 104. Provato su database (pregresso, quote a mano, trattenuta, lotto T7, archivio senza differenze) e nel browser (export → T7 → lotto → applicazione, forma per versamento, nessun errore in console).

### 26.10.29
**Modulo CRAL: stato Eliminato, passaggio a socio esterno, aggiornamento massivo (T6), archivio fra ambienti**

- **Stato «Eliminato»**: da qualunque stato, reversibile con «Ripristina» (stato di prima, stessa tessera). Esce da elenchi, eventi e report; **non deve la quota dall'anno dell'eliminazione** e gli anni passati da eliminato restano esenti dopo il ripristino. Filtro *Stato: Eliminati*.
- **Da socio dipendente a socio esterno**: nuovo ID `EXT-nnnn`, matricola conservata come **ex matricola** (il libro soci successivo e il T6 la riconoscono, nessun doppione), tutto il resto segue il nuovo ID; la trattenuta dell'anno diventa mensile. «Trova in anagrafica PGS» anche per i soci esterni attivi.
- **Scheda Soci**: riquadro **Totale soci** (dipendenti + esterni attivi), selezione multipla con sede, tipologia, cessa / elimina / ripristina / riattiva in blocco, **Esporta Excel** (stesse colonne del T6, foglio Familiari).
- **Aggiornamento massivo T6** (Importazione): sede, data di nascita (per chi ha la matricola solo se manca in PGS), email, tessera, note, tipologia, stato di chi c'e' gia'; cella vuota non cambia, `-` svuota.
- **Archivio fra ambienti** (Importazione): export JSON per sezioni e import nell'altro ambiente come **lotto di variazioni da validare** in *Da validare* (accetta/scarta anche un campo alla volta, «accetta tutte» senza le delicate, niente si cancella in arrivo, conflitti di ID con nuovo ID, applicazione per savepoint con controllo «cambiato nel frattempo», dati del lotto cancellati alla chiusura).
- **Server**: `lib/cralLotti.ts` (formato dell'archivio validato con zod, confronto, T6, regola della quota), `services/cral/esporta.ts`, nuove rotte `/soci/tipologia`, `/soci/:id/passa-esterno`, `/export/soci`, `/export/archivio`, `/lotti*`. **Migrazione `0023_cral_eliminati_lotti.sql`** (additiva e idempotente: stato Eliminato, `eliminato_il/_da`, `stato_prima`, `anni_esenti`, `ex_matricola` unica, tabelle `cral_lotti` e `cral_lotti_variazioni`), consolidata in `setup.sql`. Variabile facoltativa `PGS_AMBIENTE`.
- **Client**: `components/cral/Lotto.tsx` (lotto e elenco dei lotti), `ImportDati.tsx` (T6, archivio), scheda Importazione a tre strade, Guide con il tracciato **T6** e la sezione sull'archivio.
- Test: 10 nuovi in `lib/cralLotti.test.ts` (server 136) e 1 in `logica.test.ts` (client 103). Provato su due database: archivio pre → prod vuoto (tutto nuovo), reimport senza differenze, eliminazione e ripristino con anni esenti, passaggio a socio esterno con quote e scelte al seguito, ritorno prod → pre con conflitti di ID e matricole, T6 con stato delicato e data di nascita protetta, «cambiato nel frattempo»; nel browser: selezione multipla, export Excel → T6 → lotto → applicazione, archivio → lotto, nessun errore in console.

### 26.10.28
**Modulo CRAL: soci, eventi, quote associative e report (solo admin)**

- **Nuovo modulo** *Modulo CRAL → Soci e iniziative*, solo per gli amministratori. Quattro tipologie di persona (socio dipendente con la matricola PGS, socio esterno `EXT-nnnn` da validare, esterno, familiare `FAM-nnnn` legato a uno o piu' soci). **Nessun codice fiscale**: nominativo e data di nascita. Dettagli in *Sezione Modulo CRAL*.
- **Libro soci (T1)**: il server legge il file e abbina i nominativi all'anagrafica PGS con la regola di Emolumenti (matricola, poi nominativo; la data di nascita decide fra gli omonimi). Tessera dal numero d'iscrizione, tessere diverse segnalate, **soci assenti dal file** da decidere uno per uno (cessato, resta attivo, «è nel file come…»), conferma in una transazione.
- **Eventi** in cinque modalita' (scelta, consegna, ordine a pagamento, turni dei campi estivi, magazzino dei biglietti), partecipanti per gruppi o singoli, archiviazione. **Sconti** per tipologia e personali in ogni attivita' a pagamento; nei campi la categoria si blocca all'iscrizione. Importazioni T2–T5 (risposte del modulo, ordini anche da fogli senza intestazione, partecipanti, iscrizioni).
- **Quote associative** per anno solare (dovute per intero), unica soluzione, mensile o trattenuta in busta paga; confronto con i cedolini tra i lavori da fare.
- **Report** CSV e PDF con colonne a scelta (anche l'età), una pagina per sede; scheda **Guide** con i tracciati T1–T5 e l'equivalente manuale di ogni importazione.
- **Server**: rotte `/api/v1/cral` (solo admin, zod stretto, audit awaited con soli ID e conteggi), `lib/cral.ts`, `services/cral/fogli.ts`, `PgCralRepository`. **Migrazione `0022_cral.sql`** (14 tabelle `cral_*`, dati iniziali: sedi, tipi di evento, tipologie di prodotto, quota 2026 a 60,00 €), gia' consolidata in `setup.sql`. L'archiviazione di un evento lo chiude anche.
- **Client**: `pages/CralPage.tsx` caricata a richiesta (il bundle principale non cresce), `components/cral/`.
- Test: 10 nuovi in `lib/cral.test.ts` (server 127) e 10 in `components/cral/logica.test.ts` (client 102). Provato end-to-end con dati inventati: soci, familiari, import del libro soci con omonimi e assenti, validazione, panettoni con predefinita, ordini (anche il foglio delle mele), campo estivo, cinema, quote, report CSV e PDF, nessun errore in console.
- Domande ancora aperte: rate mancanti di chi entra a meta' anno; report degli sconti concessi per evento.

### 26.10.26.5
**Versamenti enti: finestra per il mese quando il CSV non ce l'ha**

- Una stampa CSA fatta **senza «Suddivisione per mese»** non ha la colonna del mese. Ora, appena caricata, si apre una **finestra flottante** che chiede **un mese** o **un periodo da … a …**, gia' compilata dal nome del file quando possibile (con la sola data di stampa: stima segnata da controllare; senza nulla: campi vuoti e *Conferma* spento). Si vede la frase che finira' nella mail. *Conferma* (o Invio) carica il file e l'elaborazione procede da sola; *Annulla* (o Esc) non lo carica. Prima della conferma **al server non va nulla**, nemmeno codice e descrizione degli enti.
- Nel riquadro del file i due campi *Periodo: da / a* sono sostituiti dal mese o periodo scelto con il pulsante **Cambia**; scegliere «nessuna» come colonna del mese apre la stessa finestra.
- **Correzione**: la tendina *Colonna del mese* sembrava vuota con le stampe CSA, perche' la colonna senza nome del «;» finale aveva lo stesso valore di «nessuna». Le colonne senza nome non si offrono piu'.
- Solo client, nessuna migrazione. Nuovo test in `versamentiCsv.test.ts` (proposta del periodo e controlli); provata la pagina vera con le API simulate: sei casi (nome con periodo, mese singolo, cambio con Invio, nome senza periodo con Annulla, sola data di stampa con Esc, file con colonna MESE: nessuna finestra).

### 26.10.26.4
**Versamenti enti: via la barra di scorrimento accanto alle schede**

- Accanto alle schede (*Elaborazione · Rubrica enti · Modelli mail · Consultazione*) compariva una piccola barra di scorrimento verticale con le frecce. La causa: la riga delle schede era diventata scorrevole in orizzontale (per i telefoni) e il browser rende scorrevole anche l'asse verticale, dove il bordo attivo sporge di un pixel. Ora la riga va a capo sugli schermi stretti invece di scorrere.
- Solo client, nessuna migrazione.

### 26.10.26.3
**Versamenti enti: scheda Consultazione — cercare, selezionare, sommare, esportare**

- **Nuova scheda *Consultazione***: enti a sinistra (ricerca, filtri, selezione), persone e versamenti a destra (ricerca per nominativo, matricola o codice fiscale, mesi, voce), vista **per persona** e **per versamento**, colonne ordinabili, pagine da 50. Dettagli in *Sezione Versamenti enti → Consultazione*.
- **Selezione e somme**: righe, persone, pagine o tutti i risultati; barra fissa con i totali del filtro e della selezione e il riepilogo per ente e per mese.
- **Esportazione dei soli selezionati** in **CSV** o **PDF**, file unico (ordinato per ente, subtotali per ente nel PDF) o **uno per ente in uno ZIP**; **EML dei soli selezionati**, uno per ente o per ente e mese, col modello dell'ente.
- Allegati: colonne *Codice ente* ed *Ente* (solo per l'esportazione: il server continua a rifiutarle nei modelli), ordine *per ente*, etichette dei totali nel PDF non piu' troncate nella prima colonna.
- **Server**: nuova rotta `POST /api/v1/versamenti/eventi/esportazione` (login, schema stretto, solo conteggi) → audit `VERSAMENTI_ESPORTAZIONE`; `eventi/generazione` accetta `selezione: true`. Nessuna migrazione.
- **`.gitignore`**: esclusi anche `*.sqlite`, `*.sqlite3`, `*.db`, `*.zip`, `*.tgz`, `*.tar.gz` (database di programmi vecchi e ZIP di esportazioni contengono dati personali).
- **Audit di sicurezza**: 15 prove nuove sulla rotta (senza login 401; formato, modo, numeri, enti, codice fiscale non validi 400; campi in piu' — anche nominativi aggiunti a mano — **non entrano** nell'audit; NUL nel nome file ripulito), piu' le 31 della 26.10.26.2: 46 su 46 respinte. Il codice fiscale si vede e si esporta solo su scelta esplicita; l'audit dice se e' stato esportato.
- Prova sul file reale (solo tempi e conteggi, file esportati cancellati subito): 89.808 righe, 743 persone, 77 enti; selezione di tutto e CSV unico con **30.081.644,58 €**, uguale alla somma della barra; ZIP di 77 CSV con tutte le 89.808 righe.
- Test: 5 nuovi in `versamentiConsultazione.test.ts`, 2 in `zipStore.test.ts` (client 91, server 116).

### 26.10.26.2
**Versamenti enti: import della rubrica, guida di CSA, audit di sicurezza**

- **Importa rubrica** (scheda *Rubrica enti*): si caricano le email gia' note, per esempio esportate dal database del Java *GestioneSaldiEnti*, con l'**abilitazione** di ciascun ente. Anteprima prima di scrivere, con l'elenco degli indirizzi da controllare; non sovrascrive mai un ente che in PGS ha gia' un'email; rifare l'import non cambia nulla. Nuova rotta `POST /api/v1/versamenti/enti/importa` (login, max 2.000 righe, email normalizzate sul server, transazione) e azione d'audit `VERSAMENTI_ENTI_IMPORTATI` senza indirizzi.
- **Guida CSA**: nella pagina, schema della finestra *Stampa versamenti* con le opzioni da spuntare (ricostruito in HTML, nessuna schermata nel repository).
- **Audit di sicurezza** (prove d'attacco su un PostgreSQL di prova, 31 casi tutti respinti):
  - **V-6 (media)** — un carattere NUL nel *nome del file* faceva fallire la scrittura dell'audit **dopo** il commit dell'import: si potevano scrivere email in rubrica senza traccia. Lo stesso NUL in descrizioni, nomi e testi dei modelli e nell'evento di generazione dava errore 500. Ora nomi file, descrizioni e testi si ripuliscono sul server (NUL, controlli, invisibili, override bidi) prima di DB e audit.
  - **V-7 (media)** — gli indirizzi ammettevano lettere non latine e caratteri invisibili: un dominio *omografo* (con la «і» cirillica) passava per buono, e gli EML con nominativi, codici fiscali e date di nascita sarebbero andati altrove. Ora solo ASCII, nel server e nel client (`xn--` per i domini con accenti); i caratteri strani si mostrano come `\uXXXX` nelle righe scartate.
  - **V-8 (bassa)** — due caricamenti contemporanei con lo stesso ente nuovo (anche due *sincronizza* dello stesso CSV, gia' dalla 26.10.26) andavano in chiave duplicata → 500. Ora sincronizzazione e import passano in fila (`pg_advisory_xact_lock`); provato con 8 operazioni in parallelo: nessun errore (senza il lucchetto: 4 errori su 8).
  - Verificato senza modifiche: login obbligatorio (401), controllo dell'Origin sulle richieste che scrivono, limiti (2.001 righe, 6.001 caratteri, 21 indirizzi → 400), campi in piu' ignorati, codici con SQL o percorsi → 400, `__proto__` trattato come testo, ente con email non sovrascritto, nessun indirizzo nell'audit, regex lineare (1.600 righe costruite apposta: ~0,1 s), `audit_log` non cancellabile dall'utente dell'applicazione.
- Prova sul database del Java (solo conteggi): 81 enti, 40 con email, 39 disabilitati; tutte le righe valide anche con la regola ASCII. Sui 77 enti del 2025, dopo l'import: 36 con email, 35 disabilitati, 6 da controllare.
- Nessuna migrazione. Test: 3 nuovi nel server (`lib/versamenti.test.ts`), 4 nel client (`versamentiRubrica.test.ts`).

### 26.10.26.1
**Versamenti enti: la stampa vera di CSA, con o senza «Suddivisione per mese»**

- **Correzione**: con il file reale `STAMPA_VERSAMENTI_20260706_GEN_DIC_2025.CSV` ogni riga finiva in *Righe scartate* con «mese non riconosciuto». La colonna `MESE` di CSA contiene solo il numero del mese (`09`), senza anno. Ora l'**anno** si legge dal nome del file (`…_GEN_DIC_2025` → 2025) e c'e' il campo *Anno* per correggerlo; se manca, le righe si scartano con «mese senza anno: indica l'anno».
- **File senza colonna del mese** (stampa CSA senza «Suddivisione per mese»: importi sommati sul periodo): il periodo *da … a …* si legge dal nome del file (`GEN_DIC_2025`, `NOV_2025`) e si corregge con *Periodo: da / a*. Mail, titolo del PDF e nomi file usano il periodo intero («nei mesi da gennaio a dicembre 2025»); nel dettaglio la colonna Mese mostra il periodo.
- **Enti molto grandi**: oltre le 1.000 righe il dettaglio a schermo mostra il riepilogo per mese invece di migliaia di righe (il browser restava bloccato); gli allegati restano completi.
- Verificato sul file reale (solo conteggi, nessun dato copiato): 89.808 righe tutte valide, 12 mesi, 77 enti, 743 persone tutte con data di nascita da `DATA_NASC`; stesso esito togliendo la colonna `MESE`. Ente piu' grande: 13.954 righe → CSV 1,1 MB, PDF 8,7 MB in ~4 s.
- Nessuna migrazione, nessuna modifica al server. 4 test nuovi in `client/src/utils/versamentiCsv.test.ts`.

### 26.10.26
**Versamenti enti: la stampa versamenti di CSA diventa una mail per ente, senza salvare i dati delle persone**

- **Nuovo modulo** *Modulo Versamenti → Versamenti enti*, per tutti gli utenti: porting strutturato del Java *GestioneSaldiEnti*. Si carica `STAMPA_VERSAMENTI_*.CSV`, anche **con piu' mesi**, e per ogni ente si scarica l'**EML da aprire in Outlook** con CSV e PDF di dettaglio. Guida in *Sezione Versamenti enti*.
- **Elaborazione solo nel browser**: nominativi, matricole, codici fiscali, date di nascita e importi non arrivano al server. Il server tiene la **rubrica degli enti** e i **modelli mail**, e registra nell'audit chi ha fatto cosa (per la generazione: solo conteggi).
- **Data di nascita** negli allegati: da `DATA_NASC` del CSV, altrimenti dal codice fiscale (omocodia e carattere di controllo).
- **Rubrica**: gli enti nuovi entrano **abilitati, senza email**; il riquadro *Da controllare* chiede le email (anche piu' d'una, separate da virgola) o la disabilitazione. Email validate e normalizzate lato server.
- **Piu' modelli mail**: oggetto e testo con segnaposto, un predefinito, modello per ente in rubrica, modello per tutti o per un solo ente dall'anteprima. Due modelli iniziali: *Standard con periodo* (predefinito) e *Testo del Java («nel mese scorso»)*.
- **Allegati personalizzabili per modello**: quali file, nomi, colonne (ordine e intestazioni), CSV (separatore, decimali, codifica, intestazione) e PDF (titolo, orientamento, subtotali, totale).
- **EML migliorato rispetto al Java**: testo e HTML in `multipart/alternative` (prima l'HTML era vuoto), UTF-8 e oggetto RFC 2047, `From` facoltativo, importi sempre con due decimali (niente `100.0` o notazione scientifica), CSV con campi tra virgolette e celle anti-formula (F-10).
- **Migrazione 0021** (`versamenti_enti`, `versamenti_modelli`, due modelli iniziali), gia' consolidata in `setup.sql`. Nessuna dipendenza nuova.
- **Audit di sicurezza del rilascio**: accesso solo autenticato, controllo Origin sulle scritture, input validati con Zod (codici ente, email, schema dei modelli e degli allegati, segnaposto ammessi), query parametrizzate, nessun dato personale sul server ne' nei log, intestazioni EML senza a capo iniettabili, nomi file ripuliti, celle CSV anti-formula, ricerche nei modelli protette dal prototipo (`Object.hasOwn`).
- Test: 9 server (`lib/versamenti.test.ts`), 25 client (`versamentiCsv.test.ts`, `versamentiDocumenti.test.ts`).

### 26.10.20.1
**Emolumenti: la pillola del mese di liquidazione usa anche la data di liquidazione**

- Le lavorazioni archiviate prima della 26.10.10.2 senza «Liquidazione di» mostravano **«liquidazione da indicare»** anche con la data di liquidazione inserita all'archiviazione (es. le due di settembre 2026, liquidate il 2026-09-15). La pillola guardava solo il mese scelto nell'editor (`dati.testata.meseLiquidazione`).
- Ora, se «Liquidazione di» manca, vale il **mese della data di liquidazione**: le due di settembre mostrano «settembre 2026» in grigio, con tooltip «Dal giorno di liquidazione 2026-09-15».
- **Mesi diversi evidenziati**: se «Liquidazione di» e data di liquidazione cadono in mesi diversi la pillola diventa **ambra** e il tooltip dice «La data di liquidazione (…) dice …». Il mese mostrato resta quello di «Liquidazione di». Resta l'avviso, gia' presente, quando il nome dice un altro mese.
- Stessa regola nell'elenco e nell'intestazione dell'editor, in un'unica funzione (`pillolaLiquidazione` in `client/src/utils/meseNome.ts`).
- **Solo visualizzazione**: nessun dato salvato cambia; «Genera nome», CSV e «Verifica conti da CSA» invariati. Nessuna migrazione del database.
- 5 test nuovi in `client/src/utils/meseNome.test.ts`.

### 26.10.20
**Login: la verifica Turnstile non fa piu' scadere il codice OTP; motivi dei rifiuti nel log**

- **Causa dell'errore del 20/10**: la verifica Turnstile partiva solo *dopo* la sesta cifra del codice, e il login veniva inviato al termine della verifica. Con verifiche di 40-60 secondi il codice arrivava al server gia' scaduto (`invalid_token`). Ora la verifica parte **all'apertura della pagina** (`execution: 'render'`, rinnovo automatico del token alla scadenza dei 5 minuti) e il callback **salva soltanto** il token: il login parte subito da Invio, dal pulsante o dall'invio automatico alla sesta cifra.
- Finche' il token non e' pronto il pulsante resta disabilitato con la scritta **«Verifica di sicurezza in corso…»**; nessun invio ritardato con un codice vecchio. Dopo un tentativo fallito il token usato (monouso) viene scartato e la verifica riparte da sola; il campo OTP si svuota come prima.
- **Riquadro Turnstile visibile quando serve**: il contenitore era `display:none`, quindi se Cloudflare chiedeva un clic (`interaction-only`) il riquadro restava invisibile. Ora e' sotto il modulo e compare solo in quel caso. Il widget di attivazione viene creato solo con `?activate=`.
- **Messaggio giusto con un codice sbagliato**: dopo il 401 di `/auth/login` e `/auth/activate` il client non tenta piu' `/auth/refresh`. Prima il messaggio diventava «Errore di connessione (UNAUTHORIZED)» e, con un vecchio cookie ancora valido, il login veniva rimandato con lo stesso token Turnstile (rifiutato come duplicato).
- Se lo script di Cloudflare non si carica compare «Impossibile caricare la verifica di sicurezza». Gli errori del widget vanno in console (`Turnstile error-callback`).
- **Server, solo log, risposte invariate**: `verifyTurnstile` spostata in `server/src/lib/turnstile.ts` e ora restituisce anche il motivo del rifiuto, scritto nel log PM2 (`Turnstile: verifica rifiutata`, con rotta, motivo, `error-codes`, durata). Il client riceve sempre `400 CAPTCHA_FAILED`. Gli errori imprevisti del login (non `AUTH_FAILED`/`ACCOUNT_LOCKED`) finiscono nel log come `Login: errore imprevisto`; la risposta resta `401 AUTH_FAILED`.
- Per leggere i rifiuti sul VPS: `grep -h 'Turnstile: verifica rifiutata' logs/pm2-out.log | tail`.
- 7 test nuovi in `server/src/lib/turnstile.test.ts`, 2 in `client/src/api/client.test.ts`. Nessuna migrazione del database, nessuna dipendenza nuova, nessuna impostazione nuova.

### 26.10.19.1
**Rimosso il controllo aggiornamenti in Impostazioni**

- Tolti la card *Controllo aggiornamenti* (`AggiornamentiCard.tsx`), la rotta `GET /api/v1/system/update-status` (`routes/system.ts`), `systemApi` e i tipi relativi nel client, la variabile `UPDATE_STATUS_FILE` (schema `env.ts` e `.env.example`).
- **Perche'**: non funzionava su nessun ambiente. In produzione (aaPanel) non e' mai stato attivo: era pensato solo per cPanel, e lo script non era adatto ne' all'utente `www` ne' all'hardening del pannello. In pre-produzione mostrava da cinque settimane lo stato del 12/09 (26.08.17.S), presentato come attuale: il riallineamento di quel giorno aveva lasciato in `.git` oggetti di root (il `fetch` come `pgs` falliva, con un messaggio fuorviante) e cancellato lo script, escluso da git dal 26.09.09. Inoltre il timer faceva eseguire a **root** un file nella cartella dell'applicazione, scrivibile dall'utente applicativo: mancando il file, chi controllava quell'utente poteva crearlo e farlo eseguire a root. Chi rilascia e' una persona sola, quindi l'informazione era gia' nota a chi fa il push.
- **Avvio invariato**: lo schema dell'ambiente non e' strict, quindi un `.env` che contiene ancora `UPDATE_STATUS_FILE` parte lo stesso. La riga va comunque tolta, insieme a timer e file di stato, sulla pre-produzione (comandi nella documentazione operativa interna).
- `.gitignore` continua a escludere `pgs-update-check.sh`, cosi' una copia locale non finisce in git per sbaglio.
- La versione installata resta visibile nel badge in basso. Nessuna migrazione del database.

### 26.10.19
**File HR: virgola o punto come separatore decimale, da Impostazioni**

- Nuovo interruttore **«Virgola come separatore decimale»** in *Impostazioni → Generali → Parametri CSV default*, nello stile degli altri interruttori (salvataggio immediato, toast di conferma). **Attivo di default**: i file HR escono con `1234,56`; disattivato, con `1234.56`.
- ⚠ **Cambia l'output di default**: fino alla 26.10.13 i decimali uscivano **col punto**. Dopo l'aggiornamento, senza toccare nulla, escono con la virgola. Per tornare al comportamento precedente basta spegnere l'interruttore.
- Vale per le tre colonne numeriche del tracciato — `aliquota`, `parti`, `importo` — in **ogni** export CSV HR: *CSV HR* dell'editor, download del singolo gruppo, Viewer, area Emolumenti. Separatore di campo (`;`), date, codifica Windows-1252 e terminatore LF invariati; nessun separatore delle migliaia, nessun arrotondamento.
- **Solo esportazione**: importo, parti e aliquota restano numeri in memoria e nel database; cambiare l'impostazione non modifica nessuna liquidazione, lavorazione o bozza salvata. `serializeCsv(rows, sep)` ha ora il separatore **obbligatorio**, cosi' nessun punto di export puo' dimenticare l'impostazione (lo verifica il compilatore).
- **Audit**: ogni cambio effettivo registra `CSV_SEPARATORE_DECIMALE` (*Separatore decimale file HR*, entita' `app_settings`) con `{ da, a }` — es. «Da virgola a punto» — oltre alla consueta `SETTINGS_UPDATED`. Il server accetta solo `true`/`false` (400 altrimenti).
- Visibile a tutti; lo cambia solo un amministratore (per gli altri l'interruttore e' disabilitato con la nota).
- Gli export di *Ricerca* (report, non tracciato HR) restano col punto.
- Chiave `csvDecimaleVirgola` in `app_settings`: **nessuna migrazione del database**; assente = virgola.
- 6 test nuovi in `client/src/utils/csvDecimale.test.ts` (`npm run test --workspace=client`).

### 26.10.13
**Gruppo liquidazione: ID provvedimento e numero/data conservati insieme, nel CSV HR solo l'ID**

- Nuovo flag di gruppo **«Conserva numero e data insieme all'ID»** nel tab *Provvedimento*, **attivo di default**. Con il flag i due blocchi non si escludono piu' nel form: si salvano ID (a 9 cifre), tipo, numero e data.
- **CSV HR invariato**: con l'ID valorizzato esce solo l'ID (`000025994;;;`), da tutti i punti di export — *CSV HR*, download del singolo gruppo, *Esporta CSV*, Viewer — che passano tutti da `buildCsvRows` → `normalizeProvvedimento()`. Senza ID escono gli estremi (`;029;900006;2026-09-02`).
- Flag spento: comportamento della 26.09.08 (blocchi alternativi); spegnendolo con entrambi i blocchi compilati vince l'ID e gli estremi si svuotano subito nel form.
- Gruppi salvati prima: flag assente = attivo. I loro dati sono gia' esclusivi, quindi il CSV non cambia. *Duplica gruppo* e *Copia liquidazione* copiano il flag.
- **Comunicazione PDF**: «Provvedimento n. … del …» ora riporta numero e data anche con l'ID; date del provvedimento e di competenza voce in `GG/MM/AAAA` (prima ISO). Il CSV resta ISO per `dataProvvedimento`, come validato su HR.
- Schema bozze (`server/src/schemas/bozzaDati.ts`): `conservaEstremiProvvedimento` booleano opzionale, altrimenti lo strip-mode lo toglieva al salvataggio. Nessuna migrazione del database.
- Corretti commenti/costanti obsoleti sui formati data del CSV (`DATE_FORMATS` aveva i due formati invertiti; non usato a runtime).
- 8 test nuovi in `client/src/utils/provvedimento.test.ts` (38 in tutto, `npm run test --workspace=client`).

### 26.10.10.2
**Emolumenti: «Liquidazione di» a chip, sempre visibile, e «Genera nome» che cambia solo il mese**

- Nato da un caso reale: lavorazione «… Maggiorazioni Ottobre 2026» rimasta con *Liquidazione di* settembre 2026, che e' anche la data proposta all'archiviazione.
- *Liquidazione di*: menu + campo anno sostituiti dai chip dei mesi (stile di *Mesi da aggiungere*) con l'anno fra frecce; il mese corrente ha il bordo, ricliccare toglie.
- Etichetta `liquidazione <mese anno>` accanto a *Bozza* nell'intestazione e nell'elenco; ambra se manca o se il nome dice un altro mese. L'elenco legge dal payload il solo `dati.testata.meseLiquidazione` (nessuna migrazione).
- Nome e mese diversi: una riga ambra sotto i chip e *Genera nome* in ambra. *Genera nome* ora, se il nome contiene gia' un mese con l'anno, cambia solo quella parte conservando il resto e le maiuscole; altrimenti genera il nome come prima.
- Nessun controllo bloccante. Logica in `client/src/utils/meseNome.ts` con 5 test (30 in tutto, `npm run test --workspace=client`).

### 26.10.10.1
**Emolumenti: stesso provvedimento su piu' persone e date anomale, sbloccabili con conferma esplicita**

- Il controllo «Numero provvedimento usato su piu' matricole» (piano §6.1 punto 3, domanda 10.4) resta bloccante, ma ora si sblocca con **«Confermo: e' lo stesso atto»** nella sezione *Esportazione*. La conferma vale per quel numero, quelle matricole e quella data; resta visibile (✓ con data e ora, *annulla conferma*) e si salva nella lavorazione.
- La conferma decade da sola se si aggiunge o toglie una persona con quel numero, se cambia la data o se il numero non e' piu' condiviso (refuso corretto). Se l'insieme tornasse com'era va ridata.
- Stesso numero con date diverse: bloccante e **non** confermabile, con le date nel messaggio.
- **Date dei provvedimenti da verificare**: data futura, o a piu' di 60 giorni dalla mediana della lavorazione, blocca l'export. Se scambiando giorno e mese la data torna plausibile, «Correggi in …» la sistema con un clic; altrimenti «La data e' giusta» la conferma (visibile, annullabile, decade se la data cambia). Nato dal caso `10/05/2026` letto come 10 maggio in mezzo a provvedimenti di ottobre.
- *Duplica* non copia le conferme. Salvataggi precedenti: nessuna conferma. Nessuna migrazione del database; 25 test (`npm run test --workspace=client`).

### 26.10.10
**Emolumenti: piu' provvedimenti per la stessa persona**

- Una persona puo' avere piu' provvedimenti nella stessa lavorazione, ognuno con numero e data suoi e con i suoi mesi (es. uno per agosto, un altro per settembre e ottobre). La riga resta una: lettura CSA, ruoli, conti e TXT non cambiano.
- *Incolla lista*: lo stesso nominativo con un altro numero diventa un provvedimento in piu' della riga. **Prima la seconda riga veniva scartata come «gia' presente» e il suo provvedimento si perdeva.** Lo stesso nome non ancora risolto, incollato due volte, resta una riga sola.
- Mesi assegnati per lettera e colore (A, B, …): clic sul mese con il provvedimento attivo, clic sulla lettera sotto il mese per spostarlo. Nel CSV ogni mese porta gli estremi del suo provvedimento; tracciato invariato.
- Nuovi controlli bloccanti: provvedimento senza mesi, mese senza provvedimento, numero ripetuto sulla stessa persona, stessa matricola su piu' righe. Numero e data mancanti e numero su piu' matricole valgono ora per ogni provvedimento.
- *a tutte* della data predefinita compila solo le date vuote: non cancella piu' date diverse.
- Payload delle lavorazioni alla **v3**: le bozze salvate prima si aprono convertite (un provvedimento con tutti i mesi), senza l'avviso «versione diversa». Nessuna migrazione del database.
- Logica in `client/src/utils/provvedimentiRiga.ts` con 13 test (`npm run test --workspace=client`).

### 26.09.24.7
**Emolumenti: ruolo scelto a mano anche sui mesi senza rapporto**

- Correzione di un difetto nato con la 26.09.23 (ruolo per mese): se nessun rapporto in anagrafica copriva la data di competenza del mese (es. DR finito il 18, competenza al 30), i rapporti nei *Dettagli anagrafici* non erano cliccabili e il ruolo non si poteva scegliere in nessun modo. Ora il clic assegna il ruolo anche a quei mesi, marcato *a mano*; l'avviso rosso resta.
- Il badge non dice piu' «ruolo ignoto» quando la riga non ha mesi selezionati: dice «scegli i mesi». Con mesi senza ruolo dice il perche' (ambiguo su N mesi / N mesi senza rapporto), non piu' «ruolo ambiguo su 0 mesi».

### 26.09.24.6
**Emolumenti · Tipi conto (migrazione `0020`)**

- Nuova scheda *Emolumenti · Tipi conto* accanto a *Dottorandi e borse*: elaborazioni mensili dalle testate CSA DR, classificazione ITA / SEPA / EXTRA UE / DA CHIARIRE, conferma, TXT `DR_MM_AA_TIPO.txt`, riclassifica da CSA, nazione a mano con nota sulle righe da chiarire.
- Tabelle `emolumenti_tipiconto_elab` / `emolumenti_tipiconto_righe`; una sola elaborazione confermata per mese (409).
- *Impostazioni*: la card **Paesi e area del conto** passa in una scheda sua.

### 26.09.24.5
**Paesi e area del conto: l'elenco SEPA / EXTRA_UE lo tiene PGS (migrazione `0019`)**

- Nuova tabella `paesi_conto`, con l'elenco iniziale EPC v8.0 (42 prefissi). Una riga in vigore per paese: un paese non puo' essere insieme SEPA ed EXTRA_UE. I cambi non sovrascrivono: la storia resta, e l'endpoint accetta una data.
- Card **Paesi e area del conto** in *Impostazioni*: tutti la vedono, un amministratore cambia l'area di un paese da una data con un motivo. Nota "in fase di sviluppo" e link alla fonte primaria EPC.
- `GET /api/v1/area-conto` accetta `data=AAAA-MM-GG` e dice se l'elenco viene dal database o dal codice.
- Nessun aggiornamento automatico: una fonte affidabile leggibile dagli script non e' stata trovata (EPC dietro Cloudflare; elenco UE incompleto).

### 26.09.24.4
**Anagrafiche: via la colonna `area_conto` (migrazione `0018`)**

- In anagrafica resta solo la nazione del conto; l'area si calcola. La colonna era gia' ignorata dal codice dalla 26.09.24 ed era stata tolta da `schema.ts`: il `DROP` non rompe l'applicazione in esecuzione.
- **Cosa si perde**: il giudizio vecchio (elenco a 36 prefissi, ripiego sul BIC) sulle righe senza nazione, cioe' persone mai presenti in un'estrazione con `NAZ_IBAN`. Per loro l'area diventa `NON_NOTO`. Non si ricostruisce la nazione da `area_conto = 'IT'`: dopo l'estensione della nazione a tutte le righe della persona, una riga vuota puo' voler dire "oggi nessuna coordinata". Il backup prima del rilascio conserva la colonna.
- Nessun effetto su Liquidazioni; nelle lavorazioni Emolumenti l'area e' salvata riga per riga e non cambia.

### 26.09.24.3
- **Emolumenti: "Liquidazione di" mese e anno** sotto il nome della lavorazione. Propone il mese a *Verifica conti da CSA* e a *Genera nome*, si salva con la lavorazione, non si copia con *Duplica*. La data esatta resta quella dell'archiviazione; le date di competenza per mese restano dove sono, perche' vanno nel CSV.

### 26.09.24.2
**Emolumenti: "Verifica conti da CSA"**

*Nessuna migrazione. Liquidazioni non toccate.*

- **Nuovo pulsante nella lavorazione**: legge le testate di una liquidazione CSA (anno, mese, ruoli, progressivo facoltativo) e dice per ogni riga su quale conto CSA ha pagato. Le differenze con la riga si confermano una per una; confermati, da chiarire e non in liquidazione restano segnati sulla riga, anche dopo la cancellazione della liquidazione in CSA.
- **Privacy**: della testata sopravvivono matricola, progressivo e nazione. La normalizzazione (`services/emolumenti/testate.ts`) e' logica pura con i suoi test, incluso quello che verifica che IBAN e intestazione non passino.
- *Aggiorna ruoli e conti* non sovrascrive piu' da solo un conto **confermato da CSA** con la stima dell'anagrafica: lo chiede.
- Corretto il testo del pannello dettagli: una riga senza area non vuol dire "persona non trovata".

### 26.09.24.1
**Anagrafiche: il ruolo nella chiave, la nazione estesa alla persona**

*Una migrazione (`0017`). Nessuna riga salvata di Liquidazioni o Emolumenti cambia.*

- **Chiave `(matricola, decor_inq, ruolo)`** (migrazione `0017`). L'import del 23/09 ha segnalato 16 "chiavi duplicate": rapporti veri con ruoli diversi che iniziano lo stesso giorno, di cui entrava uno solo, l'ultimo nell'ordine del file. Misurato su una persona tornata ND dopo un incarico NM: risultava senza ruolo dalla fine dell'incarico, e l'unica riga giusta era un avanzo di un import precedente. Ora i due rapporti convivono.
- **Effetto su Liquidazioni.** Il ruolo gia' salvato nelle bozze non cambia. *Aggiorna Ruolo*, alle sole date in cui i due rapporti dello stesso giorno sono entrambi validi, propone la scelta invece di un ruolo preso a caso. Sui 16 casi del 23/09 quelle finestre sono quasi tutte vecchie; le attuali riguardano dottorandi e borsisti.
- **Spareggio fisso** quando due rapporti hanno la stessa decorrenza (elenco anagrafiche, storia di una matricola): prima quello che dura di piu', poi il ruolo. Non piu' l'ordine fisico delle righe.
- **La nazione del conto si estende a tutte le righe della matricola**, senza toccare `updated_at`. Le righe che il file non porta non risultano piu' `NON_NOTO` per una persona pagata su un conto noto.

### 26.09.24
**Area del conto: in anagrafica solo la nazione, l'area si calcola**

*Nessuna migrazione. Tocca l'import dell'anagrafica e l'area Emolumenti; le Liquidazioni non usano l'area del conto e restano come sono.*

- **L'import legge `NAZ_IBAN` e non piu' `AREA_CONTO`.** Con la nuova estrazione (`AREA_CONTO` non c'e' piu') l'import precedente non aggiornava ne' la nazione ne' l'area di nessuno: un cambio di conto non entrava in PGS. Ora la nazione si salva, e colonna assente, cella vuota e valore non valido hanno tre comportamenti diversi (vedi *Sezione Dottorandi e borse*).
- **`area_conto` non si legge e non si scrive piu'.** L'area si calcola dalla nazione con `lib/areaConto.ts` ogni volta che un'anagrafica si legge; la colonna resta nel database finche' una migrazione successiva non la toglie. Tolta anche da `schema.ts`, ed e' questo che rendera' sicura quella migrazione: il codice in esecuzione non la seleziona piu'.
- **`GET /api/v1/area-conto?naz=…`** — dato il paese dell'IBAN restituisce `IT` / `SEPA` / `EXTRA_UE`, o `NON_NOTO` se non si risolve, con la versione dell'elenco EPC. Nessuna regola nella rotta: chiama la stessa funzione dell'anagrafica.
- **L'impronta delle righe cambia per tutte, una volta.** Senza etichetta, la nazione `IT` avrebbe prodotto la stessa impronta dell'area `IT` e l'import avrebbe saltato proprio i conti italiani. Il primo import dopo il rilascio riscrive tutte le righe del file.
- **Emolumenti: la riga fotografa anche la nazione**, e *Aggiorna ruoli e conti* non toglie piu' da solo un'area nota: il passaggio a `NON_NOTO` si conferma. Corretto anche *Usa … dall'anagrafica* sulle aree scelte a mano: toglieva la scelta ma lasciava l'area salvata a suo tempo invece di quella proposta.

### 26.09.23
- Emolumenti: la data di competenza e' modificabile mese per mese e il ruolo viene
  letto a quella data. Prima il ruolo veniva dall'ultimo rapporto per decorrenza,
  senza guardare nessuna data, e finiva uguale su tutti i mesi esportati.
- Emolumenti: la scelta manuale del ruolo e' per mese; nuovo pulsante "Aggiorna ruoli
  e conti" che rilegge l'anagrafica e chiede conferma dove la scelta non e' ovvia.
- Emolumenti: l'esportazione si ferma se un mese resta senza ruolo. Prima quella
  colonna usciva vuota in silenzio.
- Emolumenti: duplicando una lavorazione si copia solo la testata. I nominativi non
  vengono piu' copiati: un elenco riportato dal mese prima sembra verificato e non lo e'.
- Estrazione SGE: tre colonne nuove distinguono "nessun conto" da "conto presente ma
  non abilitato agli stipendi". Aggiunta la colonna anagrafiche.naz_iban (migrazione 0016).

### 26.09.20
**Tre correzioni emerse dal primo controllo statico sul progetto**

*Nessun cambiamento di comportamento voluto: un difetto latente e due frammenti di codice inerte.*

- **`ViewerPage`: un hook sotto il guard.** `closeSearch` (`useCallback`) stava dopo `if (!viewerBozza) return null`. React identifica gli hook per **ordine di chiamata**, non per nome: il componente ne eseguiva undici quando la bozza mancava e dodici quando c'era. Finche' l'effetto del guard fa in tempo a navigare via, il componente si smonta e non succede nulla; se invece la bozza torna disponibile mentre e' ancora montato, il render si interrompe con *"Rendered more hooks than during the previous render"*. Spostato sopra il guard: dipendenze vuote, usa solo setter di stato, nessuna differenza di comportamento.
- **`DettaglioCard`: inizializzatore mai letto.** `let bulk = {}` veniva sempre sovrascritto dalla richiesta bulk, oppure mai letto perche' il `catch` esce con `return`. Tolto.
- **I mockup HTML non entrano piu' in git.** Un prototipo di pagina in radice conteneva una matricola vera, copiata da un'estrazione per vedere come rendeva a schermo: non era tracciato, ma nemmeno ignorato, e **nessuno dei due controlli del pre-commit lo avrebbe fermato** — a volume una sola matricola non fa soglia, a contesto l'HTML scrive `class="mat"` e non la parola cercata. Bastava un `git add -A`. Ora `/mockup*.html` e' escluso per famiglia, non per nome: un elenco da aggiornare a mano a ogni prototipo e' una protezione che prima o poi non c'e'.
- **`nominativi.test.ts`: un residuo della bonifica del 2026-09-09.** Il test *"una matricola al posto del nome si risolve, anche senza zeri davanti"* cercava un numero che nella fixture sintetica non esiste: quando le matricole vere furono sostituite con quelle di esempio, il valore atteso fu aggiornato e l'input no. La funzione era ed e' corretta — `padStart(6, '0')` risolve `90027` in `090027` — a essere sbagliata era la prova. Ora il test cerca `90027` e passa. Nota di metodo: il `pre-commit` non poteva intercettare quel frammento, perche' cerca sei cifre che iniziano per zero e li' ce n'erano cinque senza zero; allargarlo a cinque cifre bloccherebbe ogni numero del progetto, quindi resta com'e'.
- **`pdfBuilder`: escape ridondante.** `[^a-zA-Z0-9_\-]` diventa `[^a-zA-Z0-9_-]`: in ultima posizione dentro una classe di caratteri il trattino e' gia' letterale. Comportamento identico.

### 26.09.12.2
**Installazione e migrazioni: un registro, un proprietario, un deploy che si ferma**

*Nessuna modifica all'applicazione. Tre incidenti in quattro giorni avevano tutti la stessa causa — operazioni sullo schema e sui permessi di cui nessuno verificava l'esito — e questa versione chiude quella causa, non i sintomi.*

- **`schema_migrations` e `pgs-migra.sh`.** Fino a oggi le migrazioni si applicavano incollando `psql` in SSH, e da nessuna parte era scritto **quali** fossero state applicate: lo sapeva solo chi le aveva lanciate, su due macchine diverse. `npm run migrate` (`drizzle-kit migrate`) non e' mai stato eseguito in produzione — `drizzle.config.ts` non esiste e la tabella `__drizzle_migrations` non c'era. Ora ogni migrazione e' registrata con il suo **checksum**, si applica **una volta sola** e nella **stessa transazione** della propria registrazione: lo stato "applicata ma non registrata" non esiste piu'. Un file modificato dopo essere stato applicato **ferma tutto** invece di far divergere in silenzio due macchine — una migrazione applicata e' storia, non codice.
- **Il deploy ora applica le migrazioni, e se falliscono non prosegue** (`pgs-update-aapanel.sh`, nuovo passo **[3/7]**). Il 2026-09-12 la 0015 fu rifiutata con *must be owner of table bozze* e il deploy ando' avanti comunque: codice nuovo contro schema vecchio, Dashboard rotta. La causa non era la migrazione, era che il suo esito non veniva guardato. Se il passo [3/7] esce diverso da zero non si compila e non si riavvia: l'app resta alla versione precedente, che funziona.
- **Un solo proprietario: il superutente.** `payroll_user` non possiede piu' alcun oggetto, e non e' una formalita' — senza la proprieta' non puo' fare `ALTER` ne' `DROP` sulle tabelle esistenti (verificato: `DROP TABLE bozze` respinto con *must be owner of table*), quindi un difetto nel codice server puo' al massimo danneggiare i dati, non portarsi via la struttura. Il blocco `DO` di `setup.sql` che passava tutto a `payroll_user` e' stato **rimosso**, e `owner_payroll_user.sql` e' sostituito da **`proprieta_postgres.sql`**, che fa l'opposto ed e' quello che serve dopo un ripristino dal pannello aaPanel — il restore gira come `payroll_user` e annullerebbe la regola da solo.
- **`permessi.sql`, con autoverifica.** I privilegi non sono un atto d'installazione: sono un invariante da riaffermare dopo ogni modifica dello schema. Il file concede, revoca **in quest'ordine obbligato** — il generale sovrascrive il particolare — e poi **controlla**, sollevando un'eccezione se lo stato non e' quello atteso. Due trappole ora sono scritte nel file e non nella memoria di qualcuno: un `GRANT` dato *prima* di un `ALTER ... OWNER TO` viene **riassorbito** (cambiare proprietario riscrive la ACL e rimappa le voci del vecchio proprietario sul nuovo — e' cosi' che Emolumenti e' andato in 500), e `ALTER DEFAULT PRIVILEGES` **riconcede** `UPDATE`/`DELETE` su ogni tabella creata dopo.
- **L'immutabilita' di `audit_log` non era in vigore in produzione**, pur essendoci il `REVOKE` in `setup.sql`. Causa dimostrata in laboratorio: basta che la tabella venga **ricreata** una volta e le *default privileges* le ridanno `UPDATE` e `DELETE`, in silenzio. Non serve che nessuno sbagli. Ora `permessi.sql` la riporta append-only e **fallisce** se non ci riesce, e il runner lo rilancia dopo ogni migrazione.
- **`pgs-installa.sh`: primo avvio in un comando.** Controlla che `.env` contenga `ENCRYPTION_KEY` e le chiavi JWT — vuote non impediscono l'avvio, rompono la prima lettura di un dato cifrato, che e' molto peggio — crea ruolo, database, schema e permessi, marca le migrazioni gia' contenute nel consolidato, e verifica il risultato con una **connessione reale usando le credenziali dell'applicazione**, non quelle del superutente: e' li' che si scoprono host sbagliato e `pg_hba` che non ammette `scram`. Chiude dicendo cio' che non puo' fare al posto tuo: il primo utente.
- **`CREATE ON SCHEMA public` resta a `payroll_user`**, e la riga in `setup.sql` era giusta — solo giustificata con la ragione sbagliata. Serve ai **ripristini** (il pannello aaPanel e `cpanel-restore-dump.sh` girano come `payroll_user`), non al DDL sulle tabelle esistenti, che dipende dalla proprieta'. Toglierla e' comunque impossibile senza spostare lo schema: da PostgreSQL 15 `public` appartiene a `pg_database_owner`, e il database e' di `payroll_user`. `permessi.sql` lo segnala a video invece di fingere che sia un problema.
- **Hook `commit-msg`**: blocca le righe di attribuzione automatica nei messaggi di commit. Su un repository pubblico con storia permanente, togliere una riga entrata per distrazione richiede un force-push, e un force-push manda il deploy in recupero con bundle e reset. La regola era affidata alla memoria: ora e' una proprieta' del repository.
- **Provato, non dedotto.** L'intera procedura e' stata eseguita su un PostgreSQL vuoto: installazione da zero (exit 0, 18 tabelle piu' il registro, proprieta' del superutente, `audit_log` immodificabile, connessione applicativa riuscita) e poi i casi di guasto uno per uno — migrazione che fallisce a meta' (nulla registrato, DDL parziale annullato), file alterato a posteriori (bloccato con i due checksum a video), deriva di proprieta' (rilevata e riparata), `audit_log` ricreata (rilevata e riportata immutabile).

### 26.09.12.1
**Liquidazioni: stessa riga di Emolumenti, e via la pillola con l'indirizzo**
- **Cosa non funzionava nella pillola.** Il nome del creatore stava **dentro il flex del titolo**, con sfondo pieno e bordo: aveva lo stesso risalto del nome della liquidazione pur essendo un metadato, e accanto alla pillola di stato (*Bozza* / *Archiviata*) si leggeva come un'etichetta di stato anche lei. Mostrava l'indirizzo intero — `nome.cognome@uniparthenope.it`, di cui due terzi sono un dominio identico su ogni riga — e alternava due formati per lo stesso campo: `Tu` per se stessi, l'indirizzo completo per gli altri.
- **Ora l'impianto e' quello di Emolumenti**: titolo da solo, metadati sotto in grigio tenue. Prima riga *«Prot. … · Modificato 11 set 2026 da paolo.varvara · Liquidata …»*, seconda *«Creata da te il 11 set 2026»*. Il `Tu` non si perde, diventa **«da te»**: si legge senza bisogno di un colore che lo spieghi.
- **`updated_by` su `bozze`** (migrazione **0015**, gemella della 0014): le due aree erano rimaste asimmetriche, in Emolumenti si vedeva chi aveva salvato per ultimo e in Liquidazioni no. Con piu' persone sullo stesso elenco la domanda che si fa e' *"chi ha toccato questa liquidazione?"*, non *"chi l'ha creata tre mesi fa"*. Scritto in `update`, `archive`, `restore` e `updateLiquidazioneInfo`, sempre accanto a `updated_at`.
- **Via anche un condizionale nascosto**: la riga dei metadati scriveva *«Modificato»* **oppure** *«Creato»*, mai entrambi (`createdAt !== updatedAt ? … : …`). Con due righe l'informazione raddoppia senza costare spazio.
- **`soloUtente()`/`nomeOppureTe()` in `client/src/utils/utente.ts`**, importati da entrambe le pagine: la copia locale in `EmolumentiPage` e' stata rimossa. Due copie della stessa funzione divergono, e il giorno che si cambia formato in una pagina l'altra resta indietro.
- **`isOwn` non e' piu' una prop.** Governa il pulsante *Elimina*, quindi e' un controllo di permesso: ora si ricava dentro la card da `userId`. Un dato derivabile passato a mano e' un dato che puo' arrivare incoerente con quello da cui deriva.
- Le liquidazioni precedenti alla 0015 restano senza *modificato da* — non riempite con il creatore, sarebbe un'ipotesi — e si popolano al primo salvataggio, archiviazione o riapertura.

### 26.09.12
**Emolumenti: chi ha creato e chi ha salvato per ultimo**
- **`updated_by` su `emolumenti_lavorazioni`** (migrazione **0014**, additiva e idempotente). `created_by` c'era dalla 0012 e diceva chi aveva creato; mancava il rovescio — a chi chiedere quando una lavorazione non torna. Con piu' persone sullo stesso elenco e' la domanda che si fa piu' spesso.
- **L'elenco mostra entrambi.** Prima riga: *«Modificato 12/09/2026 da fabrizio.papa»*; seconda: *«Creata da … il …»*. Dello username si mostra la parte prima della @ — il dominio, identico su ogni riga, sarebbe solo rumore — e l'indirizzo intero resta nel suggerimento.
- **Perche' una colonna e non l'audit.** Il dato ci sarebbe gia' in `audit_log`: le rotte delle lavorazioni registrano **ogni** operazione, letture comprese. Ma l'audit serve a ricostruire cosa e' successo, non a far funzionare l'interfaccia: legando l'elenco alla sua ritenzione, il giorno che lo si sfoltisce l'informazione sparisce da schermo. Tenerli separati e' il motivo per cui l'audit puo' essere archiviato senza rompere niente.
- **Dettagli di implementazione.** Due `leftJoin` sulla stessa tabella `users` con alias distinti (`autore`, `modificatore`) — `left` e non `inner` perche' un utente cancellato azzera il riferimento (`ON DELETE SET NULL`) e la lavorazione deve comunque comparire. `updatedBy` si scrive **accanto** a `updatedAt` in `update`/`archivia`/`riapri`: chi e quando sono lo stesso fatto, separarli significa vederli divergere prima o poi. Alla creazione vale il creatore, che non e' un'ipotesi: ha salvato adesso.
- I due `*Username` sono **facoltativi** nei tipi: li risolve solo l'elenco, le altre risposte restituiscono la riga come sta in tabella. Dichiararli obbligatori sarebbe promettere un dato che in quei casi non c'e'.
- Le lavorazioni create prima della 0014 restano senza *modificato da* e **non le riempiamo con il creatore**: sarebbe un'ipotesi, non un fatto. Si popolano da se' al primo salvataggio.

### 26.09.11.5
**Il campo competenza non si lasciava scrivere — e le azioni ora stanno anche in fondo**

*Correzione di un difetto introdotto dalla 26.09.11.4 e sfuggito alla prova: la maschera funzionava, il campo no.*

- **`maxLength={7}` era la causa.** `03/2005` e' esattamente sette caratteri: quando la selezione non era attiva — cursore posizionato a mano, o selezione collassata — il browser **rifiutava ogni tasto senza far partire `onChange`**, e il campo sembrava morto. Peggio: impediva anche al controllo sulle sei cifre di segnalare l'errore, perche' l'ottavo carattere non arrivava mai al gestore. Il messaggio *«Troppe cifre»* esisteva ed era codice irraggiungibile. A limitare ci pensa gia' `onCompetenzaChange`: l'attributo e' stato tolto.
- **Selezione spostata da `mouseup` a `mousedown`.** Il caret il browser lo piazza al mousedown, quindi intercettare il mouseup significa correggere una selezione gia' collassata, con esito dipendente dal timing. Annullando il comportamento predefinito e facendo focus + select a mano, il caret non viene piazzato affatto e non c'e' niente da correggere. Il secondo click, a campo gia' attivo, passa liscio e posiziona il cursore dove si vuole. Non era questa la causa del blocco — e' irrobustimento.
- **`Comprimi tutti` e `Salva bozza` anche nella barra in fondo**, accanto a *Esporta CSV* e nello stesso ordine dell'intestazione. Con molti gruppi il fondo pagina e' lontano dalla cima, e risalire solo per salvare e' la parte fastidiosa. Sono le **stesse funzioni** dell'header passate come props: nessuna logica duplicata, quindi i due punti non possono divergere — compreso il *Salva* disabilitato quando non c'e' niente da salvare.

### 26.09.11.4
**Competenza (MM/YYYY): maschera in digitazione, e niente anni inventati**
- **Il difetto.** Il campo accettava qualsiasi cosa: `07/22026` restava li' e l'errore arrivava solo al salvataggio, dopo aver compilato tutto il resto.
- **Ora si ragiona sulle sole cifre.** `072026`, `07/2026` e `07 2026` sono lo stesso numero: la barra la mette il campo. Si digitano sei cifre di fila e compare `07/2026`; chi scrive gia' la barra ottiene lo stesso risultato senza doppioni. Funziona anche in cancellazione — `07/` che torna a `07` non lascia la barra appiccicata.
- **Oltre le sei cifre il campo non tronca in silenzio**: si svuota, mostra il motivo (*«Troppe cifre: la competenza e' MM/YYYY, sei cifre in tutto»*) e riporta il cursore in testa, pronto per riscrivere. Troncare avrebbe prodotto un anno plausibile ma inventato — peggio di un errore visibile.
- **Entrando nel campo si seleziona tutto**, con il mouse come con Tab: la prima cifra digitata sostituisce quello che c'era, invece di infilarsi dentro il valore esistente.
- **`Data competenza voce` non e' stata toccata**: resta calcolata dall'effetto che la allinea all'ultimo giorno del mese quando la competenza e' completa, e resta sovrascrivibile a mano.
- Vale sia in **modifica** sia in **nuovo gruppo**: `DettaglioFormModal` e' lo stesso componente, con `existing` valorizzato o no.

### 26.09.11.3
**Il salvataggio della liquidazione cadeva dopo aver accettato il ruolo dal DB**
- **Sintomo.** Dopo *Aggiorna Ruolo*, scegliendo *«Usa ruolo storico dal DB»* nella modale dei conflitti, il salvataggio rispondeva `400 validation_error` e **l'intera bozza non si salvava** — 57 nominativi persi per cinque righe.
- **Causa.** In `DettaglioCard` il ramo che applica il ruolo del DB scriveva `druolo: item.druoloDb ?? undefined`. In `anagrafiche` il campo `druolo` e' **sempre NULL** (l'import SGE non porta la descrizione del ruolo), quindi `druoloDb` e' null, `?? undefined` lo rende `undefined` e `JSON.stringify` **elimina la chiave**. Lato server `NominativoSchema` vuole `druolo` come stringa obbligatoria: chiave assente, validazione fallita, PUT respinta. `RuoloDisambiguaModal`, che fa la stessa identica cosa, usava gia' `?? ''` — il difetto era in un ramo solo, ed e' il motivo per cui *«Ruolo ambiguo»* funzionava e *«Ruolo diverso dal dato storico»* no.
- **Correzione, su due livelli.** `?? ''` al posto di `?? undefined`, cosi' il dato che parte e' giusto; e `druolo` reso `.optional().default('')` in `BozzaDatiSchema`, perche' un campo puramente descrittivo e sempre nullo non deve poter bloccare il salvataggio di una bozza intera — ne' oggi, ne' da un client piu' vecchio.
- Nessuna migrazione: `druolo` non entra nel CSV per HR ed e' solo di visualizzazione.

### 26.09.11.2
**Anagrafiche: da quale query nasce il file, e gli errori d'import si possono leggere**
- **La query e' scritta a schermo.** Sotto l'intestazione della pagina: il file va prodotto sempre con **`RU_TAB`** — *«Tabella ru verifica tipo iban @papa»* — in Esse3 → Elaborazioni query. Non e' un promemoria di cortesia: un'estrazione fatta con una query diversa si importa **senza errori** e fa rispondere a PGS il ruolo sbagliato, che e' esattamente il difetto da cui e' partito tutto il lavoro del 10-11 settembre.
- **Gli errori si scaricano.** Il referto diceva *"15 errori"* e finiva li': quali righe, e perche', non si poteva sapere. Ora il riquadro diventa ambra, elenca i primi cinque e offre **Scarica gli errori (N)**, un CSV `riga;messaggio` in Windows-1252 come gli altri export — si apre in Excel senza procedura d'importazione.
- Il riquadro dice anche cosa comporta un errore: la riga **non e' stata importata**, e in caso di chiave duplicata (stessa matricola, stessa decorrenza) in anagrafica ne resta **una sola**. Nessun cambiamento lato server: gli errori arrivavano gia' al client con numero di riga e messaggio, semplicemente venivano contati e buttati via.

### 26.09.11.1
**L'area del conto si assegnava gia', ma non si trovava**
- Il pallino rosso *conto ignoto* diceva che qualcosa non andava, non che li' si rimediava: chi non ha una coordinata CSA nota resta fuori da tutti i TXT e non si puo' liquidare, e la strada per sbloccarlo era la seconda sezione di un pannello che si apre da un'etichetta. Ora il chip porta scritto **assegna**, il suggerimento del pulsante dice cosa comporta (*"resta fuori da tutti i TXT: apri e assegnala"*), e aprendo il pannello su una riga senza conto la sezione **Area del conto** viene mostrata **per prima**, sopra l'elenco dei rapporti.
- L'ordine e' dato con `order` su un contenitore flex, non duplicando il JSX: di ciascun blocco esiste una versione sola. Il comando *chiudi* e' salito in testa al pannello, perche' un comando che si sposta insieme ai blocchi non si ritrova.
- Nessun cambiamento di comportamento: la scelta manuale valeva gia' quanto l'anagrafica in `areaDi()` e nei TXT, e continua a non toccare l'anagrafica.

### 26.09.11
**Storico dei ruoli e scelta manuale nell'area Emolumenti**
- **Perche' serve.** L'elenco mostra un ruolo solo, quello con la decorrenza piu' alta. Per i docenti basta; per dottorandi e borsisti no, perche' i ruoli **si sovrappongono davvero**: la stessa persona puo' avere una borsa e un dottorato attivi nello stesso mese, e in CSA sono due rapporti distinti. Su questa popolazione nessuna risoluzione automatica "ruolo alla data" puo' funzionare — decide l'operatore.
- **`GET /api/v1/emolumenti/storico-ruoli/:matricola`** e la versione in blocco **`POST /api/v1/emolumenti/storico-ruoli`** — la storia anagrafica completa di una matricola via `findByMatricola`, admin + audit come il resto dell'area, **senza codice fiscale**. Nessun metodo nuovo nei repository.
- **Pannello dettagli per riga.** Il pulsante con ruolo e area del conto apre l'elenco dei rapporti con le date, e da li' si sceglie. La scelta resta **nella lavorazione** (`ruoloScelto`, `areaContoScelta`), e' marcata *a mano* in interfaccia e **non torna in anagrafica** — quella si corregge solo re-importando da SGE. Il ruolo scelto e' quello che finisce nel CSV.
- **L'ambiguita' si vede senza cercarla.** Si calcola sui **mesi selezionati** e all'ultimo giorno del mese, che e' la data che finisce nel CSV come `dataCompetenzaVoce`: se piu' di un rapporto e' aperto a quella data la riga lo dichiara in testa, e ogni rapporto mostra quali mesi copre. Segnalato anche il caso opposto — un mese selezionato che nessun rapporto copre, dove il CSV porterebbe un ruolo che l'anagrafica non conferma.
- **Area del conto assegnabile a mano** per chi in anagrafica non ce l'ha e resterebbe fuori da tutti i TXT.

**Guardrail PII — controllo a volume nel pre-commit**
- Il controllo sulle matricole guardava il **contesto**: segnalava solo quando sulla stessa riga compariva la parola "matricola". Ma un **elenco** di dati parole di contesto non ne ha, e un file di riconciliazione con 4.797 matricole vere passava con **zero** righe intercettate. Aggiunta una seconda rete sulla **quantita'**: oltre 20 valori distinti a sei cifre che iniziano per zero il commit si blocca a prescindere dal contesto. Calibrata sul repository — ogni file legittimo del progetto sta a 0.
- `.gitignore`: i file di diagnostica e bonifica dell'anagrafica (`DIAGNOSI_*`, `VERIFICHE_*`, `VERIFICA_*`, `RICONCILIA_*`) seguono gli altri interni dell'ateneo.

### 26.09.09
**Area Emolumenti (dottorandi e borse) + area del conto in anagrafiche**
- **Da dove viene il paese del conto.** CSA-WS non lo espone: in 47 pagine di documentazione l'unico riferimento bancario e' nel body di `POST /carriere`, deprecato e in scrittura. Il dato sta sull'Oracle di ateneo, in `SIAAC_UNIPARTH_PROD.V_IE_AC_CRDPAG_AB_ALL`, chiavato su `ID_AB` — la stessa chiave che PGS gia' risolve — con **`CD_NAZIONE_ISO3166_1_A2`**: il paese come colonna a se', due lettere. La colonna `IBAN` esiste nella vista e **non viene mai selezionata**.
- **La coordinata giusta si riconosce da tre campi**: `FL_USO_CSA = 1` (il conto con cui CSA paga, non quello dei rimborsi), `DT_ANNULLAMENTO` nulla, e `DT_INIZIO_VAL`/`DT_FINE_VAL` che comprendono oggi. Verificato sui dati reali: il filtro lascia **sempre una sola** coordinata per persona, mai due. Scartata `LIQUIDATO_TESTATE` (che pure ha `NAZ_IBAN`): e' uno storico di pagamenti gia' fatti, e fra l'ultima liquidazione e la prossima l'IBAN puo' essere cambiato — proprio sulla popolazione che interessa, i dottorandi che rientrano dall'estero.
- **`anagrafiche.area_conto`** VARCHAR(10) — `IT` | `SEPA` | `EXTRA_UE` | `NON_NOTO`, NULL se non estratto (migrazione **0011**). Colonna **Conto** in Anagrafiche, con ricerca per area. La query di estrazione, che tocca l'Oracle dell'ateneo, e' documentazione interna e non fa parte di questo repository.
- **`area_conto` entra nell'hash dell'import differenziale**: senza, un cambio di conto lascerebbe l'hash invariato, l'upsert salterebbe la riga e l'area resterebbe quella vecchia **per sempre**. L'upsert usa pero' `COALESCE`, cosi' un file del vecchio formato non azzera l'area gia' acquisita. Al primo import dopo l'aggiornamento tutte le righe risultano "aggiornate": e' una volta sola.
- **Ruolo `BE` incluso nell'estrazione**, ma limitato ad attivi e cessati da meno di 3 anni. Con il solo filtro "attivi" una cessazione BE (circa 490 l'anno) non sarebbe mai arrivata a PGS e la persona sarebbe rimasta attiva a tempo indeterminato. `MAX_IMPORT_ROWS` da 5.000 a 10.000.
- **Nuova area *Dottorandi e borse*** — elenco lavorazioni con contatori e filtri, caricamento per incollato o ricerca, lettura di cio' che e' gia' in CSA, controlli bloccanti, export CSV per HR Suite e **TXT matricole per area del conto**. Vedi la sezione dedicata sopra.
- **Lavorazioni salvabili** (`emolumenti_lavorazioni`, migrazioni **0012** e **0013**) — tabella **separata da `bozze`**: l'area Liquidazioni non e' stata toccata. Archiviazione con data di liquidazione e ID liquidazione CSA, tramite lo **stesso `ArchiviaLiquidazioneModal`** delle liquidazioni, importato in sola lettura.
- **`setup.sql` è di nuovo davvero consolidato**: le migrazioni `0011`, `0012` e `0013` sono state riportate dentro, ed è stata verificata colonna per colonna la presenza di tutte le `0001`–`0013`. Aggiunta anche l'assegnazione della **proprietà** degli oggetti a `payroll_user`, cosi' che un'installazione da zero — o un fork — non erediti il problema del *must be owner*. `audit_log` resta di `postgres` di proposito.
- **`server/sql/owner_payroll_user.sql`** — passa a `payroll_user` la proprieta' degli oggetti dello schema `public`. `setup.sql` crea le tabelle come `postgres`, quindi ogni `ALTER TABLE` di una migrazione veniva rifiutato con *must be owner of table*; e siccome lo script di deploy non controllava l'esito del `psql`, il codice nuovo e' partito una volta contro uno schema vecchio. Lo script salta le sequenze legate a una tabella (seguono da sole) e gestisce ogni oggetto singolarmente: un errore non fa piu' cadere l'intero blocco.
- **Fix**: il parser dell'incollato staccava la data ma poi non riconosceva piu' il numero di provvedimento, che finiva dentro il nominativo (`"Rossi Mario 900008"` → nessuna corrispondenza). Ora la tokenizzazione e' piatta e si sfoglia dalla coda: data, numero, il resto e' il nome.
- **Fix**: `package-lock.json` non veniva allineato al bump di versione, quindi `npm install` sul server lo riscriveva a ogni deploy e l'albero di lavoro restava sporco. Le versioni si alzano con `npm version <x> --workspaces --include-workspace-root --no-git-tag-version`, che aggiorna anche il lockfile.

### 26.09.08
**Provvedimento: identificativo e estremi mutuamente esclusivi (CSV HR + form gruppo)**
- **Nuovo modulo `client/src/utils/provvedimento.ts`** — unica fonte di verita' della regola: `provvedimentoMode()` decide quale blocco e' attivo, `normalizeProvvedimento()` restituisce la quadrupla da salvare/esportare azzerando il blocco inattivo. Le stringhe di soli zeri (`000000000`, `000`) sono i placeholder storici dei default e valgono come campo vuoto. Se per dati storici risultassero valorizzati entrambi i blocchi, **vince l'identificativo**.
- **Export CSV HR (`utils/biz.ts`)** — prima venivano sempre scritti `identificativoProvvedimento` e `dataProvvedimento` con `tipoProvvedimento`/`numeroProvvedimento` forzati a stringa vuota. Ora si esporta un solo blocco: con l'identificativo → `000025994;;;;`, con gli estremi → `;029;900006;2026-09-02;`, senza nulla → `;;;;`.
- **Form gruppo liquidazione (`DettaglioFormModal`, tab Provvedimento)** — mutua esclusione anche in GUI, sia in **nuovo inserimento** sia in **modifica**: valorizzando l'ID Provvedimento i tre campi Tipo/Numero/Data si disabilitano e si svuotano, e viceversa. Per cambiare blocco basta svuotare il campo valorizzato. Riga di stato sotto i campi che dichiara cosa finira' nel CSV.
- **"Espandi tutti" / "Comprimi tutti" anche in bozza** (`EditorPage`), com'era gia' nell'archivio: un solo pulsante nell'header che alterna in base allo stato corrente. Il collasso dei gruppi passa da stato interno di `DettaglioCard` a stato **controllato dal padre** (props `collapsed` / `onSetCollapsed`), stessa impostazione di `ViewerPage`. Un gruppo appena creato nasce espanso.
- **`ecosystem.config.cjs`**: commento spostato sopra la riga `cwd:` invece che in coda. Alcuni pannelli di gestione riscrivono quella riga e cancellano il commento in coda, lasciando l'albero di lavoro sporco e bloccando il `pull --ff-only` del deploy.
- **ID Provvedimento completato a 9 cifre**: si digita solo il numero (`25994`) e all'uscita dal campo — comunque al salvataggio — diventa `000025994` (`padIdentificativoProvvedimento`). Le stringhe di soli zeri restano equivalenti a "nessun identificativo".
- **Tipo Provvedimento precompilato a `029`** all'inserimento del Numero Provvedimento (default configurabile in Impostazioni; `DEFAULT_CSV_PARAMS.tipoProvvedimento` passa da `000` a `029`). I nuovi gruppi nascono senza dati provvedimento: `useStore.addDettaglio` non pre-riempie piu' `identificativoProvvedimento` con `000000000` ne' il tipo dal default.

### 26.08.17.S
**Sicurezza — provenienza dell'IP client e chiusura dell'origine**
- Corretta la determinazione dell'IP del chiamante usato per audit e rate limiting: la catena dei proxy non e' piu' considerata attendibile end-to-end. Il dettaglio tecnico e le verifiche sono nella documentazione operativa interna.
- Origine chiusa ai soli range della CDN, avviso all'avvio se la protezione anti-bot non risulta configurata in produzione, normalizzazione dei fine riga a LF.
- **Nessuna migrazione.** Gli IP registrati in `audit_log` **prima** di questa versione restano non attendibili: va tenuto presente per qualsiasi uso forense.


### 26.08.16
**Indipendenza dal database, terzo ambiente di esecuzione, avviso aggiornamenti**
- **Blocco A — accessi diretti al database chiusi (`e78a348`)**: le query che vivevano in `routes/`, `services/`, `middleware/` e `auth/` sono state spostate nel persistence layer dietro interfacce (`IRefreshTokensRepository`, `IJwtBlocklistRepository`, `IImportLogRepository`). Il vincolo e' ora verificato da un test di architettura che fallisce se un modulo sopra il persistence layer importa l'ORM o esegue SQL grezzo. Nessuna migrazione, comportamento invariato.
- **Terzo ambiente di esecuzione supportato**: reverse proxy Apache, PostgreSQL nativo, servizio systemd. Guide e script di installazione nella documentazione operativa interna.
- **Aggiornamento in un comando**: pull fast-forward, build, pubblicazione con backup rotativo, riavvio e verifica su `/health`. Si arresta se lo schema e' cambiato: le migrazioni non vengono mai applicate in automatico. Lo script vive nella documentazione operativa interna.
- **Avviso aggiornamenti in Impostazioni (solo admin)**: un timer di sistema confronta il commit installato con il remoto e scrive un file di stato; l'applicazione **legge** quel file e mostra cosa manca. Nessun pulsante che aggiorna: sarebbe esecuzione di codice arbitrario per chi ottiene un token amministratore.
- **Confinamento del servizio (`pgs-hardening.conf.example`)**: drop-in systemd con filesystem in sola lettura, nessuna capability, `/proc` e kernel schermati.
- **Correzione**: `seed.ts` scartava il token di attivazione restituito da `registerUser`, rendendo impossibile attivare il primo amministratore su un'installazione pulita. Ora stampa il link.

### 26.08.08.S
**Sicurezza — hardening a seguito dell'audit del 2026-08-07**
- **CF anagrafiche cifrato a riposo (F-1)**: `anagrafiche.cod_fis` ora è cifrato AES-256-GCM come gli altri store CF (era l'unico in chiaro). Cifratura in scrittura, decifratura trasparente in lettura (con fallback per le righe pre-cifratura), colonna portata a `VARCHAR(255)`. **Richiede una migrazione DB** (`ALTER TABLE anagrafiche ALTER COLUMN cod_fis TYPE VARCHAR(255)`) **prima** del deploy, poi lo script idempotente `server/src/db/encrypt-anagrafiche-cf-backfill.ts` per lo storico. L'import differenziale (hash sul plaintext) resta invariato.
- **Audit accessi PII non più best-effort (F-3)**: i lookup CF/liquidato CINECA scrivono l'audit in modo sincrono e fail-closed — se la registrazione fallisce, i dati personali non vengono restituiti senza traccia.
- **Audit del ciclo di vita delle liquidazioni (F-7)**: creazione, modifica, archiviazione, ripristino ed eliminazione delle bozze ora sono tracciate (`BOZZA_*`), senza mai registrare CF o importi nei dettagli.
- **Dipendenza `pdfjs-dist` server aggiornata a 6.2.108 (F-5)**: chiude GHSA-hq66 (esecuzione JS all'apertura di PDF ostili) sull'estrazione lato server.
- **Export CSV — anti formula/DDE injection (F-10)**: i campi di testo che iniziano con `= + - @` vengono neutralizzati (apostrofo) per proteggere le postazioni HR; gli importi numerici restano invariati.
- **Guardrail pre-commit attivo di default (F-11)**: uno script `prepare` imposta `core.hooksPath` al primo `npm install`, così il blocco anti-CF/segreti è attivo su ogni clone.

### 26.07.26
**Feature — Certificato da API (liquidato) + Verifica liquidato**
- **Certificati, seconda sorgente**: oltre all'upload PDF, nuovo pulsante **«Recupera cedolino» da API** (anno/mese/matricola) che costruisce il cedolino dagli **aggregati** del liquidato CINECA — `01096` lordo, `00990` previdenziali, `00991` fiscali, `00994` extraerariali — **indipendenti dal ruolo** (ND/PO). Inglobamento addizionali (`00816/01797/02787`) nelle fiscali e Abb.TFR (`01323`, 2,5% sull'80% dell'imponibile) nelle previdenziali; selezione mese corrente = capitolo `000100` **e** `flagc=0`. Badge di **quadratura** col netto in busta (voce `03003`). La matematica resta `computeCertificato()` — identica al percorso PDF (validato al centesimo su 4 cedolini reali, ruoli ND+PO). Nuovo endpoint `POST /api/v1/certificati/da-liquidato` (admin + audit).
- **Nuova sezione «Verifica liquidato»** *(admin)*: riconcilia il liquidato CINECA con gli invii PGS ricostruiti (join `matricola|voce|capitolo|dataCompVoce|riferimento`, netting conguagli/storni, encoding-safe), classi NUOVO/CONGUAGLIO/STORNO/RETTIFICA. Endpoint `GET /api/v1/verifica-liquidato/dettaglio` e `POST /riconcilia`, entrambi admin + audit (`CINECA_LIQUIDATO_LOOKUP`).
- **Note**: adapter `liquidatoAggregatiToCedolino.ts` + motore `certificatoDaAggregati.ts` con test (dati sintetici); nessun dato personale nei file versionati.

### 26.07.23
**Fix — Ricerca liquidazioni (Dashboard + Ricerca)**
- Il full-text ora include anche il **nome della liquidazione** (prima cercava solo dentro i campi dei gruppi: digitando testo presente solo nel titolo — es. «ore» o un numero di protocollo — spariva tutto).
- Aggiunta **ricerca mirata per singolo campo**, attivabile dal pulsante «Ricerca mirata»/«Mirata»: titolo gruppo, voce, capitolo, ID provvedimento, centro di costo, note — combinabili in AND tra loro, con il full-text e con il range data competenza. Stesso comportamento in Dashboard e nella pagina Ricerca.
- **Ricerca Dashboard spostata lato server**: nuovo endpoint `GET /api/v1/bozze/search` che filtra sul JSONB `dati.dettagli` in Postgres (`jsonb_array_elements` + ILIKE su campi, range su `dataCompetenzaVoce`, full-text token AND su nome liquidazione + campi gruppo) e ritorna **solo i riepiloghi** — nessun trasferimento del JSONB al client, Dashboard sempre leggera. Rispetta l'ownership (utente non admin: solo le proprie). Segnaletica di caricamento con **skeleton** durante la ricerca. Risolto il precedente blocco su «Caricamento gruppi…». Anche la pagina **Ricerca** ora filtra lato server (endpoint `/bozze/search?withData=true` → `searchFull`, che ritorna le liquidazioni corrispondenti CON `dati`, CF decifrati): il DB restringe alle sole liquidazioni che matchano (full-text esteso anche a matricola/cognome/ruolo dei nominativi), il client raffina le righe e costruisce tabella/report/export sul set restituito. Senza criteri ritorna tutto (vista completa invariata). Skeleton di caricamento sia in Dashboard sia in Ricerca.

### 26.07.22
**Feature — Valori per nominativo: importo e/o parti (per gruppo)**
- Nuovi flag di gruppo (modale gruppo → *Avanzato* → «Valori per nominativo»): **Importo** (attivo di default) e **Parti** (disattivo di default). Guardrail: non è possibile disattivarli entrambi. Retrocompatibile — le bozze esistenti restano in sola modalità importo (`flagImporto` undefined = true, `flagParti` undefined = false).
- Solo importo → comportamento invariato. Solo parti → si inserisce/esporta il valore **parti** per nominativo (decimali, es. `0,75`/`12,6`) nella colonna `parti` del CSV HR; la colonna `importo` esce `0`. Entrambi → si inseriscono ed esportano sia importo (scorporo invariato) sia parti.
- Nuovo campo `Nominativo.parti` + `DettaglioLiquidazione.flagImporto/flagParti`; schema Zod server esteso (retrocompatibile, strip-mode).
- Tabella del gruppo: colonne **Importo/Parti** condizionali con editing inline (decimali), ordinamento per parti, totali per gruppo aggiornati. Totali globali (sidebar) escludono l'importo dei gruppi in sola modalità parti.
- Estesi i tre flussi di *Aggiungi nominativo*: inserimento singolo, **Incolla lista** (il numero incollato va a importo o parti secondo i flag; colonna parti editabile in anteprima) e **Copia nominativi** (le parti vengono copiate).

**Feature — Ricerca gruppi liquidazione (Dashboard + Ricerca)**
- Nuovo campo di ricerca in **Dashboard** e nella pagina **Ricerca**: testo libero (token AND, insensibile a maiuscole/accenti) su titolo gruppo, voce, capitolo, ID provvedimento, centro di costo, note; più filtro **range su data competenza voce**. Logica condivisa in `utils/groupSearch.ts`, client-side memoizzata (istantanea alla scala del dato). In Dashboard i `dati` dei gruppi (JSONB) vengono caricati in modo **lazy** solo alla prima ricerca, così l'apertura resta leggera come prima (FIX H-1 preservato).

**Feature — Sezione Audit (solo admin)**
- Nuova pagina **Audit** (voce di menu visibile solo agli amministratori) per leggere il registro `audit_log` senza interrogare il DB: azioni tradotte in italiano con codice colore, `dettagli` JSON decodificati in frasi leggibili, colonna utente (join username), entità, IP e timestamp locale. Click su una riga → dettagli grezzi (JSON) + User-Agent.
- Filtri: ricerca libera (utente/entità/IP), azione, intervallo di date; paginazione server-side. Nuovo endpoint **admin-only** `GET /api/v1/audit` (+ `/azioni`), `PgAuditRepository.query()` con join utenti. Sola lettura: la tabella resta append-only.

**UI — Input numerici**
- Rimosse le frecce su/giù (spin button) da tutti gli `input[type=number]` dell'app (webkit + firefox), via regola globale in `index.css`. L'input resta numerico.

### 26.07.19
**Feature — Dati di archiviazione liquidazione (data + ID CSA)**
- All'**archiviazione** di una liquidazione si apre il nuovo `ArchiviaLiquidazioneModal` che richiede la **data di liquidazione** (obbligatoria) e l'**ID liquidazione CSA** (facoltativo, es. `1ND999999001220240442801`, integrabile in seguito).
- Nuove colonne `bozze.data_liquidazione` (DATE) e `bozze.id_liquidazione_csa` (VARCHAR(40)) — consolidate in [`server/sql/setup.sql`](server/sql/setup.sql) (colonne nel `CREATE TABLE` + `ALTER TABLE … ADD COLUMN IF NOT EXISTS` idempotenti per i DB pre-esistenti); la migrazione storica è `0010_liquidazione_archivio.sql`.
- `POST /bozze/:id/archive` ora valida il body con Zod (`dataLiquidazione` ISO `YYYY-MM-DD` obbligatoria, `idLiquidazioneCsa` max 40 char); nuovo endpoint `PATCH /bozze/:id/liquidazione-info` per aggiornare i dati su una liquidazione **già archiviata** (stesso modal in modalità *modifica* dal Viewer, icona matita nell'header).
- Dati visibili ovunque: **card Dashboard** (riga "Liquidata … " + ID CSA), **header Viewer**, **Ricerca** (nuova colonna *Data liq.* con tooltip ID CSA, campi inclusi nella ricerca fulltext e nell'export CSV).
- Il ripristino di un'archiviata **conserva** data/ID: alla ri-archiviazione il modal è precompilato.

### 26.07.09
**Feature — Scelta figlio WE con età alla data (cedolino/CINECA)**
- Il *Recupera CF* delle voci **WE** ora rispetta il flag *scelta automatica figlio* della `voci_config`: **ON** = figlio più giovane (comportamento invariato); **OFF** = **picker per gruppo** (`ScegliFigliBulkModal`) che elenca i figli con **età calcolata a una data as-of**, con scelta per singolo nominativo.
- Nuovo campo `DettaglioLiquidazione.dataRiferimentoFigli` (solo voci WE, default `dataCompetenzaVoce`): pilota il calcolo dell'età; l'età nel picker si **ricalcola live** al cambio data. Helper `etaAllaData` in `biz.ts`, età mostrata anche nel dropdown figli dell'inserimento singolo.
- **Hotfix picker**: il modale bulk non dipende più dal nuovo endpoint `POST /cineca/figli-bulk` (che rispondeva `404` in produzione) — usa `familiari` per matricola come l'inserimento singolo. Aggiunto tasto **Ricarica** per ripetere la chiamata CSA-WS.

**Fix — Import XLSX SGE**
- `importAnagraficheXlsx`: validazione della **MATRICOLA prima della normalizzazione**. Il vecchio `String(Number(raw)).padStart(6,'0')` su una cella non numerica (testo / errore di battitura) scriveva silenziosamente una matricola spazzatura `"000NaN"` a DB invece di segnalare l'errore. Il nuovo `normalizeMatricola()` accetta solo interi ≥ 0 / stringhe di sole cifre, altrimenti la riga finisce in `errors[]` con messaggio esplicito.

**Fix — Export CSV**
- `serializeCsv` / creazione blob: terminatore di riga **LF** invece di CRLF e **rimozione del BOM** `﻿` dal blob CSV — output allineato al tracciato HR atteso.

**Refactor / hardening**
- Rimosso **dead code** da `cryptoService`: le funzioni inutilizzate `generateSecureToken` e `fingerprintRequest` (la generazione/fingerprinting dei refresh token è gestita interamente da `AuthService`).
- `vociConfigs` esposto nello stato dello store Zustand (`useStore`) — accesso centralizzato lato editor.
- Allineato a 3 anni il commento del filtro di rilevanza in `NominativoFormModal`.

**Config / DevOps**
- [`.env.example`](.env.example) riconciliato con lo schema Zod (`config/env.ts`): aggiunta `REFRESH_RATE_LIMIT_MAX` (mancante) e nuova sezione **"Generazione chiavi sicure"** con i comandi per ogni segreto (`ENCRYPTION_KEY`/`COOKIE_SECRET` via `openssl rand -hex 32`, coppia JWT ES256, `DB_PASSWORD`, `CINECA_PROXY_SECRET`) e distinzione fra chiavi da generare e segreti forniti da terzi. Tutti i valori di esempio sono anonimizzati (nessun dato reale nel repo).

### 26.07.02
**Infrastruttura — consolidamento DB + guide migrazione VPS**
- **`server/sql/setup.sql` consolidato**: unico file idempotente per installazione su DB vuoto (ruolo via `psql -v app_password=…`, database, tutte le 17 tabelle, indici, grants least-privilege, seed template certificato). **Verificato 1:1 contro il DB di produzione** (colonne, tipi, FK, indici — inclusi `idx_anag_hash`, `idx_voci_active_range`, `idx_voci_illimitata` mai censiti prima in SQL). Rimossi i 5 file SQL obsoleti in `server/sql/`; la vecchia sezione "Indici DB aggiuntivi post-setup" di questo README è ora inclusa nel setup.
- **Fix DB produzione**: revocato `TRUNCATE` su `audit_log` a `payroll_user` (immutabilità completa); ripulite chiavi `app_settings` morte (`coefficienti_scorporo`, `csv_defaults` — il seed usava chiavi snake_case mai lette dall'app); droppata `anagrafiche_backup_pre_sge` (leftover import SGE).



### 26.07.01
**Feature — Proxy Italia per API CINECA (aggiramento geo-block IP extra-UE)**
- CINECA CSA-WS **geo-blocca gli IP fuori UE** (verificato: da IP italiano `200 OK`, da VPS extra-UE TCP timeout su `130.186.10.68:443`). Con il server ospitato fuori UE le route `/cineca/*` andavano tutte in timeout.
- Nuovo **reverse proxy in Italia** opzionale: le chiamate a CSA-WS (autenticazione, recupero CF e familiari) possono passare da un proxy con IP italiano invece che direttamente. `cinecaService.baseUrl()` sceglie proxy/diretto in base a un flag runtime; in modalità proxy aggiunge l'header `X-Proxy-Auth` (secret condiviso) su ogni chiamata.
- **Toggle admin** *Proxy Italia per API CINECA* in Impostazioni → Moduli (chiave `cinecaUseProxy` in `AppSettings`, pattern identico a `turnstileEnabled`/`pdfRegionEditorEnabled`). Applicato **a runtime** senza restart (`applyServerSideSetting` in `routes/settings.ts`, resetta la cache token); rifiutato con `400` se abilitato senza `CINECA_PROXY_URL`/`CINECA_PROXY_SECRET` nel `.env`. Ripristinato al boot da `app_settings`.
- Nuove variabili ambiente opzionali `CINECA_PROXY_URL` / `CINECA_PROXY_SECRET`.
- **Proxy Italia per CSA-WS**: CINECA geo-blocca gli IP extra-UE, quindi un server fuori dall'Unione richiede un reverse proxy in Italia. L'applicazione lo usa solo se configurato, autenticandosi con un secret che non viene inoltrato a valle. Requisiti di riservatezza: TLS end-to-end su entrambe le tratte, nessun log dei body, proxy in datacenter UE. La configurazione concreta e' nella documentazione operativa interna.

### 26.06.23
**Feature — Integrazione CINECA CSA-WS + riferimento cedolino per-nominativo (WD/WE)**
- Nuovo **proxy server-side CINECA CSA-WS** (`server/src/services/cinecaService.ts`): autenticazione JWT con cache token, recupero codici fiscali dipendenti e familiari (figli) per costruire il campo *riferimento cedolino* nel formato `WD@<anno><CF>@` (CF dipendente) / `WE@<anno><CF_figlio>@` (CF figlio più giovane, `rapportoParentela=FG`). Doc tenant: `prod.csa-ws.cineca.it/{tenant}`.
- **Config voci** (`voci_config`, tabella separata dall'import XML → sopravvive ai reimport): per ogni voce HR si impostano a mano *parti*, *tipo scorporo* e il *tag riferimento cedolino* (`TL` testo libero / `WD` CF dipendente / `WE` CF figlio + flag "scelta automatica figlio"). Pre-compila il gruppo liquidazione alla selezione della voce. UI: ingranaggio per riga in *Voci HR* (`VoceConfigModal`).
- **Riferimento per-nominativo**: il campo passa da unico-per-gruppo a per-nominativo (`Nominativo.riferimentoCedolino`, vince sul gruppo nel CSV). Sotto-riga discreta sotto ogni nominativo che mostra il riferimento se diverso dal gruppo; se mancante su voce WD/WE → **inserimento CF a mano inline** (proprio o del figlio).
- **Tasti sul gruppo liquidazione**: *Recupera CF* (solo voci WD/WE — recupero da CINECA dei soli nominativi senza riferimento, con **barra di avanzamento** annullabile) e *CSV HR del solo gruppo* selezionato.
- Migrazione `0008_cineca_riferimento.sql` (tabelle `voci_config` + `familiari_cache`).

**Performance / economia di scala — endpoint bulk (eliminazione fan-out HTTP)**
- **Aggiorna Ruolo**: da **N richieste** (1 per nominativo, che su gruppi grandi saturava il rate-limit 100/60s) a **1 sola query** `POST /anagrafiche/ruolo-at-bulk` (`matricola IN (...)`, dedup server-side). `PgAnagraficheRepository.findRuoloAtBulk`.
- **Recupero CF**: endpoint bulk `POST /cineca/cf-bulk` (WD, query locale SGE — 1 chiamata) e `POST /cineca/figli-giovane-bulk` (WE) con **cache-first** (TTL 7gg su `familiari_cache`) + **concorrenza limitata** verso CSA-WS, invece del loop sequenziale che mandava la richiesta in timeout.
- `vociConfigs` centralizzato nello store Zustand — eliminati i fetch ridondanti ad ogni apertura dei modal editor.

**Fix**
- *Aggiungi nominativo → Copia nominativi*: la lista bozze non includeva il campo `dati` (FIX H-1) → gruppi e nominativi non mostrati/copiabili. Ora carica `GET /bozze/all-with-data`.
- `setErrorHandler`: il `429` del rate-limit veniva mascherato da `500` (forzava `reply.code(500)` ignorando `statusCode`) e finiva negli error log. Ora rispetta lo `statusCode` 4xx (429 resta 429).

**Security — hardening (post review multi-agente sicurezza + efficienza)**
- **Autorizzazione PII**: tutte le route `/cineca/*` (CF dipendenti/figli) richiedono ora `requireAdmin` + **audit log** (`CINECA_CF_LOOKUP`) di ogni lookup. `/voci-config` scrittura solo admin. *(Nota: il recupero CF e il lookup figli diventano admin-only.)*
- **Cache familiari cifrata + retention**: `familiari_cache.cod_fisc` (PII, anche di minori) cifrato a riposo con AES-256-GCM (`cryptoService`) + **purge periodico** (righe > 30 giorni, ogni 6h, pattern jwt_blocklist). Migrazione `0009_familiari_cf_encrypted.sql` (allarga `cod_fisc` a `varchar(255)`).
- **Anti-hang / anti-amplificazione**: `AbortSignal.timeout(8s)` su tutte le `fetch` verso CSA-WS; bulk figli con concorrenza limitata e cap ridotto (500 → 200).
- **No message-leak**: il ramo 4xx di `setErrorHandler` non rimanda più `error.message` grezzo (poteva contenere path/matricola/PII), solo il codice d'errore; errori CINECA mappati a codice generico.

### 26.06.06
**Feature — PDF Region Editor** *(in rollout, kill-switch off — non ancora attivo in produzione)*
- Nuovo strumento admin: disegno su canvas delle regioni di riconoscimento layout direttamente sul cedolino renderizzato (`pdfjs-dist`, pagina lazy/code-split), per costruire template riusabili dal parser cedolino — coordinate salvate solo in percentuale, mai bytes/binary del PDF
- Template versionati e immutabili (`templati_pdf_region`) — ogni modifica = nuova riga auto-attivata, predecessore disattivato in transazione, `template_family_id` = lineage stabile indipendente dal nome
- Kill-switch `pdfRegionEditorEnabled` in `AppSettings` (default `false`) — pattern identico a `turnstileEnabled` (tipo → default store → merge bootstrap → guard nav/route → toggle admin in Impostazioni → Moduli)
- API `POST /:id/extract` — preview/test del template su un PDF caricato, nessuna persistenza, stesso hardening anti-abuso di `/certificati/parse`
- Migrazioni `0006_pdf_region_templates.sql` + `0007_pdf_region_one_active.sql`
- Nuova dipendenza client: `pdfjs-dist` (canvas rendering — code-split dedicato)

**Hardening — audit Gate4 pre-merge** (race condition, vincoli DB, error handling)
- **Race condition** `createNewVersion()`: `SELECT MAX(versione)` + `INSERT` non atomici sotto isolamento READ COMMITTED (default `postgres.js`) — due `PUT` concorrenti potevano leggere lo stesso MAX e collidere sull'unique `(templateFamilyId, versione)`. Fix: lock `SELECT ... FOR UPDATE` su tutte le righe della famiglia ordinate per `id` (ordine di lock deterministico → nessun deadlock 40P01 fra transazioni concorrenti), MAX ricalcolato lato applicazione dal set bloccato (Postgres rifiuta `FOR UPDATE` combinato con funzioni di aggregazione)
- **Vincolo strutturale "1 versione attiva per famiglia"**: indice unico parziale `idx_pdf_region_one_active_per_family ON templati_pdf_region(template_family_id) WHERE attivo = true` — garanzia DB-level indipendente dal codice applicativo, complementare (non sostitutiva) al lock sopra
- **`setErrorHandler` globale Fastify**: uno `ZodError` non gestito risaliva al default handler con status 500, esponendo la struttura interna dello schema di validazione nella risposta — ora normalizzato a `400 { error: 'VALIDATION_ERROR', issues: [...] }`, i 500 reali restano generici (`{ error: 'INTERNAL_SERVER_ERROR' }`, dettagli solo nei log server)
- **Cap esplicito sul base64 PDF**: `.max(12 MB)` aggiunto allo schema Zod (`pdfRegionTemplates.ts` + mirror `certificati.ts`) — esplicita a livello di contratto/validazione lo stesso limite già imposto dal `bodyLimit` di route (difesa in profondità, schema auto-documentato)
- **`DELETE /:id` su versione attiva**: prima lasciava la famiglia orfana (zero righe `attivo = true`). Fix: in transazione (stesso ordine di lock della race condition sopra — niente deadlock incrociato) riattiva automaticamente la versione restante con il numero più alto, se esiste

### 26.06.02
**Feature — Sezione Certificati**
- Nuova sezione **Certificati giuridico-stipendiali**: upload cedolino Cineca (PDF) → parsing dinamico per-sezione → ricalcolo per categoria (decimal.js, ROUND_HALF_UP) → generazione DOCX con stampa unione (segnaposto `{{path}}`, tag genere `[[m|f]]` dedotto dal CF con override manuale)
- Parser cedolino in TypeScript (`pdfjs-dist` legacy build, ricostruzione righe per coordinate) — verificato al centesimo sul cedolino reale (fiscali 326,59 · previdenziali 247,68 · netto di legge 1.647,11 · netto a pagare 1.243,52 · quinto 329,42 · settimo 235,30)
- Template-come-dato con CRUD (`templati_certificato`), regole di matching voci configurabili (no hardcoding)
- Protocollo progressivo `AAAA/NNN` **atomico** per anno solare (UPSERT in transazione su `certificato_progressivi`)
- API: `POST /certificati/parse`, `POST /certificati`, `GET /certificati`, `GET /certificati/:id/docx`, CRUD `/templati-certificato` (scrittura admin) — tutte JWT, audit log integrato (`CERTIFICATO_CREATO/SCARICATO`, `TEMPLATE_*`)
- Migrazione `0005_certificati.sql` (3 tabelle + seed template default)
- Nuove dipendenze server: `decimal.js`, `pdfjs-dist`, `docx`

**Security — hardening input non fidato (PDF caricato dall'utente)**
- **ReDoS eliminato**: regex importi `NUM` con quantificatore limitato `{0,8}` invece di `*` — backtracking quadratico azzerato (riga 100k: ~60s → ~21ms), match importi validi invariato
- **Anti-DoS estrazione PDF**: cap su pagine (40), frammenti testo (60k), righe/pagina (4k), lunghezza riga (2k); `pdfjs` con `useSystemFonts:false`, `disableFontFace:true`, `isEvalSupported:false`, `useWorkerFetch:false`
- **Prototype-chain traversal bloccato**: risoluzione segnaposto/`src` via `getByPath()` con blocklist `__proto__`/`prototype`/`constructor` + accesso solo a proprietà proprie (segnaposto `{{__proto__…}}` → stringa vuota)
- **Boundary JSON validato**: `POST /certificati` valida `parsed` con schema Zod stretto (numeri finiti, lunghezze stringa e array limitate, strip chiavi extra) invece di `z.unknown()` — niente più dati cedolino forgiabili o non-finiti nel DOCX/DB
- **Privacy (opzione A)**: il parser NON estrae IBAN/banca né i codici fiscali del nucleo familiare
- Upload PDF: validazione **magic bytes** `%PDF-` (non falsificabile come il Content-Type) + cap dimensione 8 MB, mai scritto su disco
- Sanitizzazione control-char su tutte le celle del DOCX

**Hotfix**
- Rigenerazione DOCX (`GET /certificati/:id/docx`) restituiva 500 `parsed.voci_teoriche is not iterable`: il transform `postgres.camel` camelizzava ricorsivamente le chiavi del JSONB in lettura (`voci_teoriche`→`vociTeoriche`). Fix: `PgCertificatiRepository` legge `dati_json::text` (tipo text, ignorato dal transform) + `JSON.parse` manuale → chiavi snake_case preservate. Sistema record esistenti e futuri senza rigenerazione.
- Eliminazione certificati: `DELETE /certificati/:id` (admin, header `X-Confirm-Delete`, audit `CERTIFICATO_ELIMINATO`). Rimozione definitiva + **risincronizzazione del progressivo** dell'anno a `MAX(progressivo)` rimanente (o 0) in transazione: cancellando gli ultimi N il contatore scala di N; cancellando in mezzo non si riusano numeri (no collisione su unique `anno,progressivo`). UI: bottone "Elimina" per riga (solo admin) + `ConfirmDialog`.

### 26.05.30
**Auth / UX resiliente**
- Fix HTTP 429 su bootstrap: il rate limit non causa più redirect alla login (la sessione resta valida)
- `/auth/refresh` restituisce anche `user` — eliminata la chiamata extra a `/auth/me` nel bootstrap (1 richiesta invece di 2)
- `/auth/me` spostato fuori dal rate limit auth stretto (resta sotto il solo global RL 100/60s — ha già un JWT valido)
- `/auth/refresh`: rate limit dedicato generoso (`REFRESH_RATE_LIMIT_MAX`, default 30/5min) separato dal budget stretto di `/login` — pochi F5 non causano più 429 → logout apparente. È cookie-gated con token 256-bit, il limite stretto non aggiungeva sicurezza
- Bootstrap classificato per status: 429 → **schermata di avviso dedicata** (mai login) con countdown + retry automatico (cap 5) e bottone "Riprova ora"; 5xx → toast errore; nessun logout silenzioso
- `fetch` raw del bootstrap: 429/5xx intercettati su `res.status` (raw fetch non lancia su 4xx/5xx) + cleanup timer su unmount
- `ApiError`: nuovo campo `retryAfterSec` da header `Retry-After` per le chiamate `apiFetch`

**Security**
- Patch dipendenze non-breaking: `fastify` 5.8.4 → 5.8.5 (Content-Type body schema validation bypass, HIGH), `fast-uri` 3.1.1 → 3.1.2 (path traversal via percent-encoded dot segments, HIGH)
- Audit produzione (`npm audit --omit=dev`): 7 → 5 vulnerabilità, 2 HIGH eliminate

### 26.05.23
**Security**
- `claimOtpToken()`: replay TOTP prevenuto con UPDATE atomico invece di SELECT+UPDATE (race condition eliminata)
- `incrementFailedOtp()`: lockout brute-force TOTP con CASE WHEN atomico nel singolo UPDATE
- Fix URL attivazione utente: usa `CLIENT_ORIGIN[0]` invece di array serializzato
- `BozzaDatiSchema`: validazione Zod strutturale su JSONB `dati` bozze (POST e PUT)
- `clearAuth`: reset completo di tutti i campi PII nello store (comunicazioni, anagrafiche, voci, settings, viewerBozza)
- MIME injection prevention in `emlBuilder.ts` (strip `\r` da corpo email)
- CSV injection prevention in export ricerca (escapeCsvCell con neutralizzazione formule)
- Rimosso check ridondante `Buffer.byteLength` su route XML (bodyLimit per-route già sufficiente)
- Rimosso `Object.freeze(Object.prototype)` — rompe SheetJS e librerie terze
- Audit log su PUT `/settings` (singolo e batch) — tracciabilità modifiche coefficienti

**Performance**
- `GET /bozze/all-with-data`: endpoint dedicato per RicercaPage — 1 query DB invece di 1+N (eliminato pattern N+1)
- `PgAnagraficheRepository.findAll()`: `DISTINCT ON` lato PostgreSQL — dedup server-side, −33% trasferimento dati
- `useDebounce` hook: filtro fulltext RicercaPage ricalcolato 200ms dopo l'ultimo keystroke
- `PgAnagraficheRepository.upsertMany()`: rilevamento insert/update con `(created_at = updated_at)` — atomico
- `PgVociRepository.upsertMany()`: stessa correzione sul returning `wasInserted`
- `PgCapitoliAnagRepository.upsertMany()`: stessa correzione sul returning `wasInserted`
- Argon2id refresh token: `memoryCost` 64 MB → 32 MB, `timeCost` 3 → 2, `parallelism` 4 → 1 (OWASP-compliant, −75% RAM picco)
- Indici PostgreSQL: `idx_voci_active_range(data_in, data_fin)` e `idx_voci_illimitata` (partial index)

**Infrastructure**
- `pm2-logrotate`: rotazione log PM2 a 20 MB / 7 giorni
- `z.string().date()` su parametro `data` in route anagrafiche (validazione formato ISO strict)

### 26.05.10
- Import differenziale XLSX SGE (hash SHA-256 per record)
- Storico ruoli: `findRuoloAt()` con gestione periodi sovrapposti
- `anag_import_log`: tracciamento import XLSX con contatori inseriti/aggiornati/invariati

---

## Licenza

Proprietaria — tutti i diritti riservati. Codice pubblicato a solo scopo
dimostrativo e di portfolio: è consentita la visualizzazione e la
valutazione tecnica in locale; sono vietati uso commerciale, modifica,
redistribuzione, erogazione come servizio e training di sistemi AI senza
autorizzazione scritta. Testo completo (IT vincolante + EN): [LICENSE](LICENSE).
