const fs = require('node:fs');
const path = require('node:path');

const overrides = [
  'src/app/app.component.ts',
  'src/app/public-navbar.component.ts',
  'src/app/auth.component.ts',
  'src/app/contact-page.component.ts',
  'src/app/app.routes.ts',
  'src/app/core/api.service.ts',
  'src/app/core/models.ts',
  'src/app/landing.component.ts',
  'src/app/platform-admin.component.ts',
  'src/app/public-page.component.ts',
  'src/app/workspace.component.ts',
  'src/styles.css',
  'src/theme.css',
];

for (const relativePath of overrides) {
  const sourcePath = path.join(__dirname, '.contact-theme-overrides', relativePath);
  const targetPath = path.join(__dirname, relativePath);

  if (!fs.existsSync(sourcePath)) {
    throw new Error('Missing preserved frontend override: ' + relativePath);
  }

  fs.copyFileSync(sourcePath, targetPath);
}

console.log('Re-applied ' + overrides.length + ' preserved TaskFlow frontend files after source restoration.');
