# 03 - Stack tecnico

[<- Architettura informativa](information-architecture.md) | [Indice docs](README.md) | [Prossimo: Setup locale ->](setup-guide.md)

Questo capitolo descrive le tecnologie del progetto e il ruolo di ogni parte
dello stack.

## Vista d'insieme

```text
Angular frontend
  -> REST JSON API Express
  -> SQLite locale (node:sqlite)

Angular frontend
  -> Express multipart endpoint
  -> File locali in backend/uploads
```

La repository contiene due applicazioni npm separate:

- `frontend/`: applicazione Angular.
- `backend/`: API Express e connessione database.

## Frontend

Tecnologie principali:

- Angular `^21.0.0`
- TypeScript `~5.9.2`
- Angular Router
- RxJS `~7.8.0`
- PrimeNG `^21.1.9`
- PrimeUIX Themes `^2.0.3`
- Phosphor Icons `^2.1.2`
- Quill `^2.0.3` tramite l'editor PrimeNG
- PostCSS `^8.5.15`
- Autoprefixer `^10.5.0`
- `wasm-image-optimization` per generare asset WebP responsive

Struttura corrente:

```text
frontend/
  src/
    main.ts
    styles.css
    app/
      app.ts
      app.html
      app.css
      app.config.ts
      app.routes.ts
      features/
        component/
        page/
      services/
        content-service.ts
        image-upload.service.ts
        region-service.ts
        sub-tag-service.ts
        tag-service.ts
```

Script utili:

```bash
cd frontend
npm start
npm run build
npm run lint
npm run lint:fix
npm run format
npm run format:check
```

Note di stato:

- L'app usa componenti standalone e `bootstrapApplication`.
- Il router espone home, regioni, dettaglio regione, listing filtrato, dettaglio
  luogo, chi siamo e fallback 404.
- `image-upload.service.ts` invia il file al backend tramite `POST /api/upload`.
- Gli URL API sono attualmente configurati nei service come
  `http://localhost:8080`; prima del deploy vanno spostati in configurazione ambiente.

### PrimeNG

PrimeNG e' la libreria UI prevista per mantenere coerenza visuale nelle schermate
dell'MVP.

Indicazioni:

- Nei componenti standalone, ogni modulo PrimeNG va importato nel relativo array
  `imports`.
- `p-card` e' adatto per card luogo e griglie di contenuti.
- `p-inputText`, dropdown/select e textarea sono adatti ai form.
- I temi arrivano da `@primeuix/themes`.

### CSS post-processing

La pipeline CSS usa `frontend/.postcssrc.json` con il solo plugin
`autoprefixer`. Angular continua a gestire bundling, minificazione e stili dei
componenti.

La cache persistente Angular e il prebundling collegato sono disabilitati in
`angular.json`: nel toolchain locale il backend nativo LMDB termina il processo di
build. La disattivazione non modifica gli artefatti prodotti.

## Backend

Tecnologie principali:

- Node.js 24
- Express `^5.2.1`
- CommonJS
- CORS
- dotenv
- SQLite integrato tramite `node:sqlite`
- Multer per ricevere upload multipart in memoria
- `node:fs` per gli upload locali e `node:crypto` per i nomi file unici
- Connettori `pg` e Supabase conservati commentati in `src/integrations/supabase-reference.js`

Struttura corrente:

```text
backend/
  server.js
  db.js
  src/
    routes/
      ApiRoutes.js
      ItemsDaModificare.routes.js
    services/
      ApiService.js
      ItemsDaModificare.service.js
```

Script utili:

```bash
cd backend
npm start
npm run lint
npm run lint:fix
npm run format
npm run format:check
```

Note di stato:

- `server.js` inizializza lo schema SQLite e il seed, poi avvia Express.
- `src/app.js` configura CORS, JSON, API e file upload statici.
- `ApiService.js` usa query SQLite con parametri per dati, like e dislike.
- I file `ItemsDaModificare.*` sono template legacy non montati; il vecchio service
  Supabase è commentato.

## Database e Storage

