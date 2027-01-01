const fs = require('node:fs');
const path = require('node:path');

const overrides = [
  'src/app/app.component.ts',
  'src/app/public-navbar.component.ts',
  'src/app/contact-page.component.ts',
  'src/app/app.routes.ts',
  'src/app/core/api.service.ts',
  'src/app/core/socket.service.ts',
  'src/app/core/models.ts',
  'src/app/landing.component.ts',
  'src/app/platform-admin.component.ts',
  'src/app/platform-user-detail.component.ts',
  'src/app/platform-organization-detail.component.ts',
  'src/app/account-pages.component.ts',
  'src/app/review-queue.component.ts',
  'src/app/chat.component.ts',
  'src/app/taskflow-features.service.ts',
  'src/app/public-page.component.ts',
  'src/app/auth.component.ts',
  'src/app/tasks.component.ts',
  'src/app/organization-detail.component.ts',
  'src/app/workspace.component.ts',
  'src/app/personal-pages.component.ts',
  'src/app/calendar-advanced.component.ts',
  'src/app/task-detail.component.ts',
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


// Keep preview deployments connected to their matching preview backend.
if (process.env.VERCEL_ENV === 'preview') {
  const environmentPath = path.join(__dirname, 'src', 'environments', 'environment.ts');
  let environmentSource = fs.readFileSync(environmentPath, 'utf8');
  const productionApiUrl = 'https://taskflow-backend-e-learmomg.vercel.app';
  const previewApiUrl = 'https://taskflow-backend-3a78avx13-e-learmomg.vercel.app';

  if (environmentSource.includes(productionApiUrl)) {
    environmentSource = environmentSource.split(productionApiUrl).join(previewApiUrl);
    fs.writeFileSync(environmentPath, environmentSource);
  } else if (!environmentSource.includes(previewApiUrl)) {
    throw new Error('Could not point the TaskFlow preview frontend to its matching preview API.');
  }
}

// Align public-page visuals with the Production theme after restoring the source archive.
const publicNavbarPath = path.join(__dirname, 'src', 'app', 'public-navbar.component.ts');
let publicNavbarSource = fs.readFileSync(publicNavbarPath, 'utf8');
const guestAndMemberActions = "    @else if(sessionState==='authenticated'){<span class=\"welcome-back\">Welcome back, {{firstName}}</span><a class=\"btn-primary\" routerLink=\"/app\">Open workspace <i class=\"bi bi-arrow-up-right\"></i></a>}";
const dashboardAction = "    @else if(sessionState==='authenticated'){<a class=\"btn-primary\" routerLink=\"/app\">Dashboard <i class=\"bi bi-arrow-up-right\"></i></a>}";
if (!publicNavbarSource.includes('class="nav-profile"') && !publicNavbarSource.includes('Dashboard <i class=\"bi bi-arrow-up-right\"></i>')) {
  if (!publicNavbarSource.includes(guestAndMemberActions)) {
    throw new Error('Could not update authenticated public navigation.');
  }
  publicNavbarSource = publicNavbarSource.replace(guestAndMemberActions, dashboardAction);
  fs.writeFileSync(publicNavbarPath, publicNavbarSource);
}

const publicThemeMarker = '/* TaskFlow Production public-page alignment */';
const publicStylesPath = path.join(__dirname, 'src', 'styles.css');
let publicStyles = fs.readFileSync(publicStylesPath, 'utf8');
if (!publicStyles.includes(publicThemeMarker)) {
  const publicThemeCss = [
    publicThemeMarker,
    '.tf-pointer-aura{position:fixed;left:0;top:0;width:clamp(300px,34vw,520px);aspect-ratio:1;border-radius:50%;pointer-events:none;z-index:9999;opacity:0;transform:translate3d(-1200px,-1200px,0) translate(-50%,-50%);background:radial-gradient(circle,rgba(45,226,192,.19) 0%,rgba(45,226,192,.105) 26%,rgba(91,140,255,.055) 47%,transparent 72%);filter:blur(14px);mix-blend-mode:screen;will-change:transform;transition:opacity .16s ease}',
    '.tf-pointer-aura.is-visible{opacity:.9}',
    '@media(pointer:coarse){.tf-pointer-aura{display:none}}',
    '@media(prefers-reduced-motion:reduce){.tf-pointer-aura{display:none}}',
    'app-root main.landing,app-root main.public-page,app-root main.contact-page{width:100%;max-width:1440px;margin-inline:auto}',
    'app-root main.landing{position:relative;isolation:isolate;min-height:100vh;padding:0 5.2%;overflow:clip;background:var(--page);color:var(--ink)}',
    'app-root main.public-page{overflow:clip}',
    'app-root main.contact-page{position:relative;isolation:isolate;min-height:100vh;padding:0 5.2%;overflow:clip;background:var(--page);color:var(--ink)}',
    'app-root main.landing::before,app-root main.contact-page::before{content:\"\";position:absolute;inset:-14%;z-index:0;pointer-events:none;filter:blur(38px);opacity:.82;background:radial-gradient(42vw 42vw at 8% 9%,color-mix(in srgb,var(--a1) 24%,transparent),transparent 65%),radial-gradient(40vw 40vw at 82% 18%,color-mix(in srgb,var(--a2) 24%,transparent),transparent 66%),radial-gradient(38vw 38vw at 67% 90%,color-mix(in srgb,var(--a4) 17%,transparent),transparent 68%);animation:tf-public-ambient 22s ease-in-out infinite alternate}',
    '@keyframes tf-public-ambient{0%{transform:translate3d(-2%,-1%,0) scale(1)}50%{transform:translate3d(2%,2%,0) scale(1.07)}100%{transform:translate3d(-1%,3%,0) scale(1.02)}}',
    'app-root main.landing>section,app-root main.landing>footer,app-root main.contact-page>section,app-root main.contact-page>footer{position:relative;z-index:1}',
    'app-root main.landing>app-public-navbar,app-root main.public-page>app-public-navbar,app-root main.contact-page>app-public-navbar{position:sticky;top:0;z-index:100}',
    'app-root main.landing .hero,app-root main.contact-page .contact-layout{min-height:620px;padding:62px 0 76px;display:grid;grid-template-columns:.9fr 1.1fr;align-items:center;gap:35px}',
    'app-root main.landing .hero h1,app-root main.contact-page .contact-copy h1{color:var(--ink)}',
    'app-root main.landing .hero h1 span,app-root main.landing .section-intro h2 span,app-root main.contact-page .contact-copy h1 span{background:var(--grad);background-clip:text;-webkit-background-clip:text;color:transparent}',
    'app-root main.landing .eyebrow,app-root main.contact-page .contact-copy .eyebrow{color:var(--a1)}',
    'app-root main.landing .hero-copy>p,app-root main.landing .hero-proof,app-root main.landing .section-intro p,app-root main.landing .feature-grid p,app-root main.contact-page .contact-copy>p{color:var(--muted)}',
    'app-root main.landing .hero-proof i{color:var(--ok)}',
    'app-root main.landing .secondary-link{color:var(--ink)}app-root main.landing .secondary-link i{color:var(--a1)}',
    'app-root main.landing .btn-primary{background:var(--grad-btn);border:0;color:#fff}',
    'app-root main.landing .btn-primary:hover{background:var(--grad);color:#fff;filter:brightness(1.04)}',
    'app-root main.landing .trust-strip{border-color:var(--line)}app-root main.landing .trust-strip>span{color:var(--muted)}app-root main.landing .trust-strip b{color:var(--ink)}app-root main.landing .trust-strip i{color:var(--a1)}',
    'app-root main.landing .feature-grid article{background:var(--surface);border-color:var(--line);color:var(--ink);box-shadow:0 14px 35px color-mix(in srgb,var(--ink) 5%,transparent)}',
    'app-root main.landing .feature-grid h3{color:var(--ink)}app-root main.landing .feature-icon.violet{background:color-mix(in srgb,var(--a3) 14%,var(--surface));color:var(--a3)}app-root main.landing .feature-icon.blue{background:color-mix(in srgb,var(--a2) 14%,var(--surface));color:var(--a2)}app-root main.landing .feature-icon.green{background:color-mix(in srgb,var(--a1) 14%,var(--surface));color:var(--a1)}app-root main.landing .feature-icon.orange{background:color-mix(in srgb,var(--a4) 12%,var(--surface));color:var(--a4)}',
    'app-root main.landing .floating-workload,app-root main.landing .floating-live{background:var(--surface);color:var(--ink);border:1px solid var(--line)}app-root main.landing .floating-workload small{color:var(--muted)}',
    'app-root main.landing .closing-cta{border-color:color-mix(in srgb,var(--a1) 28%,var(--line));background:linear-gradient(115deg,var(--surface),var(--surface-alt));color:var(--ink)}app-root main.landing .closing-cta h2{color:var(--ink)}app-root main.landing .closing-cta p{color:var(--muted)}',
    'app-root main.landing .public-footer{border-color:var(--line)}app-root main.landing .public-footer>span,app-root main.landing .public-footer small,app-root main.landing .public-footer a{color:var(--muted)}app-root main.landing .public-footer a:hover{color:var(--a1)}',
    'app-root main.public-page .brand-mark{background:linear-gradient(135deg,var(--a1),var(--a2));color:#fff;box-shadow:0 7px 18px color-mix(in srgb,var(--a1) 20%,transparent)}',
    'app-root main.contact-page .contact-copy h1{font-size:clamp(43px,5.5vw,72px);line-height:1.05;letter-spacing:-3.8px;margin:22px 0 18px}',
    'app-root main.contact-page .contact-copy>p{max-width:480px;font-size:15px;line-height:1.9;margin:0 0 26px}',
    'app-root main.contact-page .contact-note>i{background:color-mix(in srgb,var(--a1) 13%,var(--surface));color:var(--a1)}',
    'app-root main.contact-page .contact-form{background:linear-gradient(var(--surface),var(--surface)) padding-box,linear-gradient(135deg,var(--a1),var(--a2) 48%,var(--a3) 75%,var(--a4)) border-box;border:1px solid transparent}',
    'app-root main.contact-page .contact-form input,app-root main.contact-page .contact-form textarea{background:var(--field);color:var(--ink);border-color:var(--line)}',
    'app-root main.contact-page .contact-form .send-button{background:var(--grad-btn);color:#fff;border:0}',
    'app-root main.contact-page .contact-footer{border-color:var(--line)}app-root main.contact-page .contact-footer>a{color:var(--ink)}app-root main.contact-page .contact-footer>div a,app-root main.contact-page .contact-footer small{color:var(--muted)}app-root main.contact-page .contact-footer>div a:hover{color:var(--a1)}',
    '@media(max-width:1000px){app-root main.landing .hero,app-root main.contact-page .contact-layout{min-height:auto;grid-template-columns:1fr;gap:20px;padding:55px 0 70px}app-root main.landing .hero-copy{text-align:center}app-root main.landing .hero-copy>p{margin-inline:auto}app-root main.landing .hero-actions,app-root main.landing .hero-proof{justify-content:center}app-root main.contact-page .contact-copy{text-align:center}app-root main.contact-page .contact-copy>p{margin:0 auto 25px}app-root main.contact-page .contact-copy h1{font-size:clamp(38px,7vw,52px)}app-root main.contact-page .contact-note{max-width:440px;margin-inline:auto;text-align:left}}',
    '@media(max-width:650px){app-root main.landing,app-root main.contact-page{padding-inline:5.2%}app-root main.landing .hero{padding:50px 0 40px}app-root main.contact-page .contact-layout{padding:45px 0 60px}app-root main.contact-page .contact-copy h1{font-size:38px;letter-spacing:-2px}app-root main.contact-page .contact-form{padding:17px}}',
    '@media(prefers-reduced-motion:reduce){app-root main.landing::before,app-root main.contact-page::before{animation:none}}'
  ].join('\n');
  fs.appendFileSync(publicStylesPath, '\n' + publicThemeCss + '\n');
}

// Keep existing authenticated workspace navigation and header styling untouched.
const workspacePath = path.join(__dirname, 'src', 'app', 'workspace.component.ts');
let workspaceSource = fs.readFileSync(workspacePath, 'utf8');
if (workspaceSource.includes('class="brand" routerLink="/app" (click)="closeMenu()"')) {
  workspaceSource = workspaceSource.replace(
    'class="brand" routerLink="/app" (click)="closeMenu()"',
    'class="brand" routerLink="/" (click)="closeMenu()"',
  );
  fs.writeFileSync(workspacePath, workspaceSource);
}
const unwantedWorkspaceStickyRule = '\n\n/* Keep the authenticated workspace header present across nested app routes. */\n.app-shell .topbar{position:sticky;top:0;z-index:80}';
const latestPublicStyles = fs.readFileSync(publicStylesPath, 'utf8');
if (latestPublicStyles.includes(unwantedWorkspaceStickyRule)) {
  fs.writeFileSync(publicStylesPath, latestPublicStyles.replace(unwantedWorkspaceStickyRule, ''));
}

// Append final theme overrides after restoring the source archive so Angular actually compiles them.
const themePolishPath = path.join(__dirname, '.contact-theme-overrides', 'theme-polish.css');
const themeTargetPath = path.join(__dirname, 'src', 'theme.css');
const themeStartMarker = '/* TASKFLOW_THEME_POLISH_START */';
const themeEndMarker = '/* TASKFLOW_THEME_POLISH_END */';
const themePolishCss = fs.readFileSync(themePolishPath, 'utf8').trim();
let themeTargetCss = fs.readFileSync(themeTargetPath, 'utf8');
const previousStart = themeTargetCss.indexOf(themeStartMarker);
if (previousStart !== -1) {
  const previousEnd = themeTargetCss.indexOf(themeEndMarker, previousStart);
  if (previousEnd === -1) throw new Error('TaskFlow theme override block is incomplete.');
  themeTargetCss = themeTargetCss.slice(0, previousStart) + themeTargetCss.slice(previousEnd + themeEndMarker.length);
}
themeTargetCss = themeTargetCss.trimEnd() + '\n\n' + themePolishCss + '\n';
fs.writeFileSync(themeTargetPath, themeTargetCss);

// Extend the existing DOM language dictionary for the updated public navbar, profile and organization invitations.
const domI18nPath = path.join(__dirname, 'src', 'dom-i18n.js');
let domI18nSource = fs.readFileSync(domI18nPath, 'utf8');
const profileTranslationMarker = 'TASKFLOW_PROFILE_INVITATION_I18N';
if (!domI18nSource.includes(profileTranslationMarker)) {
  const extraTranslations = {
    "Home":"الرئيسية","About":"عن TaskFlow","FAQ":"الأسئلة الشائعة","Contact":"اتصل بنا",
    "Open workspace":"افتح مساحة العمل","Get started":"ابدأ الآن","Log in":"تسجيل الدخول","My profile":"ملفي الشخصي",
    "Change photo":"تغيير الصورة","Remove":"إزالة","Refresh":"تحديث",
    "My activity":"نشاطي","Work at a glance":"نظرة عامة على العمل","Personal tasks and tasks assigned to you.":"مهامك الشخصية والمهام المسندة إليك.",
    "Total tasks":"إجمالي المهام","Completed":"مكتملة","In progress":"قيد التنفيذ","Overdue":"متأخرة",
    "Completion progress":"تقدم الإنجاز","Completed tasks compared with your total.":"المهام المكتملة مقارنة بإجمالي مهامك.",
    "High":"عالية","Medium":"متوسطة","Low":"منخفضة","Collaboration":"التعاون","Tasks shared with teammates.":"المهام المشتركة مع زملائك.",
    "Assigned to you":"مسندة إليك","Assigned by you":"أسندتها للآخرين","Unassigned tasks you own":"مهامك غير المسندة",
    "Personal information":"المعلومات الشخصية","Keep your profile details up to date.":"حافظ على تحديث بياناتك الشخصية.",
    "First name":"الاسم الأول","Last name":"اسم العائلة","Username":"اسم المستخدم","Job title":"المسمى الوظيفي","Optional":"اختياري",
    "About me":"نبذة عني","Tell your teammates a little about yourself…":"عرّف زملاءك بنفسك باختصار…",
    "Email address":"البريد الإلكتروني","Save changes":"حفظ التغييرات","Recent work":"أحدث الأعمال",
    "Your latest personal and assigned tasks.":"أحدث مهامك الشخصية والمهام المسندة إليك.","View all":"عرض الكل",
    "No recent tasks":"لا توجد مهام حديثة","Your recent work will appear here.":"ستظهر أعمالك الأخيرة هنا.",
    "My teams & workspaces":"فِرَقي ومساحات العمل","Organizations and workspaces you can access.":"المؤسسات ومساحات العمل التي يمكنك الوصول إليها.",
    "No organizations yet":"لا توجد مؤسسات بعد","When you join an organization, it will appear here.":"عندما تنضم إلى مؤسسة، ستظهر هنا.",
    "Explore organizations":"استكشف المؤسسات","Account information":"معلومات الحساب","Your sign-in and account details.":"تفاصيل تسجيل الدخول وحسابك.",
    "Sign-in method":"طريقة تسجيل الدخول","Last login":"آخر تسجيل دخول","Last activity":"آخر نشاط",
    "Account created":"تاريخ إنشاء الحساب","Account status":"حالة الحساب","Active":"نشط","Suspended":"موقوف",
    "Security settings":"إعدادات الأمان","Use a strong password to protect your account.":"استخدم كلمة مرور قوية لحماية حسابك.",
    "Current password":"كلمة المرور الحالية","New password":"كلمة المرور الجديدة","Confirm new password":"تأكيد كلمة المرور الجديدة",
    "Update password":"تحديث كلمة المرور","Password strength":"قوة كلمة المرور","Strong":"قوية","Fair":"متوسطة","Weak":"ضعيفة",
    "At least 8 characters":"8 أحرف على الأقل","Profile photo updated everywhere.":"تم تحديث صورة الحساب في كل مكان.",
    "Profile photo removed. Your initials will be shown instead.":"تمت إزالة صورة الحساب، وسيتم عرض الأحرف الأولى بدلًا منها.",
    "Profile updated successfully.":"تم تحديث الملف الشخصي بنجاح.","Password changed successfully.":"تم تغيير كلمة المرور بنجاح.",
    "Organization invitation":"دعوة للانضمام إلى مؤسسة","Open organization":"فتح المؤسسة","Accept invitation":"قبول الدعوة","Decline":"رفض",
    "Send invitation":"إرسال دعوة","Pending invitations":"الدعوات المعلقة","waiting for a response":"في انتظار الرد",
    "Send an invitation. The person will join only after accepting it from their notifications.":"أرسل دعوة. سينضم الشخص بعد قبولها من الإشعارات.",
    "Invitation sent. The person must accept it before joining the organization.":"تم إرسال الدعوة. يجب على الشخص قبولها قبل الانضمام إلى المؤسسة.",
    "Cancel this pending organization invitation?":"هل تريد إلغاء دعوة المؤسسة المعلقة؟",
    "Organization Member":"عضو في المؤسسة","Organization Admin":"مسؤول المؤسسة"
  };
  const entries = Object.entries(extraTranslations).map(([key, value]) => JSON.stringify(key) + ':' + JSON.stringify(value)).join(',');
  const dictionaryStart = 'const D={';
  if (!domI18nSource.includes(dictionaryStart)) throw new Error('Could not extend the existing language dictionary.');
  domI18nSource = domI18nSource.replace(dictionaryStart, dictionaryStart + entries + ',');
  domI18nSource += '\n/* ' + profileTranslationMarker + ' */\n';
  fs.writeFileSync(domI18nPath, domI18nSource);
}

console.log('Applied TaskFlow live theme contrast and animation overrides to src/theme.css.');
