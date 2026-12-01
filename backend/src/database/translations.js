const english = require('./en.json');
const catalog = require('./real-places.json');
const { descriptions, backupDatabase } = require('./seed');

function seedTranslations(database, { backupExisting = false } = {}) {
  const version = 'translations-it-en-v3';
  if (database.prepare('SELECT version FROM seed_versions WHERE version = ?').get(version)) return;
  if (backupExisting) backupDatabase(database, 'before-translations');

  database.exec('BEGIN IMMEDIATE');
  try {
    const regionStatement = database.prepare(`
      INSERT INTO region_translations (region_id, language, name, description) VALUES (?, ?, ?, ?)
    `);
    for (const region of database.prepare('SELECT * FROM regions').all()) {
      const translated = english.regions[region.id];
      regionStatement.run(region.id, 'it', region.name, region.description);
      regionStatement.run(
        region.id,
        'en',
        translated?.name ?? region.name,
        translated?.description ?? region.description,
      );
    }

    const tagStatement = database.prepare(
      'INSERT INTO tag_translations (tag_id, language, name) VALUES (?, ?, ?)',
    );
    for (const tag of database.prepare('SELECT * FROM tags').all()) {
      tagStatement.run(tag.id, 'it', tag.name);
      tagStatement.run(tag.id, 'en', english.tags[tag.id]?.name ?? tag.name);
    }
    const subTagStatement = database.prepare(
      'INSERT INTO sub_tag_translations (sub_tag_id, language, name) VALUES (?, ?, ?)',
    );
    for (const subTag of database.prepare('SELECT * FROM sub_tags').all()) {
      subTagStatement.run(subTag.id, 'it', subTag.name);
      subTagStatement.run(subTag.id, 'en', english.subTags[subTag.id]?.name ?? subTag.name);
    }

    const contentStatement = database.prepare(`
      INSERT INTO content_translations (content_id, language, city, place, description) VALUES (?, ?, ?, ?, ?)
    `);
    const catalogById = new Map(catalog.places.map((place) => [place.id, place]));
    for (const content of database.prepare('SELECT * FROM content').all()) {
      contentStatement.run(content.id, 'it', content.city, content.place, content.description);
      const translated = english.places[content.id];
      const original = catalogById.get(content.id);
      if (!translated || !original) continue;
      const expectedDescription =
        `<p>${descriptions[Number(content.tag_id) - 1]}</p>` +
        '<p><em>Descrizione di esempio per la demo: non inviata da un utente reale.</em></p>';
      const description =
        content.description === expectedDescription
          ? `<p>${english.descriptions[Number(content.tag_id) - 1]}</p><p><em>${english.descriptionNote}</em></p>`
          : content.description;
      // I contributi modificati dall'utente restano intatti: solo il catalogo noto viene tradotto.
      contentStatement.run(
        content.id,
        'en',
        content.city === original.city ? translated.city : content.city,
        content.place === original.place ? translated.place : content.place,
        description,
      );
    }
    database.prepare('INSERT INTO seed_versions (version) VALUES (?)').run(version);
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

module.exports = { seedTranslations };
