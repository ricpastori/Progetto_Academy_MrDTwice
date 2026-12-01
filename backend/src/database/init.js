const { database, databasePath, initDatabase } = require('../../db');

try {
  initDatabase();
  const { count } = database.prepare('SELECT COUNT(*) AS count FROM content').get();
  console.log(`Database SQLite pronto: ${databasePath} (${count} luoghi)`);
} finally {
  database.close();
}
