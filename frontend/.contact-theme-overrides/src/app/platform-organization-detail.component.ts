import {CommonModule,DatePipe} from '@angular/common';
import {Component,OnInit,inject,signal} from '@angular/core';
import {ActivatedRoute,Router,RouterLink} from '@angular/router';
import {ApiService} from './core/api.service';
import {PlatformOrganizationInspector,TaskTemplate,TimeEntry,User,WorkflowRule} from './core/models';
import {UserAvatarComponent} from './core/user-avatar.component';

type Section='members'|'workspaces'|'projects'|'tasks'|'templates'|'workflows'|'timeEntries'|'chats'|'activity';
@Component({
 standalone:true,selector:'app-platform-organization-detail',
 imports:[CommonModule,DatePipe,RouterLink,UserAvatarComponent],
 template:`
  <div class="page-heading">
   <div><a class="back-link" routerLink="/app/platform"><i class="bi bi-arrow-left"></i> Platform control</a><span class="eyebrow">ORGANIZATION INSPECTOR</span><h1>{{data()?.organization?.name||'Organization'}}</h1><p class="muted">Live read access to the organization, its members, workspaces, tasks and conversations.</p></div>
   <div class="heading-actions"><button class="btn-secondary" type="button" (click)="editOrganization()">Edit organization</button><button class="btn-danger" type="button" (click)="deleteOrganization()">Delete organization</button><button class="btn-secondary" type="button" (click)="load()"><i class="bi bi-arrow-clockwise"></i> Refresh</button></div>
  </div>
  @if(error()){<div class="alert-error">{{error()}}</div>}
  @if(message()){<div class="alert-success">{{message()}}</div>}
  @if(loading()){<div class="surface empty-state">Loading organization inspection…</div>}
  @else if(data();as d){
   <section class="stats-grid">
    <article class="surface stat"><span>Members</span><b>{{d.counts.members}}</b></article>
    <article class="surface stat"><span>Workspaces</span><b>{{d.counts.workspaces}}</b></article>
    <article class="surface stat"><span>Projects</span><b>{{d.counts.projects}}</b></article>
    <article class="surface stat"><span>Tasks</span><b>{{d.counts.tasks}}</b></article>
    <article class="surface stat"><span>Chats</span><b>{{d.counts.conversations}}</b></article>
    <article class="surface stat"><span>Messages loaded</span><b>{{d.counts.messages}}</b></article>
   </section>
   <section class="surface org-overview">
    <div><span class="eyebrow">ORGANIZATION</span><h2>{{d.organization.name}}</h2><p>{{d.organization.description||'No description provided.'}}</p></div>
    <div class="org-facts"><span><small>Owner</small><b>{{ownerName(d.organization.ownerId)}}</b></span><span><small>Status</small><b>{{d.organization.status||'active'}}</b></span><span><small>Created</small><b>{{d.organization.createdAt|date:'mediumDate'}}</b></span><span><small>Slug</small><b>{{d.organization.slug}}</b></span></div>
   </section>
   <div class="section-tabs">
    <button [class.active]="section()==='members'" (click)="section.set('members')">Members</button>
    <button [class.active]="section()==='workspaces'" (click)="section.set('workspaces')">Workspaces</button>
    <button [class.active]="section()==='projects'" (click)="section.set('projects')">Projects</button>
    <button [class.active]="section()==='tasks'" (click)="section.set('tasks')">Tasks</button>
    <button [class.active]="section()==='templates'" (click)="section.set('templates')">Templates</button>
    <button [class.active]="section()==='workflows'" (click)="section.set('workflows')">Workflows</button>
    <button [class.active]="section()==='timeEntries'" (click)="section.set('timeEntries')">Time entries</button>
    <button [class.active]="section()==='chats'" (click)="section.set('chats')">Chats & messages</button>
    <button [class.active]="section()==='activity'" (click)="section.set('activity')">Activity & comments</button>
   </div>
   <section class="surface data-panel">
    @if(section()==='members'){
     <div class="panel-heading"><div><h3>Organization members</h3><p class="muted">Roles, online presence and latest user activity.</p></div><button class="btn-secondary" type="button" (click)="addMember()">Add member</button></div>
     @for(member of d.members;track member._id){
      <article class="data-row member-row">
       <app-user-avatar [user]="avatarUser(member)" size="42px"/>
       <div class="row-main"><b>{{member.fname}} {{member.lname}}</b><small>{{member.mail}} · @{{member.username}}</small><small>Last activity: {{member.lastActivityAt?(member.lastActivityAt|date:'medium'):'Not recorded'}} · {{member.lastActivityAction||''}}</small></div>
       <span class="status-pill" [class.online]="member.isOnline">{{member.isOnline?'Online':'Offline'}}</span>
       <span class="role-pill">{{member.role}}</span>
       @if(member.role!=='owner'){
        <button class="text-action" type="button" (click)="changeRole(member)">{{member.role==='admin'?'Make member':'Make admin'}}</button>
        <button class="text-action danger" type="button" (click)="removeMember(member)">Remove</button>
        <button class="text-action" type="button" (click)="transferOwner(member)">Transfer ownership</button>
       }
      </article>
     }
     @if(!d.members.length){<div class="empty-state">No members.</div>}
    }
    @if(section()==='workspaces'){
     <div class="panel-heading"><div><h3>All workspaces</h3><p class="muted">Every workspace under this organization, including archived spaces.</p></div><button class="btn-primary" type="button" (click)="createWorkspace()">New workspace</button></div>
     @for(ws of d.workspaces;track ws._id){
      <article class="data-row">
       <div class="row-main"><b>{{ws.name}} <small class="key">{{ws.key}}</small></b><small>{{ws.description||'No description'}} · {{ws.visibility}} · {{ws.archivedAt?'Archived':'Active'}}</small><small>Created by {{personName(ws.createdBy)}}</small></div>
       <span class="role-pill">{{(ws.members||[]).length}} members</span>
       <button class="text-action" type="button" (click)="manageWorkspaceMembers(ws)">Manage members</button><button class="text-action" type="button" (click)="editWorkspace(ws)">Edit</button>
       <button class="text-action danger" type="button" (click)="deleteWorkspace(ws)">Delete</button>
      </article>
     }
     @if(!d.workspaces.length){<div class="empty-state">No workspaces in this organization.</div>}
    }
    @if(section()==='projects'){
     <div class="panel-heading"><div><h3>Projects</h3><p class="muted">Projects across every workspace.</p></div><button class="btn-primary" type="button" (click)="createProject()">New project</button></div>
     @for(project of d.projects;track project._id){
      <article class="data-row"><div class="row-main"><b>{{project.name}}</b><small>{{project.description||'No description'}}</small><small>{{personName(project.workspaceId)}} · Created by {{personName(project.createdBy)}}</small></div><span class="role-pill">{{project.status}}</span><button class="text-action" type="button" (click)="editProject(project)">Edit</button><button class="text-action danger" type="button" (click)="deleteProject(project)">Delete</button></article>
     }
     @if(!d.projects.length){<div class="empty-state">No projects found.</div>}
    }
    @if(section()==='tasks'){
     <div class="panel-heading"><div><h3>All organization tasks</h3><p class="muted">Tasks created by or assigned to any member.</p></div><button class="btn-primary" type="button" (click)="createTask()">New task</button></div>
     @for(task of d.tasks;track task._id){
      <article class="data-row task-row"><div class="row-main"><b>{{task.title}}</b><small>Owner: {{task.deletedUserName||personName(task.userId)}} · Assignees: {{(task.assignedTo||[]).length}}</small><small>{{personName(task.workspaceId)||'No workspace'}} · Updated {{task.updatedAt|date:'medium'}}</small></div><span class="role-pill">{{task.status}}</span><span class="priority">{{task.priority}}</span><button class="text-action" type="button" (click)="editTask(task)">Edit</button><button class="text-action danger" type="button" (click)="deleteTask(task)">Delete</button></article>
     }
     @if(!d.tasks.length){<div class="empty-state">No tasks found.</div>}
    }

    @if(section()==='templates'){
     <div class="panel-heading"><div><h3>Task templates</h3><p class="muted">Reusable task definitions across this organization.</p></div><button class="btn-primary" type="button" (click)="createTemplate()">New template</button></div>
     @for(item of d.templates;track item._id){<article class="data-row"><div class="row-main"><b>{{item.name}}</b><small>{{item.title}} · {{personName(item.workspaceId)}}</small><small>{{item.priority}} · {{item.estimateMinutes||'No estimate'}} minutes</small></div><button class="text-action" type="button" (click)="editTemplate(item)">Edit</button><button class="text-action danger" type="button" (click)="deleteTemplate(item)">Delete</button></article>}
     @if(!d.templates.length){<div class="empty-state">No task templates.</div>}
    }
    @if(section()==='workflows'){
     <div class="panel-heading"><div><h3>Workflow rules</h3><p class="muted">Automations configured for this organization's workspaces.</p></div><button class="btn-primary" type="button" (click)="createWorkflow()">New workflow</button></div>
     @for(item of d.workflowRules;track item._id){<article class="data-row"><div class="row-main"><b>{{item.name}}</b><small>{{item.trigger}} · {{item.action.type}} · {{personName(item.workspaceId)}}</small></div><span class="role-pill">{{item.enabled?'Enabled':'Disabled'}}</span><button class="text-action" type="button" (click)="editWorkflow(item)">Edit</button><button class="text-action danger" type="button" (click)="deleteWorkflow(item)">Delete</button></article>}
     @if(!d.workflowRules.length){<div class="empty-state">No workflow rules.</div>}
    }
    @if(section()==='timeEntries'){
     <div class="panel-heading"><div><h3>Time tracking</h3><p class="muted">Time entries for all members, including anonymized historic entries.</p></div><button class="btn-primary" type="button" (click)="createTimeEntry()">New time entry</button></div>
     @for(item of d.timeEntries;track item._id){<article class="data-row"><div class="row-main"><b>{{item.userId?personName(item.userId):(item.deletedUserName||'Deleted User')}}</b><small>{{personName(item.taskId)}} · {{personName(item.workspaceId)}}</small><small>{{item.startedAt|date:'medium'}} · {{durationLabel(item.durationSeconds)}}</small></div><span class="role-pill">{{item.status}}</span><button class="text-action" type="button" (click)="editTimeEntry(item)">Edit</button><button class="text-action danger" type="button" (click)="deleteTimeEntry(item)">Delete</button></article>}
     @if(!d.timeEntries.length){<div class="empty-state">No time entries.</div>}
    }
    @if(section()==='chats'){
     <div class="panel-heading"><div><h3>Organization conversations</h3><p class="muted">Read, edit or delete any conversation message as Super Admin.</p></div><button class="btn-primary" type="button" (click)="createConversation()">New conversation</button></div>
     @for(chat of d.conversations;track chat._id){
      <article class="chat-card">
       <header><div><b>{{chat.name||'Direct conversation'}}</b><small>{{chat.type}} · {{(chat.participantIds||[]).length}} participants · Last message {{chat.lastMessageAt|date:'medium'}}</small><div class="participants">{{participantNames(chat.participantIds)}}</div></div><button class="text-action" type="button" (click)="editConversation(chat)">Edit conversation</button><button class="text-action" type="button" (click)="sendMessage(chat)">Send message</button><button class="text-action danger" type="button" (click)="deleteConversation(chat)">Delete conversation</button></header>
       @for(msg of chat.messages;track msg._id){
        <div class="message-row" [class.deleted]="msg.deletedAt">
         <div class="message-meta"><b>{{msg.senderId?personName(msg.senderId):(msg.deletedSenderName||'Deleted User')}}</b><small>{{msg.createdAt|date:'short'}} @if(msg.editedAt){· edited}</small></div>
         <p>{{msg.deletedAt?'This message was deleted by an administrator.':msg.text}}</p>
         @if(msg.attachments?.length){<div class="attachments">@for(file of msg.attachments;track file._id){<a [href]="file.url" target="_blank" rel="noopener">{{file.name}}</a>}</div>}
         @if(!msg.deletedAt){<div class="message-actions"><button class="text-action" type="button" (click)="editMessage(chat,msg)">Edit message</button><button class="text-action danger" type="button" (click)="deleteMessage(chat,msg)">Delete message</button></div>}
        </div>
       }
       @if(!chat.messages?.length){<p class="muted no-messages">No messages.</p>}
      </article>
     }
     @if(!d.conversations.length){<div class="empty-state">No conversations in this organization.</div>}
    }
    @if(section()==='activity'){
     <div class="panel-heading"><div><h3>Recent activity and comments</h3><p class="muted">Task activity history and member comments, with anonymized authors shown where applicable.</p></div><button class="btn-primary" type="button" (click)="createComment()">Add comment</button></div>
     <div class="activity-columns">
      <div><h4>Task activity</h4>
       @for(item of d.activity;track item._id){<article class="activity-row"><b>{{item.action}}</b><small>{{item.actorId?personName(item.actorId):(item.deletedActorName||'Deleted User')}} · {{item.createdAt|date:'medium'}}</small></article>}
       @if(!d.activity.length){<p class="muted">No activity history.</p>}
      </div>
      <div><h4>Comments</h4>
       @for(item of d.comments;track item._id){<article class="activity-row"><p>{{item.text}}</p><small>{{item.userId?personName(item.userId):(item.deletedUserName||'Deleted User')}} · {{item.createdAt|date:'medium'}}</small><div class="message-actions"><button class="text-action" type="button" (click)="editComment(item)">Edit comment</button><button class="text-action danger" type="button" (click)="deleteComment(item)">Delete comment</button></div></article>}
       @if(!d.comments.length){<p class="muted">No comments.</p>}
      </div>
     </div>
    }
   </section>
  }
 `,
 styles:[`
  .back-link{display:inline-flex;gap:7px;align-items:center;color:var(--muted);font-size:12px;text-decoration:none;margin-bottom:9px}.heading-actions{display:flex;gap:8px;flex-wrap:wrap}
  .btn-danger{border:1px solid #dc6670;background:color-mix(in srgb,#dc6670 12%,var(--surface));color:#d95d68;border-radius:10px;padding:9px 13px;font-weight:700}.btn-primary{border:0;background:var(--grad-btn);color:white;border-radius:10px;padding:10px 14px;font-weight:700}
  .stats-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin:15px 0}.stat{padding:14px;display:grid;gap:6px}.stat span{font-size:11px;color:var(--muted)}.stat b{font-size:25px}
  .org-overview{padding:18px;display:flex;align-items:flex-start;justify-content:space-between;gap:20px;flex-wrap:wrap}.org-overview h2{font-size:20px;margin:4px 0}.org-overview p{margin:0;color:var(--muted)}.org-facts{display:flex;gap:18px;flex-wrap:wrap}.org-facts span{display:grid;gap:5px}.org-facts small{font-size:10px;color:var(--muted)}.org-facts b{font-size:12px}
  .section-tabs{display:flex;gap:6px;overflow-x:auto;padding:14px 0}.section-tabs button{border:1px solid var(--line);background:var(--surface);color:var(--muted);border-radius:9px;padding:9px 12px;white-space:nowrap;font-size:12px}.section-tabs button.active{background:color-mix(in srgb,var(--a1) 12%,var(--surface));border-color:var(--a1);color:var(--ink)}
  .data-panel{padding:16px}.panel-heading{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px;flex-wrap:wrap}.panel-heading h3{margin:0 0 4px;font-size:16px}.panel-heading p{margin:0;font-size:12px}
  .data-row{display:flex;align-items:center;gap:12px;padding:13px 0;border-top:1px solid var(--line);flex-wrap:wrap}.row-main{flex:1;min-width:180px;display:grid;gap:4px}.row-main b{font-size:13px}.row-main small{font-size:11px;color:var(--muted)}.key{padding:3px 6px;border-radius:6px;background:var(--surface-alt)}.role-pill,.status-pill{font-size:10px;border:1px solid var(--line);border-radius:999px;padding:4px 8px;white-space:nowrap}.status-pill.online{color:#16a078;border-color:#16a078}
  .text-action{border:0;background:transparent;color:var(--a1);font-size:11px;font-weight:700;padding:5px;cursor:pointer}.text-action.danger{color:#d65b68}
  .chat-card{border:1px solid var(--line);border-radius:14px;padding:14px;margin-top:12px}.chat-card>header{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}.chat-card>header>div{display:grid;gap:4px}.chat-card>header b{font-size:13px}.chat-card>header small,.participants{font-size:11px;color:var(--muted)}.message-row{margin-top:12px;padding:12px;border:1px solid var(--line);border-radius:11px;background:var(--surface-alt)}.message-row.deleted{opacity:.7}.message-meta{display:flex;justify-content:space-between;gap:10px}.message-meta b{font-size:12px}.message-meta small{font-size:10px;color:var(--muted)}.message-row p{margin:8px 0;font-size:13px;white-space:pre-wrap;overflow-wrap:anywhere}.attachments{display:flex;gap:7px;flex-wrap:wrap}.attachments a{font-size:11px;color:var(--a1)}.message-actions{display:flex;justify-content:flex-end;gap:10px}.no-messages{font-size:12px}.activity-columns{display:grid;grid-template-columns:1fr 1fr;gap:16px}.activity-columns h4{font-size:13px;margin:15px 0 8px}.activity-row{padding:11px 0;border-top:1px solid var(--line);display:grid;gap:5px}.activity-row b{font-size:12px}.activity-row p{margin:0;font-size:12px;white-space:pre-wrap}.activity-row small{font-size:10px;color:var(--muted)}
  @media(max-width:950px){.stats-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:650px){.stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.activity-columns{grid-template-columns:1fr}.heading-actions{width:100%}.data-panel{padding:12px}.org-facts{gap:12px}}
 `]
})
export class PlatformOrganizationDetailComponent implements OnInit{
 private readonly api=inject(ApiService);private readonly route=inject(ActivatedRoute);private readonly router=inject(Router);
 readonly organizationId=this.route.snapshot.paramMap.get('organizationId')||'';
 readonly data=signal<PlatformOrganizationInspector|null>(null);readonly section=signal<Section>('members');readonly loading=signal(false);readonly error=signal('');readonly message=signal('');
 ngOnInit():void{if(this.route.snapshot.queryParamMap.get('tab')==='chats')this.section.set('chats');this.load();}
 load():void{this.loading.set(true);this.error.set('');this.api.platformOrganizationInspector(this.organizationId).subscribe({next:r=>{this.data.set(r.data);this.loading.set(false);},error:e=>{this.error.set(e.error?.message||'Could not inspect organization.');this.loading.set(false);}});}
 ownerName(value:any):string{return this.personName(value);}
 avatarUser(member:any):User{return {...member,role:'user' as const,platformRole:'user' as const};}
personName(value:any):string{if(!value)return'Unknown';if(typeof value==='string')return value;return [value.fname,value.lname].filter(Boolean).join(' ')||value.username||value.title||value.name||'Unknown';}
 participantNames(values:any[]):string{return (values||[]).map(v=>this.personName(v)).join(' · ');}
 private done(success:string):void{this.message.set(success);this.load();}
 editOrganization():void{const org=this.data()?.organization;if(!org)return;const name=prompt('Organization name',org.name);if(name===null)return;const description=prompt('Description',org.description||'');if(description===null)return;this.api.platformUpdateOrganization(org._id,{name,description}).subscribe({next:()=>this.done('Organization updated.'),error:e=>this.error.set(e.error?.message||'Could not update organization.')});}
 deleteOrganization():void{const org=this.data()?.organization;if(!org||!confirm('Permanently delete this organization, its workspaces, projects, tasks, chat messages and attachments? This cannot be undone.'))return;this.api.platformDeleteOrganization(org._id).subscribe({next:()=>this.router.navigateByUrl('/app/platform'),error:e=>this.error.set(e.error?.message||'Could not delete organization.')});}
 addMember():void{const email=prompt('Email address of the user to add');if(!email)return;this.api.addOrganizationMember(this.organizationId,email,'member').subscribe({next:()=>this.done('Member added.'),error:e=>this.error.set(e.error?.message||'Could not add member.')});}
 changeRole(member:any):void{const role=member.role==='admin'?'member':'admin';if(!confirm('Change '+this.personName(member)+' to '+role+'?'))return;this.api.updateOrganizationMemberRole(this.organizationId,member._id,role).subscribe({next:()=>this.done('Member role updated.'),error:e=>this.error.set(e.error?.message||'Could not update member role.')});}
 removeMember(member:any):void{if(!confirm('Remove '+this.personName(member)+' from this organization?'))return;this.api.removeOrganizationMember(this.organizationId,member._id).subscribe({next:()=>this.done('Member removed.'),error:e=>this.error.set(e.error?.message||'Could not remove member.')});}
 transferOwner(member:any):void{if(!confirm('Transfer organization ownership to '+this.personName(member)+'?'))return;this.api.transferOrganizationOwnership(this.organizationId,member._id).subscribe({next:()=>this.done('Ownership transferred.'),error:e=>this.error.set(e.error?.message||'Could not transfer ownership.')});}
 createWorkspace():void{const name=prompt('New workspace name');if(!name)return;const key=prompt('Workspace key (2–8 letters or numbers)',name.replace(/[^a-z0-9]/gi,'').slice(0,5).toUpperCase());if(!key)return;this.api.platformCreateWorkspace({organizationId:this.organizationId,name,key}).subscribe({next:()=>this.done('Workspace created.'),error:e=>this.error.set(e.error?.message||'Could not create workspace.')});}
 manageWorkspaceMembers(ws:any):void{
  const members=ws.members||[];
  const roster=members.map((member:any)=>{const user=member.userId;const id=typeof user==='string'?user:user?._id;return this.personName(user)+' ('+member.role+') — '+id;}).join('\\n');
  const action=prompt('Workspace members: add, role, or remove.\\nCurrent members:\\n'+roster,'add');
  if(!action)return;
  const userId=prompt('Member user ID');if(!userId)return;
  if(action.toLowerCase()==='add'){
   const role=(prompt('Role: member or manager','member')||'member') as 'member'|'manager';
   this.api.addWorkspaceMember(ws._id,userId,role).subscribe({next:()=>this.done('Workspace member added.'),error:e=>this.error.set(e.error?.message||'Could not add member.')});
  }else if(action.toLowerCase()==='role'){
   const role=(prompt('New role: member or manager','member')||'member') as 'member'|'manager';
   this.api.updateWorkspaceMemberRole(ws._id,userId,role).subscribe({next:()=>this.done('Workspace role updated.'),error:e=>this.error.set(e.error?.message||'Could not update workspace role.')});
  }else if(action.toLowerCase()==='remove'){
   if(!confirm('Remove this member from the workspace?'))return;
   this.api.removeWorkspaceMember(ws._id,userId).subscribe({next:()=>this.done('Workspace member removed.'),error:e=>this.error.set(e.error?.message||'Could not remove member.')});
  }else this.error.set('Choose add, role or remove.');
 }
 editWorkspace(ws:any):void{const name=prompt('Workspace name',ws.name);if(name===null)return;const description=prompt('Workspace description',ws.description||'');if(description===null)return;this.api.platformUpdateWorkspace(ws._id,{name,description}).subscribe({next:()=>this.done('Workspace updated.'),error:e=>this.error.set(e.error?.message||'Could not update workspace.')});}
 deleteWorkspace(ws:any):void{if(!confirm('Delete workspace '+ws.name+' and all of its projects and tasks?'))return;this.api.platformDeleteWorkspace(ws._id).subscribe({next:()=>this.done('Workspace deleted.'),error:e=>this.error.set(e.error?.message||'Could not delete workspace.')});}
 createProject():void{const workspaces=this.data()?.workspaces||[];if(!workspaces.length){this.error.set('Create a workspace before creating a project.');return;}const chosen=prompt('Enter workspace ID:\n'+workspaces.map(w=>w.name+' — '+w._id).join('\n'),workspaces[0]._id);if(!chosen)return;const name=prompt('Project name');if(!name)return;this.api.platformCreateProject({workspaceId:chosen,name}).subscribe({next:()=>this.done('Project created.'),error:e=>this.error.set(e.error?.message||'Could not create project.')});}
 editProject(project:any):void{const name=prompt('Project name',project.name);if(name===null)return;const status=prompt('Status: active, completed or archived',project.status);if(status===null)return;this.api.platformUpdateProject(project._id,{name,status:status as any}).subscribe({next:()=>this.done('Project updated.'),error:e=>this.error.set(e.error?.message||'Could not update project.')});}
 deleteProject(project:any):void{if(!confirm('Delete project '+project.name+' and all tasks in it?'))return;this.api.platformDeleteProject(project._id).subscribe({next:()=>this.done('Project deleted.'),error:e=>this.error.set(e.error?.message||'Could not delete project.')});}

