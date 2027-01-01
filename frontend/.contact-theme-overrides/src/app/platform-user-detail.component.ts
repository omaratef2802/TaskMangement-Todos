import {CommonModule,DatePipe} from '@angular/common';
import {Component,OnInit,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute,Router,RouterLink} from '@angular/router';
import {ApiService} from './core/api.service';
import {PlatformUserDetails,User} from './core/models';
import {UserAvatarComponent} from './core/user-avatar.component';

@Component({
 standalone:true,
 selector:'app-platform-user-detail',
 imports:[CommonModule,DatePipe,FormsModule,RouterLink,UserAvatarComponent],
 template:`
  <div class="page-heading">
   <div><a class="back-link" routerLink="/app/platform"><i class="bi bi-arrow-left"></i> Platform control</a><span class="eyebrow">USER INSPECTOR</span><h1>User account</h1><p class="muted">Account profile, access history, organization memberships and work activity.</p></div>
   <button class="btn-secondary" type="button" (click)="load()"><i class="bi bi-arrow-clockwise"></i> Refresh</button>
  </div>
  @if(error()){<div class="alert-error">{{error()}}</div>}
  @if(message()){<div class="alert-success">{{message()}}</div>}
  @if(loading()){<div class="surface empty-state">Loading user account…</div>}
  @else if(details();as d){
   <section class="surface profile-card">
    <app-user-avatar [user]="d.user" size="92px"/>
    <div class="profile-main">
     <span class="eyebrow">PLATFORM USER</span>
     <h2>{{d.user.fname}} {{d.user.lname}}</h2><p>{{d.user.mail}} · @{{d.user.username}}</p>
     <div class="pills">
      @if(d.authMethods.local){<span class="provider-pill local"><i class="bi bi-envelope"></i> Local</span>}
      @if(d.authMethods.google){<span class="provider-pill google"><i class="bi bi-google"></i> Google</span>}
      <span class="provider-pill" [class.inactive]="d.user.isActive===false">{{d.user.isActive===false?'Suspended':'Active'}}</span>
      <span class="provider-pill">{{roleLabel(d.user)}}</span>
     </div>
    </div>
    <div class="main-actions">
     <button class="btn-secondary" type="button" (click)="editing.set(!editing())">{{editing()?'Cancel':'Edit account'}}</button>
     @if(d.user.platformRole!=='superAdmin'){
      <button class="btn-secondary" type="button" (click)="toggleStatus()">{{d.user.isActive===false?'Reactivate':'Suspend'}}</button>
      <button class="btn-secondary" type="button" (click)="removePhoto()" [disabled]="!d.user.image">Remove photo</button>
      <button class="btn-danger" type="button" (click)="deleteAccount()">Delete account</button>
     }
    </div>
   </section>

   @if(editing()){
    <section class="surface edit-card">
     <div class="section-heading"><div><h3>Edit account</h3><p class="muted">Update profile details, platform role or reset the password.</p></div></div>
     <div class="form-grid">
      <label>First name<input [(ngModel)]="draft.fname" maxlength="30"></label>
      <label>Last name<input [(ngModel)]="draft.lname" maxlength="30"></label>
      <label>Username<input [(ngModel)]="draft.username" maxlength="100"></label>
      <label>Email<input type="email" [(ngModel)]="draft.mail"></label>
      <label>Platform role<select [(ngModel)]="draft.platformRole"><option value="user">User</option><option value="platformAdmin">Platform Admin</option></select></label>
      <label>New password (optional)<input type="password" [(ngModel)]="draft.password" minlength="8" placeholder="Leave blank to keep current password"></label>
     </div>
     <div class="form-actions"><button class="btn-secondary" type="button" (click)="editing.set(false)">Cancel</button><button class="btn-primary" type="button" (click)="saveUser()" [disabled]="saving()">Save changes</button></div>
    </section>
   }

   <div class="stats-grid">
    <article class="surface stat-card"><span>Created tasks</span><b>{{d.statistics.createdTasks}}</b></article>
    <article class="surface stat-card"><span>Assigned tasks</span><b>{{d.statistics.assignedTasks}}</b></article>
    <article class="surface stat-card"><span>Completed tasks</span><b>{{d.statistics.completedTasks}}</b></article>
    <article class="surface stat-card"><span>Organizations</span><b>{{d.statistics.organizations}}</b></article>
    <article class="surface stat-card"><span>Workspaces</span><b>{{d.statistics.workspaces}}</b></article>
   </div>

   <div class="detail-grid">
    <section class="surface detail-card">
     <h3>Account information</h3>
     <dl>
      <div><dt>Account ID</dt><dd class="mono">{{d.user._id}}</dd></div>
      <div><dt>Created</dt><dd>{{d.user.createdAt|date:'medium'}}</dd></div>
      <div><dt>Last updated</dt><dd>{{d.user.updatedAt|date:'medium'}}</dd></div>
      <div><dt>Last login</dt><dd>{{d.user.lastLoginAt?(d.user.lastLoginAt|date:'medium'):'Not recorded'}}</dd></div>
      <div><dt>Login method</dt><dd>{{d.user.lastLoginMethod||'Not recorded'}}</dd></div>
      <div><dt>Latest activity</dt><dd>{{d.user.lastActivityAt?(d.user.lastActivityAt|date:'medium'):'Not recorded'}}</dd></div>
      <div><dt>Latest action</dt><dd>{{d.user.lastActivityAction||'Not recorded'}}</dd></div>
     </dl>
    </section>
    <section class="surface detail-card">
     <h3>Organizations</h3>
     @for(org of d.organizations;track org._id){
      <a class="list-row" [routerLink]="['/app/platform/organizations',org._id]">
       <span><b>{{org.name}}</b><small>{{org.role}} · {{org.membersCount}} members</small></span><span class="row-side">{{org.status}} <i class="bi bi-chevron-right"></i></span>
      </a>
     }
     @if(!d.organizations.length){<p class="muted">No organization memberships.</p>}
    </section>
    <section class="surface detail-card">
     <h3>Workspaces</h3>
     @for(ws of d.workspaces;track ws._id){
      <div class="list-row"><span><b>{{ws.name}}</b><small>{{ws.organizationName}} · {{ws.key}}</small></span><span class="row-side">{{ws.role}}</span></div>
     }
     @if(!d.workspaces.length){<p class="muted">No workspaces found.</p>}
    </section>
    <section class="surface detail-card">
     <h3>Recent tasks</h3>
     @for(task of d.recentTasks;track task._id){
      <div class="list-row"><span><b>{{task.title}}</b><small>{{task.relation}} · Updated {{task.updatedAt|date:'mediumDate'}}</small></span><span class="row-side">{{task.status}}</span></div>
     }
     @if(!d.recentTasks.length){<p class="muted">No recent tasks.</p>}
    </section>
    <section class="surface detail-card wide">
     <h3>Platform admin history</h3>
     @for(item of d.platformHistory;track item._id){<div class="list-row"><span><b>{{item.action}}</b><small>{{item.actor}} · {{item.createdAt|date:'medium'}}</small></span></div>}
     @if(!d.platformHistory.length){<p class="muted">No platform actions recorded for this account.</p>}
    </section>
   </div>
  }
 `,
 styles:[`
  .back-link{display:inline-flex;gap:7px;align-items:center;color:var(--muted);font-size:12px;text-decoration:none;margin-bottom:9px}
  .profile-card{display:flex;align-items:center;gap:18px;padding:20px;flex-wrap:wrap}
  .profile-main{flex:1;min-width:220px}.profile-main h2{margin:4px 0;font-size:23px}.profile-main p{margin:0 0 12px;color:var(--muted);overflow-wrap:anywhere}
  .pills{display:flex;gap:7px;flex-wrap:wrap}.provider-pill{font-size:11px;border:1px solid var(--line);border-radius:999px;padding:5px 9px;background:var(--surface-alt)}.provider-pill.inactive{color:#d35b67}
  .main-actions{display:flex;gap:8px;flex-wrap:wrap}
  .btn-danger{border:1px solid #dc6670;background:color-mix(in srgb,#dc6670 12%,var(--surface));color:#d95d68;border-radius:10px;padding:9px 13px;font-weight:700}
  .btn-primary{border:0;background:var(--grad-btn);color:#fff;border-radius:10px;padding:10px 15px;font-weight:700}
  .edit-card{margin-top:15px;padding:20px}.section-heading h3{margin:0 0 5px}.section-heading p{margin:0 0 15px}
  .form-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.form-grid label{display:grid;gap:6px;font-size:12px;color:var(--muted)}.form-grid input,.form-grid select{width:100%;padding:10px 11px;border:1px solid var(--line);border-radius:10px;background:var(--surface-alt);color:var(--ink)}
  .form-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:15px}
  .stats-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:15px 0}
  .stat-card{padding:16px;display:grid;gap:7px}.stat-card span{font-size:12px;color:var(--muted)}.stat-card b{font-size:25px}
  .detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.detail-card{padding:17px;min-width:0}.detail-card h3{font-size:15px;margin:0 0 12px}.wide{grid-column:1/-1}
  dl{display:grid;gap:10px;margin:0}dl>div{display:flex;justify-content:space-between;gap:14px}dt{font-size:12px;color:var(--muted)}dd{margin:0;text-align:right;font-size:12px;overflow-wrap:anywhere}.mono{font-family:monospace}
  .list-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--line);text-decoration:none;color:var(--ink)}.list-row:first-of-type{border-top:0;padding-top:0}.list-row>span:first-child{display:grid;gap:4px;min-width:0}.list-row b{font-size:13px}.list-row small{font-size:11px;color:var(--muted)}.row-side{display:flex;align-items:center;gap:7px;color:var(--muted);font-size:11px;white-space:nowrap}
  @media(max-width:900px){.stats-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.form-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(max-width:650px){.profile-card{align-items:flex-start}.main-actions{width:100%}.stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.detail-grid{grid-template-columns:1fr}.wide{grid-column:auto}.form-grid{grid-template-columns:1fr}.profile-main{min-width:160px}}
 `]
})
export class PlatformUserDetailComponent implements OnInit{
 private readonly api=inject(ApiService);private readonly route=inject(ActivatedRoute);private readonly router=inject(Router);
 readonly userId=this.route.snapshot.paramMap.get('userId')||'';
 readonly details=signal<PlatformUserDetails|null>(null);readonly loading=signal(false);readonly saving=signal(false);readonly editing=signal(false);readonly error=signal('');readonly message=signal('');
 draft:{fname:string;lname:string;username:string;mail:string;platformRole:'user'|'platformAdmin';password:string}={fname:'',lname:'',username:'',mail:'',platformRole:'user',password:''};
 ngOnInit():void{this.load();}
 load():void{this.loading.set(true);this.error.set('');this.api.platformUserDetails(this.userId).subscribe({next:r=>{this.details.set(r.data);const u=r.data.user;this.draft={fname:u.fname,lname:u.lname,username:u.username,mail:u.mail,platformRole:u.platformRole==='platformAdmin'?'platformAdmin':'user',password:''};this.loading.set(false);},error:e=>{this.error.set(e.error?.message||'Could not load user.');this.loading.set(false);}});}
 roleLabel(user:User):string{return user.platformRole==='superAdmin'?'Super Admin':user.platformRole==='platformAdmin'?'Platform Admin':'User';}
 saveUser():void{this.saving.set(true);this.error.set('');const payload:any={...this.draft};if(!payload.password)delete payload.password;this.api.platformUpdateUser(this.userId,payload).subscribe({next:()=>{this.message.set('User account updated.');this.saving.set(false);this.editing.set(false);this.load();},error:e=>{this.error.set(e.error?.message||'Could not update user.');this.saving.set(false);}});}
 toggleStatus():void{const u=this.details()?.user;if(!u)return;const active=u.isActive===false; if(!confirm((active?'Reactivate':'Suspend')+' this user account?'))return;this.api.setUserStatus(u._id,active).subscribe({next:()=>{this.message.set('Account status updated.');this.load();},error:e=>this.error.set(e.error?.message||'Could not update status.')});}
 removePhoto():void{if(!confirm('Remove this user profile photo?'))return;this.api.platformRemoveUserPhoto(this.userId).subscribe({next:()=>{this.message.set('Profile photo removed.');this.load();},error:e=>this.error.set(e.error?.message||'Could not remove photo.')});}
 deleteAccount():void{const u=this.details()?.user;if(!u||!confirm('Permanently delete '+u.fname+' '+u.lname+'? Shared organization content will remain with anonymized attribution. This cannot be undone.'))return;this.api.platformDeleteUser(this.userId).subscribe({next:()=>this.router.navigateByUrl('/app/platform'),error:e=>this.error.set(e.error?.message||'Could not delete account.')});}
}