Il database predefinito è `backend/data/mrdtwice.sqlite`, creato al primo avvio.
`src/database/schema.sql` definisce `regions`, `tags`, `sub_tags`, `content` e
`seed_versions`, oltre a `place_sources` per la provenienza del catalogo, con vincoli di relazione e indici per filtri e ordinamenti.

`src/database/seed.js` inserisce una sola volta 240 luoghi reali nelle 20
regioni italiane, 4 categorie e 27 sottocategorie. Nomi, comuni e riferimenti sono
versionati in `src/database/real-places.json` e la provenienza è salvata anche
nella tabella `place_sources`. Solo le descrizioni sono esempi di contributi utente;
voti iniziali a zero e timestamp assegnati all'inserimento. Le schede senza immagini
specifiche mostrano un segnaposto. Nuovi contenuti e voti persistono.

La migrazione dal precedente seed fittizio crea un backup SQLite completo e
rimuove solo le righe riconoscibili del vecchio seed, conservando i contenuti utente.

Le versioni IT/EN sono memorizzate in `region_translations`, `tag_translations`,
`sub_tag_translations` e `content_translations`, con chiave composta da ID e lingua.
`src/database/translations.js` applica la migrazione idempotente dal catalogo
`en.json`. Il parametro API `lang=it|en` seleziona i campi tradotti, senza duplicare
identità, voti o immagini. I nuovi contributi privi di traduzione usano come fallback
il testo originale. Il frontend ricarica le collezioni e i contenuti tramite stream
legati a `LanguageService`, annullando le richieste della lingua precedente.

Gli upload sono salvati in `backend/uploads/` ed esposti da Express su `/uploads`.
Formati accettati: JPG, PNG e WEBP, massimo 5 MB. Il frontend riceve `publicUrl`
e la invia nel payload del nuovo contenuto.

Configurazione opzionale, senza credenziali cloud:

```text
PORT=8080
SQLITE_PATH=data/mrdtwice.sqlite
UPLOAD_DIR=uploads
```

Le vecchie variabili PostgreSQL/Supabase non vengono usate. I connettori originali
restano commentati in `backend/src/integrations/supabase-reference.js`.

## API implementate

Endpoint esposti da `ApiRoutes.js`:

```text
GET    /api/region
GET    /api/region?regionId=:regionId
GET    /api/region/contents-count
GET    /api/tag
GET    /api/sub-tag
GET    /api/content
GET    /api/content?regionId=:regionId
GET    /api/content?regionId=:regionId&tagId=:tagId
GET    /api/content/latest-by-region
GET    /api/content/top-liked-by-region
GET    /api/content/:id
POST   /api/content
POST   /api/content/like?id=:contentId
POST   /api/content/dislike?id=:contentId
POST   /api/upload
```

Il file [Flusso backend e API](BE-schema-of-complete-flux.md) dettaglia il percorso
tra Angular, Express, service, database e Storage.

## Build e deployment

Frontend:

- `npm run build` genera la build Angular sotto `dist/frontend/browser/`.
- Prima del deploy, configurare nel frontend l'URL pubblico del backend.

Backend:

- Server Node/Express avviato da `server.js`.
- Porta locale attuale: `8080`.
- Non richiede credenziali cloud. Conservare database e upload su disco persistente.

Approfondimento: [Deployment](deployment-guide.md).

## Qualita' e verifica MVP

Frontend:

- ESLint
- Prettier

Backend:

- ESLint
- Prettier

Il backend include test di integrazione con `npm test`. La verifica richiesta è:

- Lint e format check nelle cartelle modificate.
- Build frontend senza errori.
- Avvio backend e inizializzazione SQLite con seed idempotente.
- Verifica manuale dei flussi principali: lista luoghi, dettaglio, creazione luogo,
  upload immagine, like e dislike.

## Documenti collegati

- [Setup locale](setup-guide.md)
- [Deployment](deployment-guide.md)
- [Architettura informativa](information-architecture.md)
- [Concept](concept.md)

## Prossima lettura

Continua con la [Guida setup locale](setup-guide.md) per installare dipendenze,
configurare ambiente e avviare le due applicazioni.
