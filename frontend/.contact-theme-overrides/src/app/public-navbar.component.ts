import {Component,EventEmitter,Input,Output,inject} from '@angular/core';
import {RouterLink} from '@angular/router';
import {ThemeService} from './core/theme.service';

export type PublicNavPage='home'|'about'|'faq'|'contact'|'none';
export type PublicNavSessionState='checking'|'authenticated'|'guest'|'unavailable';

@Component({
 selector:'app-public-navbar',
 standalone:true,
 imports:[RouterLink],
 template:`<header class="public-nav" aria-label="TaskFlow public navigation">
  <a class="brand" routerLink="/" (click)="closeMenu()"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span>TaskFlow</span></a>
  <button type="button" class="mobile-toggle" (click)="toggleMenu()" [attr.aria-expanded]="mobileOpen" aria-label="Toggle navigation"><i class="bi" [class.bi-x-lg]="mobileOpen" [class.bi-list]="!mobileOpen"></i></button>
  <div class="nav-links" [class.open]="mobileOpen">
    <a routerLink="/" [class.active]="activePage==='home'" (click)="closeMenu()">Home</a>
    <a routerLink="/about" [class.active]="activePage==='about'" (click)="closeMenu()">About</a>
    <a routerLink="/faq" [class.active]="activePage==='faq'" (click)="closeMenu()">FAQ</a>
    <a routerLink="/contact" [class.active]="activePage==='contact'" (click)="closeMenu()">Contact</a>
  </div>
  <div class="nav-actions">
    <div class="theme-switch" aria-label="Color theme">
      <button type="button" aria-label="Light theme" [class.active]="theme.preference()==='light'" (click)="theme.set('light')"><i class="bi bi-sun"></i></button>
      <button type="button" aria-label="Dark theme" [class.active]="theme.preference()==='dark'" (click)="theme.set('dark')"><i class="bi bi-moon-stars"></i></button>
      <button type="button" aria-label="System theme" [class.active]="theme.preference()==='system'" (click)="theme.set('system')"><i class="bi bi-display"></i></button>
    </div>
    @if(sessionState==='checking'){<span class="session-status" aria-live="polite">Checking session...</span>}
    @else if(sessionState==='authenticated'){<span class="welcome-back">Welcome back, {{firstName}}</span><a class="btn-primary" routerLink="/app">Open workspace <i class="bi bi-arrow-up-right"></i></a>}
    @else if(sessionState==='guest'){<a class="login-link" routerLink="/login">Log in</a><a class="btn-primary" routerLink="/register">Get started <i class="bi bi-arrow-up-right"></i></a>}
    @else{<button type="button" class="session-retry" (click)="retry.emit()">Retry session</button>}
  </div>
</header>`,
 styles:[`:host{display:block;position:sticky;top:0;z-index:100;width:100%}
.public-nav{position:relative;display:flex;align-items:center;justify-content:space-between;gap:clamp(12px,2vw,26px);width:100%;min-height:78px;padding:0 clamp(18px,3.2vw,38px);border-bottom:1px solid var(--line);background:color-mix(in srgb,var(--page) 82%,transparent);backdrop-filter:blur(22px) saturate(150%);-webkit-backdrop-filter:blur(22px) saturate(150%)}
.brand{display:inline-flex;align-items:center;gap:10px;flex:none;color:var(--ink);font-family:var(--display,Manrope,sans-serif);font-size:19px;font-weight:800;letter-spacing:-.04em;text-decoration:none}
.brand-mark{width:34px;height:34px;display:grid;place-items:center;border-radius:11px;background:linear-gradient(135deg,#527f77,#6954c8);color:#fff;box-shadow:0 7px 18px rgba(82,121,111,.2)}.brand-mark svg{width:19px;height:19px}
.nav-links{display:flex;align-items:center;justify-content:center;gap:clamp(14px,2.5vw,30px);min-width:0}
.nav-links a,.login-link{position:relative;color:var(--muted);font-size:12px;font-weight:650;text-decoration:none;white-space:nowrap;transition:color .2s,transform .2s}
.nav-links a::after{content:"";position:absolute;left:0;right:100%;bottom:-8px;height:2px;border-radius:2px;background:var(--a1);transition:right .22s}
.nav-links a:hover,.nav-links a.active,.login-link:hover{color:var(--a1);transform:translateY(-1px)}.nav-links a:hover::after,.nav-links a.active::after{right:0}
.nav-actions{display:flex;align-items:center;justify-content:flex-end;gap:clamp(8px,1.4vw,16px);flex:none}
.theme-switch{display:flex;align-items:center;gap:2px;padding:4px;border:1px solid var(--line);border-radius:10px;background:var(--surface-alt)}
.theme-switch button{width:27px;height:27px;display:grid;place-items:center;border:0;border-radius:7px;background:transparent;color:var(--muted);cursor:pointer;transition:background .2s,color .2s}.theme-switch button:hover,.theme-switch button.active{background:var(--surface);color:var(--a1);box-shadow:0 1px 5px #0001}
.nav-actions .btn-primary{display:inline-flex;align-items:center;gap:7px;min-height:38px;padding:9px 14px;border-radius:10px;background:var(--grad-btn);color:#fff;font-size:11px;font-weight:750;text-decoration:none;white-space:nowrap;transition:transform .2s,box-shadow .2s}.nav-actions .btn-primary:hover{transform:translateY(-2px);box-shadow:0 9px 25px color-mix(in srgb,var(--a1) 20%,transparent)}
.session-status,.welcome-back{color:var(--muted);font-size:10px;white-space:nowrap}.login-link{padding:8px 2px}
.session-retry{padding:9px 12px;border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink);font:inherit;font-size:11px;cursor:pointer}.session-retry:hover{border-color:var(--a1);color:var(--a1)}
.mobile-toggle{display:none;width:36px;height:36px;place-items:center;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink)}
@media(max-width:900px){.public-nav{gap:12px;padding-inline:18px}.nav-links{gap:15px}.welcome-back,.session-status{display:none}}
@media(max-width:720px){.public-nav{min-height:68px;padding-inline:16px}.mobile-toggle{display:grid;margin-inline-start:auto}.nav-links{display:none;position:absolute;left:12px;right:12px;top:calc(100% + 8px);z-index:10;align-items:stretch;gap:3px;padding:10px;border:1px solid var(--line);border-radius:13px;background:var(--surface);box-shadow:0 18px 44px #0002}.nav-links.open{display:flex;flex-direction:column}.nav-links a{padding:11px 12px;border-radius:8px}.nav-links a::after{display:none}.nav-links a.active,.nav-links a:hover{background:var(--surface-alt)}.nav-actions{gap:9px}.theme-switch{display:none}.nav-actions .btn-primary{min-height:35px;padding:8px 10px;font-size:10px}.login-link{font-size:11px}}
@media(max-width:390px){.brand{font-size:17px;gap:7px}.brand-mark{width:31px;height:31px}.nav-actions{gap:7px}}
@media(prefers-reduced-motion:reduce){.nav-links a,.nav-links a::after,.theme-switch button,.nav-actions .btn-primary{transition:none}}`]
})
export class PublicNavbarComponent{
 @Input() activePage:PublicNavPage='home';
 @Input() sessionState:PublicNavSessionState='checking';
 @Input() firstName='';
 @Output() retry=new EventEmitter<void>();
 readonly theme=inject(ThemeService);
 mobileOpen=false;
 toggleMenu():void{this.mobileOpen=!this.mobileOpen;}
 closeMenu():void{this.mobileOpen=false;}
}
