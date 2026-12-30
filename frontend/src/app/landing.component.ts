import {CommonModule} from '@angular/common';
import {Component,OnInit,inject,signal} from '@angular/core';
import {HttpErrorResponse} from '@angular/common/http';
import {ApiService} from './core/api.service';
import {User} from './core/models';
import {ThemeService} from './core/theme.service';
import {RouterLink} from '@angular/router';

type LandingSessionState='checking'|'authenticated'|'guest'|'unavailable';

@Component({
 standalone:true,
 selector:'app-landing',
 imports:[CommonModule,RouterLink],
 template:`
<main class="landing" (pointermove)="onPointerMove($event)">
 <nav class="public-nav"><a class="brand" routerLink="/"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span>TaskFlow</span></a><div class="nav-links"><a routerLink="/">Home</a><a routerLink="/about">About</a><a routerLink="/faq">FAQ</a><a routerLink="/contact">Contact</a></div><div class="nav-actions"><div class="theme-switch"><button type="button" aria-label="Light theme" [class.active]="theme.preference()==='light'" (click)="theme.set('light')"><i class="bi bi-sun"></i></button><button type="button" aria-label="Dark theme" [class.active]="theme.preference()==='dark'" (click)="theme.set('dark')"><i class="bi bi-moon-stars"></i></button><button type="button" aria-label="System theme" [class.active]="theme.preference()==='system'" (click)="theme.set('system')"><i class="bi bi-display"></i></button></div>@if(sessionState()==='checking'){<span class="session-status" aria-live="polite">Checking session...</span>}@else if(sessionState()==='authenticated'){<span class="welcome-back">Welcome back, {{currentUser()?.fname}}</span><a class="btn-primary" routerLink="/app">Open workspace <i class="bi bi-arrow-up-right"></i></a>}@else if(sessionState()==='guest'){<a class="login-link" routerLink="/login">Log in</a><a class="btn-primary" routerLink="/register">Get started <i class="bi bi-arrow-up-right"></i></a>}@else{<button type="button" class="session-retry" (click)="checkSession()">Retry session</button>}</div></nav>
 <section class="hero">
  <div class="hero-copy"><span class="eyebrow"><i></i> PROJECTS, TEAMS & WORKFLOWS</span><h1>Make teamwork<br><span>flow naturally.</span></h1><p>Bring tasks, projects and people into one clear workspace. Keep everyone aligned, automate the routine and move work forward together.</p><div class="hero-actions">@if(sessionState()==='checking'){<span class="session-status" aria-live="polite">Checking your workspace...</span>}@else if(sessionState()==='authenticated'){<a class="btn-primary large" routerLink="/app">Continue to workspace <i class="bi bi-arrow-up-right"></i></a>}@else if(sessionState()==='guest'){<a class="btn-primary large" routerLink="/register">Start organizing <i class="bi bi-arrow-up-right"></i></a>}@else{<button type="button" class="session-retry" (click)="checkSession()">Retry session check</button>}<a class="secondary-link" routerLink="/about">Explore TaskFlow <i class="bi bi-arrow-right"></i></a></div><div class="hero-proof"><span><i class="bi bi-check-circle-fill"></i> Simple task management</span><span><i class="bi bi-check-circle-fill"></i> Team collaboration</span></div></div>
  <div class="hero-visual"><div class="glow"></div><div class="dashboard-card"><div class="dash-top"><div class="dash-brand"><span><i class="bi bi-check2"></i></span> TaskFlow</div><div class="dash-avatars"><i></i><i></i><i></i><b>+2</b></div></div><div class="dash-title"><div><small>WORKSPACE OVERVIEW</small><h3>Product launch</h3></div><span class="dash-menu"><i class="bi bi-three-dots"></i></span></div><div class="dash-stats"><div><small>Tasks completed</small><b>24 <em>+12%</em></b></div><div><small>Team progress</small><b>78%</b></div></div><div class="progress-line"><span></span></div><div class="board-columns"><div><label><i class="todo-dot"></i> To do <b>3</b></label><article><small>DESIGN</small><strong>Review onboarding flow</strong><footer><span>AM</span><time>Today</time></footer></article><article><small>PLANNING</small><strong>Prepare launch checklist</strong><footer><span>SA</span><time>Tomorrow</time></footer></article></div><div><label><i class="doing-dot"></i> In progress <b>2</b></label><article><small>DEVELOPMENT</small><strong>Build workspace overview</strong><footer><span>OA</span><time>Today</time></footer></article><article><small>CONTENT</small><strong>Update product copy</strong><footer><span>MK</span><time>Fri</time></footer></article></div><div><label><i class="done-dot"></i> Done <b>4</b></label><article><small>RESEARCH</small><strong>Collect user feedback</strong><footer><span>SA</span><time>Done</time></footer></article><article><small>DESIGN</small><strong>Approve color system</strong><footer><span>OA</span><time>Done</time></footer></article></div></div></div><div class="floating-workload"><span class="float-icon"><i class="bi bi-people"></i></span><div><small>TEAM WORKLOAD</small><b>Balanced this week</b></div><span class="float-check"><i class="bi bi-check-lg"></i></span></div><div class="floating-live"><i></i> 4 teammates online</div></div>
 </section>
 <section class="trust-strip"><span>ONE WORKSPACE FOR</span><b><i class="bi bi-kanban"></i> Projects</b><b><i class="bi bi-lightning-charge"></i> Workflows</b><b><i class="bi bi-people"></i> Teams</b><b><i class="bi bi-activity"></i> Progress</b></section>
 <section class="features"><div class="section-intro"><span class="eyebrow">BUILT FOR THE WAY TEAMS WORK</span><h2>Everything in sync.<br><span>Nothing slipping through.</span></h2><p>From the first task to the final milestone, TaskFlow keeps your team's work connected.</p></div><div class="feature-grid"><article><span class="feature-icon violet"><i class="bi bi-kanban"></i></span><h3>Clear task management</h3><p>Organize tasks, assign ownership, set priorities and keep deadlines visible.</p></article><article><span class="feature-icon blue"><i class="bi bi-diagram-3"></i></span><h3>Automated workflows</h3><p>Turn routine steps into simple rules that notify the right people or update task priorities.</p></article><article><span class="feature-icon green"><i class="bi bi-people"></i></span><h3>Team workload</h3><p>See how work is distributed, track progress and spot overdue assignments early.</p></article><article><span class="feature-icon orange"><i class="bi bi-broadcast"></i></span><h3>Live collaboration</h3><p>Keep up with task changes, comments, notifications and who's online.</p></article></div></section>
 <section class="closing-cta"><div><span class="eyebrow">READY WHEN YOU ARE</span><h2>Make room for meaningful work.</h2><p>Start with a workspace. Bring your team together. Keep things moving.</p></div>@if(sessionState()==='authenticated'){<a class="btn-primary large" routerLink="/app">Open your workspace <i class="bi bi-arrow-up-right"></i></a>}@else if(sessionState()==='guest'){<a class="btn-primary large" routerLink="/register">Create your workspace <i class="bi bi-arrow-up-right"></i></a>}@else if(sessionState()==='unavailable'){<button type="button" class="session-retry" (click)="checkSession()">Retry session check</button>}@else{<span class="session-status" aria-live="polite">Checking your workspace...</span>}</section>
 <footer class="public-footer"><a class="brand" routerLink="/"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span>TaskFlow</span></a><span>Organize work. Empower teams.</span><div><a routerLink="/about">About</a><a routerLink="/faq">FAQ</a><a routerLink="/contact">Contact</a>@if(sessionState()==='authenticated'){<a routerLink="/app">Workspace</a>}@else if(sessionState()==='guest'){<a routerLink="/login">Log in</a>}</div><small>© {{year}} TaskFlow. Built for better teamwork.</small></footer>
</main>
`,
 styles:[`
:host{display:block;min-height:100vh;background:#0d0c1b;color:#f8f7ff}.landing{max-width:1440px;margin:0 auto;padding:0 5.2%;overflow:hidden;background:radial-gradient(ellipse at 76% 20%,rgba(93,65,184,.18),transparent 36%),#0d0c1b}.public-nav{height:82px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,.08)}.brand{display:inline-flex;align-items:center;gap:10px;color:#fff;text-decoration:none;font-size:19px;font-weight:800;letter-spacing:-.6px}.brand img{width:32px;height:32px}.nav-links,.nav-actions{display:flex;align-items:center;gap:26px}.nav-links a,.login-link,.public-footer a{color:#aaa7c2;text-decoration:none;font-size:12px;transition:color .2s}.nav-links a:hover,.login-link:hover,.public-footer a:hover{color:#fff}.nav-actions{gap:20px}.btn-primary{display:inline-flex;align-items:center;justify-content:center;gap:9px;padding:11px 17px;border-radius:9px;background:linear-gradient(115deg,#8065e9,#a25fe2);color:#fff;text-decoration:none;font-size:12px;font-weight:750;box-shadow:0 8px 22px rgba(111,76,204,.22);transition:transform .2s,filter .2s}.btn-primary:hover{transform:translateY(-2px);filter:brightness(1.08)}.btn-primary.large{padding:14px 20px;font-size:13px}.hero{min-height:620px;display:grid;grid-template-columns: .88fr 1.12fr;align-items:center;gap:35px;padding:65px 0 76px}.hero-copy{position:relative;z-index:2}.eyebrow{display:inline-flex;align-items:center;gap:8px;color:#a79acb;font-size:10px;letter-spacing:1.6px;font-weight:800}.eyebrow i{width:7px;height:7px;border-radius:50%;background:#9a79f2;box-shadow:0 0 0 4px rgba(154,121,242,.13)}.hero h1{font-size:clamp(43px,5.5vw,72px);line-height:1.05;letter-spacing:-3.8px;margin:22px 0 18px;font-weight:850}.hero h1 span,.section-intro h2 span{background:linear-gradient(100deg,#ab90ff,#db85e6);background-clip:text;-webkit-background-clip:text;color:transparent}.hero-copy>p{color:#aaa8c1;max-width:455px;font-size:15px;line-height:1.9;margin-bottom:26px}.hero-actions{display:flex;align-items:center;gap:22px}.secondary-link{color:#d5d0e9;text-decoration:none;font-size:12px}.secondary-link i{margin-left:6px;color:#ad93ff}.hero-proof{display:flex;gap:18px;flex-wrap:wrap;margin-top:31px;color:#8f8aa8;font-size:10px}.hero-proof i{color:#59c69a;margin-right:5px}.hero-visual{position:relative;min-width:0;padding:50px 0}.glow{position:absolute;inset:10% 5%;background:radial-gradient(ellipse,rgba(118,79,220,.32),transparent 68%);filter:blur(25px)}.dashboard-card{position:relative;z-index:1;background:linear-gradient(145deg,#24213e,#17152a);border:1px solid rgba(193,177,255,.24);border-radius:18px;padding:21px;box-shadow:0 22px 70px rgba(0,0,0,.42);transform:perspective(1200px) rotateY(-7deg) rotateX(2deg)}.dash-top,.dash-title,.dash-stats,.board-columns label,.board-columns footer{display:flex;align-items:center;justify-content:space-between}.dash-brand{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:800}.dash-brand span{width:24px;height:24px;display:grid;place-items:center;border-radius:7px;background:#795dde;color:#fff}.dash-avatars{display:flex;align-items:center}.dash-avatars i,.dash-avatars b{width:25px;height:25px;border:2px solid #22203b;border-radius:50%;margin-left:-6px;background:linear-gradient(140deg,#f3c29c,#a96181)}.dash-avatars i:nth-child(2){background:linear-gradient(140deg,#f5d0b1,#8066ab)}.dash-avatars i:nth-child(3){background:linear-gradient(140deg,#dfb08b,#4e8e88)}.dash-avatars b{display:grid;place-items:center;background:#4a3a80;color:#e6ddff;font-size:8px}.dash-title{margin:25px 0 18px}.dash-title small,.dash-stats small,.floating-workload small{color:#938cae;font-size:8px;letter-spacing:1px}.dash-title h3{font-size:19px;margin:5px 0 0}.dash-menu{width:27px;height:27px;display:grid;place-items:center;border:1px solid rgba(255,255,255,.1);border-radius:7px;color:#aaa2c8}.dash-stats>div{display:grid;gap:5px}.dash-stats b{font-size:18px}.dash-stats em{font-size:8px;color:#55c89b;font-style:normal;margin-left:4px}.progress-line{height:5px;background:#34304e;border-radius:8px;margin:14px 0 22px;overflow:hidden}.progress-line span{display:block;width:78%;height:100%;background:linear-gradient(90deg,#9778f3,#65c8a1);border-radius:8px}.board-columns{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}.board-columns>div{background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.055);border-radius:9px;padding:9px;min-width:0}.board-columns label{justify-content:flex-start;gap:5px;color:#d9d4eb;font-size:9px;margin-bottom:9px}.board-columns label b{margin-left:auto;color:#8e87a9;font-size:8px}.board-columns label i{width:6px;height:6px;border-radius:50%}.todo-dot{background:#7b9bf5}.doing-dot{background:#e5ab5d}.done-dot{background:#5bc69a}.board-columns article{background:#292541;border:1px solid rgba(255,255,255,.06);border-radius:7px;padding:9px;margin-bottom:7px}.board-columns article>small{display:block;color:#9d8ce3;font-size:7px;letter-spacing:.7px;margin-bottom:5px}.board-columns article strong{display:block;font-size:9px;line-height:1.5;min-height:26px}.board-columns footer{margin-top:9px;color:#9992b0;font-size:7px}.board-columns footer span{width:17px;height:17px;display:grid;place-items:center;background:#62548d;border-radius:50%;color:#fff;font-size:6px}.floating-workload,.floating-live{position:absolute;z-index:2;background:#fff;color:#242039;box-shadow:0 12px 35px rgba(0,0,0,.3);border-radius:12px}.floating-workload{right:-20px;bottom:12px;display:flex;align-items:center;gap:9px;padding:11px 13px}.float-icon{width:32px;height:32px;display:grid;place-items:center;border-radius:9px;background:#eee9ff;color:#7559d9}.floating-workload div{display:grid;gap:4px}.floating-workload small{color:#8c849f}.floating-workload b{font-size:10px}.float-check{width:22px;height:22px;display:grid;place-items:center;background:#e3f8ed;border-radius:50%;color:#259768}.floating-live{left:-19px;top:21px;padding:10px 13px;font-size:9px;font-weight:700}.floating-live i{display:inline-block;width:7px;height:7px;background:#20b77a;border-radius:50%;margin-right:6px}.trust-strip{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:21px 0;border-top:1px solid rgba(255,255,255,.08);border-bottom:1px solid rgba(255,255,255,.08);flex-wrap:wrap}.trust-strip>span{color:#716c89;font-size:9px;letter-spacing:1.4px;font-weight:800}.trust-strip b{display:flex;align-items:center;gap:8px;color:#c3bfd5;font-size:11px;font-weight:600}.trust-strip i{color:#a288f1}.features{padding:105px 0}.section-intro{text-align:center;max-width:600px;margin:0 auto 42px}.section-intro h2{font-size:39px;letter-spacing:-1.5px;line-height:1.15;margin:15px 0}.section-intro p{font-size:13px;line-height:1.8;color:#aaa7bf}.feature-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px}.feature-grid article{padding:23px 19px;border:1px solid rgba(255,255,255,.09);border-radius:14px;background:linear-gradient(140deg,rgba(255,255,255,.045),rgba(255,255,255,.015))}.feature-icon{width:38px;height:38px;display:grid;place-items:center;border-radius:10px;font-size:17px}.feature-icon.violet{background:rgba(140,108,241,.16);color:#ac95ff}.feature-icon.blue{background:rgba(85,143,236,.15);color:#83b4ff}.feature-icon.green{background:rgba(60,191,139,.14);color:#70d8b2}.feature-icon.orange{background:rgba(224,155,79,.15);color:#f1ba78}.feature-grid h3{font-size:14px;margin:18px 0 9px}.feature-grid p{font-size:11px;line-height:1.8;color:#a6a1b9;margin:0}.closing-cta{display:flex;justify-content:space-between;align-items:center;gap:24px;padding:36px;border:1px solid rgba(167,139,255,.25);border-radius:18px;background:radial-gradient(ellipse at 90% 0,rgba(132,95,224,.24),transparent 50%),#19162d;margin-bottom:76px}.closing-cta h2{font-size:26px;letter-spacing:-.8px;margin:10px 0 7px}.closing-cta p{font-size:12px;color:#aaa7bf;margin:0}.public-footer{display:grid;grid-template-columns:1fr 1fr 2fr;align-items:center;gap:15px;padding:24px 0 30px;border-top:1px solid rgba(255,255,255,.08)}.public-footer>span{font-size:10px;color:#86819e}.public-footer>div{display:flex;justify-content:flex-end;gap:20px}.public-footer small{grid-column:1/-1;color:#6c6781;font-size:9px}.public-footer a{font-size:10px}@media(max-width:1000px){.hero{grid-template-columns:1fr;gap:10px;padding:60px 0}.hero-copy{text-align:center}.hero-copy>p{margin-left:auto;margin-right:auto}.hero-actions,.hero-proof{justify-content:center}.hero-visual{max-width:690px;width:100%;margin:0 auto}.feature-grid{grid-template-columns:repeat(2,1fr)}}@media(max-width:650px){.landing{padding:0 5%}.public-nav{height:68px}.nav-links{display:none}.nav-actions{gap:12px}.nav-actions .btn-primary{padding:9px 12px}.hero{padding:50px 0 40px;min-height:auto}.hero h1{font-size:46px;letter-spacing:-2.8px}.hero-copy>p{font-size:13px}.hero-actions{flex-wrap:wrap}.hero-proof{gap:12px;font-size:9px}.hero-visual{padding:28px 0 56px}.dashboard-card{padding:13px;transform:none}.board-columns{gap:5px}.board-columns>div{padding:6px}.board-columns article{padding:6px}.board-columns article strong{font-size:8px}.floating-live{left:-2px;top:0}.floating-workload{right:-2px;bottom:0;padding:8px}.trust-strip{justify-content:center}.trust-strip>span{width:100%;text-align:center}.features{padding:70px 0}.section-intro h2{font-size:31px}.feature-grid{grid-template-columns:1fr 1fr;gap:8px}.feature-grid article{padding:15px 12px}.feature-grid h3{font-size:12px}.feature-grid p{font-size:10px}.closing-cta{align-items:flex-start;flex-direction:column;padding:24px;margin-bottom:48px}.closing-cta h2{font-size:23px}.public-footer{grid-template-columns:1fr 1fr}.public-footer>span{display:none}.public-footer>div{grid-column:1/-1;justify-content:flex-start;flex-wrap:wrap}.public-footer small{grid-column:1/-1}}@media(max-width:390px){.feature-grid{grid-template-columns:1fr}.hero h1{font-size:40px}.board-columns label{font-size:8px}}

:host{background:var(--page);color:var(--ink)}.landing{background:radial-gradient(ellipse at 76% 20%,color-mix(in srgb,var(--purple) 15%,transparent),transparent 36%),var(--page);color:var(--ink)}
.brand{color:var(--ink)}.nav-links a,.login-link,.public-footer a{color:var(--muted)}.nav-links a:hover,.login-link:hover,.public-footer a:hover{color:var(--purple)}
.hero-copy>p,.section-intro p,.feature-grid p,.hero-proof{color:var(--muted)}.trust-strip{border-color:var(--line)}
.feature-grid article{background:var(--surface);border-color:var(--line);color:var(--ink)}.feature-grid h3{color:var(--ink)}
.public-footer{border-color:var(--line)}.public-footer>span{color:var(--muted)}.dashboard-card{color:#f8f7ff}.closing-cta{color:#f8f7ff}.closing-cta p{color:#c3bfd5}
.theme-switch{display:inline-flex;align-items:center;gap:3px;padding:4px;background:var(--surface-alt);border:1px solid var(--line);border-radius:10px}
.theme-switch button{width:27px;height:27px;border:0;border-radius:7px;background:transparent;color:var(--muted);display:grid;place-items:center}.theme-switch button.active{background:var(--surface);color:var(--purple);box-shadow:0 1px 5px #0002}
@media(max-width:650px){.nav-actions{gap:8px}.theme-switch button{width:24px;height:24px}.nav-links{display:none}}


/* TaskFlow Aurora home theme and teal interaction states */
.landing{
 background:
  radial-gradient(ellipse at 4% 9%,rgba(31,216,190,.17),transparent 34%),
  radial-gradient(ellipse at 76% 17%,rgba(82,108,231,.18),transparent 38%),
  radial-gradient(ellipse at 69% 96%,rgba(204,78,183,.12),transparent 36%),
  var(--page);
 color:var(--ink);
}
.brand-mark{width:32px;height:32px;display:inline-grid;place-items:center;flex:none;border-radius:10px;background:#e6f7f2;color:#167c70;box-shadow:0 0 22px rgba(45,226,192,.12)}
.brand-mark svg{width:19px;height:19px;display:block}
.brand img{display:none}
.nav-links a,.login-link,.public-footer a{transition:color .22s,transform .22s}
.nav-links a:hover,.login-link:hover,.public-footer a:hover{color:#2de2c0;transform:translateY(-1px)}
.hero h1 span,.section-intro h2 span{background:linear-gradient(100deg,#bd6bfa 0%,#ef70b8 52%,#2ddfc2 100%);background-clip:text;-webkit-background-clip:text;color:transparent}
.glow{background:radial-gradient(ellipse,rgba(45,226,192,.24),rgba(93,112,231,.18) 43%,transparent 70%);filter:blur(28px);animation:tf-home-glow 10s ease-in-out infinite alternate}
@keyframes tf-home-glow{from{transform:translate3d(-2%,1%,0) scale(.96)}to{transform:translate3d(3%,-2%,0) scale(1.08)}}
.dashboard-card{background:linear-gradient(145deg,#101d25 0%,#111725 62%,#1d122c 100%);border:1px solid rgba(45,226,192,.24);transition:transform .38s cubic-bezier(.2,.8,.2,1),border-color .35s,box-shadow .35s}
.dashboard-card:hover{transform:perspective(1200px) rotateY(-2deg) translateY(-5px);border-color:rgba(45,226,192,.72);box-shadow:0 28px 78px rgba(0,0,0,.42),0 0 0 1px rgba(45,226,192,.16),0 0 42px rgba(45,226,192,.13)}
.feature-grid article{position:relative;overflow:hidden;transition:transform .3s,border-color .3s,box-shadow .3s}
.feature-grid article::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:0;border-radius:inherit;background:radial-gradient(ellipse at 90% 0%,rgba(45,226,192,.16),transparent 58%);transition:opacity .3s}
.feature-grid article:hover{transform:translateY(-5px);border-color:rgba(45,226,192,.58);box-shadow:0 16px 42px rgba(0,0,0,.22),0 0 28px rgba(45,226,192,.09)}
.feature-grid article:hover::before{opacity:1}
.feature-grid article>*{position:relative;z-index:1}
.closing-cta{border-color:rgba(45,226,192,.24);transition:border-color .3s,box-shadow .3s,transform .3s}
.closing-cta:hover{border-color:rgba(45,226,192,.66);box-shadow:0 0 34px rgba(45,226,192,.1);transform:translateY(-2px)}
.btn-primary{background:linear-gradient(110deg,#526fcb 0%,#8664cf 54%,#b45fbe 100%);background-size:180% 100%;transition:background-position .35s,transform .25s,box-shadow .35s,border-color .35s}
.btn-primary:hover{background:linear-gradient(110deg,#12bfa9 0%,#25d8b5 55%,#55d7bc 100%);background-size:180% 100%;background-position:100% 0;box-shadow:0 9px 28px rgba(34,210,177,.24);color:#061411;transform:translateY(-2px)}
.secondary-link{transition:color .25s,transform .25s}
.secondary-link:hover{color:#2de2c0;transform:translateX(3px)}
.theme-switch button:hover{color:#2de2c0;background:rgba(45,226,192,.1)}
@media(prefers-reduced-motion:reduce){.glow{animation:none}.dashboard-card,.feature-grid article,.closing-cta,.btn-primary,.secondary-link{transition:none}}


/* Public Home only: Aurora layers, pointer-follow glow and floating motion */
.landing{position:relative;isolation:isolate;background:radial-gradient(ellipse at 5% 8%,color-mix(in srgb,#2de2c0 18%,transparent),transparent 34%),radial-gradient(ellipse at 78% 18%,color-mix(in srgb,#5b8cff 18%,transparent),transparent 38%),radial-gradient(ellipse at 68% 94%,color-mix(in srgb,#ff5fa8 12%,transparent),transparent 38%),var(--page);color:var(--ink)}
.landing::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background:radial-gradient(520px circle at var(--tf-pointer-x,50%) var(--tf-pointer-y,30%),rgba(45,226,192,.17),transparent 70%);transition:background .12s ease-out}
.landing>*{position:relative;z-index:1}
.hero-visual{isolation:isolate}
.hero-visual::before,.hero-visual::after{content:"";position:absolute;z-index:0;left:50%;top:50%;width:min(82%,520px);aspect-ratio:1;border:1px solid rgba(45,226,192,.13);border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;box-shadow:0 0 0 34px rgba(45,226,192,.025),0 0 0 82px rgba(108,105,235,.035);animation:tf-orbit 28s linear infinite}
.hero-visual::after{width:min(65%,410px);border-color:rgba(176,104,235,.17);box-shadow:0 0 0 28px rgba(176,104,235,.03);animation-duration:23s;animation-direction:reverse}
.glow{z-index:0;background:radial-gradient(ellipse,rgba(45,226,192,.22),rgba(93,112,231,.17) 45%,transparent 72%);filter:blur(30px);animation:tf-glow-drift 9s ease-in-out infinite alternate}
.dashboard-card{z-index:1;background:transparent!important;border:0!important;box-shadow:none!important;padding:21px;transform:perspective(1200px) rotateY(-4deg);transition:transform .5s cubic-bezier(.2,.8,.2,1),filter .4s}
.dashboard-card:hover{transform:perspective(1200px) rotateY(-1deg) translateY(-6px) scale(1.012);filter:drop-shadow(0 18px 26px rgba(45,226,192,.13))}
.board-columns>div{background:linear-gradient(145deg,rgba(18,31,45,.78),rgba(16,19,35,.78));border:1px solid rgba(160,185,216,.13);backdrop-filter:blur(15px);transition:transform .32s,border-color .32s,box-shadow .32s}
.board-columns>div:hover{transform:translateY(-5px);border-color:rgba(45,226,192,.58);box-shadow:0 14px 34px rgba(45,226,192,.09)}
.board-columns article{transition:transform .25s,border-color .25s,background .25s}
.board-columns article:hover{transform:translateY(-3px);border-color:rgba(45,226,192,.48);background:#1c2b39}
.floating-workload{animation:tf-float 5.8s ease-in-out infinite;transition:transform .3s,box-shadow .3s}
.floating-workload:hover{transform:translateY(-7px) scale(1.025);box-shadow:0 18px 42px rgba(45,226,192,.2)}
.floating-live{animation:tf-float 6.5s ease-in-out infinite -2s;transition:box-shadow .3s,transform .3s}
.floating-live:hover{transform:translateY(-5px);box-shadow:0 14px 36px rgba(45,226,192,.22)}
.hero h1 span,.section-intro h2 span{background:linear-gradient(100deg,#bd6bfa 0%,#ef70b8 52%,#2ddfc2 100%);background-clip:text;-webkit-background-clip:text;color:transparent}
.nav-links a,.login-link,.public-footer a{position:relative;transition:color .24s,transform .24s}
.nav-links a::after,.public-footer a::after{content:"";position:absolute;left:0;right:100%;bottom:-6px;height:1px;background:#2de2c0;transition:right .24s}
.nav-links a:hover,.login-link:hover,.public-footer a:hover{color:#2de2c0;transform:translateY(-1px)}
.nav-links a:hover::after,.public-footer a:hover::after{right:0}
.feature-grid article{position:relative;overflow:hidden;transition:transform .32s,border-color .32s,box-shadow .32s}
.feature-grid article::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:0;border-radius:inherit;background:radial-gradient(ellipse at 90% 0%,rgba(45,226,192,.17),transparent 58%);transition:opacity .3s}
.feature-grid article:hover{transform:translateY(-6px);border-color:rgba(45,226,192,.62);box-shadow:0 16px 42px rgba(0,0,0,.2),0 0 26px rgba(45,226,192,.09)}
.feature-grid article:hover::before{opacity:1}
.feature-grid article>*{position:relative;z-index:1}
.closing-cta{border-color:rgba(45,226,192,.26);transition:border-color .3s,box-shadow .3s,transform .3s}
.closing-cta:hover{border-color:rgba(45,226,192,.68);box-shadow:0 0 36px rgba(45,226,192,.11);transform:translateY(-3px)}
.btn-primary{background:linear-gradient(110deg,#526fcb 0%,#8664cf 54%,#b45fbe 100%);transition:background .35s,transform .25s,box-shadow .35s}
.btn-primary:hover{background:linear-gradient(110deg,#12bfa9 0%,#25d8b5 55%,#55d7bc 100%);box-shadow:0 9px 28px rgba(34,210,177,.25);color:#061411;transform:translateY(-3px)}
.secondary-link{transition:color .25s,transform .25s}
.secondary-link:hover{color:#2de2c0;transform:translateX(4px)}
.theme-switch button:hover{color:#2de2c0;background:rgba(45,226,192,.1)}
@keyframes tf-orbit{from{transform:translate(-50%,-50%) rotate(0deg)}to{transform:translate(-50%,-50%) rotate(360deg)}}
@keyframes tf-glow-drift{from{transform:translate3d(-2%,1%,0) scale(.95)}to{transform:translate3d(3%,-2%,0) scale(1.08)}}
@keyframes tf-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}
@media(max-width:650px){.hero-visual::before{width:88%}.hero-visual::after{width:70%}.dashboard-card{padding:10px;transform:none}.dashboard-card:hover{transform:translateY(-3px)}}
@media(prefers-reduced-motion:reduce){.hero-visual::before,.hero-visual::after,.glow,.floating-workload,.floating-live{animation:none}.dashboard-card,.board-columns>div,.board-columns article,.feature-grid article,.closing-cta,.btn-primary,.secondary-link{transition:none}}


/* Continuous ambient movement: runs even when the pointer is still */
.landing{width:100%;min-height:100vh;position:relative;isolation:isolate}
.landing::after{content:"";position:absolute;inset:-14%;z-index:0;pointer-events:none;filter:blur(38px);opacity:.82;background:radial-gradient(42vw 42vw at 13% 20%,rgba(23,205,184,.2),transparent 65%),radial-gradient(40vw 40vw at 75% 24%,rgba(88,111,239,.22),transparent 66%),radial-gradient(34vw 34vw at 68% 84%,rgba(205,76,181,.16),transparent 68%);animation:tf-home-ambient 21s ease-in-out infinite alternate}
@keyframes tf-home-ambient{0%{transform:translate3d(-2%,-1%,0) scale(1)}50%{transform:translate3d(2%,2%,0) scale(1.07)}100%{transform:translate3d(-1%,3%,0) scale(1.02)}}
@media(prefers-reduced-motion:reduce){.landing::after{animation:none}}


/* Home follows the same Aurora theme tokens as the existing public Contact page and workspace. */
:host{background:var(--page);color:var(--ink)}
.landing{background:radial-gradient(ellipse at 7% 12%,color-mix(in srgb,var(--a1) 17%,transparent),transparent 37%),radial-gradient(ellipse at 76% 18%,color-mix(in srgb,var(--a2) 17%,transparent),transparent 39%),radial-gradient(ellipse at 72% 93%,color-mix(in srgb,var(--a4) 12%,transparent),transparent 38%),var(--page);color:var(--ink)}
.public-nav{border-color:var(--line)}
.brand,.public-footer .brand{color:var(--ink)}
.nav-links a,.login-link,.public-footer a{color:var(--muted)}
.nav-links a:hover,.login-link:hover,.public-footer a:hover{color:var(--a1)}
.hero-copy>p,.section-intro p,.feature-grid p,.hero-proof,.public-footer>span,.public-footer small{color:var(--muted)}
.hero h1,.section-intro h2,.closing-cta h2{color:var(--ink)}
.hero h1 span,.section-intro h2 span{background:var(--grad);background-clip:text;-webkit-background-clip:text;color:transparent}
.glow{background:radial-gradient(ellipse,color-mix(in srgb,var(--a1) 25%,transparent),color-mix(in srgb,var(--a3) 13%,transparent) 48%,transparent 72%)}
.dashboard-card{color:var(--ink)}
.feature-grid article{background:var(--glass);border-color:var(--line);backdrop-filter:blur(18px) saturate(140%)}
.feature-grid h3{color:var(--ink)}
.closing-cta{background:linear-gradient(125deg,var(--surface),var(--surface-alt));border-color:var(--line);color:var(--ink)}
.closing-cta p{color:var(--muted)}
.trust-strip{border-color:var(--line)}
.trust-strip b{color:var(--ink)}
.theme-switch{background:var(--surface-alt);border-color:var(--line)}
.theme-switch button{color:var(--muted)}
.theme-switch button.active{background:var(--surface);color:var(--a1)}
.nav-actions .btn-primary,.hero-actions .btn-primary,.closing-cta .btn-primary{background:var(--grad-btn);color:#fff}
.session-status,.welcome-back{font-size:11px;color:var(--muted);white-space:nowrap}
.session-retry{border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);padding:9px 13px;font:inherit;font-size:11px;cursor:pointer;transition:border-color .2s,color .2s,box-shadow .2s}
.session-retry:hover{border-color:var(--a1);color:var(--a1);box-shadow:0 0 0 3px color-mix(in srgb,var(--a1) 12%,transparent)}
.nav-actions .btn-primary:hover,.hero-actions .btn-primary:hover,.closing-cta .btn-primary:hover{background:linear-gradient(110deg,#12bfa9,#25d8b5 55%,#55d7bc);color:#061411}
@media(max-width:650px){.welcome-back{display:none}.nav-actions{gap:10px}.session-status{display:none}}

`]
})
export class LandingComponent implements OnInit {
 readonly year=new Date().getFullYear();
 readonly theme=inject(ThemeService);
 private readonly api=inject(ApiService);
 readonly sessionState=signal<LandingSessionState>('checking');
 readonly currentUser=signal<User|null>(null);
 ngOnInit():void{this.checkSession();}
 checkSession():void{
  const token=sessionStorage.getItem('todos_access_token');
  if(!token){this.currentUser.set(null);this.sessionState.set('guest');return;}
  this.sessionState.set('checking');
  this.api.profile().subscribe({
   next:response=>{this.currentUser.set(response.data);this.sessionState.set('authenticated');},
   error:(error:HttpErrorResponse)=>{
    this.currentUser.set(null);
    if(error.status===401||error.status===403){sessionStorage.removeItem('todos_access_token');this.sessionState.set('guest');return;}
    this.sessionState.set('unavailable');
   }
  });
 }
 onPointerMove(event:PointerEvent):void{const el=event.currentTarget as HTMLElement;const rect=el.getBoundingClientRect();if(!rect.width||!rect.height)return;const x=Math.max(0,Math.min(100,((event.clientX-rect.left)/rect.width)*100));const y=Math.max(0,Math.min(100,((event.clientY-rect.top)/rect.height)*100));el.style.setProperty('--tf-pointer-x',x+'%');el.style.setProperty('--tf-pointer-y',y+'%');}
}