 createTemplate():void{
  const workspaces=this.data()?.workspaces||[];
  if(!workspaces.length){this.error.set('Create a workspace first.');return;}
  const workspaceId=prompt('Workspace ID',workspaces[0]._id);if(!workspaceId)return;
  const name=prompt('Template name');if(!name)return;
  const title=prompt('Task title');if(!title)return;
  this.api.platformCreateTemplate({workspaceId,name,title}).subscribe({next:()=>this.done('Template created.'),error:e=>this.error.set(e.error?.message||'Could not create template.')});
 }
 editTemplate(item:TaskTemplate):void{
  const name=prompt('Template name',item.name);if(name===null)return;
  const title=prompt('Task title',item.title);if(title===null)return;
  const priority=prompt('Priority: low, medium, high',item.priority);if(priority===null||!['low','medium','high'].includes(priority))return;
  this.api.platformUpdateTemplate(item._id,{name,title,priority:priority as any}).subscribe({next:()=>this.done('Template updated.'),error:e=>this.error.set(e.error?.message||'Could not update template.')});
 }
 deleteTemplate(item:TaskTemplate):void{if(!confirm('Delete template '+item.name+'?'))return;this.api.platformDeleteTemplate(item._id).subscribe({next:()=>this.done('Template deleted.'),error:e=>this.error.set(e.error?.message||'Could not delete template.')});}
 createWorkflow():void{
  const workspaces=this.data()?.workspaces||[];
  if(!workspaces.length){this.error.set('Create a workspace first.');return;}
  const workspaceId=prompt('Workspace ID',workspaces[0]._id);if(!workspaceId)return;
  const name=prompt('Workflow name');if(!name)return;
  const trigger=(prompt('Trigger: task_created, task_status_changed, task_assigned','task_created')||'task_created') as WorkflowRule['trigger'];
  const type=(prompt('Action: notify_creator, notify_assignees, set_priority','notify_creator')||'notify_creator') as WorkflowRule['action']['type'];
  const priority=type==='set_priority'?(prompt('Priority: low, medium, high','medium')||'medium') as any:undefined;
  this.api.platformCreateWorkflow({workspaceId,name,trigger,action:{type,priority}}).subscribe({next:()=>this.done('Workflow created.'),error:e=>this.error.set(e.error?.message||'Could not create workflow.')});
 }
 editWorkflow(item:WorkflowRule):void{const name=prompt('Workflow name',item.name);if(name===null)return;const enabled=prompt('Enabled? yes or no',item.enabled?'yes':'no');if(enabled===null)return;this.api.platformUpdateWorkflow(item._id,{name,enabled:enabled.toLowerCase()==='yes'}).subscribe({next:()=>this.done('Workflow updated.'),error:e=>this.error.set(e.error?.message||'Could not update workflow.')});}
 deleteWorkflow(item:WorkflowRule):void{if(!confirm('Delete workflow '+item.name+'?'))return;this.api.platformDeleteWorkflow(item._id).subscribe({next:()=>this.done('Workflow deleted.'),error:e=>this.error.set(e.error?.message||'Could not delete workflow.')});}
 createTimeEntry():void{
  const tasks=this.data()?.tasks||[];
  if(!tasks.length){this.error.set('Create a task first.');return;}
  const taskId=prompt('Task ID',tasks[0]._id);if(!taskId)return;
  const userId=prompt('User ID (blank uses task owner)','')||undefined;
  const note=prompt('Note','')||'';
  this.api.platformCreateTimeEntry({taskId,userId,status:'stopped',note}).subscribe({next:()=>this.done('Time entry created.'),error:e=>this.error.set(e.error?.message||'Could not create time entry.')});
 }
 editTimeEntry(item:TimeEntry):void{
  const note=prompt('Note',item.note||'');if(note===null)return;
  const duration=prompt('Duration in seconds',String(item.durationSeconds));if(duration===null)return;
  const status=prompt('Status: running or stopped',item.status);if(status===null||!['running','stopped'].includes(status))return;
  this.api.platformUpdateTimeEntry(item._id,{note,durationSeconds:Number(duration),status:status as any}).subscribe({next:()=>this.done('Time entry updated.'),error:e=>this.error.set(e.error?.message||'Could not update time entry.')});
 }
 deleteTimeEntry(item:TimeEntry):void{if(!confirm('Delete this time entry?'))return;this.api.platformDeleteTimeEntry(item._id).subscribe({next:()=>this.done('Time entry deleted.'),error:e=>this.error.set(e.error?.message||'Could not delete time entry.')});}
 durationLabel(seconds:number):string{const n=Math.max(0,Number(seconds)||0);return Math.floor(n/3600)+'h '+Math.floor((n%3600)/60)+'m';}
 createTask():void{const org:any=this.data()?.organization;const ownerId=typeof org?.ownerId==='string'?org.ownerId:org?.ownerId?._id||this.data()?.members?.[0]?._id;if(!ownerId){this.error.set('The organization needs a valid owner before tasks can be created.');return;}const title=prompt('Task title');if(!title)return;this.api.platformCreateTask({title,userId:ownerId,organizationId:this.organizationId}).subscribe({next:()=>this.done('Task created.'),error:e=>this.error.set(e.error?.message||'Could not create task.')});}
 editTask(task:any):void{
  const title=prompt('Task title',task.title);if(title===null)return;
  const description=prompt('Description',task.description||'');if(description===null)return;
  const status=prompt('Status: not-started, in-progress or done',task.status);if(status===null||!['not-started','in-progress','done'].includes(status))return;
  const priority=prompt('Priority: low, medium, high',task.priority);if(priority===null||!['low','medium','high'].includes(priority))return;
  const category=prompt('Category',task.category||'general');if(category===null)return;
  const dateValue=task.deadline?new Date(task.deadline).toISOString().slice(0,10):'';
  const deadline=prompt('Deadline (YYYY-MM-DD, blank to clear)',dateValue);if(deadline===null)return;
  const ownerValue=typeof task.userId==='string'?task.userId:task.userId?._id||'';
  const ownerId=prompt('Owner user ID (blank keeps current)',ownerValue);if(ownerId===null)return;
  const currentAssignees=(task.assignedTo||[]).map((user:any)=>typeof user==='string'?user:user._id).join(',');
  const assignedInput=prompt('Assignee user IDs separated by commas',currentAssignees);if(assignedInput===null)return;
  const payload:any={title,description,status,priority,category,deadline:deadline.trim()||null,assignedTo:assignedInput.split(',').map((value:string)=>value.trim()).filter(Boolean)};
  if(ownerId.trim())payload.userId=ownerId.trim();
  this.api.platformUpdateTask(task._id,payload).subscribe({next:()=>this.done('Task updated.'),error:e=>this.error.set(e.error?.message||'Could not update task.')});
 }
 deleteTask(task:any):void{if(!confirm('Permanently delete task "'+task.title+'"?'))return;this.api.platformDeleteTask(task._id).subscribe({next:()=>this.done('Task deleted.'),error:e=>this.error.set(e.error?.message||'Could not delete task.')});}
 createConversation():void{const d=this.data();if(!d)return;const ids=prompt('Enter participant user IDs separated by commas:\n'+d.members.map(m=>m.fname+' '+m.lname+' — '+m._id).join('\n'));if(!ids)return;const participantIds=ids.split(',').map(v=>v.trim()).filter(Boolean);if(participantIds.length<2){this.error.set('A conversation must have at least two organization members.');return;}const name=prompt('Conversation name (leave blank for direct conversation)','')||'';this.api.platformCreateConversation({organizationId:this.organizationId,type:participantIds.length>2?'group':'direct',name,participantIds}).subscribe({next:()=>this.done('Conversation created.'),error:e=>this.error.set(e.error?.message||'Could not create conversation.')});}

