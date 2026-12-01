const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/ApiRoutes');
const { uploadsDirectory } = require('./services/local-storage');

function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api', (req, res, next) => {
    const aliases = { it: 'it', ita: 'it', en: 'en', eng: 'en' };
    const language = req.query.lang === undefined ? 'it' : aliases[req.query.lang];
    if (language !== 'it' && language !== 'en') {
      return res.status(400).json({ error: 'Supported languages: it, ita, en, eng.' });
    }
    req.language = language;
    res.setHeader('Content-Language', language);
    next();
  });
  app.use('/uploads', express.static(uploadsDirectory, { dotfiles: 'deny', index: false }));
  app.use(apiRoutes);
  app.use((error, _req, res, _next) => {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : error.status || 500;
    const message =
      error.code === 'LIMIT_FILE_SIZE' ? 'La dimensione massima consentita è 5 MB.' : error.message;
    res.status(status).json({ error: message });
  });
  return app;
}

module.exports = { createApp };
