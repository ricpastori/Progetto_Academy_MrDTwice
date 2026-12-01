// Nomi e località reali: riferimenti consultabili in real-places.json e nella tabella place_sources.
const fs = require('node:fs');
const path = require('node:path');
const catalog = require('./real-places.json');

const regions = [
  ['Abruzzo', ['L’Aquila', 'Pescara', 'Sulmona'], 'Montagne, borghi e paesaggi da esplorare.'],
  ['Basilicata', ['Matera', 'Potenza', 'Maratea'], 'Borghi, colline e itinerari da scoprire.'],
  ['Calabria', ['Catanzaro', 'Tropea', 'Cosenza'], 'Costa, tradizioni e percorsi nella natura.'],
  ['Campania', ['Napoli', 'Salerno', 'Benevento'], 'Arte, sapori e panorami sul mare.'],
  ['Emilia-Romagna', ['Bologna', 'Parma', 'Ravenna'], 'Città d’arte, buona cucina e ospitalità.'],
  [
    'Friuli-Venezia Giulia',
    ['Trieste', 'Udine', 'Gorizia'],
    'Culture, montagne e scorci sul mare.',
  ],
  ['Lazio', ['Roma', 'Viterbo', 'Tivoli'], 'Storia, giardini e borghi da raccontare.'],
  ['Liguria', ['Genova', 'Savona', 'La Spezia'], 'Sentieri, colori e profumi della costa.'],
  ['Lombardia', ['Milano', 'Bergamo', 'Como'], 'Città, laghi e paesaggi alpini.'],
  ['Marche', ['Ancona', 'Urbino', 'Ascoli Piceno'], 'Colline, borghi e meraviglie artistiche.'],
  [
    'Molise',
    ['Campobasso', 'Isernia', 'Termoli'],
    'Piccoli borghi e grandi incontri con la natura.',
  ],
  ['Piemonte', ['Torino', 'Alba', 'Novara'], 'Montagne, piazze e tradizioni del gusto.'],
  ['Puglia', ['Bari', 'Lecce', 'Ostuni'], 'Pietra chiara, sapori e paesaggi mediterranei.'],
  ['Sardegna', ['Cagliari', 'Sassari', 'Oristano'], 'Mare, natura e tradizioni da conoscere.'],
  ['Sicilia', ['Palermo', 'Catania', 'Siracusa'], 'Storie, colori e sapori da vivere.'],
  ['Toscana', ['Firenze', 'Siena', 'Lucca'], 'Arte, colline e percorsi tra i borghi.'],
  [
    'Trentino-Alto Adige',
    ['Trento', 'Bolzano', 'Merano'],
    'Valli, sentieri e panorami di montagna.',
  ],
  ['Umbria', ['Perugia', 'Assisi', 'Spoleto'], 'Paesaggi verdi, arte e borghi da esplorare.'],
  ['Valle d’Aosta', ['Aosta', 'Courmayeur', 'Saint-Vincent'], 'Castelli, valli e scenari alpini.'],
  ['Veneto', ['Venezia', 'Verona', 'Padova'], 'Città d’arte e itinerari tra acqua e colline.'],
];

const tags = ['Cultura', 'Cibo', 'Natura', 'Attrazioni'];
const subTags = [
  ['1', 'Musei', 'Museo'],
  ['1', 'Monumenti', 'Monumento'],
  ['1', 'Siti archeologici', 'Parco archeologico'],
  ['1', 'Chiese e luoghi religiosi', 'Abbazia'],
  ['1', 'Castelli e fortezze', 'Castello'],
  ['1', 'Teatri', 'Teatro'],
  ['1', 'Architettura storica', 'Palazzo'],
  ['2', 'Ristoranti generici', 'Ristorante'],
  ['2', 'Ristoranti locali', 'Osteria'],
  ['2', 'Fast Food', 'Bistrot'],
  ['2', 'Street Food', 'Chiosco'],
  ['2', 'Bar e Caffetterie', 'Caffè'],
  ['2', 'Pasticcerie', 'Pasticceria'],
  ['3', 'Parchi e giardini', 'Giardino'],
  ['3', 'Sentieri', 'Sentiero'],
  ['3', 'Laghi', 'Lago'],
  ['3', 'Spiagge', 'Spiaggia'],
  ['3', 'Cascate', 'Cascata'],
  ['3', 'Riserve naturali', 'Riserva'],
  ['4', 'Punti panoramici', 'Belvedere'],
  ['4', 'Borghi', 'Borgo'],
  ['4', 'Piazze', 'Piazza'],
  ['4', 'Mercati', 'Mercato'],
  ['4', 'Esperienze', 'Laboratorio'],
  ['3', 'Grotte', 'Grotta'],
  ['2', 'Botteghe alimentari', 'Bottega'],
  ['2', 'Gelaterie', 'Gelateria'],
];

