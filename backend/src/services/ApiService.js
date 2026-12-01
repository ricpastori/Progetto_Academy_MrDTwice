const { randomUUID } = require('node:crypto');
const { database } = require('../../db');
const { saveImage } = require('./local-storage');

// Le colonne originali restano canoniche; ogni risposta seleziona una sola lingua.
const contentSelect = `
  SELECT c.id, c.region_id, c.tag_id, c.sub_tag_id, c.image_url,
    c.likes, c.dislikes, c.created_at, c.city AS city_key,
    COALESCE(t.city, c.city) AS city,
    COALESCE(t.place, c.place) AS place,
    COALESCE(t.description, c.description) AS description
  FROM content c LEFT JOIN content_translations t ON t.content_id = c.id AND t.language = ?
`;
const regionSelect = `
  SELECT r.id, r.image, r.name AS canonical_name,
    COALESCE(t.name, r.name) AS name, COALESCE(t.description, r.description) AS description
  FROM regions r LEFT JOIN region_translations t ON t.region_id = r.id AND t.language = ?
`;

function getRegions(language = 'it') {
  return database.prepare(`${regionSelect} ORDER BY name COLLATE NOCASE`).all(language);
}
function getRegionById(id, language = 'it') {
  return database.prepare(`${regionSelect} WHERE r.id = ?`).all(language, String(id));
}
function getTags(language = 'it') {
  return database
    .prepare(
      `
    SELECT b.id, COALESCE(t.name, b.name) AS name FROM tags b
    LEFT JOIN tag_translations t ON t.tag_id = b.id AND t.language = ? ORDER BY CAST(b.id AS INTEGER)
  `,
    )
    .all(language);
}
function getSubTags(language = 'it') {
  return database
    .prepare(
      `
    SELECT b.id, b.tag_id, COALESCE(t.name, b.name) AS name FROM sub_tags b
    LEFT JOIN sub_tag_translations t ON t.sub_tag_id = b.id AND t.language = ? ORDER BY CAST(b.id AS INTEGER)
  `,
    )
    .all(language);
}
function getContents(language = 'it') {
  return database.prepare(`${contentSelect} ORDER BY c.created_at DESC, c.id`).all(language);
}
function getContentById(id, language = 'it') {
  return database.prepare(`${contentSelect} WHERE c.id = ?`).get(language, String(id));
}
function getContentsCountByRegion() {
  return database
    .prepare(
      `
    SELECT regions.id, COUNT(content.id) AS count
    FROM regions LEFT JOIN content ON content.region_id = regions.id
    GROUP BY regions.id ORDER BY regions.name COLLATE NOCASE
  `,
    )
    .all();
}
function getContentsByRegion(regionId, language = 'it') {
  return database
    .prepare(`${contentSelect} WHERE c.region_id = ? ORDER BY c.created_at DESC, c.id`)
    .all(language, String(regionId));
}
function getContentsByRegionAndTag(regionId, tagId, language = 'it') {
  return database
    .prepare(
      `${contentSelect} WHERE c.region_id = ? AND c.tag_id = ? ORDER BY c.created_at DESC, c.id`,
    )
    .all(language, String(regionId), String(tagId));
}
function getLatestContentByRegion(language = 'it') {
  return database
    .prepare(`${contentSelect} ORDER BY c.created_at DESC, c.id LIMIT 10`)
    .all(language);
}
function getMostLikedContentByRegion(language = 'it') {
  return database
    .prepare(`${contentSelect} ORDER BY c.likes DESC, c.created_at DESC, c.id LIMIT 10`)
    .all(language);
}
function invalid(message) {
  return Object.assign(new Error(message), { status: 400 });
}
function validateText(text) {
  for (const field of ['city', 'place', 'description']) {
    if (typeof text?.[field] !== 'string' || !text[field].trim())
      throw invalid(`Campo obbligatorio non valido: ${field}`);
  }
  if (text.place.trim().length > 120) throw invalid('Il titolo non può superare 120 caratteri.');
  const descriptionText = text.description
    .replace(/<[^>]*>/g, '')
    .replace(/&[^;]+;/g, ' ')
    .trim();
  if (!descriptionText || descriptionText.length > 4000)
    throw invalid('La descrizione deve contenere da 1 a 4000 caratteri.');
}
function createContent(data, language = 'it') {
  validateText(data);
  for (const field of ['region_id', 'tag_id', 'sub_tag_id', 'image_url']) {
    if (typeof data[field] !== 'string' || !data[field].trim())
      throw invalid(`Campo obbligatorio non valido: ${field}`);
  }
  if (!database.prepare('SELECT id FROM regions WHERE id = ?').get(data.region_id))
    throw invalid('Regione non valida.');
  if (
    !database
      .prepare('SELECT id FROM sub_tags WHERE id = ? AND tag_id = ?')
      .get(data.sub_tag_id, data.tag_id)
  ) {
    throw invalid('Sottocategoria non valida per la categoria selezionata.');
  }
  const translations = {
    [language]: { city: data.city, place: data.place, description: data.description },
  };
  if (data.translations !== undefined) {
    if (
      !data.translations ||
      typeof data.translations !== 'object' ||
      Array.isArray(data.translations)
    )
      throw invalid('Traduzioni non valide.');
    for (const [locale, text] of Object.entries(data.translations)) {
      if (locale !== 'it' && locale !== 'en') throw invalid('Lingua non supportata.');
      validateText(text);
      translations[locale] = text;
    }
  }
  const original = translations.it ?? translations[language];
  const id = randomUUID();
  database.exec('BEGIN IMMEDIATE');
  try {
    database
      .prepare(
        `
      INSERT INTO content (id, region_id, tag_id, sub_tag_id, city, place, description, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
      )
      .run(
        id,
        data.region_id,
        data.tag_id,
        data.sub_tag_id,
        original.city.trim(),
        original.place.trim(),
        original.description.trim(),
        data.image_url.trim(),
      );
    const statement = database.prepare(`
      INSERT INTO content_translations (content_id, language, city, place, description) VALUES (?, ?, ?, ?, ?)
    `);
    for (const [locale, text] of Object.entries(translations)) {
      statement.run(id, locale, text.city.trim(), text.place.trim(), text.description.trim());
    }
    database.exec('COMMIT');
    return getContentById(id, language);
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}
function addLike(id, language = 'it') {
  const result = database
    .prepare('UPDATE content SET likes = likes + 1 WHERE id = ?')
    .run(String(id));
  return result.changes ? getContentById(id, language) : undefined;
}
function addDislike(id, language = 'it') {
  const result = database
    .prepare('UPDATE content SET dislikes = dislikes + 1 WHERE id = ?')
    .run(String(id));
  return result.changes ? getContentById(id, language) : undefined;
}
module.exports = {
  getRegions,
  getRegionById,
  getTags,
  getSubTags,
  getContents,
  getContentById,
  getContentsCountByRegion,
  getContentsByRegion,
  getContentsByRegionAndTag,
  getLatestContentByRegion,
  getMostLikedContentByRegion,
  createContent,
  addLike,
  addDislike,
  uploadImage: saveImage,
};
