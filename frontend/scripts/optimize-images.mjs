#!/usr/bin/env node

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(dirname, '..');
const imageRoot = path.join(projectRoot, 'public', 'images');
// Le immagini originali committate vivono qui; la cartella "generated" è derivata e ignorata da Git.
const originRoot = path.join(imageRoot, 'origin');
const outputRoot = path.join(imageRoot, 'generated');

// Lo script lavora solo su raster: SVG e favicon restano così come sono.
const sourceExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp']);
// Tieni questa lista allineata a ResponsiveImage: il componente costruisce il srcset da qui.
const widths = [320, 480, 768, 1024, 1440, 1920];
// Valori semplici e fissi: se servono preset diversi, meglio aggiungerli qui in modo esplicito.
const quality = 82;
const speed = 6;
const force = process.argv.includes('--force');

async function main() {
  // Partiamo solo da "origin": così non rielaboriamo "generated" e non creiamo cartelle duplicate.
  const sources = await collectSourceImages(originRoot);

  if (force) {
    // Utile quando cambiano qualità, larghezze o algoritmo: riparte da zero.
    await fs.rm(outputRoot, { recursive: true, force: true });
  }

  await fs.mkdir(outputRoot, { recursive: true });

  let converter;
  let generatedCount = 0;
  let skippedCount = 0;

  for (const sourcePath of sources) {
    // Il percorso relativo mantiene la stessa struttura di "origin" dentro "generated".
    // Es: "origin/about/hero.jpg" diventa "generated/about/hero-1024w.webp".
    const sourceRelative = toPosix(path.relative(originRoot, sourcePath));
    const sourceStats = await fs.stat(sourcePath);
    const pendingWidths = [];

    // Controlla le date prima di caricare il convertitore e decodificare gli originali.
    // Un normale npm start non deve rielaborare immagini già aggiornate.
    for (const width of widths) {
      const outputPath = path.join(imageRoot, getOutputRelativePath(sourceRelative, width));
      if (force || (await shouldRegenerate(sourceStats, outputPath))) {
        pendingWidths.push(width);
      } else {
        skippedCount += 1;
      }
    }

    if (!pendingWidths.length) continue;

    if (!converter) {
      const { ImageConverter } = await import('wasm-image-optimization');
      converter = await ImageConverter.create();
    }

    const image = await fs.readFile(sourcePath);
    // Passaggio solo metadati: ci serve il rapporto originale prima di scrivere ogni variante.
    const probe = await converter.optimizeImage({ image, format: 'none' });
    const originalWidth = probe.originalWidth || probe.width;
    const originalHeight = probe.originalHeight || probe.height;

    if (!originalWidth || !originalHeight) {
      console.warn(`Skipping ${sourceRelative}: missing image dimensions.`);
      skippedCount += 1;
      continue;
    }

    for (const width of pendingWidths) {
      // Creiamo sempre le stesse larghezze: il componente può costruire il srcset senza manifest.
      const outputRelative = getOutputRelativePath(sourceRelative, width);
      const outputPath = path.join(imageRoot, outputRelative);

      const height = Math.round((originalHeight / originalWidth) * width);
      // L'altezza deriva dal rapporto originale, quindi "fill" non distorce l'immagine.
      const result = await converter.optimizeImage({
        image,
        width,
        height,
        fit: 'fill',
        format: 'webp',
        quality,
        speed,
        animation: probe.originalAnimation,
      });

      // La creazione ricorsiva permette di aggiungere sottocartelle in "origin" senza aggiornare lo script.
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      await fs.writeFile(outputPath, result.data);

      generatedCount += 1;
    }
  }

  console.log(`Generated ${generatedCount} WebP files. Skipped ${skippedCount} up-to-date files.`);
}

function getOutputRelativePath(sourceRelative, width) {
  const directory = path.posix.dirname(sourceRelative);
  const filename = path.posix.basename(sourceRelative, path.posix.extname(sourceRelative));
  // Esempio: "regions/toscana.jpg" diventa "generated/regions/toscana-768w.webp".
  const outputFilename = `${filename}-${width}w.webp`;

  return directory === '.'
    ? path.posix.join('generated', outputFilename)
    : path.posix.join('generated', directory, outputFilename);
}

async function shouldRegenerate(sourceStats, outputPath) {
  try {
    const outputStats = await fs.stat(outputPath);

    // Se la sorgente è più nuova del file generato, rigeneriamo solo quella variante.
    return outputStats.mtimeMs < sourceStats.mtimeMs;
  } catch (error) {
    // File generato mancante: prima generazione o variante eliminata manualmente.
    if (error?.code === 'ENOENT') {
      return true;
    }

    throw error;
  }
}

async function collectSourceImages(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const absolutePath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      // Ricorsivo per supportare liberamente sottocartelle come "about", "regions", ecc.
      files.push(...(await collectSourceImages(absolutePath)));

      continue;
    }

    if (entry.isFile() && sourceExtensions.has(path.extname(entry.name).toLowerCase())) {
      files.push(absolutePath);
    }
  }

  return files.sort((first, second) => first.localeCompare(second));
}

function toPosix(filePath) {
  return filePath.split(path.sep).join(path.posix.sep);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
