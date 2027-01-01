import {CommonModule,DatePipe} from '@angular/common';
import {Component,OnInit,inject,signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {ApiService} from './core/api.service';
import {UserAvatarComponent} from './core/user-avatar.component';
import {Organization,PlatformActivity,PlatformOverview,PlatformUserDetails,User} from './core/models';

@Component({
 standalone:true,
 selector:'app-platform-admin',
 imports:[CommonModule,DatePipe,RouterLink,UserAvatarComponent],
 template:`
  <div class="page-heading">
   <div>
    <span class="eyebrow">PLATFORM CONTROL</span>
    <h1>Super Admin</h1>
    <p class="muted">Manage every organization and user across the platform. Organization admins remain scoped to their own organizations.</p>
   </div>
   <a class="btn-secondary" routerLink="/app/contact-messages"><i class="bi bi-envelope"></i> Contact messages</a>
   <button class="btn-secondary" type="button" (click)="reload()"><i class="bi bi-arrow-clockwise"></i> Refresh</button>
  </div>

  @if(error()){<div class="alert-error">{{error()}}</div>}
  @if(message()){<div class="alert-success">{{message()}}</div>}

  @if(overview();as o){
   <div class="stats-grid">
    <article class="surface stat-card"><span>Users</span><b>{{o.users}}</b><i class="bi bi-people"></i></article>
    <article class="surface stat-card"><span>Organizations</span><b>{{o.organizations}}</b><i class="bi bi-building"></i></article>
    <article class="surface stat-card"><span>Workspaces</span><b>{{o.workspaces}}</b><i class="bi bi-grid"></i></article>
    <article class="surface stat-card"><span>Tasks</span><b>{{o.tasks}}</b><i class="bi bi-list-check"></i></article>
   </div>
  }

  <div class="filter-tabs">
   <button [class.active]="tab()==='organizations'" (click)="tab.set('organizations');loadOrganizations()">Organizations</button>
   <button [class.active]="tab()==='users'" (click)="tab.set('users');loadUsers(1)">Users</button>
   <button [class.active]="tab()==='activity'" (click)="tab.set('activity');loadActivity()">Audit activity</button>
  </div>

  <section class="surface platform-table">
   <div class="surface-head">
    <div>
     <h3>{{tab()==='organizations'?'All organizations':tab()==='users'?'All platform users':'Platform audit log'}}</h3>
     <p class="muted">{{tab()==='users'?'Select any user to inspect their account, sign-in methods, organizations, workspaces and recent tasks.':'Platform-wide data from the backend.'}}</p>
    </div>
   </div>

   @if(loading()){<div class="empty-state">Loading…</div>}
   @else if(tab()==='organizations'){
    @for(org of organizations();track org._id){
     <article class="admin-row">
      <div class="admin-user"><b>{{org.name}}</b><small>{{org.members.length}} members · Created {{org.createdAt|date:'mediumDate'}}</small></div>
      <span class="role-pill">{{org.status||'active'}}</span>
      <button class="text-button" type="button" (click)="toggleOrganization(org)">{{org.status==='suspended'?'Reactivate':'Suspend'}}</button>
     </article>
    }
    @if(!organizations().length){<div class="empty-state">No organizations found.</div>}
   }
   @else if(tab()==='users'){
    <div class="users-toolbar">
     <input type="search" [value]="userSearch()" (input)="onUserSearch($event)" (keydown.enter)="searchUsers()" placeholder="Search by name, email or username" aria-label="Search platform users">
     <button class="btn-secondary" type="button" (click)="searchUsers()"><i class="bi bi-search"></i> Search</button>
     <span class="muted">{{userTotal()}} users</span>
    </div>
    @for(user of users();track user._id){
     <article class="admin-row user-row">
      <button class="user-open" type="button" (click)="openUser(user)" [attr.aria-label]="'Open details for '+user.fname+' '+user.lname">
       <app-user-avatar [user]="user" size="48px"/>
       <span class="person-copy">
        <b>{{user.fname}} {{user.lname}}</b>
        <small>{{user.mail}}</small>
        <small>@{{user.username}}</small>
       </span>
       <i class="bi bi-chevron-right user-chevron"></i>
      </button>
      <div class="user-badges">
       @if(user.authMethods?.local){<span class="provider-pill local"><i class="bi bi-envelope"></i> Local</span>}
       @if(user.authMethods?.google){<span class="provider-pill google"><i class="bi bi-google"></i> Google</span>}
       @if(!user.authMethods?.local&&!user.authMethods?.google){<span class="provider-pill">Unknown login</span>}
      </div>
      <div class="user-state">
       <span class="role-pill">{{roleLabel(user)}}</span>
       <span class="status-text" [class.suspended]="user.isActive===false">{{user.isActive===false?'Suspended':'Active'}}</span>
      </div>
      @if(user.platformRole!=='superAdmin'){
       <button class="text-button" type="button" (click)="toggleUser(user)">{{user.isActive===false?'Reactivate':'Suspend'}}</button>
      }
     </article>
    }
    @if(!users().length){<div class="empty-state">No users found. Try another search.</div>}
    @if(userTotalPages()>1){
     <div class="user-pagination">
      <button class="btn-secondary" type="button" [disabled]="userPage()<=1" (click)="changeUserPage(-1)">Previous</button>
      <span class="muted">Page {{userPage()}} of {{userTotalPages()}}</span>
      <button class="btn-secondary" type="button" [disabled]="userPage()>=userTotalPages()" (click)="changeUserPage(1)">Next</button>
     </div>
    }
   }
   @else if(tab()==='activity'){
    @for(item of activity();track item._id){
     <article class="admin-row">
      <div class="admin-user"><b>{{item.action}}</b><small>{{item.entityType||'Platform'}} · {{item.createdAt|date:'medium'}}</small></div>
      <span class="muted">{{actor(item.actorId)}}</span>
     </article>
    }
    @if(!activity().length){<div class="empty-state">No activity recorded.</div>}
   }
  </section>

  @if(detailsOpen()){
   <div class="detail-backdrop" (click)="closeUserDetails()" (keydown.escape)="closeUserDetails()">
    <section class="surface user-detail-dialog" role="dialog" aria-modal="true" aria-label="Platform user details" (click)="$event.stopPropagation()">
     <header class="detail-header">
      <div><span class="eyebrow">PLATFORM USER</span><h2>User details</h2></div>
      <button class="close-detail" type="button" (click)="closeUserDetails()" aria-label="Close user details"><i class="bi bi-x-lg"></i></button>
     </header>

     @if(detailsLoading()){<div class="empty-state detail-loading"><i class="bi bi-arrow-repeat"></i> Loading user details…</div>}
     @else if(detailsError()){<div class="alert-error">{{detailsError()}}</div>}
     @else if(selectedUserDetails();as details){
      <div class="detail-profile">
       <app-user-avatar [user]="details.user" size="82px"/>
       <div class="detail-profile-copy">
        <h3>{{details.user.fname}} {{details.user.lname}}</h3>
        <p>{{details.user.mail}}</p>
        <div class="detail-badges">
         @if(details.authMethods.local){<span class="provider-pill local"><i class="bi bi-envelope"></i> Local sign-in</span>}
         @if(details.authMethods.google){<span class="provider-pill google"><i class="bi bi-google"></i> Google sign-in</span>}
         @if(!details.authMethods.local&&!details.authMethods.google){<span class="provider-pill">Sign-in method unavailable</span>}
         <span class="status-pill" [class.suspended]="details.user.isActive===false">{{details.user.isActive===false?'Suspended':'Active'}}</span>
        </div>
       </div>
      </div>

      <div class="detail-stats">
       <article><span>Created tasks</span><b>{{details.statistics.createdTasks}}</b></article>
       <article><span>Assigned tasks</span><b>{{details.statistics.assignedTasks}}</b></article>
       <article><span>Completed tasks</span><b>{{details.statistics.completedTasks}}</b></article>
       <article><span>Organizations</span><b>{{details.statistics.organizations}}</b></article>
       <article><span>Workspaces</span><b>{{details.statistics.workspaces}}</b></article>
      </div>

      <div class="detail-grid">
       <section class="detail-card">
        <h4>Account information</h4>
        <dl>
         <div><dt>Username</dt><dd>@{{details.user.username}}</dd></div>
         <div><dt>Account role</dt><dd>{{details.user.role||'User'}}</dd></div>
         <div><dt>Platform access</dt><dd>{{roleLabel(details.user)}}</dd></div>
         <div><dt>Joined</dt><dd>{{details.user.createdAt|date:'medium'}}</dd></div>
         <div><dt>Last profile update</dt><dd>{{details.user.updatedAt|date:'medium'}}</dd></div>
         <div><dt>User ID</dt><dd class="user-id">{{details.user._id}}</dd></div>
        </dl>
       </section>

       <section class="detail-card">
        <h4>Organizations</h4>
        @for(org of details.organizations;track org._id){
         <div class="detail-list-row">
          <div><b>{{org.name}}</b><small>{{org.role}} · {{org.membersCount}} members</small></div>
          <span class="role-pill" [class.suspended]="org.status==='suspended'">{{org.status}}</span>
         </div>
        }
        @if(!details.organizations.length){<p class="muted">This user is not in an organization.</p>}
       </section>

       <section class="detail-card">
        <h4>Workspaces</h4>
        @for(workspace of details.workspaces;track workspace._id){
         <div class="detail-list-row">
          <div><b>{{workspace.name}}</b><small>{{workspace.organizationName}} · {{workspace.key}}</small></div>
          <span class="role-pill">{{workspace.role}}</span>
         </div>
        }
        @if(!details.workspaces.length){<p class="muted">No workspaces found for this user.</p>}
       </section>

       <section class="detail-card">
        <h4>Recent tasks</h4>
        @for(task of details.recentTasks;track task._id){
         <div class="detail-list-row task-list-row">
          <div><b>{{task.title}}</b><small>{{task.relation==='created'?'Created by user':task.relation==='assigned'?'Assigned to user':'Created and assigned'}} · {{task.updatedAt|date:'mediumDate'}}</small></div>
          <span class="role-pill">{{task.status}}</span>
         </div>
        }
        @if(!details.recentTasks.length){<p class="muted">No active tasks found for this user.</p>}
       </section>

       <section class="detail-card history-card">
        <h4>Recent admin actions</h4>
        @for(item of details.platformHistory;track item._id){
         <div class="detail-list-row">
          <div><b>{{item.action}}</b><small>{{item.actor}} · {{item.createdAt|date:'medium'}}</small></div>
         </div>
        }
        @if(!details.platformHistory.length){<p class="muted">No recorded admin actions for this user.</p>}
       </section>
      </div>

      @if(details.user.platformRole!=='superAdmin'){
       <div class="detail-footer">
        <span class="muted">Super Admin account control</span>
        <button class="btn-secondary" type="button" (click)="toggleUser(details.user)">{{details.user.isActive===false?'Reactivate account':'Suspend account'}}</button>
       </div>
      }
     }
    </section>
   </div>
  }
 `,
 styles:[`
  .stats-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin-bottom:18px}
  .stat-card{position:relative;display:grid;gap:8px;padding:18px}
  .stat-card span{color:var(--muted);font-size:12px}
  .stat-card b{font-size:27px}
  .stat-card i{position:absolute;right:17px;top:17px;color:#8065df;font-size:22px}
  .platform-table{margin-top:16px}
  .users-toolbar{display:flex;align-items:center;gap:10px;padding:0 16px 14px;flex-wrap:wrap}
  .users-toolbar input{flex:1;min-width:220px;max-width:460px;background:var(--surface-alt);color:var(--ink);border:1px solid var(--line);border-radius:11px;padding:11px 13px;outline:none}
  .users-toolbar input:focus{border-color:var(--a3,#8065df);box-shadow:0 0 0 3px color-mix(in srgb,var(--a3,#8065df) 15%,transparent)}
  .users-toolbar>span{margin-left:auto}
  .user-row{align-items:center;gap:15px;flex-wrap:wrap}
  .user-open{display:flex;align-items:center;gap:13px;flex:1;min-width:230px;border:0;background:transparent;color:var(--ink);padding:0;text-align:left;cursor:pointer}
  .person-copy{display:grid;gap:3px;min-width:0}
  .person-copy b{font-size:14px}
  .person-copy small{font-size:12px;color:var(--muted);overflow-wrap:anywhere}
  .user-chevron{color:var(--muted);margin-left:5px}
  .user-badges,.detail-badges{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
  .provider-pill,.status-pill{display:inline-flex;align-items:center;gap:6px;padding:5px 9px;border:1px solid var(--line);border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;background:var(--surface-alt);color:var(--ink)}
  .provider-pill.google{background:color-mix(in srgb,#4285f4 10%,var(--surface));border-color:color-mix(in srgb,#4285f4 28%,var(--line))}
  .provider-pill.local{background:color-mix(in srgb,#18a67b 9%,var(--surface));border-color:color-mix(in srgb,#18a67b 25%,var(--line))}
  .user-state{display:grid;justify-items:start;gap:5px}
  .status-text{font-size:11px;color:#15976e;font-weight:700}
  .status-text.suspended,.status-pill.suspended,.role-pill.suspended{color:#d65d69}
  .user-pagination{display:flex;align-items:center;justify-content:center;gap:15px;padding:16px}
  .detail-backdrop{position:fixed;inset:0;z-index:1200;background:rgba(10,8,22,.76);backdrop-filter:blur(7px);display:grid;place-items:center;padding:18px}
  .user-detail-dialog{width:min(980px,100%);max-height:min(92vh,920px);overflow:auto;padding:24px;border:1px solid var(--line);box-shadow:0 30px 100px rgba(0,0,0,.38)}
  .detail-header{display:flex;align-items:center;justify-content:space-between;gap:15px;margin-bottom:20px}
  .detail-header h2{font-size:22px;margin:4px 0 0}
  .close-detail{width:38px;height:38px;display:grid;place-items:center;border:1px solid var(--line);border-radius:10px;color:var(--ink);background:var(--surface-alt)}
  .detail-profile{display:flex;align-items:center;gap:18px;padding:18px;border:1px solid var(--line);border-radius:16px;background:var(--surface-alt)}
  .detail-profile-copy{min-width:0}
  .detail-profile h3{font-size:20px;margin:0 0 4px}
  .detail-profile p{margin:0 0 12px;color:var(--muted);overflow-wrap:anywhere}
  .detail-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:16px 0}
  .detail-stats article{display:grid;gap:6px;padding:13px;border:1px solid var(--line);border-radius:13px;background:var(--surface)}
  .detail-stats span{font-size:11px;color:var(--muted)}
  .detail-stats b{font-size:23px}
  .detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}
  .detail-card{min-width:0;padding:16px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}
  .detail-card h4{font-size:14px;margin:0 0 12px}
  .detail-card dl{display:grid;gap:10px;margin:0}
  .detail-card dl>div{display:flex;justify-content:space-between;gap:12px}
  .detail-card dt{font-size:12px;color:var(--muted);font-weight:500}
  .detail-card dd{font-size:12px;margin:0;text-align:right;overflow-wrap:anywhere}
  .detail-card .user-id{max-width:58%;font-family:monospace}
  .detail-list-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--line)}
  .detail-list-row:first-of-type{border-top:0;padding-top:0}
  .detail-list-row>div{display:grid;gap:4px;min-width:0}
  .detail-list-row b{font-size:12px;overflow-wrap:anywhere}
  .detail-list-row small{font-size:11px;color:var(--muted)}
  .history-card{grid-column:1/-1}
  .detail-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:17px;padding-top:16px;border-top:1px solid var(--line)}
  .detail-loading{padding:45px 10px}
  @media(max-width:900px){.detail-stats{grid-template-columns:repeat(3,minmax(0,1fr))}}
  @media(max-width:760px){.stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.user-row{align-items:flex-start}.user-state{margin-left:60px}.user-detail-dialog{padding:16px}.detail-grid{grid-template-columns:1fr}.history-card{grid-column:auto}.detail-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.detail-profile{align-items:flex-start}.detail-footer{align-items:flex-start;flex-direction:column}.users-toolbar>span{margin-left:0}}
  @media(max-width:420px){.user-badges{margin-left:60px}.user-row>.text-button{margin-left:60px}.detail-profile h3{font-size:17px}}
 `]
})
export class PlatformAdminComponent implements OnInit {
 private readonly api=inject(ApiService);
 readonly tab=signal<'organizations'|'users'|'activity'>('organizations');
 readonly overview=signal<PlatformOverview|null>(null);
 readonly organizations=signal<Organization[]>([]);
 readonly users=signal<User[]>([]);
 readonly activity=signal<PlatformActivity[]>([]);
 readonly loading=signal(false);
 readonly error=signal('');
 readonly message=signal('');
 readonly userSearch=signal('');
 readonly userPage=signal(1);
 readonly userTotal=signal(0);
 readonly userTotalPages=signal(1);
 readonly detailsOpen=signal(false);
 readonly detailsLoading=signal(false);
 readonly detailsError=signal('');
 readonly selectedUserId=signal('');
 readonly selectedUserDetails=signal<PlatformUserDetails|null>(null);

 ngOnInit():void{this.reload();}

 reload():void{
  this.error.set('');
  this.api.platformOverview().subscribe({next:r=>this.overview.set(r.data),error:e=>this.error.set(e.error?.message||'Could not load platform overview.')});
  if(this.tab()==='organizations')this.loadOrganizations();
  else if(this.tab()==='users')this.loadUsers(this.userPage());
  else if(this.tab()==='activity')this.loadActivity();
 }

 loadOrganizations():void{
  this.loading.set(true);
  this.api.platformOrganizations({page:1,limit:100}).subscribe({
   next:r=>{this.organizations.set(r.data?.items||[]);this.loading.set(false);},
   error:e=>{this.error.set(e.error?.message||'Could not load organizations.');this.loading.set(false);}
  });
 }

 loadUsers(page=1):void{
  this.loading.set(true);
  this.userPage.set(page);
  this.api.platformUsers({page,limit:50,search:this.userSearch().trim()}).subscribe({
   next:r=>{
    this.users.set(r.data?.items||[]);
    this.userPage.set(r.data?.pagination?.page||page);
    this.userTotal.set(r.data?.pagination?.total||0);
    this.userTotalPages.set(Math.max(1,r.data?.pagination?.totalPages||1));
    this.loading.set(false);
   },
   error:e=>{this.error.set(e.error?.message||'Could not load users.');this.loading.set(false);}
  });
 }

 onUserSearch(event:Event):void{this.userSearch.set((event.target as HTMLInputElement).value);}
 searchUsers():void{this.loadUsers(1);}
 changeUserPage(direction:number):void{
  const next=this.userPage()+direction;
  if(next>=1&&next<=this.userTotalPages())this.loadUsers(next);
 }

 loadActivity():void{
  this.loading.set(true);
  this.api.platformActivity().subscribe({
   next:r=>{this.activity.set(r.data?.items||[]);this.loading.set(false);},
   error:e=>{this.error.set(e.error?.message||'Could not load audit activity.');this.loading.set(false);}
  });
 }

 openUser(user:User):void{
  this.detailsOpen.set(true);
  this.detailsLoading.set(true);
  this.detailsError.set('');
  this.selectedUserId.set(user._id);
  this.selectedUserDetails.set(null);
  this.api.platformUserDetails(user._id).subscribe({
   next:r=>{
    if(this.selectedUserId()!==user._id)return;
    this.selectedUserDetails.set(r.data);
    this.detailsLoading.set(false);
   },
   error:e=>{
    if(this.selectedUserId()!==user._id)return;
    this.detailsError.set(e.error?.message||'Could not load user details.');
    this.detailsLoading.set(false);
   }
  });
 }

 closeUserDetails():void{
  this.detailsOpen.set(false);
  this.detailsLoading.set(false);
  this.detailsError.set('');
  this.selectedUserId.set('');
  this.selectedUserDetails.set(null);
 }

 toggleOrganization(org:Organization):void{
  const status=org.status==='suspended'?'active':'suspended';
  this.api.setOrganizationStatus(org._id,status).subscribe({
   next:()=>{this.message.set('Organization status updated.');this.loadOrganizations();this.reloadOverviewOnly();},
   error:e=>this.error.set(e.error?.message||'Could not update organization status.')
  });
 }

 toggleUser(user:User):void{
  const nextActive=user.isActive===false;
  this.api.setUserStatus(user._id,nextActive).subscribe({
   next:()=>{
    this.message.set('User status updated.');
    this.loadUsers(this.userPage());
    this.reloadOverviewOnly();
    if(this.selectedUserId()===user._id)this.openUser(user);
   },
   error:e=>this.error.set(e.error?.message||'Could not update user status.')
  });
 }

 reloadOverviewOnly():void{this.api.platformOverview().subscribe({next:r=>this.overview.set(r.data),error:()=>undefined});}
 roleLabel(user:User):string{return user.platformRole==='superAdmin'?'Super Admin':user.platformRole==='platformAdmin'?'Platform Admin':'User';}
 actor(value:unknown):string{if(value&&typeof value==='object'){const u=value as User;return [u.fname,u.lname].filter(Boolean).join(' ');}return 'System';}
}
