const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');

const chunksDirectory = path.join(__dirname, '.original-source');
const chunkNames = Array.from({ length: 11 }, (_, index) =>
  'part-' + String(index).padStart(2, '0'),
);

const encodedArchive = chunkNames
  .map((name) => fs.readFileSync(path.join(chunksDirectory, name), 'utf8').trim())
  .join('');

if (encodedArchive.length !== 82560) {
  throw new Error(
    'Original frontend archive is incomplete (' + encodedArchive.length + '/82560 characters).',
  );
}

const compressedArchive = Buffer.from(encodedArchive, 'base64');
const archiveHash = crypto.createHash('sha1').update(compressedArchive).digest('hex');

if (archiveHash !== '9f1b8444161e7d6b5c078e20452b2bf0ad3b0f00') {
  throw new Error('Original frontend archive integrity check failed.');
}

const archive = zlib.inflateSync(compressedArchive);
const temporaryArchivePath = path.join(__dirname, '.original-source.tar');

try {
  fs.writeFileSync(temporaryArchivePath, archive);

  const entries = execFileSync('tar', ['-tf', temporaryArchivePath], {
    encoding: 'utf8',
  })
    .split(/\r?\n/)
    .filter(Boolean);

  for (const entry of entries) {
    const normalized = path.posix.normalize(entry.replace(/\\/g, '/'));
    if (normalized.startsWith('/') || normalized === '..' || normalized.startsWith('../')) {
      throw new Error('Unsafe path in original frontend archive: ' + entry);
    }
  }

  execFileSync('tar', ['-xf', temporaryArchivePath, '-C', __dirname], {
    stdio: 'inherit',
  });

  const mainPath = path.join(__dirname, 'src', 'main.ts');
  let mainSource = fs.readFileSync(mainPath, 'utf8');

  if (!mainSource.includes('friendlyErrorInterceptor')) {
    const importLine = "import {authInterceptor} from './app/core/auth.interceptor';";
    const friendlyImport =
      "import {friendlyErrorInterceptor} from './app/core/friendly-error.interceptor';";

    if (!mainSource.includes(importLine)) {
      throw new Error('The original Angular bootstrap file did not match the expected source.');
    }

    mainSource = mainSource.replace(importLine, importLine + '\n' + friendlyImport);

    const interceptorList = 'withInterceptors([authInterceptor])';
    if (!mainSource.includes(interceptorList)) {
      throw new Error('Could not attach the friendly error handler to the HTTP client.');
    }

    mainSource = mainSource.replace(
      interceptorList,
      'withInterceptors([authInterceptor,friendlyErrorInterceptor])',
    );

    fs.writeFileSync(mainPath, mainSource);
  }

  console.log('Restored ' + entries.length + ' original frontend files from the supplied ZIP.');
} finally {
  if (fs.existsSync(temporaryArchivePath)) {
    fs.unlinkSync(temporaryArchivePath);
  }
}