 editConversation(chat:any):void{
  const name=prompt('Conversation name',chat.name||'');if(name===null)return;
  const current=(chat.participantIds||[]).map((user:any)=>user._id||user).join(',');
  const values=prompt('Participant user IDs separated by commas',current);if(values===null)return;
  const participantIds=values.split(',').map((value:string)=>value.trim()).filter(Boolean);
  if(participantIds.length<2){this.error.set('A conversation needs at least two organization members.');return;}
  const type=participantIds.length>2?'group':'direct';
  this.api.platformUpdateConversation(chat._id,{name,type,participantIds}).subscribe({next:()=>this.done('Conversation updated.'),error:e=>this.error.set(e.error?.message||'Could not update conversation.')});
 }
 sendMessage(chat:any):void{const text=prompt('Message text');if(text===null||!text.trim())return;this.api.platformSendChatMessage(chat._id,text.trim()).subscribe({next:()=>this.done('Message sent.'),error:e=>this.error.set(e.error?.message||'Could not send message.')});}
 deleteConversation(chat:any):void{if(!confirm('Delete this conversation and all messages and attachments?'))return;this.api.platformDeleteConversation(chat._id).subscribe({next:()=>this.done('Conversation deleted.'),error:e=>this.error.set(e.error?.message||'Could not delete conversation.')});}
 editMessage(chat:any,msg:any):void{const text=prompt('Edit message',msg.text||'');if(text===null)return;this.api.platformEditChatMessage(chat._id,msg._id,text).subscribe({next:()=>this.done('Message updated.'),error:e=>this.error.set(e.error?.message||'Could not edit message.')});}