const descriptions = [
  'Una tappa che mi piace inserire in una passeggiata, prendendomi il tempo per osservare i dettagli e seguire la mia curiosità. La consiglierei a chi ama scoprire un luogo senza fretta.',
  'Una sosta da condividere con chi ama esplorare i sapori e scegliere seguendo i propri gusti. Per me è anche un’occasione per rallentare e godersi il momento.',
  'Mi piace ritagliarmi del tempo per osservare il paesaggio e staccare dalla routine. È il tipo di tappa che sceglierei per una giornata dedicata alla scoperta.',
  'Una tappa che aggiungerei a un itinerario a piedi, lasciando spazio alla curiosità e alle soste spontanee. Il bello, per me, è scoprire anche i dettagli che non avevo previsto.',
];

function regionImage(name) {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-');
  return `/images/origin/regions/${slug}.jpg`;
}

function backupDatabase(database, label = 'before-real-places') {
  const filename = database
    .prepare('PRAGMA database_list')
    .all()
    .find((row) => row.name === 'main')?.file;
  if (!filename) return;
  const directory = path.join(path.dirname(filename), 'backups');
  fs.mkdirSync(directory, { recursive: true });
  const backupPath = path.join(directory, `${label}-${Date.now()}.sqlite`);
  database.prepare('VACUUM INTO ?').run(backupPath);
  console.log(`Backup del database precedente: ${backupPath}`);
}

function seedDatabase(database) {
  const version = 'real-places-240-v2';
  if (database.prepare('SELECT version FROM seed_versions WHERE version = ?').get(version)) return;
  const legacy = database
    .prepare('SELECT version FROM seed_versions WHERE version = ?')
    .get('demo-240-v1');
  if (legacy) backupDatabase(database);

  database.exec('BEGIN IMMEDIATE');
  try {
    const insertRegion = database.prepare(
      'INSERT INTO regions (id, name, description, image) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING',
    );
    const insertTag = database.prepare(
      'INSERT INTO tags (id, name) VALUES (?, ?) ON CONFLICT(id) DO NOTHING',
    );
    const insertSubTag = database.prepare(
      'INSERT INTO sub_tags (id, tag_id, name) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING',
    );
    tags.forEach((name, index) => insertTag.run(String(index + 1), name));
    subTags.forEach(([tagId, name], index) => insertSubTag.run(String(index + 1), tagId, name));
    regions.forEach(([name, , description], index) => {
      insertRegion.run(String(index + 1), name, description, regionImage(name));
    });

    if (legacy) {
      // Elimina solo le righe generate dal vecchio seed, senza toccare i contenuti aggiunti dall'utente.
      const removeDemo = database.prepare(
        'DELETE FROM content WHERE id = ? AND description LIKE ?',
      );
      for (let index = 1; index <= 240; index += 1) {
        removeDemo.run(
          `demo-${String(index).padStart(3, '0')}`,
          '<p><strong>Luogo fittizio per la demo di Mr D Twice.</strong></p>%',
        );
      }
    }

    const insertContent = database.prepare(`
      INSERT INTO content (id, region_id, tag_id, sub_tag_id, city, place, description)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertSource = database.prepare(
      'INSERT INTO place_sources (content_id, source_url, verified_on) VALUES (?, ?, ?)',
    );
    for (const place of catalog.places) {
      const tagId = subTags[Number(place.subTagId) - 1][0];
      const description =
        `<p>${descriptions[Number(tagId) - 1]}</p>` +
        '<p><em>Descrizione di esempio per la demo: non inviata da un utente reale.</em></p>';
      // Voti a zero e data di inserimento effettiva: nessuna popolarità o cronologia inventata.
      // Le foto dei paesaggi regionali non vengono presentate come fotografie del luogo.
      insertContent.run(
        place.id,
        place.regionId,
        tagId,
        place.subTagId,
        place.city,
        place.place,
        description,
      );
      insertSource.run(place.id, place.sourceUrl, catalog.verifiedOn);
    }
    database.prepare('INSERT INTO seed_versions (version) VALUES (?)').run(version);
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

module.exports = { seedDatabase, descriptions, backupDatabase };
