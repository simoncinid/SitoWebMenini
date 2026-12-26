# Chat dello studio e area operatore

Il paziente accede dalla scheda Chat dell'area riservata. La segreteria accede a `/operatore` con credenziali individuali. La coda mostra prima le conversazioni da gestire. La cronologia comprende paziente, assistente e operatori. Un operatore può rispondere in ogni momento. Dopo l'invio della risposta il messaggio successivo del paziente torna all'assistente. Se la chat è in attesa della segreteria, ulteriori messaggi del paziente confluiscono nella stessa conversazione.

Logix conserva operatori, stato degli accessi, sessioni operatore, conversazioni, messaggi, prompt e revisioni. Il backend Vercel usa le API Logix attraverso il proxy autenticato di `AutomazioneMenini` su Render. Il browser conserva il cookie di sessione protetto e le API private usano `no-store`.

## Preparazione dell'ambiente

1. Configurare Logix e il proxy come indicato nel [contratto dell’area pazienti](PATIENT_API_CONTRACT.md).
2. Registrare l’operatore su Logix. Il comando `node --env-file=.env.local scripts/chat-admin.mjs operator <nome>` può generare una password. Il login confronta la password con l’hash scrypt in `CHAT_OPERATOR_HASHES`, una variabile sensibile su Vercel. Il DTO di lettura degli operatori Logix omette l’hash e Logix non espone un endpoint di verifica password per gli operatori. `CHAT_OPERATOR_ALIASES` associa l’email di accesso al nome utente Logix.
3. Impostare `OPENAI_API_KEY` come variabile sensibile su Vercel. `OPENAI_VECTOR_STORE_ID` indica il vector store. Il comando `node scripts/chat-openai.mjs test` verifica ricerca e risposta quando le due variabili sono presenti nell’ambiente.
4. Da **Conoscenza assistente**, modificare le istruzioni e le informazioni generali approvate dallo studio. Premendo **Salva** si aggiorna la versione su Logix.

## Integrazione OpenAI

OpenAI conserva nel vector store un file con i recapiti pubblici dello studio. Per le domande ammesse dal filtro locale, la Responses API riceve la singola domanda, il prompt e la conoscenza pubblicata dall’operatore e può cercare nel vector store. Il backend restituisce un estratto verificato delle fonti. Le richieste personali riconosciute, l’invio diretto alla segreteria e le domande senza risposta utilizzabile vanno in coda.

Le richieste usano `store: false` per lo stato delle risposte API. [File search](https://developers.openai.com/api/docs/guides/tools-file-search) · [Data controls](https://developers.openai.com/api/docs/guides/your-data)
