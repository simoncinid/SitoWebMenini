# Area pazienti e Logix

Il sito verifica codice paziente e password tramite `POST /api/PatientApp/login` di Logix. Il backend invia `X-Token` e il campo `Data` in Base64 UTF-8, come da contratto Logix. Il browser riceve un cookie di sessione cifrato AES-256-GCM, `Secure`, `HttpOnly` e `SameSite=Strict`. La sessione scade dopo al massimo dieci minuti o prima, alla scadenza Logix. L'identificatore casuale della sessione resta nella memoria della scheda e vincola le chiamate al relativo cookie. Al logout il browser elimina il cookie e l'interfaccia rimuove i dati in memoria. Il logout locale non revoca token Logix già emessi.

| Rotta del sito | Metodo | Funzione |
| --- | --- | --- |
| `/api/patient/login` | POST | Verifica credenziali e apre la sessione. |
| `/api/patient/logout` | POST | Chiude la sessione nel browser. |
| `/api/patient/appointments` | GET | Prossimi appuntamenti del paziente autenticato, compresi quelli di oggi. |
| `/api/patient/documents` | GET | Restituisce i metadati minimi di fatture, preventivi e certificati sanitari del paziente. |
| `/api/patient/pdf` | POST | Legge il PDF associato a tipo e ID dopo averne ricontrollato la presenza nell'elenco autenticato di Logix. Il passaggio dell'ID nel corpo evita di esporlo nell'URL. |

Il backend chiama `GET /api/PatientApp/invoices`, `/quotes`, `/health-certificates` e `/documents/{type}/{docuId}` con entrambi gli header `X-Token` e `Authorization: Bearer`. Il proxy accetta risposte PDF con firma `%PDF-`, fino a 32 MiB. I PDF attraversano la funzione in streaming e il lettore li rende in memoria. L'applicazione non scrive credenziali, elenchi o file in database, filesystem, log applicativi o Web Storage. Le risposte API hanno direttive `no-store` per browser e CDN. Il lettore non genera URL pubblici o file da scaricare.

Gli appuntamenti provengono da `GET /api/PatientApp/appointments` e restano in memoria per la sessione. Il sito mostra giorno, fascia oraria, tipologia, medico e conferma, quando forniti. Le ore rispecchiano quelle di agenda già riportate nei promemoria dello studio. L'endpoint è in sola lettura.

## Sviluppo locale

Con `npm run dev`, configurare `LOGIX_API_TOKEN` e `PATIENT_SESSION_SECRET` in `.env.local`, escluso da Git. Il backend di sviluppo accetta richieste solo dalla macchina locale. L'origine coincide con l'indirizzo loopback e la porta usati per aprire il sito, ad esempio `http://localhost:5173`.

## Configurazione Vercel

Impostare `PATIENT_SITE_ORIGIN` all'origine HTTPS canonica del sito, `LOGIX_API_TOKEN` al valore server-side e `PATIENT_SESSION_SECRET` a un segreto casuale distinto per ambiente. Per uscire verso Logix con IP statici in whitelist tramite il servizio Render (`AutomazioneMenini`), impostare `PATIENT_API_BASE_URL` a `https://<servizio-render>.onrender.com/logix-proxy`, `PATIENT_API_PROXY_SECRET` allo stesso segreto configurato in `PATIENT_PROXY_SECRET` su Render (almeno 32 caratteri) e opzionalmente `PATIENT_API_TIMEOUT_MS=15000`. La funzione richiede la configurazione per accettare login e letture. Limitare nel firewall i tentativi da uno stesso IP su `POST /api/patient/login` e confermare con Logix i limiti applicati per account. [Vercel WAF](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)

Il lettore richiede che Logix restituisca il PDF. Le verifiche live hanno aperto fattura, preventivo e certificato sanitario per i casi di prova disponibili. Se un file manca nel pacchetto di test e Logix risponde `406 Not Acceptable`, il sito mostra il messaggio di indisponibilità. [Swagger Logix](https://logixapi.scpweb.it/swagger/index.html)
