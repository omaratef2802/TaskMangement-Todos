import {CommonModule} from '@angular/common';
import {HttpErrorResponse} from '@angular/common/http';
import {Component,OnInit,inject,signal} from '@angular/core';
import {ActivatedRoute,RouterLink} from '@angular/router';
import {ApiService} from './core/api.service';
import {ThemeService} from './core/theme.service';
import {User} from './core/models';

type PublicPage='about'|'faq'|'not-found';
type PublicSessionState='checking'|'authenticated'|'guest'|'unavailable';

@Component({
 standalone:true,
 selector:'app-public-page',
 imports:[CommonModule,RouterLink],
 template:`
<main class="public-page" (pointermove)="onPointerMove($event)">
 <nav class="public-nav">
  <a class="brand" routerLink="/"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span>TaskFlow</span></a>
  <div class="nav-links"><a routerLink="/">Home</a><a routerLink="/about" [class.active]="page()==='about'">About</a><a routerLink="/faq" [class.active]="page()==='faq'">FAQ</a><a routerLink="/contact">Contact</a></div>
  <div class="nav-actions">
   <div class="theme-switch">
    <button type="button" aria-label="Light theme" [class.active]="theme.preference()==='light'" (click)="theme.set('light')"><i class="bi bi-sun"></i></button>
    <button type="button" aria-label="Dark theme" [class.active]="theme.preference()==='dark'" (click)="theme.set('dark')"><i class="bi bi-moon-stars"></i></button>
    <button type="button" aria-label="System theme" [class.active]="theme.preference()==='system'" (click)="theme.set('system')"><i class="bi bi-display"></i></button>
   </div>
   @if(sessionState()==='checking'){<span class="session-status" aria-live="polite">Checking session...</span>}
   @else if(sessionState()==='authenticated'){<span class="welcome-back">Welcome back, {{currentUser()?.fname}}</span><a class="btn-primary" routerLink="/app">Open workspace <i class="bi bi-arrow-up-right"></i></a>}
   @else if(sessionState()==='guest'){<a class="login-link" routerLink="/login">Log in</a><a class="btn-primary" routerLink="/register">Get started <i class="bi bi-arrow-up-right"></i></a>}
   @else{<button type="button" class="session-retry" (click)="checkSession()">Retry session</button>}
  </div>
 </nav>

 @if(page()==='about'){
  <section class="public-hero about-hero">
   <div class="hero-copy">
    <span class="eyebrow"><i></i> ABOUT TASKFLOW</span>
    <h1>Good work happens<br><span>when teams flow.</span></h1>
    <p>TaskFlow brings projects, tasks and people into one connected workspace. Everyone can see what matters, understand what comes next and keep work moving together.</p>
    <div class="hero-actions">
     @if(sessionState()==='authenticated'){<a class="btn-primary large" routerLink="/app">Explore your workspace <i class="bi bi-arrow-up-right"></i></a>}
     @else if(sessionState()==='guest'){<a class="btn-primary large" routerLink="/register">Create your workspace <i class="bi bi-arrow-up-right"></i></a>}
     @else if(sessionState()==='unavailable'){<button type="button" class="session-retry" (click)="checkSession()">Retry session check</button>}
     @else{<span class="session-status">Checking your workspace...</span>}
     <a class="secondary-link" routerLink="/contact">Talk to the team <i class="bi bi-arrow-right"></i></a>
    </div>
    <div class="hero-proof"><span><i class="bi bi-check-circle-fill"></i> Clear ownership</span><span><i class="bi bi-check-circle-fill"></i> Connected teamwork</span><span><i class="bi bi-check-circle-fill"></i> Shared progress</span></div>
   </div>
   <div class="public-hero-visual about-visual" aria-label="TaskFlow workspace overview">
    <div class="visual-glow"></div><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="orbit orbit-three"></div>
    <div class="about-core"><span class="core-mark"><i class="bi bi-check2"></i></span><small>ONE CONNECTED WORKSPACE</small><b>TaskFlow</b><span class="core-caption">Plan · Work · Progress</span></div>
    <div class="orbit-node node-projects"><span><i class="bi bi-kanban"></i></span><div><b>Projects</b><small>Make work visible</small></div></div>
    <div class="orbit-node node-teams"><span><i class="bi bi-people"></i></span><div><b>Teams</b><small>Work as one</small></div></div>
    <div class="orbit-node node-workflows"><span><i class="bi bi-diagram-3"></i></span><div><b>Workflows</b><small>Keep things moving</small></div></div>
    <div class="orbit-node node-progress"><span><i class="bi bi-activity"></i></span><div><b>Progress</b><small>See what's next</small></div></div>
    <div class="orbit-live"><i></i> Everyone in sync</div>
   </div>
  </section>
  <section class="public-trust-strip"><span>ONE SPACE FOR BETTER WORK</span><b><i class="bi bi-kanban"></i> Projects</b><b><i class="bi bi-lightning-charge"></i> Workflows</b><b><i class="bi bi-people"></i> Teams</b><b><i class="bi bi-activity"></i> Progress</b></section>
  <section class="public-features">
   <div class="section-intro"><span class="eyebrow">HOW TASKFLOW HELPS</span><h2>Everything in sync.<br><span>Nothing slipping through.</span></h2><p>One clear place for the everyday work that moves a team forward.</p></div>
   <div class="public-feature-grid">
    <article><span class="feature-icon violet"><i class="bi bi-kanban"></i></span><h3>Make work visible</h3><p>Organize projects, tasks, priorities and deadlines so everyone knows what needs attention.</p></article>
    <article><span class="feature-icon blue"><i class="bi bi-diagram-3"></i></span><h3>Build reliable workflows</h3><p>Turn routine steps into helpful rules that notify the right people and keep tasks moving.</p></article>
    <article><span class="feature-icon green"><i class="bi bi-people"></i></span><h3>Balance team workload</h3><p>See who owns each task, follow progress and spot work that needs support.</p></article>
    <article><span class="feature-icon orange"><i class="bi bi-broadcast"></i></span><h3>Stay connected live</h3><p>Follow updates, comments and notifications without losing context.</p></article>
   </div>
  </section>
  <section class="closing-cta"><div><span class="eyebrow">READY WHEN YOU ARE</span><h2>Make room for meaningful work.</h2><p>Bring your team together and keep the next step clear.</p></div>
   @if(sessionState()==='authenticated'){<a class="btn-primary large" routerLink="/app">Open your workspace <i class="bi bi-arrow-up-right"></i></a>}
   @else if(sessionState()==='guest'){<a class="btn-primary large" routerLink="/register">Create your workspace <i class="bi bi-arrow-up-right"></i></a>}
   @else if(sessionState()==='unavailable'){<button type="button" class="session-retry" (click)="checkSession()">Retry session check</button>}
   @else{<span class="session-status">Checking your workspace...</span>}
  </section>
 }
 @else if(page()==='faq'){
  <section class="public-hero faq-hero">
   <div class="hero-copy">
    <span class="eyebrow"><i></i> TASKFLOW HELP CENTER</span>
    <h1>Questions, meet<br><span>clear answers.</span></h1>
    <p>Find quick answers about setting up your workspace, organizing tasks, collaborating with teammates and using workflows.</p>
    <div class="hero-actions">@if(sessionState()==='authenticated'){<a class="btn-primary large" routerLink="/app">Open your workspace <i class="bi bi-arrow-up-right"></i></a>}@else if(sessionState()==='guest'){<a class="btn-primary large" routerLink="/register">Get started <i class="bi bi-arrow-up-right"></i></a>}@else if(sessionState()==='unavailable'){<button type="button" class="session-retry" (click)="checkSession()">Retry session check</button>}@else{<span class="session-status">Checking your workspace...</span>}<a class="secondary-link" routerLink="/contact">Still need help? <i class="bi bi-arrow-right"></i></a></div>
    <div class="hero-proof"><span><i class="bi bi-check-circle-fill"></i> Getting started</span><span><i class="bi bi-check-circle-fill"></i> Teams & permissions</span><span><i class="bi bi-check-circle-fill"></i> Workflows</span></div>
   </div>
   <div class="public-hero-visual faq-visual" aria-label="A simple TaskFlow process">
    <div class="visual-glow"></div><div class="faq-orbit faq-orbit-one"></div><div class="faq-orbit faq-orbit-two"></div>
    <div class="faq-flow-line"></div>
    <div class="faq-step step-plan"><span>01</span><i class="bi bi-lightbulb"></i><b>Plan</b><small>Know what matters</small></div>
    <div class="faq-step step-work"><span>02</span><i class="bi bi-kanban"></i><b>Work</b><small>Move tasks forward</small></div>
    <div class="faq-step step-progress"><span>03</span><i class="bi bi-graph-up-arrow"></i><b>Progress</b><small>See what's next</small></div>
    <div class="faq-center-note"><i class="bi bi-check2-circle"></i><span>One connected flow</span></div>
   </div>
  </section>
  <section class="faq-section">
   <div class="faq-section-heading"><div><span class="eyebrow">FREQUENTLY ASKED QUESTIONS</span><h2>Good to know<br><span>before you begin.</span></h2></div><p>Can't find what you're looking for? <a routerLink="/contact">Contact the TaskFlow team <i class="bi bi-arrow-up-right"></i></a></p></div>
   <div class="faq-grid">
    <article><span class="faq-number">01 / GETTING STARTED</span><h3>What can I manage with TaskFlow?</h3><p>Organize tasks into projects and workspaces, assign teammates, set priorities and deadlines, and follow activity in one place.</p></article>
    <article><span class="faq-number">02 / GETTING STARTED</span><h3>How do I create an account?</h3><p>Choose Get started, enter your details and create your account. You can then open your workspace and start organizing work.</p></article>
    <article><span class="faq-number">03 / COLLABORATION</span><h3>Can I collaborate with my team?</h3><p>Yes. Invite teammates, assign tasks, share comments and follow updates so everyone stays aligned.</p></article>
    <article><span class="faq-number">04 / COLLABORATION</span><h3>How is work shared across a team?</h3><p>Organizations and workspaces help structure access and ownership, while task assignments make responsibilities clear.</p></article>
    <article><span class="faq-number">05 / WORKFLOWS</span><h3>What are workflow rules?</h3><p>Workflow rules automate routine task actions, such as notifying teammates or updating task priorities when something changes.</p></article>
    <article><span class="faq-number">06 / SUPPORT</span><h3>How can I report a problem?</h3><p>Open the Contact page and send a message. The TaskFlow team can review it through the private support inbox.</p></article>
   </div>
  </section>
  <section class="closing-cta"><div><span class="eyebrow">READY TO MOVE FORWARD?</span><h2>Less searching. More doing.</h2><p>Bring your tasks, team and next steps into one workspace.</p></div>
   @if(sessionState()==='authenticated'){<a class="btn-primary large" routerLink="/app">Open your workspace <i class="bi bi-arrow-up-right"></i></a>}
   @else if(sessionState()==='guest'){<a class="btn-primary large" routerLink="/register">Create your workspace <i class="bi bi-arrow-up-right"></i></a>}
   @else if(sessionState()==='unavailable'){<button type="button" class="session-retry" (click)="checkSession()">Retry session check</button>}
   @else{<span class="session-status">Checking your workspace...</span>}
  </section>
 }
 @else{
  <section class="public-hero not-found-hero"><div class="hero-copy"><span class="eyebrow"><i></i> PAGE NOT FOUND</span><h1>Let's get you<br><span>back in flow.</span></h1><p>The page may have moved. Head back to TaskFlow and continue from your workspace.</p><div class="hero-actions"><a class="btn-primary large" routerLink="/">Back to Home <i class="bi bi-arrow-up-right"></i></a></div></div><div class="public-hero-visual not-found-visual"><div class="visual-glow"></div><div class="not-found-orbit"><i class="bi bi-compass"></i><span>Back to your flow</span></div></div></section>
 }
 <footer class="public-footer">
  <a class="brand" routerLink="/"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span>TaskFlow</span></a>
  <span>Organize work. Empower teams.</span>
  <div><a routerLink="/about">About</a><a routerLink="/faq">FAQ</a><a routerLink="/contact">Contact</a>@if(sessionState()==='authenticated'){<a routerLink="/app">Workspace</a>}@else if(sessionState()==='guest'){<a routerLink="/login">Log in</a>}</div>
  <small>© {{year}} TaskFlow. Built for better teamwork.</small>
 </footer>
</main>
`,
 styles:[`
:host{display:block;min-height:100vh;background:var(--page);color:var(--ink)}
.public-page{position:relative;isolation:isolate;width:100%;max-width:1440px;min-height:100vh;margin:0 auto;padding:0 5.2%;overflow:hidden;background:var(--page);color:var(--ink)}
.public-page::before{content:"";position:absolute;inset:-14%;z-index:0;pointer-events:none;filter:blur(38px);opacity:.82;background:radial-gradient(42vw 42vw at 8% 9%,color-mix(in srgb,var(--a1) 24%,transparent),transparent 65%),radial-gradient(40vw 40vw at 82% 18%,color-mix(in srgb,var(--a2) 24%,transparent),transparent 66%),radial-gradient(38vw 38vw at 67% 90%,color-mix(in srgb,var(--a4) 17%,transparent),transparent 68%);animation:tf-public-ambient 22s ease-in-out infinite alternate}
.public-page::after{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background:radial-gradient(520px circle at var(--tf-pointer-x,50%) var(--tf-pointer-y,32%),color-mix(in srgb,var(--a1) 17%,transparent),transparent 72%);transition:background .12s ease-out}
.public-page>*{position:relative;z-index:1}
@keyframes tf-public-ambient{0%{transform:translate3d(-2%,-1%,0) scale(1)}50%{transform:translate3d(2%,2%,0) scale(1.07)}100%{transform:translate3d(-1%,3%,0) scale(1.02)}}
.public-nav{height:82px;display:flex;align-items:center;justify-content:space-between;gap:20px;border-bottom:1px solid var(--line)}
.brand{display:inline-flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;font-size:19px;font-weight:800;letter-spacing:-.6px;white-space:nowrap}
.brand-mark{width:32px;height:32px;display:grid;place-items:center;border-radius:10px;background:#e6f7f2;color:#167c70;box-shadow:0 0 22px rgba(45,226,192,.12)}
.brand-mark svg{width:19px;height:19px}
.nav-links,.nav-actions{display:flex;align-items:center;gap:24px}
.nav-links a,.login-link,.public-footer a{position:relative;color:var(--muted);text-decoration:none;font-size:12px;transition:color .22s,transform .22s}
.nav-links a::after{content:"";position:absolute;left:0;right:100%;bottom:-8px;height:1px;background:var(--a1);transition:right .25s}
.nav-links a:hover,.nav-links a.active,.login-link:hover,.public-footer a:hover{color:var(--a1)}
.nav-links a:hover::after,.nav-links a.active::after{right:0}
.nav-actions{gap:18px}
.theme-switch{display:inline-flex;align-items:center;gap:3px;padding:4px;background:var(--surface-alt);border:1px solid var(--line);border-radius:10px}
.theme-switch button{width:27px;height:27px;border:0;border-radius:7px;background:transparent;color:var(--muted);display:grid;place-items:center}
.theme-switch button.active{background:var(--surface);color:var(--a1);box-shadow:0 1px 5px #0002}
.btn-primary{display:inline-flex;align-items:center;justify-content:center;gap:9px;padding:11px 17px;border:0;border-radius:10px;background:var(--grad-btn);color:#fff;text-decoration:none;font-size:12px;font-weight:750;box-shadow:0 8px 22px color-mix(in srgb,var(--a3) 20%,transparent);transition:transform .25s,box-shadow .3s,filter .3s,background .3s}
.btn-primary:hover{background:linear-gradient(110deg,#12bfa9,#25d8b5 55%,#55d7bc);color:#061411;transform:translateY(-2px);box-shadow:0 10px 28px rgba(34,210,177,.23)}
.btn-primary.large{padding:14px 20px;font-size:13px}
.hero-copy{position:relative;z-index:2}
.eyebrow{display:inline-flex;align-items:center;gap:8px;color:var(--a1);font-size:10px;letter-spacing:1.6px;font-weight:800}
.eyebrow>i{width:7px;height:7px;border-radius:50%;background:var(--a1);box-shadow:0 0 0 4px color-mix(in srgb,var(--a1) 14%,transparent)}
.public-hero{min-height:620px;display:grid;grid-template-columns:.9fr 1.1fr;align-items:center;gap:35px;padding:62px 0 76px}
.public-hero h1{font-size:clamp(43px,5.5vw,72px);line-height:1.05;letter-spacing:-3.8px;margin:22px 0 18px;font-weight:850;color:var(--ink)}
.public-hero h1 span,.section-intro h2 span,.faq-section-heading h2 span{background:var(--grad);background-clip:text;-webkit-background-clip:text;color:transparent}
.hero-copy>p{color:var(--muted);max-width:480px;font-size:15px;line-height:1.9;margin-bottom:26px}
.hero-actions{display:flex;align-items:center;gap:22px;flex-wrap:wrap}
.secondary-link{color:var(--ink);text-decoration:none;font-size:12px;transition:color .25s,transform .25s}
.secondary-link i{margin-left:6px;color:var(--a3)}
.secondary-link:hover{color:var(--a1);transform:translateX(4px)}
.hero-proof{display:flex;gap:16px;flex-wrap:wrap;margin-top:31px;color:var(--muted);font-size:10px}
.hero-proof i{color:var(--ok);margin-right:5px}
.public-hero-visual{position:relative;min-width:0;min-height:510px;display:grid;place-items:center;isolation:isolate}
.visual-glow{position:absolute;inset:9% 6%;z-index:-1;border-radius:50%;background:radial-gradient(ellipse,color-mix(in srgb,var(--a1) 24%,transparent),color-mix(in srgb,var(--a3) 18%,transparent) 52%,transparent 72%);filter:blur(32px);animation:tf-visual-pulse 8s ease-in-out infinite alternate}
@keyframes tf-visual-pulse{from{transform:scale(.9);opacity:.72}to{transform:scale(1.1);opacity:1}}
.about-visual .orbit{position:absolute;left:50%;top:50%;border:1px solid color-mix(in srgb,var(--a1) 18%,transparent);border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;animation:tf-orbit 34s linear infinite}
.about-visual .orbit-one{width:min(82%,500px);aspect-ratio:1;box-shadow:0 0 0 30px color-mix(in srgb,var(--a1) 3%,transparent),0 0 0 74px color-mix(in srgb,var(--a2) 4%,transparent)}
.about-visual .orbit-two{width:min(64%,390px);aspect-ratio:1;border-color:color-mix(in srgb,var(--a3) 22%,transparent);animation-duration:27s;animation-direction:reverse}
.about-visual .orbit-three{width:min(45%,270px);aspect-ratio:1;border-style:dashed;border-color:color-mix(in srgb,var(--a4) 20%,transparent);animation-duration:46s}
@keyframes tf-orbit{from{rotate:0deg}to{rotate:360deg}}
.about-core{position:relative;z-index:1;width:184px;height:184px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;background:radial-gradient(circle at 36% 24%,color-mix(in srgb,var(--a1) 16%,var(--surface)),var(--surface) 72%);border:1px solid color-mix(in srgb,var(--a1) 26%,var(--line));box-shadow:0 0 0 13px color-mix(in srgb,var(--a1) 3%,transparent),0 22px 55px #0002;animation:tf-core-breathe 6s ease-in-out infinite}
@keyframes tf-core-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}
.core-mark{width:42px;height:42px;display:grid;place-items:center;border-radius:13px;background:var(--grad-btn);color:#fff;font-size:22px;box-shadow:0 8px 22px color-mix(in srgb,var(--a3) 26%,transparent)}
.about-core small{font-size:8px;letter-spacing:1.2px;color:var(--muted)}
.about-core>b{font-size:22px;color:var(--ink)}
.core-caption{font-size:9px;color:var(--muted)}
.orbit-node{position:absolute;z-index:2;display:flex;align-items:center;gap:10px;min-width:160px;padding:11px 13px;border:1px solid var(--line);border-radius:13px;background:color-mix(in srgb,var(--surface) 86%,transparent);backdrop-filter:blur(16px);box-shadow:0 13px 36px #0002;animation:tf-node-float 7s ease-in-out infinite}
.orbit-node>span{width:35px;height:35px;flex:none;display:grid;place-items:center;border-radius:10px;background:color-mix(in srgb,var(--a1) 12%,var(--surface));color:var(--a1);font-size:16px}
.orbit-node>div{display:grid;gap:3px}
.orbit-node b{font-size:11px;color:var(--ink)}
.orbit-node small{font-size:9px;color:var(--muted)}
.node-projects{top:14%;right:1%;animation-delay:-1.2s}
.node-teams{left:0;top:43%;animation-delay:-3.4s}
.node-workflows{right:0;bottom:16%;animation-delay:-2.2s}
.node-progress{left:5%;bottom:4%;animation-delay:-4.1s}
@keyframes tf-node-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-11px)}}
.orbit-live{position:absolute;left:50%;bottom:0;display:flex;align-items:center;gap:7px;transform:translateX(-50%);padding:8px 13px;border-radius:30px;background:var(--surface);border:1px solid var(--line);color:var(--muted);font-size:9px;box-shadow:0 10px 30px #0002}
.orbit-live i{width:7px;height:7px;border-radius:50%;background:#2ddf98;box-shadow:0 0 0 4px rgba(45,223,152,.13);animation:tf-live-pulse 2s ease-in-out infinite}
@keyframes tf-live-pulse{50%{box-shadow:0 0 0 8px rgba(45,223,152,0)}}
.faq-visual .faq-orbit{position:absolute;left:50%;top:49%;border:1px solid color-mix(in srgb,var(--a2) 22%,transparent);border-radius:50%;transform:translate(-50%,-50%);animation:tf-orbit 38s linear infinite}
.faq-orbit-one{width:min(78%,480px);aspect-ratio:1;box-shadow:0 0 0 34px color-mix(in srgb,var(--a2) 3%,transparent),0 0 0 82px color-mix(in srgb,var(--a4) 3%,transparent)}
.faq-orbit-two{width:min(52%,320px);aspect-ratio:1;border-style:dashed;border-color:color-mix(in srgb,var(--a1) 25%,transparent)!important;animation-direction:reverse!important;animation-duration:29s!important}
.faq-flow-line{position:absolute;left:15%;right:15%;top:49%;height:1px;background:linear-gradient(90deg,transparent,var(--a1),var(--a3),var(--a4),transparent);filter:drop-shadow(0 0 7px var(--a1));animation:tf-line-glow 4s ease-in-out infinite alternate}
@keyframes tf-line-glow{from{opacity:.45;filter:drop-shadow(0 0 3px var(--a1))}to{opacity:1;filter:drop-shadow(0 0 12px var(--a3))}}
.faq-step{position:absolute;z-index:2;width:142px;min-height:130px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:12px 8px;border:1px solid var(--line);border-radius:16px;background:color-mix(in srgb,var(--surface) 88%,transparent);backdrop-filter:blur(15px);box-shadow:0 18px 45px #0002;animation:tf-node-float 6s ease-in-out infinite}
.faq-step>span{font-size:8px;letter-spacing:1.4px;color:var(--a1)}
.faq-step>i{font-size:25px;color:var(--a3)}
.faq-step>b{font-size:12px;color:var(--ink)}
.faq-step>small{font-size:8px;color:var(--muted)}
.step-plan{left:3%;top:18%;animation-delay:-1.7s}
.step-work{right:2%;top:34%;animation-delay:-3.1s}
.step-progress{left:28%;bottom:8%;animation-delay:-.8s}
.faq-center-note{position:absolute;right:6%;bottom:4%;display:flex;align-items:center;gap:7px;padding:8px 12px;background:var(--surface);border:1px solid var(--line);border-radius:30px;color:var(--muted);font-size:9px;box-shadow:0 10px 30px #0002}
.faq-center-note i{color:var(--ok);font-size:13px}
.public-trust-strip{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:21px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);flex-wrap:wrap}
.public-trust-strip>span{color:var(--muted);font-size:9px;letter-spacing:1.4px;font-weight:800}
.public-trust-strip b{display:flex;align-items:center;gap:8px;color:var(--ink);font-size:11px;font-weight:600}
.public-trust-strip b i{color:var(--a3)}
.public-features{padding:100px 0 110px}
.section-intro{text-align:center;max-width:620px;margin:0 auto 42px}
.section-intro h2{font-size:clamp(30px,4vw,42px);line-height:1.15;letter-spacing:-1.5px;margin:15px 0;color:var(--ink)}
.section-intro p{font-size:13px;line-height:1.8;color:var(--muted)}
.public-feature-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px}
.public-feature-grid article{padding:23px 19px;border:1px solid var(--line);border-radius:14px;background:var(--glass);backdrop-filter:blur(16px);transition:transform .3s,border-color .3s,box-shadow .3s;animation:tf-card-enter .7s both}
.public-feature-grid article:nth-child(2){animation-delay:.08s}.public-feature-grid article:nth-child(3){animation-delay:.16s}.public-feature-grid article:nth-child(4){animation-delay:.24s}
.public-feature-grid article:hover{transform:translateY(-6px);border-color:color-mix(in srgb,var(--a1) 50%,var(--line));box-shadow:0 15px 42px #0002,0 0 25px color-mix(in srgb,var(--a1) 10%,transparent)}
@keyframes tf-card-enter{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
.feature-icon{width:38px;height:38px;display:grid;place-items:center;border-radius:10px;font-size:17px}
.feature-icon.violet{background:color-mix(in srgb,var(--a3) 16%,var(--surface));color:var(--a3)}
.feature-icon.blue{background:color-mix(in srgb,var(--a2) 16%,var(--surface));color:var(--a2)}
.feature-icon.green{background:color-mix(in srgb,var(--a1) 14%,var(--surface));color:var(--a1)}
.feature-icon.orange{background:color-mix(in srgb,#e09b4f 15%,var(--surface));color:#e09b4f}
.public-feature-grid h3{font-size:14px;margin:18px 0 9px;color:var(--ink)}
.public-feature-grid p{font-size:11px;line-height:1.8;color:var(--muted);margin:0}
.faq-section{padding:82px 0 100px}
.faq-section-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:30px;margin-bottom:34px}
.faq-section-heading h2{font-size:clamp(30px,4vw,42px);line-height:1.14;letter-spacing:-1.4px;color:var(--ink);margin:13px 0 0}
.faq-section-heading>p{max-width:330px;color:var(--muted);font-size:12px;line-height:1.8;margin:0}
.faq-section-heading>p a{color:var(--a1);text-decoration:none;font-weight:700}
.faq-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}
.faq-grid article{position:relative;overflow:hidden;padding:23px;border:1px solid var(--line);border-radius:14px;background:var(--glass);backdrop-filter:blur(15px);transition:transform .3s,border-color .3s,box-shadow .3s}
.faq-grid article::before{content:"";position:absolute;inset:0;opacity:0;pointer-events:none;background:radial-gradient(ellipse at 100% 0,color-mix(in srgb,var(--a1) 13%,transparent),transparent 60%);transition:opacity .3s}
.faq-grid article:hover{transform:translateY(-5px);border-color:color-mix(in srgb,var(--a1) 48%,var(--line));box-shadow:0 14px 36px #0002}
.faq-grid article:hover::before{opacity:1}
.faq-grid article>*{position:relative;z-index:1}
.faq-number{font-size:8px;font-weight:800;letter-spacing:1.2px;color:var(--a1)}
.faq-grid h3{font-size:14px;margin:13px 0 8px;color:var(--ink)}
.faq-grid p{font-size:11px;line-height:1.85;color:var(--muted);margin:0}
.closing-cta{display:flex;justify-content:space-between;align-items:center;gap:24px;padding:36px;border:1px solid color-mix(in srgb,var(--a3) 28%,var(--line));border-radius:18px;background:radial-gradient(ellipse at 90% 0,color-mix(in srgb,var(--a3) 18%,transparent),transparent 52%),var(--surface-alt);margin:10px 0 76px}
.closing-cta h2{font-size:26px;letter-spacing:-.8px;margin:10px 0 7px;color:var(--ink)}
.closing-cta p{font-size:12px;color:var(--muted);margin:0}
.public-footer{display:grid;grid-template-columns:1fr 1fr 2fr;align-items:center;gap:15px;padding:24px 0 30px;border-top:1px solid var(--line)}
.public-footer>span{font-size:10px;color:var(--muted)}
.public-footer>div{display:flex;justify-content:flex-end;gap:20px}
.public-footer small{grid-column:1/-1;color:var(--muted);font-size:9px}
.public-footer a{font-size:10px}
.session-status,.welcome-back{font-size:11px;color:var(--muted);white-space:nowrap}
.session-retry{border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);padding:9px 13px;font:inherit;font-size:11px;cursor:pointer;transition:border-color .2s,color .2s,box-shadow .2s}
.session-retry:hover{border-color:var(--a1);color:var(--a1);box-shadow:0 0 0 3px color-mix(in srgb,var(--a1) 12%,transparent)}
@media(max-width:1000px){.public-hero{grid-template-columns:1fr;gap:12px;padding:58px 0}.hero-copy{text-align:center}.hero-copy>p{margin-left:auto;margin-right:auto}.hero-actions,.hero-proof{justify-content:center}.public-hero-visual{max-width:690px;width:100%;margin:0 auto}.public-feature-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:720px){.public-page{padding:0 5%}.public-nav{height:70px}.nav-links{display:none}.nav-actions{gap:10px}.welcome-back{display:none}.public-hero{min-height:auto;padding:50px 0 42px}.public-hero h1{font-size:clamp(42px,10vw,50px);letter-spacing:-2.8px}.hero-copy>p{font-size:13px}.hero-actions{gap:14px}.public-hero-visual{min-height:430px}.about-core{width:154px;height:154px}.orbit-node{min-width:136px;padding:8px}.orbit-node>span{width:30px;height:30px}.node-projects{right:0;top:12%}.node-teams{left:0;top:38%}.node-workflows{right:0;bottom:15%}.node-progress{left:0;bottom:1%}.faq-step{width:118px;min-height:116px}.step-plan{left:0;top:15%}.step-work{right:0;top:37%}.step-progress{left:23%;bottom:4%}.faq-section{padding:58px 0 70px}.faq-section-heading{align-items:flex-start;flex-direction:column}.faq-grid{grid-template-columns:1fr}.public-feature-grid{grid-template-columns:1fr}.public-features{padding:65px 0 75px}.closing-cta{align-items:flex-start;flex-direction:column;padding:24px;margin-bottom:54px}.public-footer{grid-template-columns:1fr 1fr}.public-footer>span{display:none}.public-footer>div{grid-column:1/-1;justify-content:flex-start;flex-wrap:wrap}.public-footer small{grid-column:1/-1}}
@media(prefers-reduced-motion:reduce){.public-page::before,.about-visual .orbit,.about-core,.orbit-node,.orbit-live i,.faq-visual .faq-orbit,.faq-flow-line,.faq-step,.public-feature-grid article{animation:none!important;transition:none!important}}
`]
})
export class PublicPageComponent implements OnInit {
 readonly theme=inject(ThemeService);
 private readonly route=inject(ActivatedRoute);
 private readonly api=inject(ApiService);
 readonly page=signal<PublicPage>('about');
 readonly year=new Date().getFullYear();
 readonly sessionState=signal<PublicSessionState>('checking');
 readonly currentUser=signal<User|null>(null);
 ngOnInit():void{
  this.route.data.subscribe(data=>{
   const value=data['page'] as PublicPage|undefined;
   this.page.set(value||'not-found');
  });
  this.checkSession();
 }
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
 onPointerMove(event:PointerEvent):void{
  const el=event.currentTarget as HTMLElement;
  const rect=el.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  const x=Math.max(0,Math.min(100,((event.clientX-rect.left)/rect.width)*100));
  const y=Math.max(0,Math.min(100,((event.clientY-rect.top)/rect.height)*100));
  el.style.setProperty('--tf-pointer-x',x+'%');
  el.style.setProperty('--tf-pointer-y',y+'%');
 }
}
