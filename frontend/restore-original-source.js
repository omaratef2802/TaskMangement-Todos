const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');

const chunksDirectory = path.join(__dirname, '.restore-chunks');
const chunkNames = Array.from(
  { length: 8 },
  (_, index) => `part-${String(index).padStart(2, '0')}`,
);

const encodedArchive = chunkNames
  .map((name) => fs.readFileSync(path.join(chunksDirectory, name), 'utf8').trim())
  .join('');

if (encodedArchive.length !== 36876) {
  throw new Error(`Original frontend archive is incomplete (${encodedArchive.length}/36876 characters).`);
}

const compressedArchive = Buffer.from(encodedArchive, 'base64');
const archiveHash = crypto.createHash('sha1').update(compressedArchive).digest('hex');

if (archiveHash !== '3581e36fbee4a3f6c34c78249b569cb6d8547814') {
  throw new Error('Original frontend archive integrity check failed.');
}

const archive = zlib.brotliDecompressSync(compressedArchive);
const temporaryArchivePath = path.join(__dirname, '.original-source-fixes.tar');

try {
  fs.writeFileSync(temporaryArchivePath, archive);

  const entries = execFileSync('tar', ['-tf', temporaryArchivePath], {
    encoding: 'utf8',
  }).split(/\\r?\\n/).filter(Boolean);

  for (const entry of entries) {
    const normalized = path.posix.normalize(entry.replace(/\\\\/g, '/'));
    if (normalized.startsWith('/') || normalized === '..' || normalized.startsWith('../')) {
      throw new Error(`Unsafe path in original frontend archive: ${entry}`);
    }
  }

  execFileSync('tar', ['-xf', temporaryArchivePath, '-C', __dirname], {
    stdio: 'inherit',
  });

  console.log(`Restored ${entries.length} original frontend files from the supplied ZIP.`);
} finally {
  if (fs.existsSync(temporaryArchivePath)) {
    fs.unlinkSync(temporaryArchivePath);
  }
}
