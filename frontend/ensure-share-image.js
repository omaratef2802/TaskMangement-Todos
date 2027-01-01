const fs = require('node:fs');
const path = require('node:path');

const sourceImage = path.join(__dirname, 'src', 'og-image.jpg');
const browserOutput = path.join(__dirname, 'dist', 'todos', 'browser');
const deployedImage = path.join(browserOutput, 'og-image.jpg');

if (!fs.existsSync(sourceImage)) {
  throw new Error('Share image is missing from frontend/src/og-image.jpg');
}

if (!fs.existsSync(browserOutput)) {
  throw new Error(
    'Angular browser output was not found at ' + browserOutput +
    '. Check angular.json outputPath and frontend/vercel.json outputDirectory.',
  );
}

const sourceBuffer = fs.readFileSync(sourceImage);
if (sourceBuffer.length < 1000 || sourceBuffer[0] !== 0xff || sourceBuffer[1] !== 0xd8) {
  throw new Error('frontend/src/og-image.jpg is not a valid non-empty JPEG file.');
}

fs.copyFileSync(sourceImage, deployedImage);

const deployedBuffer = fs.readFileSync(deployedImage);
if (!deployedBuffer.equals(sourceBuffer)) {
  throw new Error('The deployed share image does not match the source JPEG.');
}

console.log(
  'Verified share image in Vercel output: ' +
  path.relative(__dirname, deployedImage) +
  ' (' + deployedBuffer.length + ' bytes).',
);


// Explicitly copy and verify the browser-tab favicon after Angular builds.
// This makes the deployed HTML and the actual public asset agree, even when
// the restored source archive or the Angular asset pipeline changes.
const sourceFavicon = path.join(__dirname, 'src', 'favicon.svg');
const deployedFavicon = path.join(browserOutput, 'favicon.svg');
const deployedIndex = path.join(browserOutput, 'index.html');

if (!fs.existsSync(sourceFavicon)) {
  throw new Error('TaskFlow favicon is missing from frontend/src/favicon.svg');
}

if (!fs.existsSync(deployedIndex)) {
  throw new Error('Angular browser index.html was not found at ' + deployedIndex);
}

fs.copyFileSync(sourceFavicon, deployedFavicon);
const sourceFaviconBuffer = fs.readFileSync(sourceFavicon);
const deployedFaviconBuffer = fs.readFileSync(deployedFavicon);
if (!deployedFaviconBuffer.equals(sourceFaviconBuffer) || deployedFaviconBuffer.length < 100) {
  throw new Error('The deployed TaskFlow favicon does not match the source SVG.');
}

let deployedHtml = fs.readFileSync(deployedIndex, 'utf8');
deployedHtml = deployedHtml.replace(
  /<link\\b(?=[^>]*\\brel=["'](?:shortcut\\s+)?icon["'])[^>]*>\\s*/gi,
  '',
);
deployedHtml = deployedHtml.replace(
  '</head>',
  '  <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=4">\\n</head>',
);
fs.writeFileSync(deployedIndex, deployedHtml);

if (!deployedHtml.includes('href="/favicon.svg?v=4"')) {
  throw new Error('TaskFlow favicon link was not written into the deployed index.html.');
}

console.log(
  'Verified TaskFlow favicon in Vercel output: ' +
  path.relative(__dirname, deployedFavicon) +
  ' (' + deployedFaviconBuffer.length + ' bytes), linked from browser index.html.',
);
