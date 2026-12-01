const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { seedDatabase } = require('./src/database/seed');
const { seedTranslations } = require('./src/database/translations');

require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

// I connettori PostgreSQL/Supabase sono conservati, commentati, in
// src/integrations/supabase-reference.js. In locale non vengono caricati.
const databasePath =
  process.env.SQLITE_PATH === ':memory:'
    ? ':memory:'
    : path.resolve(__dirname, process.env.SQLITE_PATH || 'data/mrdtwice.sqlite');

if (databasePath !== ':memory:') fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const database = new DatabaseSync(databasePath);
database.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');

function initDatabase() {
  database.exec(fs.readFileSync(path.join(__dirname, 'src/database/schema.sql'), 'utf8'));
  const existingCatalog = database
    .prepare('SELECT version FROM seed_versions WHERE version = ?')
    .get('real-places-240-v2');
  seedDatabase(database);
  seedTranslations(database, { backupExisting: !!existingCatalog });
  return database;
}

module.exports = { database, databasePath, initDatabase };
