# 04 - Setup locale

[<- Stack tecnico](technical-stack.md) | [Indice docs](README.md) | [Prossimo: Flusso backend e API ->](BE-schema-of-complete-flux.md)

Il progetto si avvia con un database SQLite e upload locali. Non serve un account
Supabase, una connessione al database remoto o un file `.env`.

## Prerequisiti

- Node.js 24, indicato in `.nvmrc`; il backend usa il modulo integrato `node:sqlite`.
- npm 11; la versione usata è dichiarata in `packageManager`.

Con nvm, dalla radice del repository esegui `nvm use`.

## Avvio backend

In un terminale:

```bash
cd backend
npm ci
npm start
```

Il server risponde su `http://localhost:8080`. Il primo avvio crea automaticamente:

- `backend/data/mrdtwice.sqlite` con 20 regioni, 4 categorie, 27 sottocategorie e
  **240 luoghi reali**, distribuiti su tutte le regioni.
- La tabella `seed_versions`, che impedisce di reinserire la demo ai riavvii.

Nomi e località dei luoghi sono reali. Ogni voce del catalogo
`backend/src/database/real-places.json` include la fonte consultata; la stessa
provenienza è salvata nella tabella `place_sources`, con la data di verifica.
Le fonti includono portali istituzionali e turistici, siti dei gestori e Wikipedia.
Il seed non fa richieste di rete: il catalogo è incluso nella repository.

Solo le descrizioni sono testi dimostrativi, scritti come esempi di contributi
utente e indicati come tali. I voti partono da zero e la data di pubblicazione è
quella di inserimento effettivo nel database. Quando manca una foto specifica,
la scheda mostra un segnaposto; le immagini delle regioni restano nelle card regionali.

Il database conserva nuove pubblicazioni e voti anche dopo la chiusura del server.
Schema e seed sono in `backend/src/database/`. Puoi inizializzarlo anche senza
avviare Express con `npm run db:seed`; il comando è idempotente.

### Aggiornamento dalla demo con luoghi inventati

L'avvio o `npm run db:seed` applica automaticamente la migrazione
`real-places-240-v2`. Prima crea una copia completa del database in
`backend/data/backups/before-real-places-<timestamp>.sqlite`, poi sostituisce
esclusivamente le righe generate dal precedente seed fittizio. Contenuti aggiunti
dagli utenti e relativi voti vengono conservati. I riavvii successivi non reinseriscono
il catalogo e non azzerano i voti raccolti sui luoghi reali.

## Dati in italiano e inglese

Ogni entità del catalogo ha una versione italiana e una inglese, salvate nelle
tabelle `region_translations`, `tag_translations`, `sub_tag_translations` e
`content_translations`. Gli ID delle entità, le relazioni, le immagini, i voti e
le date sono condivisi. Il catalogo comprende 40 traduzioni di regioni, 8 di
categorie, 54 di sottocategorie e 480 di luoghi.

La migrazione `translations-it-en-v3` mantiene i dati italiani esistenti e carica
le traduzioni da `backend/src/database/en.json`. Per un database già popolato crea
una copia in `backend/data/backups/before-translations-<timestamp>.sqlite`.
La migrazione è eseguita una sola volta e non sovrascrive i contributi modificati
dagli utenti o le traduzioni successivamente aggiornate.

Le API accettano `lang=it` e `lang=en`, oltre agli alias `ita` e `eng`:

```text
GET /api/region?lang=en
GET /api/tag?lang=en
GET /api/sub-tag?lang=en
GET /api/content?regionId=7&tagId=1&lang=en
GET /api/content/real-073?lang=it
```

Senza parametro viene restituito l'italiano. `Content-Language` indica la lingua
richiesta e i valori non supportati restituiscono HTTP 400. La stessa scelta vale
per post recenti, più apprezzati e risposte alle operazioni di creazione e voto.

Lo switch IT/EN nel frontend ricarica automaticamente i dati già visibili e le
opzioni dei moduli. Le richieste della vecchia lingua vengono annullate; i filtri
rimangono associati agli ID. `city_key` mantiene stabile il filtro città tra
`Roma` e `Rome`, mentre `canonical_name` conserva il riferimento agli asset regionali.

I nuovi contributi vengono salvati nella lingua selezionata al momento dell'invio.
Se una traduzione non è disponibile, l'API mostra il testo originale. Non viene
usato alcun servizio di traduzione remoto. `POST /api/content` può ricevere
facoltativamente `translations.it` e `translations.en`, ciascuna con `city`, `place`
e `description`, per salvare entrambe le versioni dello stesso contributo.

## Avvio frontend

In un secondo terminale:

```bash
cd frontend
npm ci
npm start
```

Angular risponde normalmente su `http://localhost:4200/`. Se un altro progetto
occupa già questa porta, usa:

```bash
npm start -- --port 4201
```

In questo caso apri `http://localhost:4201/`. Gli URL delle API continuano a puntare
al backend sulla porta 8080.

Prima dell'avvio vengono generate solo le varianti WebP mancanti o non aggiornate.
Se tutte le immagini sono già pronte, il controllo usa solo i metadati dei file e
non carica il convertitore né decodifica gli originali.

## Upload locali

`POST /api/upload` accetta JPG, PNG e WEBP fino a 5 MB. Il backend salva ogni file
con un nome univoco in `backend/uploads/` e lo espone tramite `/uploads/:filename`.
Il frontend continua a ricevere `{ "publicUrl": "..." }`, come nel flusso precedente.

Database, relativi file WAL e upload sono esclusi da Git. Il seed e lo schema sono
versionati, così un nuovo checkout ricrea la demo al primo avvio.

## Configurazione facoltativa

Se necessario, crea `backend/.env` usando `backend/.env.example`:

```text
PORT=8080
SQLITE_PATH=data/mrdtwice.sqlite
UPLOAD_DIR=uploads
```

I percorsi relativi sono risolti rispetto a `backend/`. Per test isolati si può
usare `SQLITE_PATH=:memory:`. Se cambi la porta API, aggiorna anche gli URL nei
service Angular.

Le vecchie variabili `DB_*` e `SUPABASE_*` non sono usate dalla modalità locale.
Il codice originale dei connettori PostgreSQL e Supabase Storage è conservato,
interamente commentato, in `backend/src/integrations/supabase-reference.js`.
I relativi pacchetti restano dichiarati per un eventuale ripristino futuro.

## Verifiche

Backend:

```bash
npm test
npm run lint
npm run format:check
```

I test usano un database e una cartella upload temporanei: verificano seed, filtri,
ordinamento, relazioni, creazione, voti, persistenza e upload, senza modificare la demo.

Frontend:

```bash
npm run build
npm run lint
npm run format:check
```

## Problemi di avvio

- Se npm segnala una versione Node non supportata, seleziona Node 24 prima di
  reinstallare le dipendenze.
- Se `node_modules` proviene da una cartella cloud con file non scaricati, esegui
  `npm ci` per ripristinare le dipendenze locali dal lockfile.
- Se la porta 4200 è occupata, usa la porta 4201 senza fermare l'altro progetto.
- Se appare ancora un errore Supabase, verifica di aver avviato il backend di questa
  cartella: il server SQLite stampa `Database SQLite pronto` all'avvio.

## Prossima lettura

Vai al [Flusso backend e API](BE-schema-of-complete-flux.md) per i contratti delle API.
