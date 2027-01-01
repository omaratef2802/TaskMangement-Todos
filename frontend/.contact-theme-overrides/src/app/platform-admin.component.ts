import {CommonModule,DatePipe} from '@angular/common';
import {Component,OnInit,inject,signal} from '@angular/core';
import {Router,RouterLink} from '@angular/router';
import {ApiService} from './core/api.service';
import {Organization,PlatformActivity,PlatformOverview,PlatformConversation,Project,TaskTemplate,TimeEntry,Todo,User,WorkflowRule,Workspace} from './core/models';
import {UserAvatarComponent} from './core/user-avatar.component';

type AdminTab='organizations'|'users'|'workspaces'|'projects'|'tasks'|'templates'|'workflows'|'timeEntries'|'chats'|'activity';
@Component({
 standalone:true,selector:'app-platform-admin',
 imports:[CommonModule,DatePipe,RouterLink,UserAvatarComponent],
 template:`
  <div class="page-heading">
   <div><span class="eyebrow">PLATFORM CONTROL CENTER</span><h1>Super Admin</h1><p class="muted">Global access to all platform records. Every change is restricted to Super Admin and recorded in the audit log.</p></div>
   <div class="header-actions"><a class="btn-secondary" routerLink="/app/contact-messages"><i class="bi bi-envelope"></i> Contact inbox</a><button class="btn-secondary" type="button" (click)="reload()"><i class="bi bi-arrow-clockwise"></i> Refresh</button></div>
  </div>
  @if(error()){<div class="alert-error">{{error()}}</div>}
  @if(message()){<div class="alert-success">{{message()}}</div>}
  @if(overview();as o){
   <div class="stats-grid">
    <article class="surface stat"><span>Users</span><b>{{o.users}}</b><i class="bi bi-people"></i></article>
    <article class="surface stat"><span>Organizations</span><b>{{o.organizations}}</b><i class="bi bi-building"></i></article>
    <article class="surface stat"><span>Workspaces</span><b>{{o.workspaces}}</b><i class="bi bi-grid"></i></article>
    <article class="surface stat"><span>Tasks</span><b>{{o.tasks}}</b><i class="bi bi-list-check"></i></article>
   </div>
  }
  <nav class="tabs">
   <button [class.active]="tab()==='organizations'" (click)="setTab('organizations')"><i class="bi bi-building"></i> Organizations</button>
   <button [class.active]="tab()==='users'" (click)="setTab('users')"><i class="bi bi-people"></i> Users</button>
   <button [class.active]="tab()==='workspaces'" (click)="setTab('workspaces')"><i class="bi bi-grid"></i> Workspaces</button>
   <button [class.active]="tab()==='projects'" (click)="setTab('projects')"><i class="bi bi-kanban"></i> Projects</button>
   <button [class.active]="tab()==='tasks'" (click)="setTab('tasks')"><i class="bi bi-list-check"></i> Tasks</button>
   <button [class.active]="tab()==='templates'" (click)="setTab('templates')"><i class="bi bi-card-checklist"></i> Templates</button>
   <button [class.active]="tab()==='workflows'" (click)="setTab('workflows')"><i class="bi bi-diagram-3"></i> Workflows</button>
   <button [class.active]="tab()==='timeEntries'" (click)="setTab('timeEntries')"><i class="bi bi-stopwatch"></i> Time entries</button>
   <button [class.active]="tab()==='chats'" (click)="setTab('chats')"><i class="bi bi-chat-dots"></i> Chats</button>
   <button [class.active]="tab()==='activity'" (click)="setTab('activity')"><i class="bi bi-clock-history"></i> Audit log</button>
  </nav>
  <section class="surface panel">
   <header class="panel-head">
    <div><h2>{{tabTitle()}}</h2><p class="muted">{{tabDescription()}}</p></div>
    @if(tab()!=='activity'){<button class="btn-primary" type="button" (click)="createCurrent()"><i class="bi bi-plus-lg"></i> Create {{tabSingular()}}</button>}
   </header>
   @if(tab()!=='activity'){<div class="toolbar"><input type="search" [value]="search()" (input)="onSearch($event)" (keydown.enter)="searchRecords()" placeholder="Search records"><button class="btn-secondary" type="button" (click)="searchRecords()">Search</button></div>}
   @if(loading()){<div class="empty-state">Loading platform data…</div>}
   @else{
    @if(tab()==='organizations'){
     @for(org of organizations();track org._id){
      <article class="admin-row">
       <a class="entity-open" [routerLink]="['/app/platform/organizations',org._id]"><span class="entity-icon"><i class="bi bi-building"></i></span><span><b>{{org.name}}</b><small>{{org.members.length}} members · {{org.slug}}</small></span><i class="bi bi-chevron-right"></i></a>
       <span class="role-pill" [class.suspended]="org.status==='suspended'">{{org.status||'active'}}</span>
       <button class="text-action" type="button" (click)="editOrganization(org)">Edit</button>
       <button class="text-action" type="button" (click)="toggleOrganization(org)">{{org.status==='suspended'?'Reactivate':'Suspend'}}</button>
       <button class="text-action danger" type="button" (click)="deleteOrganization(org)">Delete</button>
      </article>
     }
     @if(!organizations().length){<div class="empty-state">No organizations found.</div>}
    }
    @if(tab()==='users'){
     @for(user of users();track user._id){
      <article class="admin-row">
       <a class="entity-open user-open" [routerLink]="['/app/platform/users',user._id]"><app-user-avatar [user]="user" size="42px"/><span><b>{{user.fname}} {{user.lname}}</b><small>{{user.mail}} · @{{user.username}}</small><small>Last login: {{user.lastLoginAt?(user.lastLoginAt|date:'medium'):'Not recorded'}} · {{user.lastLoginMethod||''}}</small></span><i class="bi bi-chevron-right"></i></a>
       <div class="pills">@if(user.authMethods?.local){<span class="provider local">Local</span>}@if(user.authMethods?.google){<span class="provider google">Google</span>}</div>
       <span class="role-pill">{{roleLabel(user)}}</span>
       <span class="status-text" [class.suspended]="user.isActive===false">{{user.isActive===false?'Suspended':'Active'}}</span>
       @if(user.platformRole!=='superAdmin'){<button class="text-action" type="button" (click)="toggleUser(user)">{{user.isActive===false?'Reactivate':'Suspend'}}</button>}
      </article>
     }
     @if(!users().length){<div class="empty-state">No users found.</div>}
    }
    @if(tab()==='workspaces'){
     @for(ws of workspaces();track ws._id){
      <article class="admin-row">
       <div class="entity-open"><span class="entity-icon"><i class="bi bi-grid"></i></span><span><b>{{ws.name}} <small class="key">{{ws.key}}</small></b><small>{{organizationName(ws.organizationId)}} · {{ws.visibility}}</small></span></div>
       <span class="role-pill">{{ws.archivedAt?'Archived':'Active'}}</span>
       <button class="text-action" type="button" (click)="editWorkspace(ws)">Edit</button><button class="text-action danger" type="button" (click)="deleteWorkspace(ws)">Delete</button>
      </article>
     }
     @if(!workspaces().length){<div class="empty-state">No workspaces found.</div>}
    }
    @if(tab()==='projects'){
     @for(project of projects();track project._id){
      <article class="admin-row">
       <div class="entity-open"><span class="entity-icon"><i class="bi bi-kanban"></i></span><span><b>{{project.name}}</b><small>{{organizationName(project.organizationId)}} · {{project.status}}</small></span></div>
       <button class="text-action" type="button" (click)="editProject(project)">Edit</button><button class="text-action danger" type="button" (click)="deleteProject(project)">Delete</button>
      </article>
     }
     @if(!projects().length){<div class="empty-state">No projects found.</div>}
    }
    @if(tab()==='tasks'){
     @for(task of tasks();track task._id){
      <article class="admin-row">
       <div class="entity-open"><span class="entity-icon"><i class="bi bi-check2-square"></i></span><span><b>{{task.title}}</b><small>Owner: {{task.deletedUserName||personName(task.userId)}} · {{organizationName(task.organizationId)}} · Updated {{task.updatedAt|date:'medium'}}</small></span></div>
       <span class="role-pill">{{task.status}}</span><span class="role-pill">{{task.priority}}</span>
       <button class="text-action" type="button" (click)="editTask(task)">Edit</button><button class="text-action danger" type="button" (click)="deleteTask(task)">Delete</button>
      </article>
     }
     @if(!tasks().length){<div class="empty-state">No tasks found.</div>}
    }


    @if(tab()==='templates'){
     @for(item of templates();track item._id){
      <article class="admin-row"><div class="entity-open"><span class="entity-icon"><i class="bi bi-card-checklist"></i></span><span><b>{{item.name}}</b><small>{{item.title}} · {{organizationName(item.workspaceId)}}</small><small>{{item.priority}} · {{item.estimateMinutes||'No estimate'}} minutes</small></span></div><button class="text-action" type="button" (click)="editTemplate(item)">Edit</button><button class="text-action danger" type="button" (click)="deleteTemplate(item)">Delete</button></article>
     }
     @if(!templates().length){<div class="empty-state">No templates found.</div>}
    }
    @if(tab()==='workflows'){
     @for(item of workflows();track item._id){
      <article class="admin-row"><div class="entity-open"><span class="entity-icon"><i class="bi bi-diagram-3"></i></span><span><b>{{item.name}}</b><small>{{item.trigger}} · {{item.action.type}} · {{organizationName(item.workspaceId)}}</small></span></div><span class="role-pill">{{item.enabled?'Enabled':'Disabled'}}</span><button class="text-action" type="button" (click)="editWorkflow(item)">Edit</button><button class="text-action danger" type="button" (click)="deleteWorkflow(item)">Delete</button></article>
     }
     @if(!workflows().length){<div class="empty-state">No workflow rules found.</div>}
    }
    @if(tab()==='timeEntries'){
     @for(item of timeEntries();track item._id){
      <article class="admin-row"><div class="entity-open"><span class="entity-icon"><i class="bi bi-stopwatch"></i></span><span><b>{{item.userId?personName(item.userId):(item.deletedUserName||'Deleted User')}}</b><small>{{taskTitle(item.taskId)}} · {{organizationName(item.workspaceId)}}</small><small>{{item.startedAt|date:'medium'}} · {{durationLabel(item.durationSeconds)}}</small></span></div><span class="role-pill">{{item.status}}</span><button class="text-action" type="button" (click)="editTimeEntry(item)">Edit</button><button class="text-action danger" type="button" (click)="deleteTimeEntry(item)">Delete</button></article>
     }
     @if(!timeEntries().length){<div class="empty-state">No time entries found.</div>}
    }
    @if(tab()==='chats'){
     @for(chat of conversations();track chat._id){
      <article class="admin-row">
       <div class="entity-open"><span class="entity-icon"><i class="bi bi-chat-dots"></i></span><span><b>{{chat.name||'Direct conversation'}}</b><small>{{organizationName(chat.organizationId)}} · {{chat.type}} · {{chat.participantIds.length}} participants</small><small>{{chat.messageCount}} messages · Last activity {{chat.lastMessageAt|date:'medium'}}</small></span></div>
       <button class="text-action" type="button" (click)="editConversation(chat)">Edit</button><button class="text-action" type="button" (click)="openChat(chat)">Inspect messages</button>
       <button class="text-action danger" type="button" (click)="deleteConversation(chat)">Delete conversation</button>
      </article>
     }
     @if(!conversations().length){<div class="empty-state">No conversations found.</div>}
    }
    @if(tab()==='activity'){
     @for(item of activity();track item._id){
      <article class="admin-row"><div class="entity-open"><span class="entity-icon"><i class="bi bi-activity"></i></span><span><b>{{item.action}}</b><small>{{item.entityType||'Platform'}} · {{item.createdAt|date:'medium'}}</small></span></div><span class="muted">{{personName(item.actorId,item.deletedActorName)}}</span></article>
     }
     @if(!activity().length){<div class="empty-state">No recorded platform activity.</div>}
    }
   }
   @if(totalPages()>1){<div class="pagination"><button class="btn-secondary" type="button" [disabled]="page()<=1" (click)="changePage(-1)">Previous</button><span>Page {{page()}} of {{totalPages()}} · {{total()}} records</span><button class="btn-secondary" type="button" [disabled]="page()>=totalPages()" (click)="changePage(1)">Next</button></div>}
  </section>
 `,
 styles:[`
  .header-actions{display:flex;gap:8px;flex-wrap:wrap}.stats-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:16px 0}
  .stat{position:relative;padding:17px;display:grid;gap:6px}.stat span{font-size:12px;color:var(--muted)}.stat b{font-size:27px}.stat i{position:absolute;right:17px;top:17px;font-size:22px;color:var(--a1)}
  .tabs{display:flex;gap:6px;overflow-x:auto;padding:12px 0}.tabs button{display:flex;gap:7px;align-items:center;border:1px solid var(--line);background:var(--surface);color:var(--muted);border-radius:9px;padding:9px 12px;white-space:nowrap;font-size:12px}.tabs button.active{color:var(--ink);border-color:var(--a1);background:color-mix(in srgb,var(--a1) 10%,var(--surface))}
  .panel{padding:17px}.panel-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.panel-head h2{font-size:17px;margin:0 0 4px}.panel-head p{margin:0;font-size:12px}.pagination{display:flex;justify-content:center;align-items:center;gap:14px;padding:16px 0;font-size:12px;color:var(--muted)}.toolbar{display:flex;gap:8px;margin:15px 0}.toolbar input{flex:1;min-width:150px;border:1px solid var(--line);background:var(--surface-alt);color:var(--ink);border-radius:10px;padding:10px 12px}
  .btn-primary{border:0;background:var(--grad-btn);color:white;padding:10px 13px;border-radius:10px;font-weight:700}.admin-row{display:flex;align-items:center;gap:12px;border-top:1px solid var(--line);padding:13px 0;flex-wrap:wrap}.entity-open{display:flex;align-items:center;gap:11px;flex:1;min-width:220px;text-decoration:none;color:var(--ink)}.entity-open>span:last-of-type{display:grid;gap:4px;min-width:0}.entity-open b{font-size:13px}.entity-open small{display:block;font-size:11px;color:var(--muted);overflow-wrap:anywhere}.entity-open>i{color:var(--muted);margin-left:auto}.entity-icon{width:40px;height:40px;display:grid;place-items:center;border-radius:12px;background:var(--surface-alt);color:var(--a1);font-size:17px}.user-open{min-width:260px}.pills{display:flex;gap:5px}.provider,.role-pill{border:1px solid var(--line);border-radius:999px;padding:4px 8px;font-size:10px;white-space:nowrap}.provider.local{color:#159a71}.provider.google{color:#4a85d7}.role-pill.suspended{color:#d45e69}.status-text{font-size:11px;color:#159a71}.status-text.suspended{color:#d45e69}.text-action{border:0;background:transparent;color:var(--a1);font-size:11px;font-weight:700;padding:5px;cursor:pointer}.text-action.danger{color:#d45e69}.key{background:var(--surface-alt);padding:3px 6px;border-radius:6px}
  @media(max-width:720px){.stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.panel{padding:12px}.admin-row{align-items:flex-start}.entity-open{min-width:100%}.toolbar{flex-wrap:wrap}.header-actions{width:100%}}
 `]
})
export class PlatformAdminComponent implements OnInit{
 private readonly api=inject(ApiService);private readonly router=inject(Router);
 readonly tab=signal<AdminTab>('organizations');readonly overview=signal<PlatformOverview|null>(null);readonly organizations=signal<Organization[]>([]);readonly users=signal<User[]>([]);readonly workspaces=signal<Workspace[]>([]);readonly projects=signal<Project[]>([]);readonly tasks=signal<Todo[]>([]);readonly conversations=signal<PlatformConversation[]>([]);readonly templates=signal<TaskTemplate[]>([]);readonly workflows=signal<WorkflowRule[]>([]);readonly timeEntries=signal<TimeEntry[]>([]);readonly activity=signal<PlatformActivity[]>([]);readonly loading=signal(false);readonly error=signal('');readonly message=signal('');readonly search=signal('');readonly page=signal(1);readonly totalPages=signal(1);readonly total=signal(0);
 ngOnInit():void{this.reload();}
 reload():void{this.error.set('');this.api.platformOverview().subscribe({next:r=>this.overview.set(r.data),error:e=>this.error.set(e.error?.message||'Could not load platform overview.')});this.loadCurrent();}
 setTab(tab:AdminTab):void{this.tab.set(tab);this.search.set('');this.page.set(1);this.loadCurrent();}
 loadCurrent():void{this.loading.set(true);const q={page:this.page(),limit:100,search:this.search().trim()};const done=()=>this.loading.set(false);switch(this.tab()){
  case'organizations':this.api.platformOrganizations(q).subscribe({next:r=>{this.organizations.set(r.data?.items||[]);this.setPagination(r.data?.pagination);done();},error:e=>{this.fail(e);done();}});break;
  case'users':this.api.platformUsers(q).subscribe({next:r=>{this.users.set(r.data?.items||[]);this.setPagination(r.data?.pagination);done();},error:e=>{this.fail(e);done();}});break;
  case'workspaces':this.api.platformWorkspaces(q).subscribe({next:r=>{this.workspaces.set(r.data?.items||[]);this.setPagination(r.data?.pagination);done();},error:e=>{this.fail(e);done();}});break;
  case'projects':this.api.platformProjects(q).subscribe({next:r=>{this.projects.set(r.data?.items||[]);this.setPagination(r.data?.pagination);done();},error:e=>{this.fail(e);done();}});break;
  case'tasks':this.api.platformTasks(q).subscribe({next:r=>{this.tasks.set(r.data?.items||[]);this.setPagination(r.data?.pagination);done();},error:e=>{this.fail(e);done();}});break;
  case'templates':this.api.platformTemplates(q).subscribe({next:r=>{this.templates.set(r.data?.items||[]);this.setPagination(r.data?.pagination);done();},error:e=>{this.fail(e);done();}});break;
  case'workflows':this.api.platformWorkflows(q).subscribe({next:r=>{this.workflows.set(r.data?.items||[]);this.setPagination(r.data?.pagination);done();},error:e=>{this.fail(e);done();}});break;
  case'timeEntries':this.api.platformTimeEntries(q).subscribe({next:r=>{this.timeEntries.set(r.data?.items||[]);this.setPagination(r.data?.pagination);done();},error:e=>{this.fail(e);done();}});break;
  case'chats':this.api.platformConversations(q).subscribe({next:r=>{this.conversations.set(r.data?.items||[]);this.setPagination(r.data?.pagination);done();},error:e=>{this.fail(e);done();}});break;
  case'activity':this.api.platformActivity(q.page,q.limit).subscribe({next:r=>{this.activity.set(r.data?.items||[]);this.setPagination(r.data?.pagination);done();},error:e=>{this.fail(e);done();}});break;
 }}
 private fail(e:any):void{this.error.set(e.error?.message||'Could not load platform records.');}
 onSearch(event:Event):void{this.search.set((event.target as HTMLInputElement).value);}
 searchRecords():void{this.page.set(1);this.loadCurrent();}
 private setPagination(value:any):void{this.page.set(value?.page||1);this.totalPages.set(Math.max(1,value?.totalPages||1));this.total.set(value?.total||0);}
 changePage(delta:number):void{const next=this.page()+delta;if(next>=1&&next<=this.totalPages()){this.page.set(next);this.loadCurrent();}}
 tabTitle():string{return({organizations:'All organizations',users:'All platform users',workspaces:'All workspaces',projects:'All projects',tasks:'All tasks',templates:'Task templates',workflows:'Workflow rules',timeEntries:'Time entries',chats:'All conversations',activity:'Platform audit log'} as Record<AdminTab,string>)[this.tab()];}
 tabDescription():string{return({organizations:'Inspect organizations and open the full organization monitor.',users:'Open any account to edit it and inspect all activity and memberships.',workspaces:'Global workspace records across every organization.',projects:'Global project records across every workspace.',tasks:'Global task records, regardless of task owner or assignee.',templates:'Manage reusable task templates across all workspaces.',workflows:'Manage automation rules across all workspaces.',timeEntries:'Inspect and manage every user time entry.',chats:'Every conversation across all organizations. Open one to inspect and manage its messages.',activity:'Administrative changes performed across the platform.'} as Record<AdminTab,string>)[this.tab()];}
 tabSingular():string{return({organizations:'organization',users:'user',workspaces:'workspace',projects:'project',tasks:'task',templates:'template',workflows:'workflow',timeEntries:'time entry',chats:'conversation',activity:'entry'} as Record<AdminTab,string>)[this.tab()];}
 roleLabel(u:User):string{return u.platformRole==='superAdmin'?'Super Admin':u.platformRole==='platformAdmin'?'Platform Admin':'User';}
 personName(value:any,deletedActorName=''):string{if(!value)return deletedActorName||'Unknown';if(typeof value==='string')return value;return [value.fname,value.lname].filter(Boolean).join(' ')||value.username||value.title||value.name||value.deletedActorName||deletedActorName||'Unknown';}
 organizationName(value:any):string{if(!value)return'No organization';return typeof value==='object'?value.name||'Organization':value;}
 private refresh():void{this.loadCurrent();this.api.platformOverview().subscribe({next:r=>this.overview.set(r.data),error:()=>undefined});}
 createCurrent():void{switch(this.tab()){
  case'users':this.createUser();break;case'organizations':this.createOrganization();break;case'workspaces':this.createWorkspace();break;case'projects':this.createProject();break;case'tasks':this.createTask();break;case'templates':this.createTemplate();break;case'workflows':this.createWorkflow();break;case'timeEntries':this.createTimeEntry();break;case'chats':this.createConversation();break;
 }}
 private ask(label:string,initial=''):string|null{return prompt(label,initial);}
 createUser():void{const fname=this.ask('First name');if(!fname)return;const lname=this.ask('Last name');if(!lname)return;const username=this.ask('Username');if(!username)return;const mail=this.ask('Email');if(!mail)return;const password=this.ask('Temporary password (at least 8 characters)');if(!password)return;const platformRole=(this.ask('Platform role: user or platformAdmin','user')||'user') as 'user'|'platformAdmin';if(!['user','platformAdmin'].includes(platformRole))return;this.api.platformCreateUser({fname,lname,username,mail,password,platformRole}).subscribe({next:()=>this.complete('User account created.'),error:e=>this.fail(e)});}
 createOrganization():void{const name=this.ask('Organization name');if(!name)return;const ownerId=this.ask('Owner user ID',this.users()[0]?._id||'');if(!ownerId)return;this.api.platformCreateOrganization({name,ownerId}).subscribe({next:()=>this.complete('Organization created.'),error:e=>this.fail(e)});}
 createWorkspace():void{const organizationId=this.ask('Organization ID',this.organizations()[0]?._id||'');if(!organizationId)return;const name=this.ask('Workspace name');if(!name)return;const key=this.ask('Workspace key',name.replace(/[^a-z0-9]/gi,'').slice(0,5).toUpperCase());if(!key)return;this.api.platformCreateWorkspace({organizationId,name,key}).subscribe({next:()=>this.complete('Workspace created.'),error:e=>this.fail(e)});}
 createProject():void{const workspaceId=this.ask('Workspace ID',this.workspaces()[0]?._id||'');if(!workspaceId)return;const name=this.ask('Project name');if(!name)return;this.api.platformCreateProject({workspaceId,name}).subscribe({next:()=>this.complete('Project created.'),error:e=>this.fail(e)});}
 createConversation():void{const organizationId=this.ask('Organization ID');if(!organizationId)return;const participantIds=(this.ask('Participant user IDs separated by commas')||'').split(',').map(x=>x.trim()).filter(Boolean);if(participantIds.length<2)return;const name=this.ask('Conversation name (optional)','')||'';this.api.platformCreateConversation({organizationId,type:participantIds.length>2?'group':'direct',name,participantIds}).subscribe({next:()=>this.complete('Conversation created.'),error:e=>this.fail(e)});}
 openChat(chat:PlatformConversation):void{const organizationId=typeof chat.organizationId==='string'?chat.organizationId:chat.organizationId._id;this.router.navigate(['/app/platform/organizations',organizationId],{queryParams:{tab:'chats'}});}

