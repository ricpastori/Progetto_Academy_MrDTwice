const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { DatabaseSync } = require('node:sqlite');

const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'mrdtwice-sqlite-test-'));
process.env.SQLITE_PATH = path.join(directory, 'test.sqlite');
process.env.UPLOAD_DIR = path.join(directory, 'uploads');
const { database, initDatabase } = require('../db');
const { createApp } = require('../src/app');
const { seedDatabase } = require('../src/database/seed');
const catalog = require('../src/database/real-places.json');
const { seedTranslations } = require('../src/database/translations');
let server;
let baseUrl;

before(async () => {
  initDatabase();
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  database.close();
  fs.rmSync(directory, { recursive: true, force: true });
});

async function get(route) {
  const response = await fetch(`${baseUrl}${route}`);
  assert.equal(response.status, 200);
  return response.json();
}

async function post(route, body) {
  return fetch(`${baseUrl}${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('initializes 240 documented real places with no fabricated votes or dates', async () => {
  const regions = await get('/api/region');
  const tags = await get('/api/tag');
  const subTags = await get('/api/sub-tag');
  const contents = await get('/api/content');
  const counts = await get('/api/region/contents-count');
  assert.equal(regions.length, 20);
  assert.equal(tags.length, 4);
  assert.equal(subTags.length, 27);
  assert.equal(contents.length, 240);
  assert.equal(new Set(contents.map((content) => `${content.place}|${content.city}`)).size, 240);
  assert.ok(counts.every((region) => region.count === 12));
  assert.deepEqual(database.prepare('PRAGMA foreign_key_check').all(), []);
  assert.ok(
    contents.every(
      (content) =>
        typeof content.id === 'string' &&
        content.description.includes('Descrizione di esempio') &&
        content.likes === 0 &&
        content.dislikes === 0 &&
        content.image_url === '' &&
        Date.now() - Date.parse(content.created_at) < 60_000 &&
        catalog.places.some(
          (place) =>
            place.id === content.id && place.place === content.place && place.city === content.city,
        ) &&
        subTags.some(
          (subTag) => subTag.id === content.sub_tag_id && subTag.tag_id === content.tag_id,
        ),
    ),
  );
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM place_sources').get().count, 240);
  assert.ok(catalog.places.every((place) => new URL(place.sourceUrl).protocol === 'https:'));
  assert.equal(contents.find((place) => place.id === 'real-073').place, 'Colosseo');
  assert.equal(contents.find((place) => place.id === 'real-197').city, 'Renon');
  // Nessun client cloud deve essere caricato per usare le API locali.
  assert.ok(
    !Object.keys(require.cache).some(
      (filename) => filename.includes('@supabase') || filename.includes('/pg/'),
    ),
  );
});

test('migrates only legacy demo rows, backs up the old database and preserves user content', () => {
  const legacy = new DatabaseSync(path.join(directory, 'legacy.sqlite'));
  legacy.exec('PRAGMA foreign_keys = ON');
  legacy.exec(fs.readFileSync(path.join(__dirname, '../src/database/schema.sql'), 'utf8'));
  legacy.exec(`
    INSERT INTO regions (id, name) VALUES ('7', 'Lazio');
    INSERT INTO tags (id, name) VALUES ('1', 'Cultura');
    INSERT INTO sub_tags (id, tag_id, name) VALUES ('1', '1', 'Musei');
    INSERT INTO seed_versions (version) VALUES ('demo-240-v1');
  `);
  const insert = legacy.prepare(`
    INSERT INTO content (id, region_id, tag_id, sub_tag_id, city, place, description, likes)
    VALUES (?, '7', '1', '1', 'Roma', ?, ?, ?)
  `);
  insert.run(
    'demo-001',
    'Museo delle Lanterne di Roma',
    '<p><strong>Luogo fittizio per la demo di Mr D Twice.</strong></p><p>Vecchio esempio.</p>',
    25,
  );
  insert.run('user-content', 'Musei Capitolini', '<p>La mia visita personale.</p>', 3);

  try {
    seedDatabase(legacy);
    assert.equal(legacy.prepare('SELECT COUNT(*) AS count FROM content').get().count, 241);
    assert.equal(legacy.prepare('SELECT id FROM content WHERE id = ?').get('demo-001'), undefined);
    const user = legacy.prepare('SELECT * FROM content WHERE id = ?').get('user-content');
    assert.equal(user.description, '<p>La mia visita personale.</p>');
    assert.equal(user.likes, 3);
    assert.deepEqual(legacy.prepare('PRAGMA foreign_key_check').all(), []);
    seedDatabase(legacy);
    assert.equal(legacy.prepare('SELECT COUNT(*) AS count FROM content').get().count, 241);
    const backups = fs.readdirSync(path.join(directory, 'backups'));
    assert.equal(backups.length, 1);
    const backup = new DatabaseSync(path.join(directory, 'backups', backups[0]));
    try {
      assert.equal(backup.prepare('SELECT COUNT(*) AS count FROM content').get().count, 2);
      assert.equal(
        backup.prepare('SELECT likes FROM content WHERE id = ?').get('demo-001').likes,
        25,
      );
    } finally {
      backup.close();
    }
  } finally {
    legacy.close();
  }
});

test('preserves API filtering and chronological/likes ordering', async () => {
  const regions = await get('/api/region?regionId=7');
  assert.equal(regions[0].name, 'Lazio');
  const regionContents = await get('/api/content?regionId=7');
  assert.equal(regionContents.length, 12);
  const categoryContents = await get('/api/content?regionId=7&tagId=3');
  assert.equal(categoryContents.length, 3);
  assert.ok(
    categoryContents.every((content) => content.region_id === '7' && content.tag_id === '3'),
  );
  const latest = await get('/api/content/latest-by-region');
  const mostLiked = await get('/api/content/top-liked-by-region');
  assert.equal(latest.length, 10);
  assert.equal(mostLiked.length, 10);
  assert.deepEqual(
    latest.map((content) => content.created_at),
    latest
      .map((content) => content.created_at)
      .sort()
      .reverse(),
  );
  assert.deepEqual(
    mostLiked.map((content) => content.likes),
    mostLiked.map((content) => content.likes).sort((a, b) => b - a),
  );
  assert.equal((await fetch(`${baseUrl}/api/content/missing`)).status, 404);
  assert.equal((await post('/api/content/like?id=missing', {})).status, 404);
  assert.equal(
    (await fetch(`${baseUrl}/api/content?regionId=${encodeURIComponent("7' OR 1=1 --")}`)).status,
    404,
  );
});

test('creates places, validates category relationships and persists votes across initialization', async () => {
  const payload = {
    region_id: '7',
    tag_id: '1',
    sub_tag_id: '1',
    city: 'Roma',
    place: "Museo d'esempio",
    description: '<p>Una descrizione di prova.</p>',
    image_url: '/images/origin/regions/lazio.jpg',
    likes: 999,
  };
  assert.equal((await post('/api/content', {})).status, 400);
  assert.equal((await post('/api/content', { ...payload, sub_tag_id: '8' })).status, 400);
  assert.equal((await post('/api/content', { ...payload, region_id: 'missing' })).status, 400);
  const response = await post('/api/content', payload);
  assert.equal(response.status, 201);
  const created = await response.json();
  assert.equal(created.place, payload.place);
  assert.equal(created.likes, 0);
  assert.equal(created.dislikes, 0);
  assert.ok(!Number.isNaN(Date.parse(created.created_at)));
  assert.equal((await (await post(`/api/content/like?id=${created.id}`, {})).json()).likes, 1);
  assert.equal(
    (await (await post(`/api/content/dislike?id=${created.id}`, {})).json()).dislikes,
    1,
  );

  initDatabase();
  const reopened = new DatabaseSync(process.env.SQLITE_PATH);
  try {
    assert.equal(reopened.prepare('SELECT COUNT(*) AS count FROM content').get().count, 241);
    assert.equal(
      reopened.prepare('SELECT likes FROM content WHERE id = ?').get(created.id).likes,
      1,
    );
  } finally {
    reopened.close();
  }
  assert.equal((await get(`/api/content/${created.id}`)).description, payload.description);
});

test('stores and serves uploaded images locally and rejects unsupported or oversized files', async () => {
  const image = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1ioAAAAASUVORK5CYII=',
    'base64',
  );
  const form = new FormData();
  form.append('image', new Blob([image], { type: 'image/png' }), '../../sample.png');
  const response = await fetch(`${baseUrl}/api/upload`, { method: 'POST', body: form });
  assert.equal(response.status, 200);
  const { publicUrl } = await response.json();
  assert.ok(publicUrl.startsWith(`${baseUrl}/uploads/`));
  const downloaded = await fetch(publicUrl);
  assert.equal(downloaded.status, 200);
  assert.equal(downloaded.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()), image);

  const unsupported = new FormData();
  unsupported.append('image', new Blob(['<svg/>'], { type: 'image/svg+xml' }), 'test.svg');
  assert.equal(
    (await fetch(`${baseUrl}/api/upload`, { method: 'POST', body: unsupported })).status,
    400,
  );
  const oversized = new FormData();
  oversized.append(
    'image',
    new Blob([Buffer.alloc(5_000_001)], { type: 'image/png' }),
    'large.png',
  );
  assert.equal(
    (await fetch(`${baseUrl}/api/upload`, { method: 'POST', body: oversized })).status,
    413,
  );
  assert.equal(fs.readdirSync(process.env.UPLOAD_DIR).length, 1);
});

test('serves complete Italian and English entity versions with stable IDs and neutral data', async () => {
  const italian = await get('/api/content?lang=ita');
  const english = await get('/api/content?lang=eng');
  const it = italian.find((place) => place.id === 'real-073');
  const en = english.find((place) => place.id === it.id);
  assert.equal(it.place, 'Colosseo');
  assert.equal(it.city, 'Roma');
  assert.equal(en.place, 'Colosseum');
  assert.equal(en.city, 'Rome');
  assert.equal(en.city_key, it.city_key);
  assert.ok(en.description.includes('Sample description'));
  assert.ok(!en.description.includes('Descrizione di esempio'));
  for (const field of [
    'id',
    'region_id',
    'tag_id',
    'sub_tag_id',
    'likes',
    'dislikes',
    'created_at',
    'image_url',
  ]) {
    assert.equal(en[field], it[field]);
  }
  assert.deepEqual(
    english.map((place) => place.id).sort(),
    italian.map((place) => place.id).sort(),
  );
  assert.equal((await get('/api/region?regionId=9&lang=en'))[0].name, 'Lombardy');
  assert.equal((await get('/api/region?regionId=9&lang=it'))[0].name, 'Lombardia');
  assert.equal((await get('/api/tag?lang=en'))[0].name, 'Culture');
  assert.equal((await get('/api/sub-tag?lang=en'))[0].name, 'Museums');
  assert.ok(
    (await get('/api/content?regionId=7&tagId=3&lang=en')).every((place) => place.city === 'Rome'),
  );
  for (const route of ['/api/content/latest-by-region', '/api/content/top-liked-by-region']) {
    assert.ok(
      (await get(`${route}?lang=en`))
        .filter((place) => place.id.startsWith('real-'))
        .every((place) => place.description.includes('Sample description')),
    );
  }
  const response = await fetch(`${baseUrl}/api/content/real-073?lang=en`);
  assert.equal(response.headers.get('content-language'), 'en');
  assert.equal((await fetch(`${baseUrl}/api/content?lang=fr`)).status, 400);
  assert.equal(
    database.prepare('SELECT COUNT(*) AS count FROM region_translations').get().count,
    40,
  );
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM tag_translations').get().count, 8);
  assert.equal(
    database.prepare('SELECT COUNT(*) AS count FROM sub_tag_translations').get().count,
    54,
  );
  assert.equal(
    database
      .prepare("SELECT COUNT(*) AS count FROM content_translations WHERE content_id LIKE 'real-%'")
      .get().count,
    480,
  );
});

test('preserves submitted language, accepts explicit bilingual content and shares votes across locales', async () => {
  const payload = {
    region_id: '7',
    tag_id: '1',
    sub_tag_id: '3',
    city: 'Rome',
    place: 'Colosseum',
    description: '<p>My own English description.</p>',
    image_url: '/images/test.jpg',
  };
  const submitted = await (await post('/api/content?lang=en', payload)).json();
  assert.equal(submitted.description, payload.description);
  assert.equal(
    (await get(`/api/content/${submitted.id}?lang=it`)).description,
    payload.description,
  );
  assert.equal(
    database
      .prepare('SELECT language FROM content_translations WHERE content_id = ?')
      .get(submitted.id).language,
    'en',
  );
  const bilingual = await (
    await post('/api/content?lang=en', {
      ...payload,
      translations: {
        it: { city: 'Roma', place: 'Colosseo', description: '<p>La mia visita.</p>' },
        en: { city: 'Rome', place: 'Colosseum', description: payload.description },
      },
    })
  ).json();
  assert.equal((await get(`/api/content/${bilingual.id}?lang=it`)).place, 'Colosseo');
  assert.equal((await get(`/api/content/${bilingual.id}?lang=en`)).place, 'Colosseum');
  const liked = await (await post(`/api/content/like?id=${bilingual.id}&lang=en`, {})).json();
  assert.equal(liked.place, 'Colosseum');
  assert.equal((await get(`/api/content/${bilingual.id}?lang=it`)).likes, 1);
  assert.equal(
    (await post('/api/content?lang=en', { ...payload, translations: { it: { place: '' } } }))
      .status,
    400,
  );
});

test('adds translations to existing databases once without overwriting authored descriptions or votes', () => {
  const migrating = new DatabaseSync(path.join(directory, 'bilingual.sqlite'));
  migrating.exec('PRAGMA foreign_keys = ON');
  migrating.exec(fs.readFileSync(path.join(__dirname, '../src/database/schema.sql'), 'utf8'));
  seedDatabase(migrating);
  migrating
    .prepare('UPDATE content SET description = ?, likes = 7 WHERE id = ?')
    .run('<p>Un contributo modificato.</p>', 'real-073');
  try {
    seedTranslations(migrating);
    assert.equal(
      migrating
        .prepare(
          "SELECT description FROM content_translations WHERE content_id = 'real-073' AND language = 'it'",
        )
        .get().description,
      '<p>Un contributo modificato.</p>',
    );
    assert.equal(
      migrating.prepare("SELECT likes FROM content WHERE id = 'real-073'").get().likes,
      7,
    );
    migrating
      .prepare(
        "UPDATE content_translations SET description = 'An edited translation' WHERE content_id = 'real-073' AND language = 'en'",
      )
      .run();
    seedTranslations(migrating);
    assert.equal(
      migrating
        .prepare(
          "SELECT description FROM content_translations WHERE content_id = 'real-073' AND language = 'en'",
        )
        .get().description,
      'An edited translation',
    );
    assert.deepEqual(migrating.prepare('PRAGMA foreign_key_check').all(), []);
  } finally {
    migrating.close();
  }
});
