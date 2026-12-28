import {CommonModule} from '@angular/common';
import {Component,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {ApiService} from './core/api.service';
import {ThemeService} from './core/theme.service';
@Component({standalone:true,selector:'app-contact-page',imports:[CommonModule,FormsModule,RouterLink],template:`
<main class="contact-page" (pointermove)="onPointerMove($event)"><nav class="contact-nav"><a class="brand" routerLink="/"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span>TaskFlow</span></a><div class="nav-links"><a routerLink="/">Home</a><a routerLink="/about">About</a><a routerLink="/faq">FAQ</a><a routerLink="/contact">Contact</a></div><div class="theme-switch"><button type="button" aria-label="Light theme" [class.active]="theme.preference()==='light'" (click)="theme.set('light')"><i class="bi bi-sun"></i></button><button type="button" aria-label="Dark theme" [class.active]="theme.preference()==='dark'" (click)="theme.set('dark')"><i class="bi bi-moon-stars"></i></button><button type="button" aria-label="System theme" [class.active]="theme.preference()==='system'" (click)="theme.set('system')"><i class="bi bi-display"></i></button></div></nav>
<section class="contact-layout"><div class="contact-copy"><span class="eyebrow">CONTACT & FEEDBACK</span><h1>Let's make TaskFlow<br><span>better together.</span></h1><p>Have a question, found a bug, or have an idea for a feature? Send us a message. Your message is saved securely and an email notification is sent to the TaskFlow inbox.</p><div class="contact-note"><i class="bi bi-envelope"></i><span><b>Direct email notification</b><small>Messages are forwarded to the TaskFlow support inbox.</small></span></div><div class="contact-note"><i class="bi bi-shield-check"></i><span><b>Private inbox</b><small>Only the platform Super Admin can access submitted messages.</small></span></div><a class="back-home" routerLink="/">Back to home</a></div>
<form class="contact-form" (ngSubmit)="submit()" #contactForm="ngForm" novalidate><div class="form-grid"><div><label for="contact-name">Your name</label><input id="contact-name" name="name" [(ngModel)]="form.name" required minlength="2" maxlength="80" autocomplete="name" placeholder="Your name"></div><div><label for="contact-email">Email address</label><input id="contact-email" name="email" type="email" [(ngModel)]="form.email" required maxlength="254" autocomplete="email" placeholder="you@example.com"></div></div><label for="contact-subject">Subject</label><input id="contact-subject" name="subject" [(ngModel)]="form.subject" required minlength="3" maxlength="120" placeholder="How can we help?"><label for="contact-message">Message</label><textarea id="contact-message" name="message" [(ngModel)]="form.message" required minlength="10" maxlength="5000" rows="7" placeholder="Tell us a little more..."></textarea><label class="honeypot">Website<input name="website" [(ngModel)]="form.website" tabindex="-1" autocomplete="off"></label>@if(error()){<div class="alert-error" role="alert">{{error()}}</div>}@if(success()){<div class="alert-success" role="status">{{success()}}</div>}<button class="btn-primary send-button" type="submit" [disabled]="sending()||contactForm.invalid">@if(sending()){Sending...} @else {Send message <i class="bi bi-arrow-up-right"></i>}</button><small class="privacy-note">Please don't include passwords, access tokens, or other sensitive account information.</small></form></section>
<footer class="contact-footer"><a routerLink="/">TaskFlow</a><div><a routerLink="/">Home</a><a routerLink="/about">About</a><a routerLink="/faq">FAQ</a><a routerLink="/contact">Contact</a></div><small>© {{year}} TaskFlow.</small></footer></main>
`,styles:[`
:host{display:block;min-height:100vh;background:var(--page);color:var(--ink)}.contact-page{max-width:1180px;min-height:100vh;margin:auto;padding:0 5%;background:var(--page);color:var(--ink)}
.contact-nav{height:78px;display:flex;align-items:center;justify-content:space-between;gap:18px;border-bottom:1px solid var(--line)}.contact-nav .brand{color:var(--ink);font-weight:800;font-size:19px;text-decoration:none}.nav-links,.theme-switch{display:flex;align-items:center;gap:15px}.nav-links a,.contact-footer a{font-size:12px;color:var(--muted);text-decoration:none}.nav-links a:hover,.contact-footer a:hover{color:var(--purple)}
.theme-switch{gap:3px;padding:4px;border:1px solid var(--line);border-radius:10px;background:var(--surface-alt)}.theme-switch button{width:27px;height:27px;border:0;border-radius:7px;background:transparent;color:var(--muted)}.theme-switch button.active{background:var(--surface);color:var(--purple);box-shadow:0 1px 5px #0002}
.contact-layout{max-width:1000px;min-height:620px;margin:auto;padding:76px 0 90px;display:grid;grid-template-columns:.9fr 1.1fr;align-items:center;gap:42px}.eyebrow{color:var(--purple);font-size:10px;font-weight:800;letter-spacing:1.5px}.contact-copy h1{font-size:clamp(40px,5vw,60px);line-height:1.08;letter-spacing:-2.7px;margin:16px 0}.contact-copy h1 span{background:linear-gradient(100deg,#8b73ed,#c16cbd);background-clip:text;-webkit-background-clip:text;color:transparent}.contact-copy>p{max-width:440px;color:var(--muted);font-size:14px;line-height:1.9;margin:0 0 28px}
.contact-note{display:flex;gap:12px;align-items:flex-start;margin:17px 0}.contact-note>i{width:36px;height:36px;flex:none;display:grid;place-items:center;background:var(--purple-soft);color:var(--purple);border-radius:10px}.contact-note span{display:grid;gap:4px}.contact-note b{font-size:12px}.contact-note small{font-size:11px;color:var(--muted);line-height:1.6}.back-home{display:inline-block;margin-top:20px;color:var(--muted);text-decoration:none;font-size:12px}
.contact-form{padding:25px;background:var(--surface);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow,0 12px 34px #0001)}.contact-form label{display:block;margin:13px 0 6px;font-size:11px;font-weight:750;color:var(--ink)}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.contact-form input,.contact-form textarea{width:100%;min-width:0;padding:12px;border:1px solid var(--line);border-radius:9px;background:var(--field);color:var(--ink);font:inherit;font-size:12px;outline:0}.contact-form input:focus,.contact-form textarea:focus{border-color:var(--purple);box-shadow:0 0 0 3px color-mix(in srgb,var(--purple) 16%,transparent)}.contact-form textarea{min-height:150px;resize:vertical}.honeypot{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}.send-button{width:100%;min-height:44px;margin-top:17px}.privacy-note{display:block;margin-top:12px;color:var(--muted);font-size:10px;line-height:1.5}
.alert-error,.alert-success{padding:11px 13px;border-radius:9px;font-size:11px;margin-top:12px}.alert-error{background:#fff0f0;color:#bd4f5c}.alert-success{background:#eaf7f1;color:#27845f}:root[data-theme=dark] .alert-error{background:#3b222a;color:#ffabb7}:root[data-theme=dark] .alert-success{background:#19382d;color:#8de0b7}
.contact-footer{display:flex;justify-content:space-between;flex-wrap:wrap;gap:15px;padding:22px 0 28px;border-top:1px solid var(--line)}.contact-footer>a{font-weight:800;color:var(--ink);text-decoration:none}.contact-footer>div{display:flex;gap:19px}.contact-footer small{width:100%;color:var(--muted);font-size:10px}
@media(max-width:800px){.contact-layout{grid-template-columns:1fr;gap:20px;padding:55px 0 70px}.contact-copy h1{font-size:43px}}@media(max-width:600px){.contact-nav{height:68px}.nav-links{display:none}.theme-switch button{width:24px;height:24px}.form-grid{grid-template-columns:1fr;gap:0}.contact-form{padding:17px}.contact-footer>div{gap:13px}}

/* Contact page only: Aurora halo, neon edge and green hover interactions */
.contact-page{position:relative;isolation:isolate;background:radial-gradient(ellipse at 4% 7%,rgba(45,226,192,.15),transparent 36%),radial-gradient(ellipse at 92% 20%,rgba(91,140,255,.16),transparent 40%),radial-gradient(ellipse at 72% 96%,rgba(255,95,168,.1),transparent 40%),var(--page)}
.contact-page::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background:radial-gradient(500px circle at var(--tf-pointer-x,50%) var(--tf-pointer-y,30%),rgba(45,226,192,.16),transparent 70%);transition:background .12s ease-out}
.contact-page>*{position:relative;z-index:1}
.contact-nav .brand{display:inline-flex;align-items:center;gap:9px;color:var(--ink);text-decoration:none;font-weight:800}
.contact-nav .brand-mark{width:32px;height:32px;display:inline-grid;place-items:center;border-radius:10px;background:#e6f7f2;color:#167c70;box-shadow:0 0 20px rgba(45,226,192,.12)}
.contact-nav .brand-mark svg{width:19px;height:19px}
.contact-nav .nav-links a,.contact-footer a{transition:color .22s,transform .22s}
.contact-nav .nav-links a:hover,.contact-footer a:hover{color:#2de2c0;transform:translateY(-1px)}
.contact-form{border:1px solid transparent;background:linear-gradient(var(--surface),var(--surface)) padding-box,linear-gradient(135deg,#19d6c0 0%,#547ee4 48%,#a96be7 75%,#e56bb7 100%) border-box;box-shadow:0 22px 62px rgba(0,0,0,.18);transition:transform .32s,box-shadow .32s}
.contact-form:hover{transform:translateY(-3px);box-shadow:0 28px 72px rgba(0,0,0,.23),0 0 34px rgba(45,226,192,.09)}
.contact-form input:focus,.contact-form textarea:focus{border-color:#2de2c0;box-shadow:0 0 0 3px rgba(45,226,192,.15)}
.contact-form .send-button{background:linear-gradient(110deg,#526fcb,#8664cf 54%,#b45fbe);transition:background .3s,transform .25s,box-shadow .3s}
.contact-form .send-button:hover{background:linear-gradient(110deg,#12bfa9,#25d8b5 55%,#55d7bc);color:#061411;transform:translateY(-2px);box-shadow:0 9px 28px rgba(34,210,177,.24)}
.contact-note{transition:transform .28s}
.contact-note:hover{transform:translateX(5px)}
.contact-note>i{transition:background .28s,color .28s,box-shadow .28s}
.contact-note:hover>i{background:rgba(45,226,192,.15);color:#2de2c0;box-shadow:0 0 24px rgba(45,226,192,.12)}
@media(prefers-reduced-motion:reduce){.contact-form,.contact-note,.contact-nav a,.contact-footer a,.send-button{transition:none}}


/* Contact: match the same full-screen Aurora motion, independently of hover */
:host{display:block;min-height:100vh;width:100%;background:#070a14}
.contact-page{width:100%;max-width:none;min-height:100vh;margin:0;padding:0 clamp(22px,5vw,84px);position:relative;isolation:isolate;overflow:hidden;background:linear-gradient(135deg,#070b14 0%,#090d1a 52%,#120d20 100%);color:var(--ink)}
.contact-page::before{content:"";position:absolute;inset:-18%;z-index:0;pointer-events:none;filter:blur(38px);opacity:.9;background:radial-gradient(42vw 42vw at 8% 15%,rgba(20,205,184,.2),transparent 66%),radial-gradient(40vw 40vw at 86% 22%,rgba(82,112,239,.2),transparent 66%),radial-gradient(37vw 37vw at 65% 90%,rgba(210,78,183,.15),transparent 66%);animation:tf-public-aurora-contact 23s ease-in-out infinite alternate}
.contact-page::after{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background:radial-gradient(520px circle at var(--tf-pointer-x,50%) var(--tf-pointer-y,36%),rgba(45,226,192,.16),transparent 72%);transition:background .12s ease-out}
@keyframes tf-public-aurora-contact{0%{transform:translate3d(-2%,-1%,0) scale(1)}45%{transform:translate3d(3%,2%,0) scale(1.08)}100%{transform:translate3d(-1%,3%,0) scale(1.03)}}
.contact-page>*{position:relative;z-index:1}
.contact-nav,.contact-footer{width:100%;max-width:1440px;margin-left:auto;margin-right:auto;flex:none}
.contact-page{display:flex;flex-direction:column}
.contact-layout{flex:1 0 auto;width:100%;max-width:1160px;min-height:calc(100vh - 150px);margin:0 auto;align-content:center}
.contact-copy h1 span{background:linear-gradient(100deg,#bd6bfa 0%,#ef70b8 48%,#2ddfc2 100%);background-clip:text;-webkit-background-clip:text;color:transparent}
.contact-copy .eyebrow{color:#2de2c0}
.contact-copy>p,.contact-note small,.back-home{color:#aeb9cb}
.contact-form{background:linear-gradient(145deg,rgba(16,25,39,.94),rgba(15,18,34,.9)) padding-box,linear-gradient(135deg,#19d6c0 0%,#547ee4 48%,#a96be7 75%,#e56bb7 100%) border-box;backdrop-filter:blur(18px)}
.contact-nav,.contact-footer{border-color:rgba(255,255,255,.1)}
.contact-nav .brand,.contact-nav .nav-links a,.contact-footer a,.contact-footer small{color:#c6d1df}
.contact-nav .nav-links a:hover,.contact-footer a:hover,.back-home:hover{color:#2de2c0}
.contact-nav .theme-switch{background:rgba(16,25,39,.76);border-color:rgba(157,181,211,.15)}
.contact-nav .theme-switch button{color:#aeb9cb}
.contact-nav .theme-switch button.active{background:rgba(45,226,192,.13);color:#2de2c0}
@media(max-width:800px){.contact-page{padding:0 5%}.contact-layout{min-height:auto;padding:48px 0 60px;gap:26px}}
@media(prefers-reduced-motion:reduce){.contact-page::before{animation:none}}

`]
})
export class ContactPageComponent{
 private readonly api=inject(ApiService);readonly theme=inject(ThemeService);readonly sending=signal(false);readonly error=signal('');readonly success=signal('');readonly year=new Date().getFullYear();
 form={name:'',email:'',subject:'',message:'',website:''};
 submit():void{if(this.sending())return;this.error.set('');this.success.set('');this.sending.set(true);this.api.submitContact(this.form).subscribe({next:r=>{this.sending.set(false);this.success.set(r.data.emailSent?'Your message was received and an email notification was sent.':'Your message was saved, but the email notification could not be sent right now.');this.form={name:'',email:'',subject:'',message:'',website:''};},error:e=>{this.sending.set(false);this.error.set(e.error?.message||'We could not send your message. Please try again.');}});}
 onPointerMove(event:PointerEvent):void{const el=event.currentTarget as HTMLElement;const rect=el.getBoundingClientRect();if(!rect.width||!rect.height)return;const x=Math.max(0,Math.min(100,((event.clientX-rect.left)/rect.width)*100));const y=Math.max(0,Math.min(100,((event.clientY-rect.top)/rect.height)*100));el.style.setProperty('--tf-pointer-x',x+'%');el.style.setProperty('--tf-pointer-y',y+'%');}
}