 createComment():void{
  const tasks=this.data()?.tasks||[];
  if(!tasks.length){this.error.set('Create a task before adding a comment.');return;}
  const options=tasks.map((task:any)=>task.title+' — '+task._id).join('\n');
  const taskId=prompt('Task ID to comment on:\n'+options,tasks[0]._id);if(!taskId)return;
  const text=prompt('Comment text');if(!text||!text.trim())return;
  this.api.platformCreateTaskComment(taskId,text.trim()).subscribe({next:()=>this.done('Comment added.'),error:e=>this.error.set(e.error?.message||'Could not add comment.')});
 }
 editComment(item:any):void{const text=prompt('Edit comment',item.text);if(text===null||!text.trim())return;this.api.platformUpdateTaskComment(item._id,text.trim()).subscribe({next:()=>this.done('Comment updated.'),error:e=>this.error.set(e.error?.message||'Could not update comment.')});}
 deleteComment(item:any):void{if(!confirm('Delete this task comment?'))return;this.api.platformDeleteTaskComment(item._id).subscribe({next:()=>this.done('Comment deleted.'),error:e=>this.error.set(e.error?.message||'Could not delete comment.')});}
 deleteMessage(chat:any,msg:any):void{if(!confirm('Delete this chat message?'))return;this.api.platformDeleteChatMessage(chat._id,msg._id).subscribe({next:()=>this.done('Message deleted.'),error:e=>this.error.set(e.error?.message||'Could not delete message.')});}
}
