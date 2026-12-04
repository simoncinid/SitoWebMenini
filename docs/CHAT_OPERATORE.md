# Chat dello studio e area operatore

Il paziente accede dalla scheda Chat dell'area riservata. La segreteria accede a `/operatore` con credenziali individuali. La coda mostra prima le conversazioni da gestire. La cronologia comprende paziente, assistente e operatori. Un operatore può rispondere in ogni momento. Dopo l'invio della risposta il messaggio successivo del paziente torna all'assistente. Se la chat è in attesa della segreteria, ulteriori messaggi del paziente confluiscono nella stessa conversazione.

La chat salva il testo, gli orari e il riferimento Logix del paziente in PostgreSQL. Il browser non usa Web Storage. Le API private inviano `no-store`; la chat non accetta allegati né usa i documenti Logix. L'accesso ai PDF continua a passare per il flusso documenti esistente.

## Preparazione dell'ambiente

1. Configurare un PostgreSQL con TLS e impostare `CHAT_DATABASE_URL` nel backend. Applicare lo schema con `node --env-file=.env.local scripts/chat-admin.mjs migrate` oppure eseguire il comando senza `--env-file` con la variabile già impostata.
2. Creare un account individuale con `node --env-file=.env.local scripts/chat-admin.mjs operator <nome>`. Il comando genera la password, la mostra una volta e salva il suo hash. Ripeterlo per ruotarla. Usare `disable <nome>` per revocare l'accesso. Il backend limita i tentativi per account. Configurare anche un limite per IP sulla rotta `POST /api/operator/login` del firewall Vercel.
3. Impostare `OPENAI_API_KEY` come segreto server-side e, facoltativamente, il modello in `OPENAI_CHAT_MODEL`. La coda e le risposte umane funzionano con il solo database.
4. Da **Conoscenza assistente**, scrivere le informazioni generali approvate dallo studio e premere **Salva**. Prima della chiave si possono salvare bozze. Dopo l'attivazione della chiave, salvare di nuovo per pubblicare la base su OpenAI.
5. Verificare la configurazione privacy e il periodo di conservazione con lo studio. Il comando `purge` usa `CHAT_RETENTION_DAYS` per cancellare le conversazioni inattive scadute. Configurare la sua esecuzione periodica con il provider se prevista dalla policy dello studio.

## Integrazione OpenAI

La conoscenza è un file di testo versionato. Al salvataggio l'API carica il file in OpenAI e la nuova versione diventa attiva per le richieste successive. Un conflitto di modifica viene segnalato all'operatore. La risposta usa Responses API con `store: false` e restituisce un estratto verificabile della base di conoscenza. L'assistente riceve la singola domanda generale e il file della conoscenza. Non riceve l'ID del paziente, i PDF o l'intera conversazione. Il filtro locale devia le richieste personali riconoscibili e il paziente può scegliere di inviare direttamente alla segreteria. In assenza di una risposta utilizzabile, l'applicazione inoltra alla coda.

L'impostazione `store: false` riguarda lo stato delle risposte API. Verificare le impostazioni di trattamento e conservazione del progetto OpenAI prima dell'attivazione reale. Il file della conoscenza contiene esclusivamente informazioni generali dello studio. [Responses API](https://developers.openai.com/api/docs/guides/migrate-to-responses) · [File inputs](https://developers.openai.com/api/docs/guides/file-inputs) · [Data controls](https://developers.openai.com/api/docs/guides/your-data)
