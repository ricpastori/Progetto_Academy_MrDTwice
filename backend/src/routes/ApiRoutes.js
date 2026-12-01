const express = require(`express`);

// Router Express che raccoglie tutti gli endpoint API principali dell'app.
const router = express.Router();

const multer = require('multer');
const { imageExtensions, maxImageSize } = require('../services/local-storage');

// Configurazione dello storage in memoria RAM per Multer
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxImageSize },
  fileFilter: (_req, file, callback) => {
    if (imageExtensions[file.mimetype]) return callback(null, true);
    callback(Object.assign(new Error('Sono accettati file JPG, PNG e WEBP.'), { status: 400 }));
  },
});

// Service che contiene le query e le operazioni sul database.
const apiService = require('../services/ApiService');

// GET /api/region
// Restituisce l'elenco completo delle regioni.
router.get(`/api/region`, async (req, res) => {
  try {
    let region;

    const { regionId } = req.query;

    if (regionId) {
      region = await apiService.getRegionById(regionId, req.language);
    } else {
      region = await apiService.getRegions(req.language);
    }

    res.status(200).json(region);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/region/contents-count
// Restituisce per ogni regione il numero di contenuti collegati.
router.get('/api/region/contents-count', async (req, res) => {
  const { regionId } = req.query;

  const content = await apiService.getContentsCountByRegion(regionId);

  res.status(200).json(content);
});

// GET /api/tag
// Restituisce tutti i tag usati per classificare i contenuti.
router.get(`/api/tag`, async (req, res) => {
  try {
    const tags = await apiService.getTags(req.language);

    res.status(200).json(tags);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/content
// Restituisce i contenuti, eventualmente filtrati tramite query string:
// - regionId: filtra per regione
// - tagId: filtra per tag, se presente insieme a regionId
router.get('/api/content', async (req, res) => {
  try {
    let content;

    const { regionId, tagId } = req.query;

    if (regionId && tagId) {
      content = await apiService.getContentsByRegionAndTag(regionId, tagId, req.language);
    } else if (regionId) {
      content = await apiService.getContentsByRegion(regionId, req.language);
    } else {
      content = await apiService.getContents(req.language);
    }

    if (!content || content.length === 0) {
      return res.status(404).json({ error: 'Not found' });
    }

    res.status(200).json(content);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/content/top-liked-by-region
// Restituisce i dieci contenuti con più like.
router.get('/api/content/top-liked-by-region', async (req, res) => {
  const content = await apiService.getMostLikedContentByRegion(req.language);

  res.status(200).json(content);
});

router.get('/api/content/latest-by-region', async (req, res) => {
  const content = await apiService.getLatestContentByRegion(req.language);

  res.status(200).json(content);
});

// GET /api/content/:id
// Restituisce un singolo contenuto per la pagina dettaglio.
router.get('/api/content/:id', async (req, res) => {
  try {
    const content = await apiService.getContentById(req.params.id, req.language);

    if (!content) {
      return res.status(404).json({ error: 'Not found' });
    }

    res.status(200).json(content);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/sub-tag
// Restituisce tutti i sotto-tag disponibili.
router.get(`/api/sub-tag`, async (req, res) => {
  try {
    const subTags = await apiService.getSubTags(req.language);

    res.status(200).json(subTags);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/content
// Crea un nuovo contenuto usando i dati inviati nel body della richiesta.
router.post(`/api/content`, async (req, res) => {
  try {
    const content = await apiService.createContent(req.body, req.language);

    res.status(201).json(content);
  } catch (error) {
    res.status(error.status || 500).json({
      error: error.message,
    });
  }
});

// POST /api/content/like
// Incrementa i like del contenuto indicato tramite query string id.
router.post('/api/content/like', async (req, res) => {
  try {
    const { id } = req.query;

    const content = await apiService.addLike(id, req.language);

    if (!content) return res.status(404).json({ error: 'Not found' });

    res.status(200).json(content);
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
});

// POST /api/content/dislike
// Incrementa i dislike del contenuto indicato tramite query string id.
router.post('/api/content/dislike', async (req, res) => {
  try {
    const { id } = req.query;

    const content = await apiService.addDislike(id, req.language);

    if (!content) return res.status(404).json({ error: 'Not found' });

    res.status(200).json(content);
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
});

// ROUTE POST UPLOAD IMAGE
router.post('/api/upload', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Nessun file ricevuto.' });
    }

    // Upload locale. Il precedente connettore Supabase è conservato commentato.
    const publicUrl = await apiService.uploadImage(
      req.file,
      `${req.protocol}://${req.get('host')}`,
    );

    if (!publicUrl) {
      return res.status(500).json({ error: 'Caricamento fallito.' });
    }

    // Restituisce l'URL finale al frontend
    res.status(200).json({ publicUrl: publicUrl });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Esporta il router per montarlo nell'app Express principale.
module.exports = router;
