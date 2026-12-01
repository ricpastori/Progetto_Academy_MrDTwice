const path = require('node:path');
const fs = require('node:fs/promises');
const { randomUUID } = require('node:crypto');

const uploadsDirectory = path.resolve(__dirname, '../..', process.env.UPLOAD_DIR || 'uploads');
const imageExtensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const maxImageSize = 5_000_000;

async function saveImage(file, baseUrl) {
  const extension = imageExtensions[file.mimetype];
  if (!extension)
    throw Object.assign(new Error('Formato immagine non supportato.'), { status: 400 });
  await fs.mkdir(uploadsDirectory, { recursive: true });
  const filename = `${randomUUID()}.${extension}`;
  await fs.writeFile(path.join(uploadsDirectory, filename), file.buffer, { flag: 'wx' });
  return `${baseUrl}/uploads/${filename}`;
}

module.exports = { saveImage, uploadsDirectory, imageExtensions, maxImageSize };
