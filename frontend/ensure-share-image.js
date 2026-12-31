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
