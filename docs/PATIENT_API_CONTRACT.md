# Contratto di integrazione area pazienti

## Principio architetturale

Il frontend parla soltanto con `/api/patient/*` sullo stesso dominio. Le funzioni Vercel inoltrano le richieste all'API pazienti configurata tramite variabili d'ambiente. Non viene scritto alcun dato clinico, documento, messaggio o appuntamento nel frontend, nel repository o in un database del sito.

La sola traccia generata dal BFF e' un log tecnico di accesso con rotta e codice HTTP, senza identificativi del paziente, token, credenziali o dati sanitari. L'eventuale audit conforme alle policy dello studio dovra' essere fornito dal sistema sorgente.

Ogni risposta del BFF usa `Cache-Control: no-store, max-age=0`: browser, CDN e proxy non devono memorizzare dati sanitari o stato di sessione.

Le rotte `POST` e `PATCH` accettano solo richieste same-origin; inoltre il BFF limita i metodi a quelli necessari: documenti e dashboard sono in sola lettura, gli appuntamenti accettano solo aggiornamenti e la chat accetta solo l'invio di messaggi. Il controllo comprende login e logout, per evitare CSRF anche su tali operazioni.

## Variabili d'ambiente

| Variabile | Scopo |
| --- | --- |
| `PATIENT_API_BASE_URL` | Base URL privata HTTPS dell'API pazienti/Logix (HTTP è accettato solo verso localhost nello sviluppo). |
| `PATIENT_API_LOGIN_PATH` | Endpoint login, predefinito `/auth/login`. |
| `PATIENT_API_TIMEOUT_MS` | Timeout server-to-server tra 1000 e 30000 ms, predefinito 8000 ms in caso di valore assente o non valido. |
| `PATIENT_SESSION_SECRET` | Segreto distinto e casuale per ambiente (minimo 32 caratteri), usato dal BFF per cifrare il token upstream nel cookie. |

Non usare mai prefissi `VITE_` per token, password o URL che non devono arrivare al browser.

## Endpoint richiesti al fornitore

### `POST /auth/login`

Input previsto dal BFF:

```json
{ "patientCode": "codice-fornito-dallo-studio", "password": "password" }
```

Risposta richiesta:

```json
{ "accessToken": "token-breve-e-revocabile" }
```

Il token e' cifrato con AES-256-GCM dal BFF e conservato esclusivamente in un cookie `HttpOnly`, `Secure`, `SameSite=Lax`, con scadenza di 15 minuti. Non e' leggibile da JavaScript, non e' presente in chiaro nel cookie e non viene memorizzato in database.

### Endpoint autenticati

Il BFF invia `Authorization: Bearer <accessToken>` alle seguenti risorse:

- `GET /patient/portal` - profilo minimizzato, dashboard e piano cure;
- `GET` / `PATCH /patient/appointments` - appuntamenti e conferma/annullamento;
- `GET /patient/documents` - indice documenti autorizzati; download tramite URL temporanei forniti dall'API;
- `GET` / `POST /patient/chat` - conversazione e invio messaggi.

Il payload definitivo, codici errore, permessi, URL temporanei dei documenti, webhooks e rate limit devono essere concordati con il fornitore prima di collegare il frontend a dati reali.

## Rotte locali predisposte

| Rotta | Metodo | Funzione |
| --- | --- | --- |
| `/api/patient/login` | POST | Autentica contro l'API sorgente e imposta il cookie di sessione. |
| `/api/patient/logout` | POST | Invalida il cookie locale. |
| `/api/patient/portal` | GET | Proxy stateless della dashboard. |
| `/api/patient/appointments` | GET/PATCH | Proxy stateless degli appuntamenti. |
| `/api/patient/documents` | GET | Proxy stateless dei documenti. |
| `/api/patient/chat` | GET/POST | Proxy stateless della chat. |

Le funzioni rispondono con `503 PATIENT_API_NOT_CONFIGURED` finche' `PATIENT_API_BASE_URL` non e' configurata: e' intenzionale e impedisce di mostrare dati demo come dati clinici.

Il frontend esegue `POST /api/patient/login` e subito dopo `GET /api/patient/portal` a ogni login reale. Il mapping del payload verso le card grafiche viene effettuato soltanto dopo la consegna dello schema ufficiale dell'API.
