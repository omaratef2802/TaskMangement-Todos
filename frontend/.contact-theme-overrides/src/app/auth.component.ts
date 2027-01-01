import {CommonModule} from '@angular/common';
import {Component,OnInit,inject,signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {FormBuilder,ReactiveFormsModule,Validators} from '@angular/forms';
import {Router,RouterLink} from '@angular/router';
import {ApiService} from './core/api.service';
import {Observable} from 'rxjs';
import {ApiResponse,User} from './core/models';
import {environment} from '../environments/environment';
@Component({standalone:true,selector:'app-auth',imports:[CommonModule,ReactiveFormsModule,RouterLink],template:`
<main class="auth-page"><section class="auth-art"><a class="brand"><span class="brand-mark"><i class="bi bi-check2"></i></span> TaskFlow</a><div><span class="eyebrow light">YOUR WORKSPACE, IN FLOW</span><h1>Make space for<br><em>great work.</em></h1><p>Plan clearly, work together, and move every task forward.</p></div><small>A calmer way to get things done.</small></section><section class="auth-panel"><div class="auth-card"><a class="brand mobile-brand"><span class="brand-mark"><i class="bi bi-check2"></i></span> TaskFlow</a>
@if(mode()==='login'||mode()==='register'){<span class="eyebrow">{{mode()==='login'?'WELCOME BACK':'GET STARTED'}}</span><h2>{{mode()==='login'?'Sign in to your workspace':'Create your account'}}</h2><p class="muted">{{mode()==='login'?'Enter your details to continue.':'Create your personal workspace account.'}}</p>
<button type="button" class="google-auth-button" (click)="googleLogin()" [disabled]="busy()"><span class="google-mark" aria-hidden="true">G</span><span>Continue with Google</span><i class="bi bi-arrow-up-right"></i></button>
<div class="auth-divider"><span>OR CONTINUE WITH EMAIL</span></div>
<form [formGroup]="accountForm" (ngSubmit)="submitAccount()">
@if(mode()==='register'){<div class="form-row"><div><label>First name</label><input formControlName="fname" placeholder="First name"></div><div><label>Last name</label><input formControlName="lname" placeholder="Last name"></div></div><label>Username</label><input formControlName="username" placeholder="Choose a username">}
<label>Email address</label><input type="email" formControlName="mail" placeholder="you@example.com"><label>Password</label><input type="password" formControlName="password" placeholder="At least 8 characters">
@if(mode()==='login'){<div class="auth-inline"><button type="button" class="text-button" (click)="mode.set('forgot')">Forgot password?</button></div>}
@if(error()){<p class="error">{{error()}}</p>}<button class="btn-primary wide" [disabled]="busy()||accountForm.invalid">{{busy()?'Please wait…':(mode()==='login'?'Sign in':'Create account')}} <i class="bi bi-arrow-right"></i></button></form>
<p class="switch-auth">{{mode()==='login'?'New to TaskFlow?':'Already have an account?'}} <button type="button" (click)="switchMode()">{{mode()==='login'?'Create an account':'Sign in'}}</button></p>}
@if(mode()==='forgot'){<span class="eyebrow">ACCOUNT RECOVERY</span><h2>Forgot your password?</h2><p class="muted">We’ll email you a six-digit verification code.</p><form [formGroup]="emailForm" (ngSubmit)="sendOtp()"><label>Email address</label><input type="email" formControlName="mail" placeholder="you@example.com">@if(error()){<p class="error">{{error()}}</p>}<button class="btn-primary wide" [disabled]="busy()||emailForm.invalid">{{busy()?'Sending…':'Send verification code'}}</button></form><p class="switch-auth"><button type="button" (click)="mode.set('login')">Back to sign in</button></p>}
@if(mode()==='otp'){<span class="eyebrow">VERIFY YOUR EMAIL</span><h2>Check your inbox</h2><p class="muted">Enter the six-digit code sent to {{emailForm.controls.mail.value}}. It expires in 15 minutes.</p><form [formGroup]="otpForm" (ngSubmit)="verifyOtp()"><label>6-digit code</label><input formControlName="otp" inputmode="numeric" maxlength="6" placeholder="000000">@if(error()){<p class="error">{{error()}}</p>}<button class="btn-primary wide" [disabled]="busy()||otpForm.invalid">{{busy()?'Verifying…':'Verify code'}}</button></form><p class="switch-auth"><button type="button" (click)="mode.set('forgot')">Use a different email</button></p>}
@if(mode()==='reset'){<span class="eyebrow">SECURE YOUR ACCOUNT</span><h2>Create a new password</h2><p class="muted">Choose a strong password you haven’t used before.</p><form [formGroup]="resetForm" (ngSubmit)="resetPassword()"><label>New password</label><input type="password" formControlName="password" placeholder="At least 8 characters"><label>Confirm password</label><input type="password" formControlName="confirm" placeholder="Repeat your password">@if(error()){<p class="error">{{error()}}</p>}<button class="btn-primary wide" [disabled]="busy()||resetForm.invalid">{{busy()?'Updating…':'Reset password'}}</button></form>}
@if(success()){<p class="success-message">{{success()}}</p>}
</div></section></main>`})
export class AuthComponent implements OnInit{
 private readonly route=inject(ActivatedRoute);private readonly fb=inject(FormBuilder);private readonly api=inject(ApiService);private readonly router=inject(Router);
 readonly mode=signal<'login'|'register'|'forgot'|'otp'|'reset'>('login');readonly busy=signal(false);readonly error=signal('');readonly success=signal('');
 readonly accountForm=this.fb.nonNullable.group({fname:['',[Validators.required,Validators.minLength(3)]],lname:['',[Validators.required,Validators.minLength(3)]],username:['',[Validators.required,Validators.minLength(5)]],mail:['',[Validators.required,Validators.email]],password:['',[Validators.required,Validators.minLength(8)]]});
 readonly emailForm=this.fb.nonNullable.group({mail:['',[Validators.required,Validators.email]]});
 readonly otpForm=this.fb.nonNullable.group({otp:['',[Validators.required,Validators.pattern(/^[0-9]{6}$/)]]});
 readonly resetForm=this.fb.nonNullable.group({password:['',[Validators.required,Validators.minLength(8)]],confirm:['',[Validators.required]]});
 private resetToken='';
 ngOnInit():void{
  const callbackParams=new URLSearchParams(window.location.hash.replace(/^#/,''));
  const googleToken=callbackParams.get('google_token');
  const googleError=callbackParams.get('google_error');
  if(googleToken){
    sessionStorage.setItem('todos_access_token',googleToken);
    window.history.replaceState({},document.title,window.location.pathname+window.location.search);
    this.router.navigateByUrl('/app');
    return;
  }
  if(googleError){
    this.error.set(googleError==='google_not_configured'?'Google sign-in is not configured yet.':'Google sign-in failed. Please try again.');
    window.history.replaceState({},document.title,window.location.pathname+window.location.search);
  }
  const mode=this.route.snapshot.data['mode'];
  if(mode==='register'||mode==='forgot')this.mode.set(mode);
  this.updateAccountValidators();
}
googleLogin():void{
  this.busy.set(true);
  this.error.set('');
  window.location.assign(environment.apiUrl+'/user/google');
}
 switchMode():void{this.mode.update(v=>v==='login'?'register':'login');this.updateAccountValidators();this.error.set('');this.success.set('');}
 private updateAccountValidators():void{for(const key of ['fname','lname','username'] as const){const control=this.accountForm.controls[key];if(this.mode()==='register')control.setValidators([Validators.required,key==='username'?Validators.minLength(5):Validators.minLength(3)]);else control.clearValidators();control.updateValueAndValidity();}}
 submitAccount():void{if(this.accountForm.invalid)return;this.busy.set(true);this.error.set('');const v=this.accountForm.getRawValue();const req:Observable<ApiResponse<string|User>>=this.mode()==='login'?this.api.login(v.mail,v.password):this.api.register(v);req.subscribe({next:r=>{this.busy.set(false);if(this.mode()==='register'){this.mode.set('login');this.updateAccountValidators();this.success.set('Account created successfully. Sign in to continue.');return;}sessionStorage.setItem('todos_access_token',r.data as string);this.router.navigateByUrl('/app');},error:e=>{this.busy.set(false);this.error.set(e.error?.message||'Unable to continue. Please try again.');}});}
 sendOtp():void{if(this.emailForm.invalid)return;this.busy.set(true);this.error.set('');this.api.forgotPassword(this.emailForm.controls.mail.value).subscribe({next:r=>{this.resetToken=r.data as string;this.busy.set(false);this.mode.set('otp');},error:e=>{this.busy.set(false);this.error.set(e.error?.message||'Could not send verification code.');}});}
 verifyOtp():void{if(this.otpForm.invalid)return;this.busy.set(true);this.error.set('');this.api.verifyOtp(this.otpForm.controls.otp.value,this.resetToken).subscribe({next:r=>{this.resetToken=r.data as string;this.busy.set(false);this.mode.set('reset');},error:e=>{this.busy.set(false);this.error.set(e.error?.message||'Invalid verification code.');}});}
 resetPassword():void{const v=this.resetForm.getRawValue();if(this.resetForm.invalid)return;if(v.password!==v.confirm){this.error.set('Passwords do not match.');return;}this.busy.set(true);this.error.set('');this.api.resetPassword(v.password,this.resetToken).subscribe({next:()=>{this.busy.set(false);this.mode.set('login');this.success.set('Password changed. You can sign in now.');},error:e=>{this.busy.set(false);this.error.set(e.error?.message||'Could not reset password.');}});}
}
