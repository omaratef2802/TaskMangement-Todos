import {CommonModule,DatePipe} from '@angular/common';
import {Component,OnDestroy,OnInit,inject,signal} from '@angular/core';
import {FormBuilder,ReactiveFormsModule,Validators} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {forkJoin,of} from 'rxjs';
import {catchError,map,switchMap} from 'rxjs/operators';
import {ApiService} from './core/api.service';
import {Organization,Todo,TodoStats,User,Workspace} from './core/models';

interface ProfileTeamGroup{organization:Organization;role:string;workspaces:Workspace[]}

@Component({standalone:true,selector:'app-profile',imports:[CommonModule,DatePipe,ReactiveFormsModule,RouterLink],template:`
<div class="page-heading profile-heading"><div><span class="eyebrow">YOUR ACCOUNT</span><h1>My profile</h1><p class="muted">Your identity, work progress and account settings in one place.</p></div><button type="button" class="btn-secondary" (click)="load()" [disabled]="loading()"><i class="bi bi-arrow-clockwise"></i> Refresh</button></div>
@if(message()){<div class="alert-success">{{message()}}</div>}@if(error()){<div class="alert-error">{{error()}}</div>}
@if(loading()&&!profile()){<section class="surface profile-loading">Loading your profile…</section>}
@if(profile();as user){
<section class="surface profile-hero">
 <div class="profile-cover-art"><span class="profile-cover-orb orb-one"></span><span class="profile-cover-orb orb-two"></span><span class="profile-cover-label">TASKFLOW MEMBER</span></div>
 <div class="profile-hero-body">
  <div class="profile-photo-column"><div class="profile-photo-wrap">
   @if(photoPreview()||user.image){<img class="profile-photo" [src]="photoPreview()||user.image" alt="Profile photo">}@else{<span class="profile-photo-fallback">{{initials()}}</span>}
   <label class="photo-camera" for="profilePhotoInput" title="Change profile photo"><i class="bi bi-camera"></i></label>
   <input id="profilePhotoInput" class="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" (change)="uploadImage($event)">
  </div><div class="profile-photo-actions"><label class="btn-secondary small" for="profilePhotoInput"><i class="bi bi-upload"></i> Change photo</label>@if(user.image){<button type="button" class="text-button danger" (click)="removeImage()" [disabled]="saving()"><i class="bi bi-trash3"></i> Remove</button>}</div></div>
  <div class="profile-identity">
   <div class="profile-name-row"><div><h2>{{user.fname}} {{user.lname}}</h2><p class="profile-handle">@{{user.username}}</p></div><span class="role-pill">{{platformRoleLabel(user)}}</span></div>
   @if(user.jobTitle){<p class="profile-job"><i class="bi bi-briefcase"></i> {{user.jobTitle}}</p>}
   @if(user.aboutMe){<p class="profile-about">{{user.aboutMe}}</p>}@else{<p class="profile-about profile-about-empty">Add a short introduction in Personal information.</p>}
   <div class="profile-meta-grid"><div><i class="bi bi-envelope"></i><span>{{user.mail}}</span></div><div><i class="bi bi-calendar3"></i><span>Joined {{user.createdAt?(user.createdAt|date:'MMM y'):'—'}}</span></div><div><i class="bi bi-shield-check"></i><span>{{user.isActive===false?'Suspended':'Active account'}}</span></div><div><i class="bi bi-box-arrow-in-right"></i><span>{{authMethod()}}</span></div></div>
  </div>
 </div>
</section>

<section class="profile-stats-section">
 <div class="profile-section-heading"><div><span class="eyebrow">MY ACTIVITY</span><h2>Work at a glance</h2><p class="muted">Personal tasks and tasks assigned to you.</p></div></div>
 @if(summaryLoading()){<div class="surface profile-loading">Loading your activity…</div>}@else{
 <div class="profile-stat-grid">
  <article class="surface profile-stat-card"><span class="profile-stat-icon"><i class="bi bi-list-check"></i></span><div><small>Total tasks</small><strong>{{stats()?.total??0}}</strong></div></article>
  <article class="surface profile-stat-card"><span class="profile-stat-icon stat-complete"><i class="bi bi-check2-circle"></i></span><div><small>Completed</small><strong>{{stats()?.completed??0}}</strong></div></article>
  <article class="surface profile-stat-card"><span class="profile-stat-icon stat-progress"><i class="bi bi-arrow-repeat"></i></span><div><small>In progress</small><strong>{{stats()?.inProgress??0}}</strong></div></article>
  <article class="surface profile-stat-card"><span class="profile-stat-icon stat-overdue"><i class="bi bi-alarm"></i></span><div><small>Overdue</small><strong>{{stats()?.overdue??0}}</strong></div></article>
 </div>
 <div class="profile-insight-grid">
  <section class="surface profile-insight-card"><div class="profile-card-heading"><div><h3>Completion progress</h3><p class="muted">Completed tasks compared with your total.</p></div><strong>{{completionRate()}}%</strong></div>
   <div class="profile-progress-track"><span [style.width.%]="completionRate()"></span></div><div class="profile-progress-foot"><span>{{stats()?.completed??0}} completed</span><span>{{stats()?.total??0}} total</span></div>
   <div class="profile-priority-breakdown"><div><span class="priority-dot priority-high"></span>High <b>{{stats()?.priorities?.high??0}}</b></div><div><span class="priority-dot priority-medium"></span>Medium <b>{{stats()?.priorities?.medium??0}}</b></div><div><span class="priority-dot priority-low"></span>Low <b>{{stats()?.priorities?.low??0}}</b></div></div>
  </section>
  <section class="surface profile-insight-card"><div class="profile-card-heading"><div><h3>Collaboration</h3><p class="muted">Tasks shared with teammates.</p></div><i class="bi bi-people profile-card-icon"></i></div>
   <div class="collaboration-stat"><span>Assigned to you</span><b>{{stats()?.assignments?.assignedToMe??0}}</b></div><div class="collaboration-stat"><span>Assigned by you</span><b>{{stats()?.assignments?.assignedByMe??0}}</b></div><div class="collaboration-stat"><span>Unassigned tasks you own</span><b>{{stats()?.assignments?.unassigned??0}}</b></div>
  </section>
 </div>}
</section>

<div class="profile-content-grid">
 <section class="surface profile-panel"><div class="surface-head"><div><h3>Personal information</h3><p class="muted">Keep your profile details up to date.</p></div><i class="bi bi-person-vcard profile-card-icon"></i></div>
  <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="account-form profile-form">
   <div class="form-row"><div><label>First name</label><input formControlName="fname" autocomplete="given-name">@if(profileForm.controls.fname.touched&&profileForm.controls.fname.invalid){<small class="field-error">Enter at least 3 characters.</small>}</div><div><label>Last name</label><input formControlName="lname" autocomplete="family-name">@if(profileForm.controls.lname.touched&&profileForm.controls.lname.invalid){<small class="field-error">Enter at least 3 characters.</small>}</div></div>
   <label>Username</label><input formControlName="username" autocomplete="username">
   <label>Job title <span class="optional-label">Optional</span></label><input formControlName="jobTitle" maxlength="80" placeholder="e.g. Backend Developer">
   <label>About me <span class="optional-label">Optional</span></label><textarea formControlName="aboutMe" rows="4" maxlength="300" placeholder="Tell your teammates a little about yourself…"></textarea><div class="field-counter">{{profileForm.controls.aboutMe.value.length}} / 300</div>
   <label>Email address</label><input [value]="user.mail" disabled><button class="btn-primary" type="submit" [disabled]="saving()||profileForm.invalid"><i class="bi bi-check2"></i> Save changes</button>
  </form>
 </section>
 <section class="surface profile-panel"><div class="surface-head"><div><h3>Recent work</h3><p class="muted">Your latest personal and assigned tasks.</p></div><a class="text-button" routerLink="/app/tasks">View all</a></div>
  @if(summaryLoading()){<div class="profile-loading">Loading recent work…</div>}@else if(!recentTasks().length){<div class="profile-empty"><i class="bi bi-inbox"></i><b>No recent tasks</b><span>Your recent work will appear here.</span></div>}@else{<div class="profile-recent-list">@for(task of recentTasks();track task._id){
   <a class="profile-recent-task" [routerLink]="['/app/tasks',task._id]"><span class="recent-task-check" [class.done]="myTaskStatus(task)==='done'"><i class="bi bi-check2"></i></span><span class="recent-task-copy"><b>{{task.title}}</b><small>{{task.updatedAt|date:'MMM d, y'}} · {{task.priority|titlecase}}</small></span><span class="recent-task-status" [class]="myTaskStatus(task)">{{statusLabel(myTaskStatus(task))}}</span></a>
  }}</div>}
 </section>
</div>

<section class="surface profile-panel profile-teams-panel"><div class="surface-head"><div><h3>My teams & workspaces</h3><p class="muted">Organizations and workspaces you can access.</p></div><i class="bi bi-buildings profile-card-icon"></i></div>
 @if(teamsLoading()){<div class="profile-loading">Loading your teams…</div>}@else if(!teamGroups().length){<div class="profile-empty"><i class="bi bi-people"></i><b>No organizations yet</b><span>When you join an organization, it will appear here.</span><a class="text-button" routerLink="/app/organizations">Explore organizations</a></div>}@else{<div class="profile-team-list">@for(group of teamGroups();track group.organization._id){
  <article class="profile-team-group"><div class="team-org-heading"><span class="team-org-icon"><i class="bi bi-building"></i></span><div><b>{{group.organization.name}}</b><small>{{group.role}} · {{group.organization.members.length}} members</small></div><a class="text-button" [routerLink]="['/app/organizations',group.organization._id]">Open</a></div>
   @if(group.workspaces.length){<div class="team-workspace-list">@for(workspace of group.workspaces;track workspace._id){<div class="team-workspace-row"><span class="workspace-symbol"><i class="bi bi-grid-1x2"></i></span><span><b>{{workspace.name}}</b><small>{{workspace.key}} · {{workspaceRole(workspace)}}</small></span><span class="workspace-visibility">{{workspace.visibility==='restricted'?'Restricted':'Organization'}}</span></div>}</div>}@else{<p class="team-no-workspaces">No active workspaces.</p>}
  </article>
 }}</div>}
</section>

<div class="profile-content-grid profile-bottom-grid">
 <section class="surface profile-panel"><div class="surface-head"><div><h3>Account information</h3><p class="muted">Your sign-in and account details.</p></div><i class="bi bi-shield-check profile-card-icon"></i></div>
  <div class="account-details-list"><div><span>Sign-in method</span><b>{{authMethod()}}</b></div><div><span>Last login</span><b>{{user.lastLoginAt?(user.lastLoginAt|date:'medium'):'Not recorded yet'}}</b></div><div><span>Last activity</span><b>{{user.lastActivityAt?(user.lastActivityAt|date:'medium'):'Not recorded yet'}}</b></div><div><span>Account created</span><b>{{user.createdAt?(user.createdAt|date:'mediumDate'):'—'}}</b></div><div><span>Account status</span><b [class.account-active]="user.isActive!==false" [class.account-suspended]="user.isActive===false">{{user.isActive===false?'Suspended':'Active'}}</b></div></div>
 </section>
 <section class="surface profile-panel"><div class="surface-head"><div><h3>Security settings</h3><p class="muted">Use a strong password to protect your account.</p></div><i class="bi bi-lock profile-card-icon"></i></div>
  <form [formGroup]="passwordForm" (ngSubmit)="changePassword()" class="account-form profile-form">
   @if(user.authProvider!=='google'){<label>Current password</label><div class="password-input-wrap"><input [type]="showCurrentPassword()?'text':'password'" formControlName="currentPassword" autocomplete="current-password"><button type="button" (click)="showCurrentPassword.update(v=>!v)" [attr.aria-label]="showCurrentPassword()?'Hide password':'Show password'"><i class="bi" [class.bi-eye]="!showCurrentPassword()" [class.bi-eye-slash]="showCurrentPassword()"></i></button></div>}
   <label>New password</label><div class="password-input-wrap"><input [type]="showNewPassword()?'text':'password'" formControlName="newPassword" autocomplete="new-password" placeholder="At least 8 characters"><button type="button" (click)="showNewPassword.update(v=>!v)" [attr.aria-label]="showNewPassword()?'Hide password':'Show password'"><i class="bi" [class.bi-eye]="!showNewPassword()" [class.bi-eye-slash]="showNewPassword()"></i></button></div>
   <div class="password-strength" [class.good]="passwordStrength()==='Strong'" [class.medium]="passwordStrength()==='Fair'"><span></span><small>{{passwordStrength()||'Password strength'}}</small></div>
   <label>Confirm new password</label><input type="password" formControlName="confirmPassword" autocomplete="new-password">@if(passwordError()){<p class="error">{{passwordError()}}</p>}
   <button class="btn-primary" type="submit" [disabled]="saving()||passwordForm.invalid"><i class="bi bi-shield-lock"></i> Update password</button>
  </form>
 </section>
</div>
}
`,styles:[`
:host{display:block}.profile-heading{align-items:center}.profile-hero{overflow:hidden;margin-bottom:22px}
.profile-cover-art{position:relative;height:112px;overflow:hidden;background:linear-gradient(115deg,#173c4e 0%,#386d78 36%,#6251a7 72%,#9e68c6 100%)}
.profile-cover-art::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.08),transparent);transform:skewX(-18deg) translateX(-40%)}
.profile-cover-orb{position:absolute;border:1px solid rgba(255,255,255,.22);border-radius:50%;pointer-events:none}.orb-one{width:240px;height:240px;right:14%;top:-150px}.orb-two{width:180px;height:180px;right:34%;top:28px;background:rgba(255,255,255,.07)}
.profile-cover-label{position:absolute;right:22px;bottom:16px;color:#ffffffa8;font-size:9px;font-weight:800;letter-spacing:.18em}
.profile-hero-body{display:flex;align-items:flex-start;gap:22px;padding:0 26px 25px;margin-top:-36px;position:relative}
.profile-photo-column{display:flex;flex-direction:column;align-items:center;gap:11px;flex:none}.profile-photo-wrap{position:relative;width:100px;height:100px}
.profile-photo,.profile-photo-fallback{width:100px;height:100px;border:5px solid var(--surface);border-radius:25px;object-fit:cover;box-shadow:0 8px 22px rgba(15,23,42,.12)}
.profile-photo-fallback{display:grid;place-items:center;background:var(--purple-soft);color:var(--purple);font-size:28px;font-weight:800}
.photo-camera{position:absolute;right:-4px;bottom:-4px;width:32px;height:32px;display:grid;place-items:center;border:3px solid var(--surface);border-radius:50%;background:var(--grad-btn);color:#fff;cursor:pointer}
.profile-photo-actions{display:flex;align-items:center;gap:8px}.profile-photo-actions label{margin:0;cursor:pointer}
.profile-identity{flex:1;min-width:0;padding-top:45px}.profile-name-row{display:flex;align-items:center;flex-wrap:wrap;gap:12px}
.profile-name-row h2{font-size:24px;margin:0 0 3px;color:var(--ink)}.profile-handle{font-size:11px;color:var(--muted);margin:0}
.profile-job{display:flex;align-items:center;gap:7px;margin:13px 0 5px;color:var(--a2);font-size:12px;font-weight:750}
.profile-about{font-size:12px;line-height:1.75;color:var(--ink);max-width:760px;margin:8px 0 17px;white-space:pre-wrap}.profile-about-empty{color:var(--muted);font-style:italic}
.profile-meta-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;padding-top:14px;border-top:1px solid var(--line)}
.profile-meta-grid>div{display:flex;align-items:center;gap:7px;min-width:0;color:var(--muted);font-size:10px}.profile-meta-grid i{color:var(--a2);flex:none}.profile-meta-grid span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.profile-stats-section{margin:0 0 22px}.profile-section-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:13px}
.profile-section-heading h2{font-size:19px;margin:5px 0 2px}.profile-section-heading .muted{font-size:11px}
.profile-stat-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:14px}
.profile-stat-card{display:flex;align-items:center;gap:13px;padding:17px}.profile-stat-icon{width:42px;height:42px;display:grid;place-items:center;border-radius:13px;background:color-mix(in srgb,var(--a2) 13%,var(--surface));color:var(--a2);font-size:18px;flex:none}
.profile-stat-icon.stat-complete{background:color-mix(in srgb,var(--ok) 13%,var(--surface));color:var(--ok)}.profile-stat-icon.stat-progress{background:color-mix(in srgb,var(--warn) 13%,var(--surface));color:var(--warn)}.profile-stat-icon.stat-overdue{background:color-mix(in srgb,var(--bad) 13%,var(--surface));color:var(--bad)}
.profile-stat-card small,.profile-stat-card strong{display:block}.profile-stat-card small{font-size:10px;color:var(--muted)}.profile-stat-card strong{font:800 26px var(--display);color:var(--ink);font-variant-numeric:tabular-nums;margin-top:3px}
.profile-insight-grid{display:grid;grid-template-columns:1.2fr 1fr;gap:14px}.profile-insight-card{padding:18px 20px}
.profile-card-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.profile-card-heading h3,.profile-panel .surface-head h3{font-size:14px;margin:0 0 4px}.profile-card-heading .muted{font-size:10px}.profile-card-heading>strong{font:800 23px var(--display);color:var(--a2)}.profile-card-icon{font-size:20px;color:var(--a2)}
.profile-progress-track{height:9px;margin:17px 0 7px;border-radius:20px;overflow:hidden;background:var(--surface-alt)}.profile-progress-track span{display:block;height:100%;min-width:0;border-radius:inherit;background:var(--grad);transition:width .35s ease}
.profile-progress-foot{display:flex;justify-content:space-between;color:var(--muted);font-size:9px}
.profile-priority-breakdown{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:19px;padding-top:14px;border-top:1px solid var(--line)}
.profile-priority-breakdown>div{display:flex;align-items:center;gap:5px;color:var(--muted);font-size:9px;white-space:nowrap}.profile-priority-breakdown b{margin-inline-start:auto;color:var(--ink)}
.priority-dot{width:7px;height:7px;border-radius:50%;flex:none}.priority-dot.priority-high{background:var(--bad)}.priority-dot.priority-medium{background:var(--warn)}.priority-dot.priority-low{background:var(--ok)}
.collaboration-stat{display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--line);font-size:11px;color:var(--muted)}.collaboration-stat:last-child{border-bottom:0;padding-bottom:0}.collaboration-stat b{color:var(--ink);font:750 16px var(--display)}
.profile-content-grid{display:grid;grid-template-columns:1fr 1fr;align-items:start;gap:18px;margin-bottom:18px}.profile-panel{min-width:0;overflow:hidden;padding-bottom:10px}.profile-panel>.surface-head{padding:18px 20px 9px;border-bottom:0}
.profile-form{padding-top:4px}.profile-form label{margin-top:13px}.profile-form .field-counter{text-align:end;font-size:9px;color:var(--muted);margin-top:4px}.optional-label{color:var(--muted);font-weight:500;font-size:9px;margin-inline-start:4px}.profile-form textarea{resize:vertical;min-height:90px}.profile-form button[type=submit]{margin-top:17px}
.field-error{display:block;margin-top:5px;color:var(--danger);font-size:10px}
.profile-recent-list{padding:4px 8px 10px}.profile-recent-task{display:flex;align-items:center;gap:10px;padding:12px;border-bottom:1px solid var(--line);text-decoration:none;color:var(--ink);transition:background .18s}.profile-recent-task:last-child{border-bottom:0}.profile-recent-task:hover{background:var(--surface-alt)}
.recent-task-check{width:27px;height:27px;display:grid;place-items:center;border:1px solid var(--line);border-radius:9px;color:var(--muted);flex:none}.recent-task-check.done{background:var(--grad);border-color:transparent;color:#fff}
.recent-task-copy{flex:1;min-width:0}.recent-task-copy b,.recent-task-copy small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.recent-task-copy b{font-size:11px}.recent-task-copy small{font-size:9px;color:var(--muted);margin-top:3px}
.recent-task-status{padding:5px 8px;border-radius:20px;background:var(--surface-alt);font-size:9px;color:var(--muted);white-space:nowrap}.recent-task-status.done{background:color-mix(in srgb,var(--ok) 12%,var(--surface));color:var(--ok)}.recent-task-status.in-progress{background:color-mix(in srgb,var(--warn) 12%,var(--surface));color:var(--warn)}
.profile-teams-panel{margin-bottom:18px}.profile-team-list{padding:3px 20px 14px}.profile-team-group{padding:14px 0;border-bottom:1px solid var(--line)}.profile-team-group:last-child{border-bottom:0}
.team-org-heading{display:flex;align-items:center;gap:10px}.team-org-icon,.workspace-symbol{width:34px;height:34px;display:grid;place-items:center;background:color-mix(in srgb,var(--a2) 12%,var(--surface));color:var(--a2);border-radius:10px;flex:none}
.team-org-heading>div{display:grid;gap:3px;flex:1;min-width:0}.team-org-heading>div b{font-size:12px}.team-org-heading>div small,.team-workspace-row small{font-size:9px;color:var(--muted)}
.team-workspace-list{margin:12px 0 0 44px;border-inline-start:2px solid var(--line);padding-inline-start:13px}.team-workspace-row{display:flex;align-items:center;gap:9px;padding:7px 0}
.team-workspace-row>span:nth-child(2){display:grid;gap:3px;flex:1;min-width:0}.team-workspace-row b{font-size:10px}.workspace-symbol{width:27px;height:27px;font-size:11px}.workspace-visibility{font-size:9px;color:var(--muted)}.team-no-workspaces{font-size:10px;color:var(--muted);margin:12px 0 0 44px}
.account-details-list{padding:3px 20px 18px}.account-details-list>div{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding:12px 0;border-bottom:1px solid var(--line);font-size:10px}.account-details-list>div:last-child{border-bottom:0}.account-details-list span{color:var(--muted)}.account-details-list b{color:var(--ink);text-align:end;max-width:65%;font-weight:650}.account-active{color:var(--ok)!important}.account-suspended{color:var(--bad)!important}
.password-input-wrap{display:flex;align-items:center;position:relative}.password-input-wrap input{padding-inline-end:42px}.password-input-wrap button{position:absolute;inset-inline-end:5px;width:32px;height:32px;display:grid;place-items:center;border:0;background:transparent;color:var(--muted)}
.password-strength{display:flex;align-items:center;gap:9px;margin-top:7px}.password-strength span{width:70px;height:5px;border-radius:10px;background:var(--line);position:relative;overflow:hidden}.password-strength span::before{content:"";position:absolute;inset:0;width:33%;background:var(--bad);border-radius:10px}.password-strength.medium span::before{width:66%;background:var(--warn)}.password-strength.good span::before{width:100%;background:var(--ok)}.password-strength small{font-size:9px;color:var(--muted)}
.profile-empty,.profile-loading{display:flex;align-items:center;justify-content:center;gap:9px;padding:28px 16px;color:var(--muted);font-size:11px}.profile-empty{flex-direction:column;text-align:center}.profile-empty>i{font-size:25px;color:var(--a2)}.profile-empty b{color:var(--ink);font-size:12px}.profile-empty .text-button{margin-top:3px}
.visually-hidden{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@media(max-width:1050px){.profile-stat-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.profile-content-grid{grid-template-columns:1fr}.profile-insight-grid{grid-template-columns:1fr}}
@media(max-width:720px){.profile-hero-body{padding:0 16px 18px;gap:14px;flex-direction:column;align-items:stretch}.profile-photo-column{align-items:flex-start;flex-direction:row;gap:14px}.profile-photo-wrap{width:84px;height:84px}.profile-photo,.profile-photo-fallback{width:84px;height:84px;border-radius:21px}.profile-identity{padding-top:0}.profile-name-row h2{font-size:20px}.profile-meta-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.profile-stat-grid{gap:9px}.profile-stat-card{padding:13px;gap:8px}.profile-stat-icon{width:35px;height:35px}.profile-stat-card strong{font-size:22px}.profile-insight-card{padding:15px}.profile-priority-breakdown{grid-template-columns:1fr}.profile-panel>.surface-head{padding:16px}.team-workspace-list{margin-inline-start:25px}.workspace-visibility{display:none}.profile-recent-task{gap:7px;padding:10px 8px}.recent-task-status{font-size:8px;padding:4px 6px}}
@media(max-width:390px){.profile-stat-grid{grid-template-columns:1fr 1fr}.profile-stat-icon{width:31px;height:31px}.profile-stat-card strong{font-size:19px}.profile-meta-grid{font-size:9px}.profile-photo-actions{flex-wrap:wrap}}
@media(prefers-reduced-motion:reduce){.profile-progress-track span,.profile-recent-task{transition:none}}
`]})
export class ProfileComponent implements OnInit,OnDestroy{
 private readonly api=inject(ApiService);private readonly fb=inject(FormBuilder);
 readonly profile=signal<User|null>(null);readonly loading=signal(true);readonly saving=signal(false);readonly message=signal('');readonly error=signal('');readonly passwordError=signal('');
 readonly stats=signal<TodoStats|null>(null);readonly recentTasks=signal<Todo[]>([]);readonly teamGroups=signal<ProfileTeamGroup[]>([]);
 readonly summaryLoading=signal(true);readonly teamsLoading=signal(true);readonly photoPreview=signal('');
 readonly showCurrentPassword=signal(false);readonly showNewPassword=signal(false);
 readonly profileForm=this.fb.nonNullable.group({fname:['',[Validators.required,Validators.minLength(3)]],lname:['',[Validators.required,Validators.minLength(3)]],username:['',[Validators.required,Validators.minLength(5)]],jobTitle:['',[Validators.maxLength(80)]],aboutMe:['',[Validators.maxLength(300)]]});
 readonly passwordForm=this.fb.nonNullable.group({currentPassword:['',[Validators.required]],newPassword:['',[Validators.required,Validators.minLength(8)]],confirmPassword:['',[Validators.required]]});
 private previewUrl='';private currentUserId='';
 ngOnInit():void{this.load();}
 ngOnDestroy():void{this.clearPreview();}
 load():void{
  this.loading.set(true);this.error.set('');this.summaryLoading.set(true);this.teamsLoading.set(true);
  this.api.profile().subscribe({next:r=>{this.profile.set(r.data);this.currentUserId=r.data._id;this.loading.set(false);this.profileForm.reset({fname:r.data.fname,lname:r.data.lname,username:r.data.username,jobTitle:r.data.jobTitle||'',aboutMe:r.data.aboutMe||''});if(r.data.authProvider==='google'){this.passwordForm.controls.currentPassword.clearValidators();this.passwordForm.controls.currentPassword.updateValueAndValidity();}this.loadSummary(r.data);},error:e=>{this.error.set(e.error?.message||'Could not load profile.');this.loading.set(false);this.summaryLoading.set(false);this.teamsLoading.set(false);}});
 }
 private loadSummary(user:User):void{
  this.api.stats().subscribe({next:r=>{this.stats.set(r.data);this.summaryLoading.set(false);},error:()=>this.summaryLoading.set(false)});
  this.api.list({page:1,limit:5,sortBy:'updatedAt',order:'desc',includeAssigned:true}).subscribe({next:r=>this.recentTasks.set(r.data||[]),error:()=>this.recentTasks.set([])});
  this.api.organizations().pipe(map(r=>r.data||[]),switchMap(groups=>{
   if(!groups.length)return of([] as ProfileTeamGroup[]);
   return forkJoin(groups.map(organization=>this.api.workspaces(organization._id).pipe(map(r=>({organization,role:this.organizationRole(organization,user._id),workspaces:r.data||[]})),catchError(()=>of({organization,role:this.organizationRole(organization,user._id),workspaces:[] as Workspace[]})))));
  }),catchError(()=>of([] as ProfileTeamGroup[]))).subscribe(groups=>{this.teamGroups.set(groups);this.teamsLoading.set(false);});
 }
 private organizationRole(org:Organization,userId:string):string{return org.members?.find(item=>this.idOf(item.userId)===userId)?.role||'Member';}
 workspaceRole(workspace:Workspace):string{return workspace.members?.find(item=>this.idOf(item.userId)===this.currentUserId)?.role||'Member';}
 private idOf(value:unknown):string{if(typeof value==='string')return value;if(value&&typeof value==='object'&&'_id'in value)return String((value as {_id:string})._id);return '';}
 initials():string{const p=this.profile();return p?((p.fname?.[0]||'')+(p.lname?.[0]||'')).toUpperCase()||'TF':'TF';}
 platformRoleLabel(user:User):string{return user.platformRole==='superAdmin'?'Super Admin':user.platformRole==='platformAdmin'||user.role==='Admin'?'Platform Admin':'Member';}
 authMethod():string{return this.profile()?.authProvider==='google'?'Google':'Email and password';}
 completionRate():number{const s=this.stats();return s?.total?Math.round(s.completed/s.total*100):0;}
 myTaskStatus(task:Todo):string{if(this.idOf(task.userId)===this.currentUserId)return task.status;return task.assignedStatuses?.find(item=>this.idOf(item.userId)===this.currentUserId)?.status||'not-started';}
 statusLabel(status:string):string{return status==='done'?'Completed':status==='in-progress'?'In progress':'Not started';}
 saveProfile():void{if(this.profileForm.invalid||this.saving())return;this.saving.set(true);this.message.set('');this.error.set('');this.api.updateProfile(this.profileForm.getRawValue()).subscribe({next:r=>{this.profile.set(r.data);this.message.set('Profile updated successfully.');this.saving.set(false);},error:e=>{this.error.set(e.error?.message||'Could not update profile.');this.saving.set(false);}});}
 passwordStrength():string{const v=this.passwordForm.controls.newPassword.value;if(!v)return '';let score=0;if(v.length>=8)score++;if(/[A-Z]/.test(v)&&/[a-z]/.test(v))score++;if(/[0-9]/.test(v))score++;if(/[^A-Za-z0-9]/.test(v))score++;return score>=4?'Strong':score>=2?'Fair':'Weak';}
 changePassword():void{const v=this.passwordForm.getRawValue();this.passwordError.set('');if(v.newPassword!==v.confirmPassword){this.passwordError.set('New password and confirmation do not match.');return;}if(this.passwordForm.invalid||this.saving())return;this.saving.set(true);this.api.updatePassword(v.currentPassword,v.newPassword,v.confirmPassword).subscribe({next:()=>{this.message.set('Password changed successfully.');this.passwordForm.reset();this.saving.set(false);},error:e=>{this.passwordError.set(e.error?.message||'Could not change password.');this.saving.set(false);}});}
 uploadImage(event:Event):void{const input=event.target as HTMLInputElement;const file=input.files?.[0];if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){this.error.set('Choose a PNG, JPG or WebP image up to 5 MB.');input.value='';return;}this.clearPreview();this.previewUrl=URL.createObjectURL(file);this.photoPreview.set(this.previewUrl);this.saving.set(true);this.error.set('');this.message.set('');this.api.uploadProfileImage(file).subscribe({next:r=>{this.profile.set(r.data);this.clearPreview();this.message.set('Profile photo updated everywhere.');this.saving.set(false);input.value='';},error:e=>{this.clearPreview();this.error.set(e.error?.message||'Image upload failed.');this.saving.set(false);input.value='';}});}
 removeImage():void{if(this.saving()||!this.profile()?.image||!confirm('Remove your profile photo?'))return;this.saving.set(true);this.error.set('');this.message.set('');this.api.removeProfileImage().subscribe({next:r=>{this.profile.set(r.data);this.clearPreview();this.message.set('Profile photo removed. Your initials will be shown instead.');this.saving.set(false);},error:e=>{this.error.set(e.error?.message||'Could not remove profile photo.');this.saving.set(false);}});}
 private clearPreview():void{if(this.previewUrl){URL.revokeObjectURL(this.previewUrl);this.previewUrl='';}this.photoPreview.set('');}
}
@Component({standalone:true,selector:'app-admin',imports:[CommonModule,DatePipe,ReactiveFormsModule],template:`
<div class="page-heading"><div><span class="eyebrow">WORKSPACE CONTROL</span><h1>Admin panel</h1><p class="muted">Manage members, administrators and platform tasks.</p></div></div>
<div class="filter-tabs"><button [class.active]="tab()==='users'" (click)="tab.set('users');loadUsers()">Users</button><button [class.active]="tab()==='tasks'" (click)="tab.set('tasks');loadTasks()">All tasks</button><button [class.active]="tab()==='admins'" (click)="tab.set('admins');loadAdmins()">Administrators</button></div>
@if(error()){<div class="alert-error">{{error()}}</div>}@if(message()){<div class="alert-success">{{message()}}</div>}
@if(tab()==='admins'){
<section class="surface account-card" style="margin-bottom:18px"><div class="surface-head"><div><h3>Create administrator</h3><p class="muted">Only an authenticated administrator can create another admin account.</p></div><i class="bi bi-shield-plus security-icon"></i></div>
<form [formGroup]="adminForm" (ngSubmit)="createAdmin()" class="account-form">
<div class="form-row"><div><label>First name</label><input formControlName="fname" placeholder="First name"></div><div><label>Last name</label><input formControlName="lname" placeholder="Last name"></div></div>
<div class="form-row"><div><label>Username</label><input formControlName="username" placeholder="Username"></div><div><label>Email address</label><input type="email" formControlName="mail" placeholder="admin@example.com"></div></div>
<label>Temporary password</label><input type="password" formControlName="password" placeholder="At least 8 characters">
<button class="btn-primary" type="submit" [disabled]="saving()||adminForm.invalid"><i class="bi bi-person-plus"></i> {{saving()?'Creating…':'Create admin account'}}</button>
</form></section>
}
<section class="surface"><div class="surface-head"><div><h3>{{tab()==='users'?'Registered users':tab()==='admins'?'Administrators':'Platform tasks'}}</h3><p class="muted">Administrative overview</p></div><button class="icon-button" (click)="tab()==='users'?loadUsers():tab()==='admins'?loadAdmins():loadTasks()"><i class="bi bi-arrow-clockwise"></i></button></div>
@if(loading()){<div class="empty-state">Loading…</div>}
@else if(tab()==='users'){@for(u of users();track u._id){<article class="admin-row"><span class="avatar">{{initials(u)}}</span><div class="admin-user"><b>{{u.fname}} {{u.lname}}</b><small>{{u.mail}} · {{u.username}}</small></div><span class="role-pill">{{u.role||'user'}}</span>@if(u.role!=='Admin'){<button class="text-button danger" (click)="deleteUser(u)">Delete user</button>}</article>}@if(!users().length){<div class="empty-state">No users found.</div>}}
@else if(tab()==='admins'){@for(u of admins();track u._id){<article class="admin-row"><span class="avatar"><i class="bi bi-shield-check"></i></span><div class="admin-user"><b>{{u.fname}} {{u.lname}}</b><small>{{u.mail}} · {{u.username}}</small></div><span class="role-pill">Admin</span><small>{{u.createdAt?(u.createdAt|date:'mediumDate'):''}}</small></article>}@if(!admins().length){<div class="empty-state">No administrators found.</div>}}
@else{@for(t of todos();track t._id){<article class="admin-row"><div class="task-copy"><b>{{t.title}}</b><small>{{t.status}} · {{t.priority}} · {{t.deadline?(t.deadline|date:'mediumDate'):'No deadline'}}</small></div><span>{{ownerLabel(t)}}</span></article>}@if(!todos().length){<div class="empty-state">No active tasks found.</div>}}</section>`})
export class AdminComponent implements OnInit{
 private readonly api=inject(ApiService);private readonly fb=inject(FormBuilder);
 readonly tab=signal<'users'|'tasks'|'admins'>('users');readonly users=signal<User[]>([]);readonly admins=signal<User[]>([]);readonly todos=signal<Todo[]>([]);readonly loading=signal(false);readonly saving=signal(false);readonly error=signal('');readonly message=signal('');
 readonly adminForm=this.fb.nonNullable.group({fname:['',[Validators.required,Validators.minLength(3)]],lname:['',[Validators.required,Validators.minLength(3)]],username:['',[Validators.required,Validators.minLength(5)]],mail:['',[Validators.required,Validators.email]],password:['',[Validators.required,Validators.minLength(8)]]});
 ngOnInit():void{this.loadUsers();}
 loadUsers():void{this.error.set('');this.loading.set(true);this.api.usersList(1,100).subscribe({next:r=>{this.users.set(r.data);this.loading.set(false);},error:e=>{this.error.set(e.error?.message||'Could not load users.');this.loading.set(false);}});}
 loadAdmins():void{this.error.set('');this.loading.set(true);this.api.adminsList().subscribe({next:r=>{this.admins.set(r.data);this.loading.set(false);},error:e=>{this.error.set(e.error?.message||'Could not load administrators.');this.loading.set(false);}});}
 loadTasks():void{this.error.set('');this.loading.set(true);this.api.allUsersTodos({page:1,limit:100}).subscribe({next:r=>{this.todos.set(r.data);this.loading.set(false);},error:e=>{this.error.set(e.error?.message||'Could not load platform tasks.');this.loading.set(false);}});}
 createAdmin():void{if(this.adminForm.invalid||this.saving())return;this.saving.set(true);this.error.set('');this.message.set('');this.api.createAdmin(this.adminForm.getRawValue()).subscribe({next:r=>{this.message.set('Admin account created successfully. They can now sign in with their email and password.');this.adminForm.reset();this.saving.set(false);this.loadAdmins();},error:e=>{this.error.set(e.error?.message||'Could not create administrator.');this.saving.set(false);}});}
 initials(u:User):string{return ((u.fname?.[0]||'')+(u.lname?.[0]||'')).toUpperCase();}
 ownerLabel(t:Todo):string{return t.userId&&typeof t.userId==='object'?t.userId.mail:(t.deletedUserName||'Deleted User');}
 deleteUser(u:User):void{if(!confirm('Delete user '+u.username+'? This cannot be undone.'))return;this.api.deleteUser(u._id).subscribe({next:()=>this.loadUsers(),error:e=>this.error.set(e.error?.message||'Could not delete user.')});}
}
