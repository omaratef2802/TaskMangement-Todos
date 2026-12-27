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

  // Re-apply notification count synchronization after restoring the original source archive.
  const patchSource = (relativePath, marker, find, replacement) => {
    const targetPath = path.join(__dirname, relativePath);
    let source = fs.readFileSync(targetPath, 'utf8');
    if (source.includes(marker)) return;
    if (!source.includes(find)) {
      throw new Error('Could not apply notification sync patch to ' + relativePath);
    }
    source = source.replace(find, replacement);
    fs.writeFileSync(targetPath, source);
  };

  patchSource(
    path.join('src', 'app', 'core', 'api.service.ts'),
    'notificationsChanged$',
    ' private readonly categoriesChanged=new Subject<void>();',
    ' private readonly categoriesChanged=new Subject<void>();\\n private readonly notificationsChanged=new Subject<void>();\\n readonly notificationsChanged$=this.notificationsChanged.asObservable();\\n notifyNotificationsChanged():void{this.notificationsChanged.next();}',
  );

  patchSource(
    path.join('src', 'app', 'workspace.component.ts'),
    'this.notificationsChangedSubscription=this.api.notificationsChanged$',
    'this.api.profile().subscribe({next:r=>this.profile.set(r.data),error:()=>this.logout()});this.refreshUnread();this.refreshCategories();',
    'this.api.profile().subscribe({next:r=>this.profile.set(r.data),error:()=>this.logout()});this.refreshUnread();this.notificationsChangedSubscription=this.api.notificationsChanged$.subscribe(()=>this.refreshUnread());this.refreshCategories();',
  );

  patchSource(
    path.join('src', 'app', 'workspace.component.ts'),
    'notificationsChangedSubscription?:Subscription;',
    'private categoriesSubscription?:Subscription;',
    'private categoriesSubscription?:Subscription;private notificationsChangedSubscription?:Subscription;',
  );

  patchSource(
    path.join('src', 'app', 'workspace.component.ts'),
    'this.notificationsChangedSubscription?.unsubscribe()',
    'this.categoriesSubscription?.unsubscribe();this.todoChangesSubscription?.unsubscribe();',
    'this.categoriesSubscription?.unsubscribe();this.notificationsChangedSubscription?.unsubscribe();this.todoChangesSubscription?.unsubscribe();',
  );

  const notificationsPath = path.join(__dirname, 'src', 'app', 'personal-pages.component.ts');
  let notificationsSource = fs.readFileSync(notificationsPath, 'utf8');
  const notificationActions = [
    ["this.api.markNotificationRead(n._id).subscribe({next:()=>this.load()});",
     "this.api.markNotificationRead(n._id).subscribe({next:()=>{this.load();this.api.notifyNotificationsChanged();}});"],
    ["this.api.markAllNotificationsRead().subscribe({next:()=>this.load()});",
     "this.api.markAllNotificationsRead().subscribe({next:()=>{this.load();this.api.notifyNotificationsChanged();}});"],
    ["this.api.deleteNotification(n._id).subscribe({next:()=>this.load()});",
     "this.api.deleteNotification(n._id).subscribe({next:()=>{this.load();this.api.notifyNotificationsChanged();}});"],
    ["this.api.clearNotifications().subscribe({next:()=>this.load()});",
     "this.api.clearNotifications().subscribe({next:()=>{this.load();this.api.notifyNotificationsChanged();}});"],
  ];
  for (const [before, after] of notificationActions) {
    if (!notificationsSource.includes(after)) {
      if (!notificationsSource.includes(before)) {
        throw new Error('Could not apply notification action sync patch.');
      }
      notificationsSource = notificationsSource.replace(before, after);
    }
  }
  fs.writeFileSync(notificationsPath, notificationsSource);

  console.log('Restored ' + entries.length + ' original frontend files from the supplied ZIP.');
} finally {
  if (fs.existsSync(temporaryArchivePath)) {
    fs.unlinkSync(temporaryArchivePath);
  }
}
