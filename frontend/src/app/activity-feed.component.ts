import {CommonModule,DatePipe} from '@angular/common';
import {Component,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {ApiService} from './core/api.service';
import {Organization} from './core/models';
import {FeedItem,TaskFlowFeaturesService} from './taskflow-features.service';

@Component({
 standalone:true,selector:'app-activity-feed',imports:[CommonModule,FormsModule,DatePipe,RouterLink],
 template:`
 <main class="activity-page">
  <header class="page-head"><div><span class="eyebrow">TEAM ACTIVITY</span><h1>Activity log</h1><p>A running history of task changes and collaboration in your workspace.</p></div><a routerLink="/app/tasks">Back to tasks</a></header>
  <section class="activity-filter"><label>Activity scope<select [(ngModel)]="organizationId" (ngModelChange)="load()"><option value="">My tasks and assigned tasks</option>@for(org of organizations();track org._id){<option [value]="org._id">{{org.name}}</option>}</select></label><button class="refresh" (click)="load()"><i class="bi bi-arrow-clockwise"></i> Refresh</button></section>
  @if(error()){<div class="notice error">{{error()}}</div>}
  <section class="activity-card">
   @for(item of items();track item._id){<article class="activity-row"><div class="activity-icon"><i class="bi" [class.bi-chat-left-text]="item.action.includes('comment')" [class.bi-check2-circle]="item.action.includes('status')||item.action.includes('review')" [class.bi-paperclip]="item.action.includes('attachment')" [class.bi-pencil]="!item.action.includes('comment')&&!item.action.includes('status')&&!item.action.includes('review')&&!item.action.includes('attachment')"></i></div><div class="activity-copy"><b>{{actorName(item)}} <span>{{actionLabel(item.action)}}</span></b><a [routerLink]="taskLink(item)">{{taskTitle(item)}}</a><small>{{item.createdAt|date:'medium'}}</small></div></article>}
   @if(!items().length){<div class="empty">{{loading()?'Loading activity…':'No activity found for this scope yet.'}}</div>}
  </section>
  <footer class="pagination"><span>{{total()}} events</span><div><button (click)="change(-1)" [disabled]="page()<=1">Previous</button><span>{{page()}} / {{pages()}}</span><button (click)="change(1)" [disabled]="page()>=pages()">Next</button></div></footer>
 </main>`,
 styles:[`
 :host{display:block;color:var(--ink)}.activity-page{max-width:1040px;margin:0 auto}.page-head{display:flex;align-items:center;justify-content:space-between;margin:8px 0 22px}.eyebrow{font-size:10px;letter-spacing:1.3px;font-weight:800;color:var(--a1)}h1{font-size:28px;font-weight:800;margin:5px 0}.page-head p{font-size:12px;color:var(--muted);margin:0}.page-head>a{color:var(--a1);font-size:12px;text-decoration:none}.activity-filter{display:flex;align-items:end;gap:12px;margin-bottom:14px}.activity-filter label{display:grid;gap:6px;color:var(--muted);font-size:11px;font-weight:700;flex:1}.activity-filter select{max-width:380px;width:100%;padding:10px;border:1px solid var(--line);border-radius:9px;background:var(--field,var(--surface));color:var(--ink)}.refresh{border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink);padding:10px 13px;font-size:11px}.activity-card{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:4px 18px}.activity-row{display:flex;align-items:flex-start;gap:12px;padding:15px 0;border-bottom:1px solid var(--line)}.activity-row:last-child{border-bottom:0}.activity-icon{width:34px;height:34px;display:grid;place-items:center;border-radius:11px;background:var(--surface-alt);color:var(--a1);flex:none}.activity-copy{display:grid;gap:4px;min-width:0}.activity-copy b{font-size:12px}.activity-copy b span{font-weight:500;color:var(--muted)}.activity-copy a{font-size:12px;color:var(--ink);text-decoration:none}.activity-copy a:hover{color:var(--a1)}.activity-copy small{font-size:10px;color:var(--muted)}.empty{text-align:center;padding:45px 10px;color:var(--muted);font-size:12px}.pagination{display:flex;justify-content:space-between;align-items:center;color:var(--muted);font-size:10px;padding:13px 2px}.pagination>div{display:flex;align-items:center;gap:10px}.pagination button{border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:8px;padding:7px 10px;font-size:10px}.pagination button:disabled{opacity:.4}.notice{padding:10px;background:var(--surface-alt);border-radius:8px;font-size:11px}.notice.error{color:#d95a70}@media(max-width:600px){.page-head{align-items:flex-start;flex-direction:column;gap:10px}.activity-filter{align-items:stretch;flex-direction:column}.activity-filter select{max-width:none}.refresh{align-self:flex-start}}`
 ]
})
export class ActivityFeedComponent{
 private readonly features=inject(TaskFlowFeaturesService);
 private readonly api=inject(ApiService);
 readonly organizations=signal<Organization[]>([]);
 readonly items=signal<FeedItem[]>([]);
 readonly loading=signal(false);
 readonly error=signal('');
 readonly page=signal(1);readonly total=signal(0);readonly pages=signal(1);
 organizationId='';
 constructor(){this.api.organizations().subscribe({next:r=>this.organizations.set(r.data||[]),error:()=>this.organizations.set([])});this.load();}
 load():void{
  this.loading.set(true);this.error.set('');
  this.features.activity({organizationId:this.organizationId,page:this.page(),limit:30}).subscribe({
   next:r=>{this.items.set(r.data.items||[]);this.total.set(r.data.pagination?.total||0);this.pages.set(Math.max(1,r.data.pagination?.totalPages||1));this.loading.set(false);},
   error:e=>{this.error.set(e.error?.message||'Could not load the activity log.');this.loading.set(false);}
  });
 }
 change(delta:number):void{this.page.update(v=>Math.max(1,Math.min(this.pages(),v+delta)));this.load();}
 actorName(item:FeedItem):string{const actor=item.actorId as {fname?:string;lname?:string;username?:string};return actor?.fname?actor.fname+' '+(actor.lname||''):actor?.username||'A teammate';}
 taskTitle(item:FeedItem):string{const todo=item.todoId as {title?:string};return todo?.title||'Task';}
 taskLink(item:FeedItem):string[]{const todo=item.todoId as {_id?:string};return ['/app/tasks',todo?._id||''];}
 actionLabel(action:string):string{
  const labels:Record<string,string>={created:'created a task',updated:'updated task details',admin_updated:'updated task details',assignee_status_updated:'updated their progress',comment_added:'added a comment',comment_updated:'edited a comment',comment_deleted:'deleted a comment',attachment_added:'added an attachment',attachment_deleted:'removed an attachment',submitted_for_review:'submitted work for review',review_approved:'approved the task',review_changes_requested:'requested changes'};
  return labels[action]||action.replaceAll('_',' ');
 }
}
