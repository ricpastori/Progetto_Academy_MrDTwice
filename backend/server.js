const db = require('./db');
const { createApp } = require('./src/app');
const port = Number(process.env.PORT || 8080);

async function startServer() {
  try {
    await db.initDatabase();

    console.log(`Database SQLite pronto: ${db.databasePath}`);
    const app = createApp();
    const server = app.listen(port, () => {
      console.log(`Server avviato su http://localhost:${server.address().port}`);
    });
    server.on('error', (error) => {
      console.error('Errore avvio server:', error.message);
      db.database.close();
      process.exitCode = 1;
    });
    const shutdown = () =>
      server.close(() => {
        db.database.close();
        process.exit(0);
      });
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  } catch (error) {
    console.error('Errore inizializzazione SQLite:', error.message);
    process.exit(1);
  }
}

startServer();
