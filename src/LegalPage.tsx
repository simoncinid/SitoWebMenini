import { useEffect } from 'react';
import './desktopVersion.css';
import './mobileVersion.css';
import { PrivateAreaHeader } from './PrivateAreaLayout';
import { useCookieConsent } from './cookie-consent';

export type LegalDocumentKind = 'privacy' | 'cookie';

const STUDIO_NAME = 'Studio Dentistico Dr. Italo e Dr. Francesco Menini';
const STUDIO_ADDRESS = 'Via S. Gervasio 3/b, 32100 Belluno (BL)';
const STUDIO_PIVA = '00663490258';
const STUDIO_EMAIL = 'segreteria@studiomenini.it';
const STUDIO_PHONE = '0437 940495';
const STUDIO_PEC_PLACEHOLDER = '[INSERIRE PEC DELLO STUDIO]';
const STUDIO_DOMAIN = 'www.studiomenini.it';
const LAST_UPDATED = 'Dicembre 2026';

export default function LegalPage({ kind }: { kind: LegalDocumentKind }) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.title =
      kind === 'privacy'
        ? 'Informativa Privacy | Studio Dentistico Menini'
        : 'Cookie Policy | Studio Dentistico Menini';
  }, [kind]);

  return (
    <div className="desktop-root legal-page-shell">
      <div className="site-shell">
        <PrivateAreaHeader>
          <a className="btn btn-light" href="/">
            Torna al sito
          </a>
        </PrivateAreaHeader>

        <main className="legal-main">
          <div className="container">
            <div className="legal-card">
              <div className="legal-header">
                <p className="eyebrow">Informative legali</p>
                <h1 className="legal-title">
                  {kind === 'privacy'
                    ? 'Informativa sul trattamento dei dati personali'
                    : 'Cookie Policy'}
                </h1>
                <p className="legal-subtitle">
                  {kind === 'privacy'
                    ? 'Resa ai sensi degli artt. 13 e 14 del Regolamento (UE) 2016/679 (GDPR) e del D.Lgs. 196/2003 (Codice Privacy), come modificato dal D.Lgs. 101/2018.'
                    : 'Resa ai sensi dell’art. 122 del D.Lgs. 196/2003, del Regolamento (UE) 2016/679 (GDPR) e delle Linee guida cookie e altri strumenti di tracciamento del Garante Privacy (Provvedimento 10 giugno 2021, n. 231).'}
                </p>
                <div className="legal-meta">
                  <span>Ultimo aggiornamento: {LAST_UPDATED}</span>
                  <nav className="legal-switch" aria-label="Documenti legali">
                    <a
                      href="/privacy-policy"
                      className={kind === 'privacy' ? 'active' : undefined}
                      aria-current={kind === 'privacy' ? 'page' : undefined}
                    >
                      Privacy Policy
                    </a>
                    <a
                      href="/cookie-policy"
                      className={kind === 'cookie' ? 'active' : undefined}
                      aria-current={kind === 'cookie' ? 'page' : undefined}
                    >
                      Cookie Policy
                    </a>
                  </nav>
                </div>
              </div>

              {kind === 'privacy' ? <PrivacyPolicyContent /> : <CookiePolicyContent />}
            </div>
          </div>
        </main>

        <footer className="footer">
          <div className="container">
            <div className="footer-bottom">
              <div>
                © {STUDIO_NAME} — P.IVA / C.F. {STUDIO_PIVA}
              </div>
              <div>{STUDIO_ADDRESS}</div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

function PrivacyPolicyContent() {
  return (
    <div className="legal-body">
      <section className="legal-section">
        <h2>1. Titolare del trattamento</h2>
        <p>
          Il Titolare del trattamento dei dati personali raccolti tramite il sito web{' '}
          <strong>{STUDIO_DOMAIN}</strong> (di seguito, il “Sito”) e i servizi digitali ad esso
          collegati è:
        </p>
        <div className="legal-info-box">
          <p>
            <strong>{STUDIO_NAME}</strong>
          </p>
          <p>Sede: {STUDIO_ADDRESS}</p>
          <p>Codice Fiscale e Partita IVA: {STUDIO_PIVA}</p>
          <p>
            Professionisti: Dott. Italo Menini (Albo Odontoiatri di Belluno n. 9) e Dott. Francesco
            Menini (Albo Odontoiatri di Belluno n. 8)
          </p>
          <p>
            E-mail: <a href={`mailto:${STUDIO_EMAIL}`}>{STUDIO_EMAIL}</a> — Telefono:{' '}
            <a href="tel:0437940495">{STUDIO_PHONE}</a>
          </p>
          <p>PEC: {STUDIO_PEC_PLACEHOLDER}</p>
        </div>
      </section>

      <section className="legal-section">
        <h2>2. Tipologie di dati trattati</h2>
        <p>
          In relazione alle diverse aree e funzionalità del Sito, lo Studio può trattare le seguenti
          categorie di dati personali:
        </p>
        <ul>
          <li>
            <strong>Dati di navigazione:</strong> i sistemi informatici e le procedure software
            preposte al funzionamento del Sito acquisiscono, nel corso del loro normale esercizio,
            alcuni dati tecnici la cui trasmissione è implicita nell’uso dei protocolli di
            comunicazione Internet (ad es. indirizzo IP, indirizzi URI/URL delle risorse richieste,
            orario della richiesta, codice di risposta del server, parametri del browser e del
            sistema operativo). Tali dati non sono raccolti per essere associati a interessati
            identificati, ma potrebbero, attraverso elaborazioni con dati detenuti da terzi,
            permettere di identificare gli utenti.
          </li>
          <li>
            <strong>Dati forniti volontariamente dall’utente via e-mail o telefono:</strong> il Sito
            non prevede moduli di contatto pubblici. L’invio facoltativo, esplicito e volontario di
            messaggi all’indirizzo di posta elettronica dello Studio o il contatto telefonico
            comportano l’acquisizione dell’indirizzo del mittente, del numero telefonico e degli
            eventuali ulteriori dati personali (anche relativi alla salute) spontaneamente inseriti
            nella comunicazione.
          </li>
          <li>
            <strong>Dati dell’Area Riservata Pazienti:</strong> l’accesso all’Area Pazienti avviene
            esclusivamente mediante credenziali rilasciate direttamente dalla segreteria dello
            Studio (non è prevista registrazione autonoma online). All’interno dell’Area Pazienti
            vengono trattati dati identificativi e anagrafici (codice paziente, nome e cognome),
            dati relativi agli appuntamenti, documenti in formato PDF resi disponibili dallo Studio
            (es. piani di cura, preventivi, documentazione clinica o amministrativo-fiscale) nonché
            i messaggi scambiati nella chat dedicata con la segreteria e l’assistente informativo.
          </li>
          <li>
            <strong>Dati dell’Area Riservata Operatori:</strong> limitatamente al personale
            autorizzato dello Studio, credenziali di accesso e dati tecnici di sessione per la
            gestione delle conversazioni con i pazienti.
          </li>
          <li>
            <strong>Cookie e strumenti tecnici:</strong> descritti nel dettaglio nella{' '}
            <a href="/cookie-policy">Cookie Policy</a>.
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>3. Finalità del trattamento e basi giuridiche</h2>
        <div className="legal-table-wrap">
          <table className="legal-table">
            <thead>
              <tr>
                <th>Finalità</th>
                <th>Categorie di dati</th>
                <th>Base giuridica (GDPR)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Navigazione, sicurezza informatica e manutenzione del Sito</strong>{' '}
                  (incluse statistiche aggregate anonime e prive di cookie sulle sole pagine
                  pubbliche)
                </td>
                <td>Dati tecnici di navigazione</td>
                <td>
                  Legittimo interesse del Titolare alla sicurezza, stabilità e corretta erogazione
                  del Sito (art. 6, par. 1, lett. f)
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Riscontro a richieste di informazioni o appuntamenti</strong> inviate via
                  e-mail o telefono
                </td>
                <td>Dati di contatto ed eventuali dati sanitari comunicati spontaneamente</td>
                <td>
                  Esecuzione di misure precontrattuali o contrattuali (art. 6, par. 1, lett. b); per
                  eventuali dati sulla salute, finalità di diagnosi, assistenza o terapia sanitaria
                  (art. 9, par. 2, lett. h)
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Erogazione dell’Area Riservata Pazienti</strong> (consultazione
                  appuntamenti, download/visualizzazione documenti PDF e chat di assistenza)
                </td>
                <td>Dati anagrafici, appuntamenti, documenti sanitari/amministrativi, messaggi chat</td>
                <td>
                  Esecuzione del rapporto di cura e del servizio digitale richiesto (art. 6, par. 1,
                  lett. b); trattamento di dati relativi alla salute da parte di professionisti
                  soggetti al segreto professionale per finalità di diagnosi, assistenza o terapia
                  sanitaria e gestione dei servizi sanitari (art. 9, par. 2, lett. h e par. 3);
                  adempimento di obblighi legali (art. 6, par. 1, lett. c)
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Caricamento facoltativo della mappa interattiva Google Maps</strong>
                </td>
                <td>Indirizzo IP e dati di navigazione verso Google LLC</td>
                <td>
                  Consenso esplicito dell’utente espresso tramite il banner cookie (art. 6, par. 1,
                  lett. a); in assenza di consenso viene mostrata esclusivamente un’immagine statica
                  locale della mappa
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Adempimento di obblighi di legge e tutela dei diritti in sede giudiziaria</strong>
                </td>
                <td>Dati anagrafici, amministrativi, clinici o di log pertinenti</td>
                <td>
                  Obbligo legale (art. 6, par. 1, lett. c) e accertamento, esercizio o difesa di un
                  diritto in sede giudiziaria (art. 6, par. 1, lett. f e art. 9, par. 2, lett. f)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="legal-section">
        <h2>4. Utilizzo dell’assistente automatico (AI) nella chat dell’Area Pazienti</h2>
        <p>
          All’interno della chat dell’Area Pazienti, qualora la funzione sia attivata dallo Studio,
          i messaggi di carattere generale o amministrativo (ad esempio informazioni su orari,
          servizi o modalità organizzative) possono essere elaborati da un assistente automatico
          basato su modelli di intelligenza artificiale forniti da <strong>OpenAI</strong>, al solo
          fine di fornire risposte informative rapide sulla base dei contenuti approvati dallo
          Studio.
        </p>
        <ul>
          <li>
            <strong>Nessun addestramento né archiviazione permanente presso il fornitore AI:</strong>{' '}
            le richieste verso l’API OpenAI sono configurate con archiviazione disabilitata
            (<code>store: false</code>) e i dati non vengono utilizzati per l’addestramento dei
            modelli.
          </li>
          <li>
            <strong>Filtro preventivo e intervento umano:</strong> il sistema inoltra direttamente
            alla segreteria dello Studio — senza generare risposte automatiche — i messaggi che
            riguardano dati personali, sintomi, dolori, urgenze, farmaci, diagnosi, referti o
            richieste di prenotazione/modifica di appuntamenti, nonché tutti i messaggi per i quali
            il paziente seleziona l’invio diretto a un operatore.
          </li>
          <li>
            <strong>Nessuna decisione automatizzata ex art. 22 GDPR:</strong> l’assistente ha
            finalità esclusivamente informativa e di supporto amministrativo e non adotta alcuna
            decisione clinica né decisioni automatizzate che producano effetti giuridici o incidano
            significativamente sull’interessato.
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>5. Modalità di trattamento e misure di sicurezza</h2>
        <p>
          Il trattamento avviene mediante strumenti informatici e telematici con logiche strettamente
          correlate alle finalità indicate e nel rispetto dei principi di liceità, correttezza,
          trasparenza, minimizzazione e integrità (art. 5 GDPR). Lo Studio adotta misure tecniche e
          organizzative adeguate ai sensi dell’art. 32 GDPR, tra cui connessioni cifrate HTTPS/TLS,
          cookie di sessione cifrati lato server (AES-256-GCM) con attributi{' '}
          <code>HttpOnly</code>, <code>Secure</code> e <code>SameSite=Strict</code>, intestazioni di
          sicurezza HTTP (CSP, HSTS, divieto di caching delle risposte private) e controllo degli
          accessi basato sui ruoli.
        </p>
      </section>

      <section className="legal-section">
        <h2>6. Natura del conferimento dei dati</h2>
        <p>
          Il conferimento dei dati di navigazione è implicito nell’uso dei protocolli Internet. Il
          conferimento dei dati per contattare lo Studio o accedere all’Area Pazienti è facoltativo,
          ma necessario per ottenere riscontro o fruire dei servizi digitali riservati; il mancato
          conferimento impedisce esclusivamente l’erogazione del servizio richiesto, senza alcun
          pregiudizio per l’accesso alle prestazioni sanitarie in studio. Il consenso al caricamento
          della mappa Google Maps è del tutto facoltativo e può essere negato senza limitare la
          navigazione del Sito.
        </p>
      </section>

      <section className="legal-section">
        <h2>7. Destinatari dei dati e Responsabili del trattamento</h2>
        <p>
          I dati personali non sono diffusi. Essi possono essere trattati dal personale sanitario e
          amministrativo dello Studio, debitamente autorizzato e vincolato alla riservatezza e al
          segreto professionale, nonché comunicati a soggetti esterni che operano, ove necessario,
          in qualità di Responsabili del trattamento nominati ai sensi dell’art. 28 GDPR o quali
          autonomi titolari:
        </p>
        <ul>
          <li>
            <strong>Vercel Inc.:</strong> fornitore dell’infrastruttura di hosting del Sito e del
            servizio cookieless di statistiche aggregate Vercel Web Analytics (attivo solo sulle
            pagine pubbliche).
          </li>
          <li>
            <strong>Fornitore del software gestionale odontoiatrico Logix (SCP Web):</strong>{' '}
            gestione della cartella paziente, appuntamenti, documenti PDF e archiviazione sicura
            delle conversazioni dell’Area Pazienti (e, ove attivo, il relativo servizio proxy
            dedicato di instradamento sicuro delle richieste API).
          </li>
          <li>
            <strong>OpenAI (OpenAI Ireland Ltd. / OpenAI, L.L.C.):</strong> esclusivamente per
            l’elaborazione in tempo reale delle risposte informative generali nella chat pazienti,
            quando la funzione AI è attiva.
          </li>
          <li>
            <strong>Google LLC:</strong> autonomo titolare del trattamento, esclusivamente qualora
            l’utente scelga volontariamente di attivare la mappa interattiva Google Maps o clicchi
            sul collegamento esterno per aprire le indicazioni stradali.
          </li>
          <li>
            <strong>Autorità pubbliche, enti previdenziali/assicurativi o consulenti legali e
            fiscali:</strong> nei soli casi previsti da obblighi di legge o per la tutela dei
            diritti dello Studio.
          </li>
        </ul>
        <p>
          L’elenco aggiornato dei Responsabili del trattamento è disponibile su richiesta
          scrivendo al Titolare ai recapiti indicati al punto 1.
        </p>
      </section>

      <section className="legal-section">
        <h2>8. Trasferimento di dati verso Paesi extra-UE</h2>
        <p>
          I dati clinici e gestionali dello Studio sono trattati primariamente nell’ambito
          dell’Unione Europea. Alcuni fornitori tecnologici impiegati per l’infrastruttura web o per
          specifiche funzionalità (quali Vercel Inc., OpenAI e, previo consenso dell’utente, Google
          LLC) possono comportare trasferimenti di dati verso gli Stati Uniti. Tali trasferimenti
          avvengono nel rispetto del Capo V del GDPR, sulla base di decisioni di adeguatezza della
          Commissione Europea (<strong>EU-U.S. Data Privacy Framework</strong>, ove il fornitore
          risulti certificato) e/o delle <strong>Clausole Contrattuali Standard (SCC)</strong>{' '}
          approvate dalla Commissione Europea, unitamente a misure supplementari di sicurezza.
        </p>
      </section>

      <section className="legal-section">
        <h2>9. Tempi di conservazione</h2>
        <ul>
          <li>
            <strong>Dati di navigazione e log tecnici:</strong> conservati per il tempo
            strettamente necessario a garantire la sicurezza e il funzionamento del Sito, salvo
            eventuali accertamenti di reati informatici da parte dell’Autorità giudiziaria.
          </li>
          <li>
            <strong>Sessioni autenticate:</strong> il cookie tecnico dell’Area Pazienti ha una
            durata massima di <strong>10 minuti</strong> (o inferiore se la sessione gestionale
            scade prima) e viene eliminato al logout; quello dell’Area Operatori ha durata massima
            di <strong>30 minuti</strong>.
          </li>
          <li>
            <strong>Conversazioni della chat Area Pazienti:</strong> cancellate automaticamente
            trascorsi <strong>60 giorni di inattività</strong> tramite procedura giornaliera
            automatizzata.
          </li>
          <li>
            <strong>Richieste via e-mail o telefono:</strong> conservate per il tempo necessario a
            fornire riscontro e, qualora si instauri un rapporto di cura, integrate nella
            documentazione del paziente.
          </li>
          <li>
            <strong>Documentazione clinica, amministrativa e fiscale sul gestionale:</strong>{' '}
            conservata per i termini previsti dalla normativa sanitaria e civilistico-fiscale
            italiana vigente (in via ordinaria <strong>10 anni</strong> per la documentazione
            fiscale e contabile e secondo le disposizioni di settore per la documentazione
            sanitaria).
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>10. Diritti dell’interessato</h2>
        <p>
          In qualità di interessato, ai sensi degli artt. 15–22 del GDPR, hai il diritto di:
        </p>
        <ul>
          <li>
            ottenere la conferma dell’esistenza o meno di dati personali che ti riguardano e
            accedervi (art. 15);
          </li>
          <li>
            ottenere la rettifica dei dati inesatti o l’integrazione di quelli incompleti (art. 16);
          </li>
          <li>
            ottenere la cancellazione dei dati nei casi previsti dalla legge (art. 17);
          </li>
          <li>
            ottenere la limitazione del trattamento al ricorrere delle ipotesi di legge (art. 18);
          </li>
          <li>
            ricevere i dati in formato strutturato, di uso comune e leggibile da dispositivo
            automatico e trasmetterli a un altro titolare, ove applicabile (portabilità, art. 20);
          </li>
          <li>
            opporti in qualsiasi momento al trattamento basato sul legittimo interesse del Titolare
            (art. 21);
          </li>
          <li>
            revocare in qualsiasi momento il consenso eventualmente prestato, senza pregiudicare la
            liceità del trattamento basata sul consenso prima della revoca (art. 7, par. 3).
          </li>
        </ul>
        <p>
          Puoi esercitare i tuoi diritti in qualsiasi momento scrivendo a{' '}
          <a href={`mailto:${STUDIO_EMAIL}`}>{STUDIO_EMAIL}</a>, tramite PEC a{' '}
          <strong>{STUDIO_PEC_PLACEHOLDER}</strong>, oppure per posta ordinaria all’indirizzo{' '}
          {STUDIO_ADDRESS}. Il Titolare fornirà riscontro entro un mese dalla richiesta ai sensi
          dell’art. 12, par. 3 GDPR.
        </p>
      </section>

      <section className="legal-section">
        <h2>11. Diritto di reclamo all’Autorità di controllo</h2>
        <p>
          Qualora ritenga che il trattamento dei tuoi dati personali avvenga in violazione del GDPR
          o della normativa italiana vigente, hai il diritto di proporre reclamo al{' '}
          <strong>Garante per la protezione dei dati personali</strong> (Piazza Venezia 11, 00187
          Roma —{' '}
          <a href="https://www.garanteprivacy.it" target="_blank" rel="noreferrer">
            www.garanteprivacy.it
          </a>{' '}
          — e-mail: protocollo@gpdp.it — PEC: protocollo@pec.gpdp.it), ai sensi dell’art. 77 GDPR,
          o di adire le opportune sedi giudiziarie (art. 79 GDPR).
        </p>
      </section>
    </div>
  );
}

function CookiePolicyContent() {
  const { status, accept, reject } = useCookieConsent();
  const statusLabel =
    status === 'accepted'
      ? 'Google Maps interattivo attivo (consenso prestato)'
      : status === 'rejected'
        ? 'Solo cookie tecnici — mappa statica locale (consenso negato)'
        : 'Nessuna scelta salvata — attivi solo cookie tecnici (mappa statica locale)';

  return (
    <div className="legal-body">
      <section className="legal-section">
        <h2>1. Cosa sono i cookie e gli altri strumenti di tracciamento</h2>
        <p>
          I cookie sono piccoli file di testo che i siti visitati inviano al browser dell’utente,
          dove vengono memorizzati per essere poi ritrasmessi agli stessi siti alla visita
          successiva. Accanto ai cookie possono esistere altri strumenti tecnici di memorizzazione
          locale (come <code>localStorage</code>) o identificazione.
        </p>
        <p>
          La presente Cookie Policy descrive i cookie e le tecnologie utilizzate dal sito{' '}
          <strong>{STUDIO_DOMAIN}</strong>, gestito da <strong>{STUDIO_NAME}</strong> ({STUDIO_ADDRESS}
          , P.IVA/C.F. {STUDIO_PIVA}), e integra l’
          <a href="/privacy-policy">Informativa Privacy</a>.
        </p>
      </section>

      <section className="legal-section">
        <h2>2. Sintesi e gestione delle preferenze</h2>
        <p>
          Questo Sito adotta un approccio improntato alla minimizzazione dei dati:
        </p>
        <ul>
          <li>
            <strong>Non utilizza cookie di profilazione, marketing o pubblicitari</strong> di prima
            parte.
          </li>
          <li>
            <strong>Carica i caratteri tipografici (font) localmente</strong> dai propri server,
            senza connessioni esterne a Google Fonts.
          </li>
          <li>
            <strong>Utilizza statistiche aggregate prive di cookie (Vercel Web Analytics)</strong>{' '}
            esclusivamente sulle pagine pubbliche (disattivate nell’Area Pazienti e nell’Area
            Operatori), che non memorizzano cookie sul dispositivo dell’utente e non consentono il
            tracciamento cross-site.
          </li>
          <li>
            <strong>Blocca preventivamente la mappa interattiva Google Maps:</strong> al primo
            accesso, prima della scelta o in caso di rifiuto/chiusura del banner cookie, viene
            mostrata un’immagine statica locale della posizione dello Studio (cliccabile per aprire
            Google Maps in una nuova scheda), senza inviare dati né caricare cookie di terze parti.
            La mappa interattiva incorporata viene caricata solo se l’utente clicca su “Accetta”.
          </li>
        </ul>

        <div className="legal-info-box legal-consent-box">
          <p>
            <strong>Stato attuale delle tue preferenze:</strong> {statusLabel}
          </p>
          <div className="legal-consent-actions">
            <button type="button" className="cookie-banner-btn" onClick={reject}>
              Rifiuta Google Maps
            </button>
            <button
              type="button"
              className="cookie-banner-btn cookie-banner-btn-accept"
              onClick={accept}
            >
              Accetta Google Maps
            </button>
          </div>
        </div>
      </section>

      <section className="legal-section">
        <h2>3. Cookie tecnici e strumenti locali strettamente necessari (prima parte)</h2>
        <p>
          I cookie e gli strumenti tecnici sono indispensabili per consentire l’autenticazione
          sicura nelle aree riservate e per memorizzare la scelta espressa dall’utente nel banner
          cookie. Per la loro installazione non è richiesto il consenso preventivo (art. 122, comma
          1, D.Lgs. 196/2003).
        </p>
        <div className="legal-table-wrap">
          <table className="legal-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Tipologia e origine</th>
                <th>Finalità</th>
                <th>Durata</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <code>menini_cookie_consent</code>
                </td>
                <td>Archiviazione locale tecnica (<code>localStorage</code>, prima parte)</td>
                <td>
                  Memorizza la scelta dell’utente sul banner cookie (accettazione o rifiuto di Google
                  Maps) per non riproporre il banner a ogni visita, in conformità alle Linee guida
                  del Garante.
                </td>
                <td>6 mesi (180 giorni)</td>
              </tr>
              <tr>
                <td>
                  <code>__Host-menini-patient</code>
                </td>
                <td>Cookie tecnico di sessione (prima parte, cifrato, HttpOnly, Secure, SameSite=Strict)</td>
                <td>
                  Mantiene autenticata la sessione del paziente all’interno dell’Area Riservata
                  Pazienti per consultare appuntamenti, documenti PDF e chat (impostato solo dopo il
                  login).
                </td>
                <td>Massimo 10 minuti (o fino al logout)</td>
              </tr>
              <tr>
                <td>
                  <code>__Host-menini-operator</code>
                </td>
                <td>Cookie tecnico di sessione (prima parte, cifrato, HttpOnly, Secure, SameSite=Strict)</td>
                <td>
                  Mantiene autenticata la sessione del personale autorizzato nell’Area Riservata
                  Operatori (<code>/operatore</code>, impostato solo dopo il login).
                </td>
                <td>Massimo 30 minuti (o fino al logout)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="legal-section">
        <h2>4. Contenuti di terze parti soggetti a consenso preventivo</h2>
        <p>
          Nella sezione “La nostra clinica” è presente la mappa di{' '}
          <strong>Google Maps</strong> (servizio fornito da Google LLC) per visualizzare la sede
          dello Studio.
        </p>
        <ul>
          <li>
            <strong>Blocco preventivo e fallback statico:</strong> prima del consenso — oppure se
            l’utente clicca “Rifiuta” o chiude il banner tramite la “×” — l’iframe di Google Maps
            non viene caricato, nessun dato viene trasmesso a Google LLC e viene visualizzata
            un’immagine statica locale della posizione dello Studio con collegamento esterno.
          </li>
          <li>
            <strong>Attivazione su consenso:</strong> cliccando su “Accetta” nel banner cookie (o
            tramite i pulsanti in questa pagina), l’utente acconsente al caricamento dell’iframe da{' '}
            <code>www.google.com</code>. Tale caricamento comporta la trasmissione dell’indirizzo IP
            e dei dati del browser a Google LLC (con possibile trasferimento verso gli USA secondo
            l’EU-U.S. Data Privacy Framework / SCC) e la possibile installazione di cookie da parte
            di Google secondo la propria informativa:{' '}
            <a
              href="https://policies.google.com/privacy?hl=it"
              target="_blank"
              rel="noreferrer"
            >
              Privacy Policy di Google
            </a>
            .
          </li>
          <li>
            <strong>Modifica o revoca del consenso:</strong> puoi modificare o revocare il consenso
            in qualsiasi momento tramite il link “Preferenze cookie” nel footer del Sito oppure
            direttamente dal riquadro presente al punto 2 di questa pagina. Eventuali cookie già
            impostati da Google sul proprio dominio possono essere eliminati dalle impostazioni del
            browser.
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>5. Come gestire o disabilitare i cookie dal browser</h2>
        <p>
          L’utente può in qualsiasi momento verificare, bloccare o eliminare i cookie attraverso le
          impostazioni del proprio browser. Si precisa che la disabilitazione dei cookie tecnici
          impedisce l’accesso all’Area Riservata Pazienti e all’Area Operatori, mentre non limita la
          consultazione delle pagine pubbliche del Sito.
        </p>
        <ul>
          <li>
            <a
              href="https://support.google.com/chrome/answer/95647?hl=it"
              target="_blank"
              rel="noreferrer"
            >
              Google Chrome
            </a>
          </li>
          <li>
            <a
              href="https://support.apple.com/it-it/guide/safari/sfri11471/mac"
              target="_blank"
              rel="noreferrer"
            >
              Apple Safari
            </a>
          </li>
          <li>
            <a
              href="https://support.mozilla.org/it/kb/protezione-antitracciamento-avanzata-firefox-desktop"
              target="_blank"
              rel="noreferrer"
            >
              Mozilla Firefox
            </a>
          </li>
          <li>
            <a
              href="https://support.microsoft.com/it-it/microsoft-edge/eliminare-i-cookie-in-microsoft-edge-63947406-40ac-c3b8-57b9-2a946a29ae09"
              target="_blank"
              rel="noreferrer"
            >
              Microsoft Edge
            </a>
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>6. Diritti dell’interessato e contatti</h2>
        <p>
          Per ogni informazione sui diritti riconosciuti dagli artt. 15–22 del GDPR, sulle modalità
          di esercizio e sul diritto di reclamo al Garante per la protezione dei dati personali, si
          rinvia all’<a href="/privacy-policy">Informativa Privacy completa</a>. Per richieste
          relative alla presente Cookie Policy è possibile scrivere a{' '}
          <a href={`mailto:${STUDIO_EMAIL}`}>{STUDIO_EMAIL}</a>.
        </p>
      </section>
    </div>
  );
}