 editConversation(chat:PlatformConversation):void{
  const name=this.ask('Conversation name',chat.name||'');if(name===null)return;
  const current=(chat.participantIds||[]).map((user:any)=>user._id||user).join(',');
  const values=this.ask('Participant user IDs separated by commas',current);if(values===null)return;
  const participantIds=values.split(',').map(x=>x.trim()).filter(Boolean);if(participantIds.length<2)return;
  const type=participantIds.length>2?'group':'direct';
  this.api.platformUpdateConversation(chat._id,{name,type,participantIds}).subscribe({next:()=>this.complete('Conversation updated.'),error:e=>this.fail(e)});
 }

 createTemplate():void{const workspaceId=this.ask('Workspace ID',this.workspaces()[0]?._id||'');if(!workspaceId)return;const name=this.ask('Template name');if(!name)return;const title=this.ask('Task title for the template');if(!title)return;this.api.platformCreateTemplate({workspaceId,name,title}).subscribe({next:()=>this.complete('Template created.'),error:e=>this.fail(e)});}
 editTemplate(item:TaskTemplate):void{const name=this.ask('Template name',item.name);if(name===null)return;const title=this.ask('Task title',item.title);if(title===null)return;const priority=this.ask('Priority: low, medium, high',item.priority);if(priority===null||!['low','medium','high'].includes(priority))return;const estimate=this.ask('Estimate minutes (blank to clear)',String(item.estimateMinutes||''));if(estimate===null)return;this.api.platformUpdateTemplate(item._id,{name,title,priority:priority as any,estimateMinutes:estimate.trim()?Number(estimate):null}).subscribe({next:()=>this.complete('Template updated.'),error:e=>this.fail(e)});}
 deleteTemplate(item:TaskTemplate):void{if(!confirm('Delete task template '+item.name+'?'))return;this.api.platformDeleteTemplate(item._id).subscribe({next:()=>this.complete('Template deleted.'),error:e=>this.fail(e)});}
 createWorkflow():void{const workspaceId=this.ask('Workspace ID',this.workspaces()[0]?._id||'');if(!workspaceId)return;const name=this.ask('Workflow name');if(!name)return;const trigger=(this.ask('Trigger: task_created, task_status_changed, task_assigned','task_created')||'task_created') as WorkflowRule['trigger'];const type=(this.ask('Action: notify_creator, notify_assignees, set_priority','notify_creator')||'notify_creator') as WorkflowRule['action']['type'];const priority=type==='set_priority'?(this.ask('Priority: low, medium, high','medium')||'medium') as any:undefined;this.api.platformCreateWorkflow({workspaceId,name,trigger,action:{type,priority}}).subscribe({next:()=>this.complete('Workflow created.'),error:e=>this.fail(e)});}
 editWorkflow(item:WorkflowRule):void{const name=this.ask('Workflow name',item.name);if(name===null)return;const enabled=this.ask('Enabled? yes or no',item.enabled?'yes':'no');if(enabled===null)return;this.api.platformUpdateWorkflow(item._id,{name,enabled:enabled.toLowerCase()==='yes'}).subscribe({next:()=>this.complete('Workflow updated.'),error:e=>this.fail(e)});}
 deleteWorkflow(item:WorkflowRule):void{if(!confirm('Delete workflow '+item.name+'?'))return;this.api.platformDeleteWorkflow(item._id).subscribe({next:()=>this.complete('Workflow deleted.'),error:e=>this.fail(e)});}
 createTimeEntry():void{const taskId=this.ask('Task ID',this.tasks()[0]?._id||'');if(!taskId)return;const userId=this.ask('User ID (blank uses task owner)','')||undefined;const note=this.ask('Time entry note','')||'';this.api.platformCreateTimeEntry({taskId,userId,note,status:'stopped'}).subscribe({next:()=>this.complete('Time entry created.'),error:e=>this.fail(e)});}
 editTimeEntry(item:TimeEntry):void{const note=this.ask('Note',item.note||'');if(note===null)return;const duration=this.ask('Duration in seconds',String(item.durationSeconds||0));if(duration===null)return;const status=this.ask('Status: running or stopped',item.status);if(status===null||!['running','stopped'].includes(status))return;this.api.platformUpdateTimeEntry(item._id,{note,durationSeconds:Number(duration),status:status as any}).subscribe({next:()=>this.complete('Time entry updated.'),error:e=>this.fail(e)});}
 deleteTimeEntry(item:TimeEntry):void{if(!confirm('Delete this time entry?'))return;this.api.platformDeleteTimeEntry(item._id).subscribe({next:()=>this.complete('Time entry deleted.'),error:e=>this.fail(e)});}
 taskTitle(value:any):string{return value&&typeof value==='object'?value.title||'Task':'Task';}
 durationLabel(seconds:number):string{const n=Math.max(0,Number(seconds)||0);return Math.floor(n/3600)+'h '+Math.floor((n%3600)/60)+'m';}
 deleteConversation(chat:PlatformConversation):void{if(!confirm('Delete conversation and every attached message/file?'))return;this.api.platformDeleteConversation(chat._id).subscribe({next:()=>this.complete('Conversation deleted.'),error:e=>this.fail(e)});}
 createTask():void{const userId=this.ask('Task owner user ID',this.users()[0]?._id||'');if(!userId)return;const title=this.ask('Task title');if(!title)return;this.api.platformCreateTask({title,userId}).subscribe({next:()=>this.complete('Task created.'),error:e=>this.fail(e)});}
 editOrganization(org:Organization):void{const name=this.ask('Organization name',org.name);if(name===null)return;const description=this.ask('Description',org.description||'');if(description===null)return;this.api.platformUpdateOrganization(org._id,{name,description}).subscribe({next:()=>this.complete('Organization updated.'),error:e=>this.fail(e)});}
 toggleOrganization(org:Organization):void{const status=org.status==='suspended'?'active':'suspended';this.api.setOrganizationStatus(org._id,status).subscribe({next:()=>this.complete('Organization status updated.'),error:e=>this.fail(e)});}
 deleteOrganization(org:Organization):void{if(!confirm('Delete '+org.name+' and all its workspaces, projects, tasks and chats?'))return;this.api.platformDeleteOrganization(org._id).subscribe({next:()=>this.complete('Organization and its records deleted.'),error:e=>this.fail(e)});}
 toggleUser(user:User):void{const active=user.isActive===false;if(!confirm((active?'Reactivate':'Suspend')+' '+user.mail+'?'))return;this.api.setUserStatus(user._id,active).subscribe({next:()=>this.complete('User status updated.'),error:e=>this.fail(e)});}
 editWorkspace(ws:Workspace):void{const name=this.ask('Workspace name',ws.name);if(name===null)return;const description=this.ask('Description',ws.description||'');if(description===null)return;this.api.platformUpdateWorkspace(ws._id,{name,description}).subscribe({next:()=>this.complete('Workspace updated.'),error:e=>this.fail(e)});}
 deleteWorkspace(ws:Workspace):void{if(!confirm('Delete workspace '+ws.name+' and its projects and tasks?'))return;this.api.platformDeleteWorkspace(ws._id).subscribe({next:()=>this.complete('Workspace deleted.'),error:e=>this.fail(e)});}
 editProject(project:Project):void{const name=this.ask('Project name',project.name);if(name===null)return;const status=this.ask('Status: active, completed or archived',project.status);if(status===null)return;this.api.platformUpdateProject(project._id,{name,status:status as any}).subscribe({next:()=>this.complete('Project updated.'),error:e=>this.fail(e)});}
 deleteProject(project:Project):void{if(!confirm('Delete project '+project.name+' and its tasks?'))return;this.api.platformDeleteProject(project._id).subscribe({next:()=>this.complete('Project deleted.'),error:e=>this.fail(e)});}
 editTask(task:Todo):void{
  const title=this.ask('Task title',task.title);if(title===null)return;
  const description=this.ask('Description',task.description||'');if(description===null)return;
  const status=this.ask('Status: not-started, in-progress, done',task.status);if(status===null||!['not-started','in-progress','done'].includes(status))return;
  const priority=this.ask('Priority: low, medium, high',task.priority);if(priority===null||!['low','medium','high'].includes(priority))return;
  const category=this.ask('Category',task.category||'general');if(category===null)return;
  const dateValue=task.deadline?new Date(task.deadline).toISOString().slice(0,10):'';
  const deadline=this.ask('Deadline (YYYY-MM-DD, blank to clear)',dateValue);if(deadline===null)return;
  const ownerValue=typeof task.userId==='string'?task.userId:task.userId?._id||'';
  const ownerId=this.ask('Owner user ID (leave blank to keep current)',ownerValue);if(ownerId===null)return;
  const currentAssignees=(task.assignedTo||[]).map((user:any)=>typeof user==='string'?user:user._id).join(',');
  const assignedInput=this.ask('Assigned user IDs separated by commas',currentAssignees);if(assignedInput===null)return;
  const payload:any={title,description,status,priority,category,deadline:deadline.trim()||null,assignedTo:assignedInput.split(',').map(x=>x.trim()).filter(Boolean)};
  if(ownerId.trim())payload.userId=ownerId.trim();
  this.api.platformUpdateTask(task._id,payload).subscribe({next:()=>this.complete('Task updated.'),error:e=>this.fail(e)});
 }
 deleteTask(task:Todo):void{if(!confirm('Permanently delete task '+task.title+'?'))return;this.api.platformDeleteTask(task._id).subscribe({next:()=>this.complete('Task deleted.'),error:e=>this.fail(e)});}
 private complete(message:string):void{this.message.set(message);this.error.set('');this.refresh();}
}
