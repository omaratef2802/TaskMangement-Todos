import {Component,EventEmitter,Input,Output,inject} from '@angular/core';
import {RouterLink} from '@angular/router';
import {ThemeService} from './core/theme.service';
import {I18nService} from './core/i18n.service';
import {User} from './core/models';
import {UserAvatarComponent} from './core/user-avatar.component';

export type PublicNavPage='home'|'about'|'faq'|'contact'|'none';
export type PublicNavSessionState='checking'|'authenticated'|'guest'|'unavailable';

@Component({
 selector:'app-public-navbar',
 standalone:true,
 imports:[RouterLink,UserAvatarComponent],
 template:`<header class="public-nav" aria-label="TaskFlow public navigation">
  <a class="brand" routerLink="/" (click)="closeMenu()"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span>TaskFlow</span></a>
  <button type="button" class="mobile-toggle" (click)="toggleMenu()" [attr.aria-expanded]="mobileOpen" aria-label="Toggle navigation"><i class="bi" [class.bi-x-lg]="mobileOpen" [class.bi-list]="!mobileOpen"></i></button>
  <nav class="nav-links" [class.open]="mobileOpen" aria-label="Main navigation">
    <a routerLink="/" [class.active]="activePage==='home'" (click)="closeMenu()">Home</a>
    <a routerLink="/about" [class.active]="activePage==='about'" (click)="closeMenu()">About</a>
    <a routerLink="/faq" [class.active]="activePage==='faq'" (click)="closeMenu()">FAQ</a>
    <a routerLink="/contact" [class.active]="activePage==='contact'" (click)="closeMenu()">Contact</a>
  </nav>
  <div class="nav-actions">
    <button type="button" class="language-switch" (click)="i.toggle()" [attr.aria-label]="i.lang()==='en'?'Switch to Arabic':'Switch to English'" [attr.title]="i.lang()==='en'?'Switch to Arabic':'Switch to English'">{{i.lang()==='en'?'عربي':'EN'}}</button>
    <div class="theme-switch" aria-label="Color theme">
      <button type="button" aria-label="Light theme" [class.active]="theme.preference()==='light'" (click)="theme.set('light')"><i class="bi bi-sun"></i></button>
      <button type="button" aria-label="Dark theme" [class.active]="theme.preference()==='dark'" (click)="theme.set('dark')"><i class="bi bi-moon-stars"></i></button>
      <button type="button" aria-label="System theme" [class.active]="theme.preference()==='system'" (click)="theme.set('system')"><i class="bi bi-display"></i></button>
    </div>
    @if(sessionState==='checking'){<span class="session-status" aria-live="polite">Checking session...</span>}
    @else if(sessionState==='authenticated'){
      <a class="nav-profile" routerLink="/app/profile" (click)="closeMenu()" [attr.aria-label]="(user?.fname||firstName)+' profile'">
        <app-user-avatar [user]="user" size="36px"></app-user-avatar>
        <span class="nav-profile-copy"><b>{{user?.fname||firstName}}</b><small>My profile</small></span>
      </a>
      <a class="btn-primary workspace-cta" routerLink="/app" (click)="closeMenu()">Open workspace <i class="bi bi-arrow-up-right"></i></a>
    }
    @else if(sessionState==='guest'){<a class="login-link" routerLink="/login">Log in</a><a class="btn-primary" routerLink="/register">Get started <i class="bi bi-arrow-up-right"></i></a>}
    @else{<button type="button" class="session-retry" (click)="retry.emit()">Retry session</button>}
  </div>
</header>`,
 styles:[`:host{display:block;position:sticky;top:0;z-index:100;width:100%}
.public-nav{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:clamp(14px,2vw,28px);width:100%;min-height:78px;padding:0 clamp(20px,3.5vw,48px);border-bottom:1px solid var(--line);background:color-mix(in srgb,var(--page) 82%,transparent);backdrop-filter:blur(22px) saturate(150%);-webkit-backdrop-filter:blur(22px) saturate(150%)}
.brand{display:inline-flex;align-items:center;justify-self:start;gap:10px;min-width:max-content;color:var(--ink);font-family:var(--display,Manrope,sans-serif);font-size:20px;font-weight:800;letter-spacing:-.04em;text-decoration:none}
.brand-mark{width:36px;height:36px;display:grid;place-items:center;border-radius:11px;background:linear-gradient(135deg,#527f77,#6954c8);color:#fff;box-shadow:0 7px 18px rgba(82,121,111,.2)}.brand-mark svg{width:19px;height:19px}
.nav-links{display:flex;align-items:center;justify-content:center;gap:clamp(18px,2.6vw,34px);min-width:0;white-space:nowrap}
.nav-links a,.login-link{position:relative;color:var(--muted);font-size:12px;font-weight:650;text-decoration:none;white-space:nowrap;transition:color .2s,transform .2s}
.nav-links a::after{content:"";position:absolute;left:0;right:100%;bottom:-9px;height:2px;border-radius:2px;background:var(--a1);transition:right .22s}
.nav-links a:hover,.nav-links a.active,.login-link:hover{color:var(--a1);transform:translateY(-1px)}.nav-links a:hover::after,.nav-links a.active::after{right:0}
.nav-actions{display:flex;align-items:center;justify-content:flex-end;justify-self:end;gap:clamp(8px,1.1vw,14px);min-width:0;white-space:nowrap}
.language-switch{min-width:48px;height:34px;padding:0 10px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);font-size:11px;font-weight:800;cursor:pointer;transition:border-color .2s,color .2s,background .2s}
.language-switch:hover{border-color:var(--a2);color:var(--a2)}
.theme-switch{display:flex;align-items:center;gap:2px;padding:4px;border:1px solid var(--line);border-radius:10px;background:var(--surface-alt)}
.theme-switch button{width:28px;height:28px;display:grid;place-items:center;border:0;border-radius:7px;background:transparent;color:var(--muted);cursor:pointer;transition:background .2s,color .2s}.theme-switch button:hover,.theme-switch button.active{background:var(--surface);color:var(--a1);box-shadow:0 1px 5px #0001}
.nav-actions .btn-primary{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:40px;padding:9px 15px;border-radius:10px;background:var(--grad-btn);color:#fff;font-size:11px;font-weight:750;text-decoration:none;white-space:nowrap;transition:transform .2s,box-shadow .2s}.nav-actions .btn-primary:hover{transform:translateY(-2px);box-shadow:0 9px 25px color-mix(in srgb,var(--a1) 20%,transparent)}
.session-status,.welcome-back{color:var(--muted);font-size:10px;white-space:nowrap}.login-link{padding:8px 2px}
.nav-profile{display:flex;align-items:center;gap:9px;min-width:0;max-width:165px;padding:3px 8px 3px 3px;border:1px solid transparent;border-radius:12px;color:var(--ink);text-decoration:none;transition:background .2s,border-color .2s}
.nav-profile:hover{background:var(--surface);border-color:var(--line)}
.nav-profile app-user-avatar{flex:none}
.nav-profile-copy{display:grid;gap:2px;min-width:0}
.nav-profile-copy b,.nav-profile-copy small{display:block;max-width:108px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nav-profile-copy b{font-size:11px;color:var(--ink)}.nav-profile-copy small{font-size:9px;color:var(--muted)}
.session-retry{padding:9px 12px;border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink);font:inherit;font-size:11px;cursor:pointer}.session-retry:hover{border-color:var(--a1);color:var(--a1)}
.mobile-toggle{display:none;width:38px;height:38px;place-items:center;border:1px solid var(--line);border-radius:11px;background:var(--surface);color:var(--ink);font-size:17px;cursor:pointer}
@media(max-width:1100px){.public-nav{gap:14px;padding-inline:22px}.nav-links{gap:18px}.nav-profile-copy{display:none}.nav-profile{padding:2px;border-radius:50%}.nav-actions .btn-primary{padding-inline:12px}}
@media(max-width:860px){.public-nav{display:flex;min-height:72px;padding-inline:18px;gap:12px}.brand{order:1}.nav-actions{order:2;margin-inline-start:auto;gap:8px}.mobile-toggle{display:grid;order:3;flex:none}.nav-links{display:none;position:absolute;inset-inline:14px;top:calc(100% + 8px);z-index:20;align-items:stretch;gap:4px;padding:11px;border:1px solid var(--line);border-radius:14px;background:var(--surface);box-shadow:0 18px 44px #0002;white-space:normal}.nav-links.open{display:flex;flex-direction:column}.nav-links a{padding:11px 12px;border-radius:9px}.nav-links a::after{display:none}.nav-links a.active,.nav-links a:hover{background:var(--surface-alt)}.theme-switch{display:none}.nav-actions .btn-primary{min-height:36px;padding:8px 11px;font-size:10px}}
@media(max-width:520px){.public-nav{min-height:66px;padding-inline:12px;gap:8px}.brand{font-size:17px;gap:7px}.brand-mark{width:32px;height:32px}.nav-actions{gap:6px}.language-switch{min-width:42px;height:32px;padding:0 8px}.nav-actions .btn-primary{min-height:34px;padding:7px 9px;font-size:9px}.nav-actions .btn-primary i{display:none}.nav-profile{display:flex;padding:1px;border-radius:50%}.nav-profile-copy{display:none}.mobile-toggle{width:34px;height:34px}}
@media(max-width:365px){.brand span:last-child{display:none}.nav-actions .btn-primary{font-size:9px;padding-inline:8px}}
@media(prefers-reduced-motion:reduce){.nav-links a,.nav-links a::after,.theme-switch button,.nav-actions .btn-primary,.language-switch,.nav-profile{transition:none}}`]
})
export class PublicNavbarComponent{
 @Input() activePage:PublicNavPage='home';
 @Input() sessionState:PublicNavSessionState='checking';
 @Input() firstName='';
 @Input() user:User|null=null;
 @Output() retry=new EventEmitter<void>();
 readonly theme=inject(ThemeService);
 readonly i=inject(I18nService);
 mobileOpen=false;
 toggleMenu():void{this.mobileOpen=!this.mobileOpen;}
 closeMenu():void{this.mobileOpen=false;}
}
