import {CommonModule} from '@angular/common';
import {Component,OnInit,inject,signal} from '@angular/core';
import {ActivatedRoute,RouterLink} from '@angular/router';
import {ThemeService} from './core/theme.service';

type PublicPage='about'|'contact'|'faq'|'not-found';
@Component({
 standalone:true,
 selector:'app-public-page',
 imports:[CommonModule,RouterLink],
 template:`
<main class="public-page" (pointermove)="onPointerMove($event)"><nav class="public-nav"><a class="brand" routerLink="/"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span>TaskFlow</span></a><div><a routerLink="/">Home</a><a routerLink="/about">About</a><a routerLink="/faq">FAQ</a><a routerLink="/contact">Contact</a></div><div class="public-actions"><div class="theme-switch"><button type="button" aria-label="Light theme" [class.active]="theme.preference()==='light'" (click)="theme.set('light')"><i class="bi bi-sun"></i></button><button type="button" aria-label="Dark theme" [class.active]="theme.preference()==='dark'" (click)="theme.set('dark')"><i class="bi bi-moon-stars"></i></button><button type="button" aria-label="System theme" [class.active]="theme.preference()==='system'" (click)="theme.set('system')"><i class="bi bi-display"></i></button></div><a class="btn-primary" routerLink="/register">Get started <i class="bi bi-arrow-up-right"></i></a></div></nav>
 <section class="content-panel">
  @if(page()==='about'){<span class="eyebrow">ABOUT TASKFLOW</span><h1>Good work happens<br><span>when teams flow.</span></h1><p class="lead">TaskFlow is a shared space for turning plans into progress. It brings tasks, projects and teammates together so everyone can see what matters and what happens next.</p><div class="content-grid"><article><i class="bi bi-kanban"></i><h3>Make work visible</h3><p>Keep projects, tasks, priorities and deadlines organized in one place.</p></article><article><i class="bi bi-people"></i><h3>Work as one team</h3><p>Share progress, discuss tasks and make ownership clear.</p></article><article><i class="bi bi-lightning-charge"></i><h3>Spend less time repeating</h3><p>Use simple workflow rules for routine task notifications and updates.</p></article></div>}
  @else if(page()==='contact'){<span class="eyebrow">CONTACT & FEEDBACK</span><h1>Let's make TaskFlow<br><span>better together.</span></h1><p class="lead">Found a bug, have a feature idea, or want to share feedback? Open an issue on the public project page so the report can be tracked and followed up.</p><a class="btn-primary large" href="https://github.com/omaratef2802/TaskMangement-Todos/issues" target="_blank" rel="noopener noreferrer">Contact through GitHub <i class="bi bi-box-arrow-up-right"></i></a><p class="fine-print">Please avoid sharing passwords, access tokens or private account information in public issues.</p>}
  @else if(page()==='faq'){<span class="eyebrow">HELP CENTER</span><h1>Frequently asked<br><span>questions.</span></h1><div class="faq-list"><article><h3>What can I manage with TaskFlow?</h3><p>You can organize tasks into projects and workspaces, assign teammates, track status and deadlines, and follow team activity.</p></article><article><h3>Can I collaborate with my team?</h3><p>Yes. TaskFlow supports organization membership, workspace access, task assignments, comments, notifications and live task updates.</p></article><article><h3>What are workflow rules?</h3><p>Workspace managers and organization admins can configure rules that run when a task is created, assigned or changes status.</p></article><article><h3>Who can manage workflow rules?</h3><p>Workflow rule management is limited to organization owners, organization admins and workspace managers.</p></article><article><h3>How can I report a problem?</h3><p>Use the Contact page to open a GitHub issue with steps to reproduce the problem. Do not include passwords or private tokens.</p></article></div>}
  @else {<span class="eyebrow">PAGE NOT FOUND</span><h1>That page isn't<br><span>in this workspace.</span></h1><p class="lead">The link may be outdated or the page may have moved.</p><a class="btn-primary large" routerLink="/">Go to TaskFlow <i class="bi bi-arrow-right"></i></a>}
 </section><footer class="public-footer"><a routerLink="/">TaskFlow</a><div><a routerLink="/about">About</a><a routerLink="/faq">FAQ</a><a routerLink="/contact">Contact</a></div><small>© {{year}} TaskFlow.</small></footer></main>
`,
 styles:[`
:host{display:block;min-height:100vh;background:#0d0c1b;color:#f8f7ff}.public-page{max-width:1120px;min-height:100vh;margin:0 auto;padding:0 5%}.public-nav{height:78px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,.08)}.brand{display:inline-flex;align-items:center;gap:9px;color:#fff;text-decoration:none;font-size:18px;font-weight:800}.brand img{width:30px;height:30px}.public-nav>div{display:flex;gap:22px}.public-nav>div a,.public-footer a{font-size:12px;color:#aaa7c2;text-decoration:none}.content-panel{max-width:850px;margin:0 auto;padding:85px 0 110px}.eyebrow{color:#aa97eb;font-size:10px;font-weight:800;letter-spacing:1.6px}.content-panel h1{font-size:clamp(42px,6vw,66px);line-height:1.08;letter-spacing:-2.8px;margin:17px 0 20px}.content-panel h1 span{background:linear-gradient(100deg,#ab90ff,#db85e6);background-clip:text;-webkit-background-clip:text;color:transparent}.lead{max-width:690px;color:#b3aec8;font-size:15px;line-height:1.9;margin-bottom:34px}.content-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px;margin-top:54px}.content-grid article,.faq-list article{background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.09);border-radius:13px;padding:21px}.content-grid article>i{font-size:21px;color:#a68af6}.content-grid h3,.faq-list h3{font-size:14px;margin:14px 0 7px}.content-grid p,.faq-list p{font-size:12px;color:#aaa7bf;line-height:1.8;margin:0}.btn-primary{display:inline-flex;align-items:center;gap:8px;padding:11px 17px;background:linear-gradient(115deg,#8065e9,#a25fe2);color:#fff;border-radius:9px;text-decoration:none;font-size:12px;font-weight:750}.btn-primary.large{padding:14px 19px}.fine-print{font-size:11px;color:#77718d;margin-top:18px}.faq-list{display:grid;gap:10px;margin-top:28px}.faq-list article{padding:17px 20px}.faq-list h3{margin:0 0 7px}.public-footer{display:flex;justify-content:space-between;align-items:center;gap:16px;border-top:1px solid rgba(255,255,255,.08);padding:24px 0 30px}.public-footer>div{display:flex;gap:20px}.public-footer small{color:#77718d;font-size:10px}.public-footer>a{font-size:15px;font-weight:800;color:white}@media(max-width:650px){.public-nav{height:68px}.public-nav>div{display:none}.content-panel{padding:64px 0 76px}.content-panel h1{font-size:43px;letter-spacing:-2px}.lead{font-size:13px}.content-grid{grid-template-columns:1fr;margin-top:36px}.public-footer{flex-wrap:wrap}.public-footer small{width:100%}}

:host{background:var(--page);color:var(--ink)}.public-page{background:var(--page);color:var(--ink)}.public-nav{border-color:var(--line)}.public-nav .brand{color:var(--ink)}
.public-nav>div a,.public-footer a{color:var(--muted)}.public-nav>div a:hover,.public-footer a:hover{color:var(--purple)}
.content-panel h1{color:var(--ink)}.lead,.fine-print{color:var(--muted)}.content-grid article,.faq-list article{background:var(--surface);border-color:var(--line)}
.content-grid h3,.faq-list h3{color:var(--ink)}.content-grid p,.faq-list p{color:var(--muted)}.public-footer{border-color:var(--line)}.public-footer>a{color:var(--ink)}
.public-actions{display:flex;align-items:center;gap:10px}
.theme-switch{display:inline-flex;align-items:center;gap:3px;padding:4px;background:var(--surface-alt);border:1px solid var(--line);border-radius:10px}
.theme-switch button{width:27px;height:27px;border:0;border-radius:7px;background:transparent;color:var(--muted);display:grid;place-items:center}.theme-switch button.active{background:var(--surface);color:var(--purple);box-shadow:0 1px 5px #0002}
@media(max-width:650px){.public-nav>div:first-of-type{display:none}.public-actions{gap:7px}.theme-switch button{width:24px;height:24px}}


/* Matching Aurora public pages and the same teal hover language as Home */
.brand-mark{width:32px;height:32px;display:inline-grid;place-items:center;flex:none;border-radius:10px;background:#e6f7f2;color:#167c70;box-shadow:0 0 22px rgba(45,226,192,.12)}
.brand-mark svg{width:19px;height:19px;display:block}
.brand img{display:none}
.public-page{background:radial-gradient(ellipse at 6% 7%,rgba(31,216,190,.14),transparent 34%),radial-gradient(ellipse at 88% 19%,rgba(82,108,231,.15),transparent 39%),var(--page);color:var(--ink)}
.public-nav>div a,.public-footer a{transition:color .22s,transform .22s}
.public-nav>div a:hover,.public-footer a:hover{color:#2de2c0;transform:translateY(-1px)}
.content-grid article,.faq-list article{transition:transform .28s,border-color .28s,box-shadow .28s}
.content-grid article:hover,.faq-list article:hover{transform:translateY(-3px);border-color:rgba(45,226,192,.58);box-shadow:0 14px 34px rgba(0,0,0,.16),0 0 26px rgba(45,226,192,.09)}
.public-actions .theme-switch button:hover{color:#2de2c0;background:rgba(45,226,192,.1)}


/* About and FAQ only: matching Aurora background and interactive cards */
.public-page{position:relative;isolation:isolate;background:radial-gradient(ellipse at 5% 8%,rgba(45,226,192,.16),transparent 36%),radial-gradient(ellipse at 90% 17%,rgba(91,140,255,.16),transparent 40%),radial-gradient(ellipse at 62% 96%,rgba(255,95,168,.1),transparent 38%),var(--page);color:var(--ink)}
.public-page::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background:radial-gradient(500px circle at var(--tf-pointer-x,50%) var(--tf-pointer-y,30%),rgba(45,226,192,.16),transparent 70%);transition:background .12s ease-out}
.public-page>*{position:relative;z-index:1}
.public-nav a,.public-footer a{transition:color .24s,transform .24s}
.public-nav>div a:hover,.public-footer a:hover{color:#2de2c0;transform:translateY(-1px)}
.content-grid article,.faq-list article{position:relative;overflow:hidden;transition:transform .3s,border-color .3s,box-shadow .3s,background .3s}
.content-grid article::before,.faq-list article::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 95% 0%,rgba(45,226,192,.15),transparent 62%);transition:opacity .3s}
.content-grid article:hover,.faq-list article:hover{transform:translateY(-5px);border-color:rgba(45,226,192,.62);box-shadow:0 16px 38px rgba(0,0,0,.18),0 0 25px rgba(45,226,192,.08)}
.content-grid article:hover::before,.faq-list article:hover::before{opacity:1}
.content-grid article>*,.faq-list article>*{position:relative;z-index:1}
.public-actions .theme-switch button:hover{color:#2de2c0;background:rgba(45,226,192,.1)}
.btn-primary{transition:background .35s,transform .25s,box-shadow .35s}
.btn-primary:hover{background:linear-gradient(110deg,#12bfa9,#25d8b5 55%,#55d7bc);box-shadow:0 9px 28px rgba(34,210,177,.25);color:#061411;transform:translateY(-3px)}
@media(prefers-reduced-motion:reduce){.content-grid article,.faq-list article,.btn-primary{transition:none}}


/* Public pages: full-width stage, centered content, always-moving Aurora */
:host{display:block;min-height:100vh;width:100%;background:#070a14}
.public-page{display:flex;flex-direction:column;width:100%;max-width:none;min-height:100vh;margin:0;padding:0 clamp(22px,5vw,84px);position:relative;isolation:isolate;overflow:hidden;background:linear-gradient(135deg,#070b14 0%,#090d1a 52%,#120d20 100%);color:var(--ink)}
.public-page::before{content:"";position:absolute;inset:-18%;z-index:0;pointer-events:none;filter:blur(38px);opacity:.9;background:radial-gradient(42vw 42vw at 8% 15%,rgba(20,205,184,.2),transparent 66%),radial-gradient(40vw 40vw at 86% 22%,rgba(82,112,239,.2),transparent 66%),radial-gradient(37vw 37vw at 65% 90%,rgba(210,78,183,.15),transparent 66%);animation:tf-public-aurora 23s ease-in-out infinite alternate}
.public-page::after{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background:radial-gradient(520px circle at var(--tf-pointer-x,50%) var(--tf-pointer-y,36%),rgba(45,226,192,.16),transparent 72%);transition:background .12s ease-out}
@keyframes tf-public-aurora{0%{transform:translate3d(-2%,-1%,0) scale(1)}45%{transform:translate3d(3%,2%,0) scale(1.08)}100%{transform:translate3d(-1%,3%,0) scale(1.03)}}
.public-page>*{position:relative;z-index:1}
.public-nav,.public-footer{width:100%;max-width:1440px;margin-left:auto;margin-right:auto;flex:none}
.public-nav{height:82px}
.content-panel{position:relative;isolation:isolate;z-index:1;display:flex;flex:1 0 auto;flex-direction:column;align-items:center;justify-content:center;width:100%;max-width:920px;min-height:calc(100vh - 170px);margin:0 auto;padding:58px 0 64px;text-align:center}
.content-panel::before,.content-panel::after{content:"";position:absolute;z-index:-1;left:50%;top:50%;width:min(58vw,610px);aspect-ratio:1;border:1px solid rgba(45,226,192,.075);border-radius:50%;box-shadow:0 0 0 32px rgba(45,226,192,.018),0 0 0 86px rgba(105,112,235,.025),0 0 0 142px rgba(206,86,187,.018);transform:translate(-50%,-50%);pointer-events:none;animation:tf-content-orbit 38s linear infinite}
.content-panel::after{width:min(43vw,450px);border-color:rgba(173,111,239,.11);box-shadow:0 0 0 29px rgba(173,111,239,.025);animation-duration:29s;animation-direction:reverse}
@keyframes tf-content-orbit{from{rotate:0deg}to{rotate:360deg}}
.content-panel>.eyebrow{position:relative;z-index:1;color:#2de2c0}
.content-panel h1{position:relative;z-index:1;color:#eef2fb;font-size:clamp(42px,5.3vw,68px);line-height:1.08;letter-spacing:-.055em;margin:17px 0 20px}
.content-panel h1 span{background:linear-gradient(100deg,#bd6bfa 0%,#ef70b8 48%,#2ddfc2 100%);background-clip:text;-webkit-background-clip:text;color:transparent}
.content-panel .lead{position:relative;z-index:1;max-width:690px;color:#aeb9cb;margin:0 auto 32px}
.content-grid{position:relative;z-index:1;width:100%;max-width:920px;margin:34px auto 0;gap:14px}
.content-grid article,.faq-list article{background:linear-gradient(145deg,rgba(16,25,39,.86),rgba(15,18,34,.82));border:1px solid rgba(157,181,211,.15);backdrop-filter:blur(16px);color:#eef2fb}
.content-grid h3,.faq-list h3{color:#eef2fb}
.content-grid p,.faq-list p{color:#aeb9cb}
.content-grid article>i{color:#2de2c0}
.content-grid article,.faq-list article{position:relative;overflow:hidden;transition:transform .32s,border-color .32s,box-shadow .32s}
.content-grid article::before,.faq-list article::before{content:"";position:absolute;inset:0;opacity:0;pointer-events:none;background:radial-gradient(ellipse at 90% 0%,rgba(45,226,192,.16),transparent 60%);transition:opacity .3s}
.content-grid article:hover,.faq-list article:hover{transform:translateY(-5px);border-color:rgba(45,226,192,.6);box-shadow:0 16px 40px rgba(0,0,0,.24),0 0 28px rgba(45,226,192,.09)}
.content-grid article:hover::before,.faq-list article:hover::before{opacity:1}
.content-grid article>*,.faq-list article>*{position:relative;z-index:1}
.faq-list{position:relative;z-index:1;width:100%;max-width:790px;margin:30px auto 0;text-align:left}
.faq-list article{padding:18px 22px}
.public-footer{border-color:rgba(255,255,255,.1);color:#aeb9cb}
.public-footer>a,.public-footer a,.public-footer small{color:#aeb9cb}
.public-footer a:hover{color:#2de2c0}
.public-actions .theme-switch button:hover{color:#2de2c0;background:rgba(45,226,192,.1)}
.public-page .btn-primary{background:linear-gradient(110deg,#526fcb 0%,#8664cf 54%,#b45fbe 100%);transition:background .35s,transform .25s,box-shadow .35s}
.public-page .btn-primary:hover{background:linear-gradient(110deg,#12bfa9,#25d8b5 55%,#55d7bc);box-shadow:0 9px 28px rgba(34,210,177,.25);color:#061411;transform:translateY(-3px)}
@media(max-width:800px){.content-panel{min-height:calc(100vh - 150px);padding:54px 0 60px}.content-grid{grid-template-columns:1fr;max-width:620px}.content-panel::before{width:78vw}.content-panel::after{width:58vw}}
@media(max-width:650px){.public-page{padding:0 5%}.public-nav{height:68px}.content-panel{min-height:calc(100vh - 138px);padding:44px 0 48px}.content-panel h1{font-size:clamp(38px,10vw,48px);letter-spacing:-.04em}.content-panel .lead{font-size:13px}.faq-list{gap:9px}.faq-list article{padding:15px}.public-footer{flex-wrap:wrap}.public-footer small{width:100%}}
@media(prefers-reduced-motion:reduce){.public-page::before,.content-panel::before,.content-panel::after{animation:none}.content-grid article,.faq-list article,.public-page .btn-primary{transition:none}}

`]
})
export class PublicPageComponent implements OnInit {
 readonly theme=inject(ThemeService);
 private readonly route=inject(ActivatedRoute);
 readonly page=signal<PublicPage>('about');
 readonly year=new Date().getFullYear();
 ngOnInit():void{const value=this.route.snapshot.data['page'] as PublicPage|undefined;this.page.set(value||'not-found');}
 onPointerMove(event:PointerEvent):void{const el=event.currentTarget as HTMLElement;const rect=el.getBoundingClientRect();if(!rect.width||!rect.height)return;const x=Math.max(0,Math.min(100,((event.clientX-rect.left)/rect.width)*100));const y=Math.max(0,Math.min(100,((event.clientY-rect.top)/rect.height)*100));el.style.setProperty('--tf-pointer-x',x+'%');el.style.setProperty('--tf-pointer-y',y+'%');}
}
