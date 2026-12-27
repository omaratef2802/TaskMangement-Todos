import {CommonModule} from '@angular/common';
import {Component,OnDestroy,OnInit,inject,signal} from '@angular/core';
import {ActivatedRoute,RouterLink} from '@angular/router';
import {Subscription,switchMap,timer} from 'rxjs';
import {ApiService} from './core/api.service';
import {SocketService} from './core/socket.service';
import {WorkspaceWorkload,WorkspaceWorkloadMember} from './features.models';

@Component({
 standalone:true,
 selector:'app-workspace-workload',
 imports:[CommonModule,RouterLink],
 template:`
<div class="workload-page">
 <a class="back-link" [routerLink]="['/app/organizations',organizationId]">
  <i class="bi bi-arrow-left"></i> Back to organization
 </a>
 <header class="page-heading">
  <div><span class="eyebrow">TEAM INSIGHTS</span><h1>{{workload()?.workspace?.name || 'Team workload'}}</h1><p class="muted">See how work is distributed across this workspace.</p></div>
  <button class="btn-secondary" (click)="load()" [disabled]="loading()"><i class="bi bi-arrow-clockwise"></i> Refresh</button>
 </header>
 @if(error()){<div class="alert-error">{{error()}}</div>}
 @if(loading() && !workload()){<div class="surface empty-state">Loading team workload…</div>}
 @if(workload();as data){
  <section class="summary-grid">
   <article class="surface summary-card"><span class="summary-icon purple"><i class="bi bi-list-task"></i></span><div><small>Tasks in workspace</small><strong>{{data.totals.tasks}}</strong></div></article>
   <article class="surface summary-card"><span class="summary-icon blue"><i class="bi bi-people"></i></span><div><small>Assigned work</small><strong>{{data.totals.assignments}}</strong></div></article>
   <article class="surface summary-card"><span class="summary-icon green"><i class="bi bi-check2-circle"></i></span><div><small>Completed assignments</small><strong>{{data.totals.completedAssignments}}</strong></div></article>
   <article class="surface summary-card"><span class="summary-icon orange"><i class="bi bi-exclamation-circle"></i></span><div><small>Overdue assignments</small><strong>{{data.totals.overdueAssignments}}</strong></div></article>
  </section>
  <section class="surface members-panel">
   <div class="section-title"><div><h2>Member workload</h2><p class="muted">Status counts are based on each member’s own assignment progress.</p></div><span class="live-indicator"><i></i> Live presence</span></div>
   @if(!data.members.length){<div class="empty-inline">There are no active organization members to display.</div>}
   @for(member of data.members;track member.user._id){
    <article class="member-workload">
     <div class="member-identity">
      <div class="avatar-wrap">
       @if(member.user.image){<img [src]="member.user.image" [alt]="name(member)" loading="lazy">} @else {<span>{{initials(member)}}</span>}
       <i class="presence-dot" [class.online]="isOnline(member)" [attr.title]="isOnline(member)?'Online':'Offline'"></i>
      </div>
      <div class="member-name"><b>{{name(member)}}</b><small>{{member.user.username?'@'+member.user.username:'Team member'}}</small></div>
     </div>
     <div class="member-metrics">
      <div><strong>{{member.assignedCount}}</strong><small>Assigned</small></div>
      <div><strong>{{member.inProgress}}</strong><small>In progress</small></div>
      <div><strong>{{member.completed}}</strong><small>Completed</small></div>
      <div><strong [class.overdue-number]="member.overdue>0">{{member.overdue}}</strong><small>Overdue</small></div>
     </div>
     <div class="completion-track"><span [style.width.%]="member.completionRate"></span></div>
     <div class="completion-label"><small>Completion rate</small><b>{{member.completionRate}}%</b></div>
    </article>
   }
  </section>
 }
</div>
`,
 styles:[`
.workload-page{max-width:1180px;margin:0 auto}.back-link{display:inline-flex;gap:8px;align-items:center;color:var(--muted);font-size:13px;text-decoration:none;margin-bottom:16px}.page-heading{display:flex;justify-content:space-between;align-items:center;gap:14px;margin-bottom:20px}.page-heading h1{font-size:25px;font-weight:780;margin:4px 0}.page-heading p{font-size:13px;margin:0}.surface{background:var(--surface,#fff);border:1px solid var(--border,#e8e8ef);border-radius:15px;padding:18px;box-shadow:0 4px 18px rgba(30,25,70,.035)}.summary-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin-bottom:17px}.summary-card{display:flex;align-items:center;gap:12px}.summary-icon{width:42px;height:42px;display:grid;place-items:center;border-radius:12px;font-size:18px}.summary-icon.purple{background:rgba(112,82,220,.12);color:#7455d9}.summary-icon.blue{background:rgba(55,125,220,.12);color:#367edc}.summary-icon.green{background:rgba(31,160,111,.12);color:#1fa06f}.summary-icon.orange{background:rgba(225,139,55,.13);color:#d98531}.summary-card div{display:grid;gap:4px}.summary-card small{font-size:11px;color:var(--muted)}.summary-card strong{font-size:23px;line-height:1.1}.section-title{display:flex;justify-content:space-between;align-items:center;gap:14px;margin-bottom:12px}.section-title h2{font-size:17px;font-weight:750;margin:0 0 5px}.section-title p{font-size:12px;margin:0}.live-indicator{display:flex;align-items:center;gap:7px;font-size:11px;color:var(--muted);white-space:nowrap}.live-indicator i,.presence-dot{width:8px;height:8px;border-radius:50%;background:#9ca3af}.live-indicator i{background:#19a66b;box-shadow:0 0 0 4px rgba(25,166,107,.12)}.member-workload{display:grid;grid-template-columns:minmax(160px,1.2fr) minmax(260px,2fr) minmax(120px,1fr);align-items:center;gap:16px;padding:17px 0;border-top:1px solid var(--border)}.member-identity{display:flex;align-items:center;gap:11px;min-width:0}.avatar-wrap{position:relative;width:39px;height:39px;flex-shrink:0}.avatar-wrap img,.avatar-wrap>span{width:39px;height:39px;border-radius:50%;object-fit:cover}.avatar-wrap>span{display:grid;place-items:center;background:#eee9ff;color:#7155d6;font-size:12px;font-weight:750}.presence-dot{position:absolute;right:-1px;bottom:0;border:2px solid var(--surface);width:12px;height:12px}.presence-dot.online{background:#19a66b}.member-name{display:grid;gap:4px;min-width:0}.member-name b{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.member-name small{font-size:11px;color:var(--muted)}.member-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.member-metrics div{display:grid;gap:3px}.member-metrics strong{font-size:15px}.member-metrics small{font-size:10px;color:var(--muted)}.overdue-number{color:#d75d55}.completion-track{height:7px;border-radius:10px;background:var(--border);overflow:hidden}.completion-track span{display:block;height:100%;border-radius:10px;background:linear-gradient(90deg,#8c6ce9,#5b9cde)}.completion-label{display:flex;justify-content:space-between;gap:8px;margin-top:-9px}.completion-label small{color:var(--muted);font-size:10px}.completion-label b{font-size:11px}.empty-state{text-align:center;padding:32px;color:var(--muted)}.empty-inline{padding:24px;text-align:center;color:var(--muted);font-size:13px}@media(max-width:900px){.summary-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.member-workload{grid-template-columns:1fr minmax(240px,1.4fr)}.completion-track,.completion-label{grid-column:2}}@media(max-width:600px){.page-heading{align-items:flex-start;flex-direction:column}.summary-grid{gap:8px}.summary-card{padding:13px;gap:8px}.summary-icon{width:35px;height:35px}.summary-card strong{font-size:19px}.member-workload{grid-template-columns:1fr;gap:12px}.member-metrics{grid-template-columns:repeat(4,1fr)}.completion-track,.completion-label{grid-column:1}.section-title{align-items:flex-start;flex-direction:column}}
`]
})
export class WorkspaceWorkloadComponent implements OnInit,OnDestroy {
 private readonly api=inject(ApiService);
 private readonly route=inject(ActivatedRoute);
 private readonly socket=inject(SocketService);
 readonly workload=signal<WorkspaceWorkload|null>(null);
 readonly onlineUserIds=signal<string[]>([]);
 readonly loading=signal(true);
 readonly error=signal('');
 organizationId='';
 workspaceId='';
 private presenceSubscription?:Subscription;
 private pollingSubscription?:Subscription;
 private workloadPollingSubscription?:Subscription;
 ngOnInit():void {
  this.organizationId=this.route.snapshot.paramMap.get('organizationId')||'';
  this.workspaceId=this.route.snapshot.paramMap.get('workspaceId')||'';
  if(!this.organizationId||!this.workspaceId){this.error.set('Workspace information is missing.');this.loading.set(false);return;}
  this.presenceSubscription=this.socket.organizationPresence$.subscribe(event=>{
   if(event.organizationId===this.organizationId)this.onlineUserIds.set(event.onlineUserIds);
  });
  this.socket.joinOrganization(this.organizationId);
  this.pollingSubscription=timer(0,15000).pipe(switchMap(()=>this.api.organizationPresence(this.organizationId))).subscribe({
   next:r=>this.onlineUserIds.set(r.data.onlineUserIds),
   error:()=>undefined
  });
  this.load();
  this.workloadPollingSubscription=timer(30000,30000).subscribe(()=>this.load());
 }
 ngOnDestroy():void {
  this.socket.leaveOrganization(this.organizationId);
  this.presenceSubscription?.unsubscribe();
  this.pollingSubscription?.unsubscribe();
  this.workloadPollingSubscription?.unsubscribe();
 }
 load():void {
  if(!this.workspaceId)return;
  this.loading.set(true);this.error.set('');
  this.api.workspaceWorkload(this.workspaceId).subscribe({
   next:r=>{this.workload.set(r.data);this.loading.set(false);},
   error:e=>{this.error.set(e.error?.message||'Could not load team workload.');this.loading.set(false);}
  });
 }
 name(member:WorkspaceWorkloadMember):string{return [member.user.fname,member.user.lname].filter(Boolean).join(' ')||member.user.username||'Team member';}
 initials(member:WorkspaceWorkloadMember):string{return ((member.user.fname?.[0]||'')+(member.user.lname?.[0]||'')).toUpperCase()||'U';}
 isOnline(member:WorkspaceWorkloadMember):boolean{return this.onlineUserIds().includes(member.user._id);}
}
