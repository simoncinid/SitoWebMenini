# Sito Web Menini

Frontend pubblico dello Studio Dentistico Menini, realizzato con React, TypeScript e Vite.

## Avvio locale

```bash
npm install
npm run dev
```

Per generare la build di produzione:

```bash
npm run build
```

Per eseguire i controlli automatici sul bundle (asset, metadati e assenza di file non pubblicabili):

```bash
npm run verify:release
```

## Stato del progetto

Il sito pubblico e' in lavorazione verso la pubblicazione. Per il quadro aggiornato, le dipendenze esterne e i criteri di rilascio, vedere [PROJECT_PROGRESS.md](./PROJECT_PROGRESS.md).

L'area pazienti e' raggiungibile dal sito pubblico. Il login usa il BFF stateless e resta in attivazione finche' non saranno configurate le API pazienti reali.

## Asset

`public/` viene copiato integralmente da Vite nella build. Gli originali pesanti e gli asset sorgenti sono quindi conservati in `source-assets/`, mentre in `public/images/` restano soltanto le versioni necessarie al sito.

Il contratto e' mantenuto localmente in `.private-reference/` ed e' intenzionalmente escluso da Git.

## Deploy frontend

Il progetto contiene `vercel.json` per il deploy statico su Vercel, previsto dal contratto. La configurazione imposta la build Vite e header di sicurezza per il sito pubblico. Prima del deploy occorre comunque configurare il dominio, la privacy/cookie policy e i controlli operativi indicati in `PROJECT_PROGRESS.md`.

## Area pazienti e BFF stateless

Le funzioni serverless in `api/patient/` sono un BFF stateless: non hanno database e richiedono i dati all'API pazienti a ogni accesso. Copiare `.env.example` in `.env.local` solo nell'ambiente locale e configurare i valori reali esclusivamente nel provider di hosting. Il flusso Logix, la configurazione e le verifiche sono nel [contratto di integrazione](./docs/PATIENT_API_CONTRACT.md).

```bash
npm run verify:backend
```

## Chat e area operatore

Per configurare PostgreSQL, creare le credenziali della segreteria e pubblicare la conoscenza dell'assistente, vedi [Chat dello studio e area operatore](./docs/CHAT_OPERATORE.md).
