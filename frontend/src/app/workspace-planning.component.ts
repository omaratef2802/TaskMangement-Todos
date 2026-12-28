import {CommonModule} from '@angular/common';
import {Component,OnInit,inject,signal} from '@angular/core';
import {ActivatedRoute,RouterLink} from '@angular/router';
import {ApiService} from './core/api.service';
import {PlanningTask,PlanningTimeEntry,RecurrenceFrequency,TaskTemplate,WorkspacePlanning,WorkspaceReport} from './features.models';

type ScheduleDraft={plannedStartAt:string;deadline:string;estimateMinutes:string};
type TemplateDraft={name:string;title:string;description:string;category:string;priority:'low'|'medium'|'high';estimateMinutes:string};

@Component({
 standalone:true,
 selector:'app-workspace-planning',
 imports:[CommonModule,RouterLink],
 template:`
<div class="planning-page">
 <a class="planning-back" [routerLink]="['/app/organizations',organizationId]"><i class="bi bi-arrow-left"></i> Back to organization</a>
 <header class="planning-heading">
  <div><span class="eyebrow">PROJECT CONTROL CENTER</span><h1>{{workspace()?.name||'Workspace planning'}}</h1><p>Plan dependencies, keep recurring work moving and understand where the team's time goes.</p></div>
  <button class="btn-secondary" (click)="load()" [disabled]="loading()"><i class="bi bi-arrow-clockwise"></i> Refresh</button>
 </header>
 @if(error()){<div class="alert-error">{{error()}}</div>}
 @if(message()){<div class="alert-success">{{message()}}</div>}
 @if(loading()&&!workspace()){<div class="surface planning-empty">Loading workspace plan…</div>}
 @if(workspace()){
  <section class="planning-stats">
   <article class="surface"><span class="stat-icon"><i class="bi bi-kanban"></i></span><div><small>Workspace tasks</small><b>{{tasks().length}}</b></div></article>
   <article class="surface"><span class="stat-icon"><i class="bi bi-diagram-3"></i></span><div><small>Dependency links</small><b>{{dependencyCount()}}</b></div></article>
   <article class="surface"><span class="stat-icon"><i class="bi bi-arrow-repeat"></i></span><div><small>Recurring tasks</small><b>{{recurringCount()}}</b></div></article>
   <article class="surface"><span class="stat-icon"><i class="bi bi-stopwatch"></i></span><div><small>Tracked this period</small><b>{{formatDuration(report()?.totalSeconds||0)}}</b></div></article>
  </section>

  <section class="surface planning-section">
   <div class="planning-section-head"><div><span class="eyebrow">01 / PROJECT TIMELINE</span><h2>Gantt overview</h2><p>Tasks use their planned start date and deadline. Add dependencies to define the order of work.</p></div><span class="section-count">{{tasks().length}} tasks</span></div>
   @if(!tasks().length){<div class="planning-empty"><i class="bi bi-calendar2-week"></i><b>No workspace tasks yet</b><span>Create tasks in this workspace to build the timeline.</span></div>}
   @else{
    <div class="gantt-header"><span>Task</span><span>Schedule</span></div>
    @for(task of tasks();track task._id){
     <article class="gantt-row">
      <div class="gantt-task"><b>{{task.title}}</b><div><span class="task-state" [class.done]="task.status==='done'" [class.progress]="task.status==='in-progress'">{{statusLabel(task.status)}}</span><span class="task-priority" [class]="'task-priority '+task.priority">{{task.priority}}</span></div></div>
      <div class="gantt-track-wrap"><div class="gantt-track"><span class="gantt-bar" [class.done]="task.status==='done'" [class.progress]="task.status==='in-progress'" [style.left.%]="bar(task).left" [style.width.%]="bar(task).width" [attr.title]="scheduleLabel(task)"></span></div><small>{{scheduleLabel(task)}}</small></div>
     </article>
     <div class="planning-task-tools">
      <button class="text-action" (click)="toggleSchedule(task._id)"><i class="bi bi-calendar2-plus"></i> {{scheduleOpen()===task._id?'Close schedule':'Edit schedule'}}</button>
      <button class="text-action" (click)="openDependencies(task)"><i class="bi bi-diagram-3"></i> {{dependencyEditor()===task._id?'Close dependencies':'Dependencies'}} ({{task.dependencies?.length||0}})</button>
      <label class="repeat-control"><i class="bi bi-arrow-repeat"></i><span>Repeat</span><select [value]="task.recurrence?.enabled?(task.recurrence.frequency||'') : ''" (change)="changeRecurrence(task,$any($event.target).value)"><option value="">Off</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>
     </div>
     @if(scheduleOpen()===task._id){
      <div class="schedule-editor">
       <label>Planned start<input type="datetime-local" [value]="schedule(task).plannedStartAt" (input)="setSchedule(task._id,'plannedStartAt',$any($event.target).value)"></label>
       <label>Deadline<input type="datetime-local" [value]="schedule(task).deadline" (input)="setSchedule(task._id,'deadline',$any($event.target).value)"></label>
       <label>Estimate (minutes)<input type="number" min="1" max="100000" [value]="schedule(task).estimateMinutes" (input)="setSchedule(task._id,'estimateMinutes',$any($event.target).value)" placeholder="e.g. 120"></label>
       <button class="btn-primary small" (click)="saveSchedule(task)">Save schedule</button>
      </div>
     }
     @if(dependencyEditor()===task._id){
      <div class="dependency-editor">
       <div><b>Tasks that must be completed first</b><small>TaskFlow prevents circular links and blocks completion while prerequisites remain open.</small></div>
       @for(candidate of tasks();track candidate._id){
        @if(candidate._id!==task._id){
         <label class="dependency-option"><input type="checkbox" [checked]="isDependency(task._id,candidate._id)" (change)="toggleDependency(task._id,candidate._id,$any($event.target).checked)"><span>{{candidate.title}}</span><small>{{statusLabel(candidate.status)}}</small></label>
        }
       }
       @if(!tasks().length){<small>No other tasks are available.</small>}
       <div class="dependency-footer"><span>{{dependencyDraft()[task._id]?.length||0}} prerequisites selected</span><button class="btn-primary small" (click)="saveDependencies(task)">Save dependencies</button></div>
      </div>
     }
    }
   }
  </section>

  <div class="planning-two-column">
   <section class="surface planning-section">
    <div class="planning-section-head"><div><span class="eyebrow">02 / REUSABLE WORK</span><h2>Task templates</h2><p>Save repeatable task setups and apply them in one click.</p></div><span class="section-count">{{templates().length}} templates</span></div>
    @if(canManageTemplates()){<form class="template-form" (submit)="$event.preventDefault();createTemplate()">
     <label>Template name<input [value]="templateDraft().name" (input)="setTemplate('name',$any($event.target).value)" placeholder="Weekly content review" maxlength="80"></label>
     <label>Task title<input [value]="templateDraft().title" (input)="setTemplate('title',$any($event.target).value)" placeholder="Review weekly content" maxlength="100"></label>
     <label class="wide">Description<textarea rows="2" [value]="templateDraft().description" (input)="setTemplate('description',$any($event.target).value)" placeholder="What should be done?"></textarea></label>
     <label>Category<input [value]="templateDraft().category" (input)="setTemplate('category',$any($event.target).value)" placeholder="Operations"></label>
     <label>Priority<select [value]="templateDraft().priority" (change)="setTemplate('priority',$any($event.target).value)"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
     <label>Estimate (minutes)<input type="number" min="1" max="100000" [value]="templateDraft().estimateMinutes" (input)="setTemplate('estimateMinutes',$any($event.target).value)" placeholder="Optional"></label>
     <button class="btn-primary small template-submit" type="submit" [disabled]="saving()||templateDraft().name.trim().length<2||templateDraft().title.trim().length<4"><i class="bi bi-plus-lg"></i> Save template</button>
    </form>}
    <div class="template-list">
     @if(!templates().length){<div class="planning-empty compact">No templates saved in this workspace.</div>}
     @for(template of templates();track template._id){
      <article class="template-row"><span class="template-icon"><i class="bi bi-file-earmark-plus"></i></span><div><b>{{template.name}}</b><small>{{template.title}} · {{template.priority}} priority</small></div><button class="btn-secondary small" (click)="applyTemplate(template)">Use</button>@if(canManageTemplates()){<button class="icon-danger" title="Delete template" (click)="deleteTemplate(template)"><i class="bi bi-trash3"></i></button>}</article>
     }
    </div>
   </section>

   <section class="surface planning-section">
    <div class="planning-section-head"><div><span class="eyebrow">03 / FOCUS TIME</span><h2>Time tracking</h2><p>Track focused work on one task at a time.</p></div><span class="timer-live" [class.active]="activeTimer()"><i></i>{{activeTimer()?'Timer running':'No active timer'}}</span></div>
    @if(activeTimer()){
     <div class="active-timer"><div><small>ACTIVE TASK</small><b>{{activeTimerTaskTitle}}</b><span>Started {{activeTimer()!.startedAt|date:'short'}}</span></div><button class="btn-primary small danger-button" (click)="stopTimer()">Stop timer</button></div>
    }@else{
     <div class="timer-hint"><i class="bi bi-stopwatch"></i><span>Start a timer from any task below. Only one timer can run per user at a time.</span></div>
    }
    <div class="timer-task-list">
     @for(task of tasks();track task._id){
      <div class="timer-task"><div><b>{{task.title}}</b><small>{{task.estimateMinutes?formatEstimate(task.estimateMinutes):'No estimate'}} · {{task.status}}</small></div><button class="btn-secondary small" [disabled]="!!activeTimer()||task.status==='done'" (click)="startTimer(task)"><i class="bi bi-play-fill"></i> Start</button></div>
     }
    </div>
    <div class="report-summary">
     <div class="report-head"><div><span class="eyebrow">TIME REPORT / LAST 30 DAYS</span><h3>{{formatDuration(report()?.totalSeconds||0)}}</h3><small>{{report()?.entryCount||0}} recorded sessions</small></div><button class="icon-button" (click)="loadReport()" title="Refresh report"><i class="bi bi-arrow-clockwise"></i></button></div>
     @if(report()?.truncated){<small class="report-warning">This report is capped at 5,000 sessions. Narrow the date range for a complete breakdown.</small>}
     <div class="report-breakdown">
      <b>By teammate</b>
      @for(item of report()?.byMember||[];track item.user._id){<div class="report-line"><span>{{memberName(item.user)}}</span><b>{{formatDuration(item.totalSeconds)}}</b></div>}
      @if(!report()?.byMember?.length){<small>No tracked time yet.</small>}
      <b>By task</b>
      @for(item of report()?.byTask||[];track item.task._id){<div class="report-line"><span>{{item.task.title}}</span><b>{{formatDuration(item.totalSeconds)}}</b></div>}
     </div>
    </div>
   </section>
  </div>
 }
</div>
`,
 styles:[`
.planning-page{max-width:1240px;margin:0 auto;color:var(--text,#27243a)}.planning-back{display:inline-flex;gap:8px;align-items:center;text-decoration:none;color:var(--muted,#777487);font-size:12px;margin:2px 0 16px}.planning-heading{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:20px}.planning-heading h1{font-size:27px;font-weight:800;letter-spacing:-.7px;margin:5px 0}.planning-heading p{margin:0;color:var(--muted);font-size:13px}.planning-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:16px}.planning-stats article{display:flex;align-items:center;gap:12px;padding:15px}.stat-icon{width:39px;height:39px;display:grid;place-items:center;background:rgba(125,94,220,.11);color:#8065df;border-radius:12px;font-size:17px}.planning-stats small{display:block;color:var(--muted);font-size:10px}.planning-stats b{display:block;font-size:20px;margin-top:2px}.surface{background:var(--surface,#fff);border:1px solid var(--border,#e8e7ef);border-radius:15px;padding:18px;box-shadow:0 4px 18px rgba(30,25,70,.035)}.planning-section{margin-bottom:15px;min-width:0}.planning-section-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px}.planning-section-head h2{font-size:18px;font-weight:760;margin:4px 0}.planning-section-head p{font-size:11px;color:var(--muted);margin:0;max-width:560px}.section-count{white-space:nowrap;border:1px solid var(--border);border-radius:20px;padding:5px 9px;color:var(--muted);font-size:10px}.eyebrow{font-size:9px;font-weight:800;letter-spacing:1px;color:#8a75d9}.gantt-header,.gantt-row{display:grid;grid-template-columns:minmax(190px,34%) 1fr;gap:18px;align-items:center}.gantt-header{padding:7px 0;border-bottom:1px solid var(--border);font-size:9px;text-transform:uppercase;letter-spacing:.7px;color:var(--muted)}.gantt-row{padding:13px 0 7px}.gantt-task{min-width:0}.gantt-task>b{display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gantt-task>div{display:flex;gap:5px;margin-top:6px}.task-state,.task-priority{font-size:8px;padding:3px 6px;border-radius:10px;background:var(--surface-2,#f3f2f8);color:var(--muted)}.task-state.done{background:#e9f8ef;color:#25844e}.task-state.progress{background:#edf2ff;color:#496ac8}.task-priority.high{color:#bf4e61}.task-priority.low{color:#27865c}.gantt-track-wrap small{display:block;color:var(--muted);font-size:9px;margin-top:5px}.gantt-track{height:13px;background:var(--surface-2,#f2f1f6);border-radius:10px;position:relative;overflow:hidden}.gantt-bar{position:absolute;top:0;height:100%;min-width:5px;border-radius:10px;background:#a18ae9}.gantt-bar.progress{background:#6395e9}.gantt-bar.done{background:#54ad7c}.planning-task-tools{display:flex;align-items:center;gap:13px;flex-wrap:wrap;padding:0 0 11px 0;border-bottom:1px solid var(--border)}.text-action{border:0;background:none;color:var(--muted);font-size:10px;padding:3px 0;cursor:pointer}.text-action:hover{color:#8065df}.repeat-control{margin-left:auto;display:flex;gap:6px;align-items:center;color:var(--muted);font-size:10px}.repeat-control select{padding:4px 6px;border:1px solid var(--border);border-radius:7px;background:var(--surface);color:var(--text);font-size:10px}.schedule-editor,.dependency-editor{padding:12px;background:var(--surface-2,#f7f6fb);border-radius:10px;margin:8px 0 13px}.schedule-editor{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) auto;gap:9px;align-items:end}.schedule-editor label,.template-form label{font-size:10px;color:var(--muted);display:flex;flex-direction:column;gap:5px;min-width:0}.schedule-editor input,.template-form input,.template-form textarea,.template-form select{width:100%;min-width:0;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);padding:8px;font:inherit;font-size:11px}.dependency-editor>div:first-child b{display:block;font-size:11px}.dependency-editor>div:first-child small{display:block;color:var(--muted);font-size:9px;margin:4px 0 10px}.dependency-option{display:flex;gap:8px;align-items:center;padding:7px 0;border-top:1px solid var(--border);font-size:10px}.dependency-option small{margin-left:auto;color:var(--muted)}.dependency-footer{display:flex;align-items:center;justify-content:space-between;margin-top:9px;font-size:9px;color:var(--muted)}.planning-two-column{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:15px;align-items:start}.template-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;padding:12px;background:var(--surface-2,#f7f6fb);border-radius:10px}.template-form .wide{grid-column:1/-1}.template-submit{grid-column:1/-1;justify-self:start}.template-list{margin-top:11px}.template-row{display:flex;align-items:center;gap:9px;padding:10px 0;border-bottom:1px solid var(--border)}.template-icon{width:32px;height:32px;display:grid;place-items:center;border-radius:9px;background:rgba(125,94,220,.11);color:#8065df}.template-row>div{min-width:0;flex:1}.template-row b,.timer-task b{display:block;font-size:10px}.template-row small,.timer-task small{display:block;color:var(--muted);font-size:9px;margin-top:3px}.icon-danger{border:0;background:none;color:#bd6371;cursor:pointer}.timer-live{display:flex;align-items:center;gap:6px;white-space:nowrap;font-size:9px;color:var(--muted)}.timer-live i{width:7px;height:7px;border-radius:50%;background:#a5a1b1}.timer-live.active i{background:#29a66a;box-shadow:0 0 0 4px rgba(41,166,106,.12)}.active-timer{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px;background:rgba(44,166,108,.08);border:1px solid rgba(44,166,108,.18);border-radius:10px}.active-timer small,.active-timer b,.active-timer span{display:block}.active-timer small{font-size:8px;color:#369668;letter-spacing:.8px}.active-timer b{font-size:11px;margin:3px 0}.active-timer span{font-size:9px;color:var(--muted)}.timer-hint{display:flex;gap:9px;align-items:center;padding:11px;background:var(--surface-2);border-radius:9px;color:var(--muted);font-size:10px}.timer-hint i{font-size:18px;color:#8065df}.timer-task-list{margin:8px 0}.timer-task{display:flex;justify-content:space-between;align-items:center;gap:9px;padding:8px 0;border-bottom:1px solid var(--border)}.report-summary{margin-top:15px;padding-top:14px;border-top:1px solid var(--border)}.report-head{display:flex;justify-content:space-between;align-items:center}.report-head h3{font-size:20px;margin:4px 0}.report-head small{font-size:9px;color:var(--muted)}.report-breakdown{margin-top:10px}.report-breakdown>b{display:block;font-size:10px;margin:12px 0 5px}.report-line{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--border);font-size:9px}.report-line span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted)}.report-warning{display:block;color:#a36a21;font-size:9px;margin-top:7px}.planning-empty{padding:25px;text-align:center;color:var(--muted);display:flex;flex-direction:column;align-items:center;gap:6px;font-size:11px}.planning-empty i{font-size:23px;color:#8b76db}.planning-empty b{color:var(--text);font-size:12px}.planning-empty.compact{padding:15px}.danger-button{background:#c75d69!important}.alert-error,.alert-success{padding:10px 13px;border-radius:9px;margin:10px 0;font-size:11px;background:rgba(198,76,91,.1);color:#bd5361}.alert-success{background:rgba(45,158,100,.1);color:#248653}.btn-primary.small,.btn-secondary.small{font-size:10px;padding:7px 10px}.icon-button{width:30px;height:30px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--muted)}@media(max-width:900px){.planning-two-column{grid-template-columns:1fr}.planning-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:600px){.planning-heading{align-items:flex-start}.planning-heading h1{font-size:22px}.planning-heading p{font-size:11px}.surface{padding:13px}.gantt-header,.gantt-row{grid-template-columns:minmax(115px,42%) 1fr;gap:9px}.gantt-task>b{font-size:10px}.schedule-editor{grid-template-columns:1fr 1fr}.schedule-editor button{grid-column:1/-1;justify-self:start}.planning-task-tools{gap:9px}.text-action{font-size:9px}.repeat-control{margin-left:0}.template-form{grid-template-columns:1fr 1fr}.template-row{gap:6px}.template-row small{font-size:8px}.template-row .btn-secondary{padding:6px 7px}.planning-stats article{padding:10px;gap:8px}.stat-icon{width:32px;height:32px;font-size:14px}.planning-stats b{font-size:17px}}`]
})
export class WorkspacePlanningComponent implements OnInit {
 private readonly api=inject(ApiService);
 private readonly route=inject(ActivatedRoute);
 readonly organizationId=this.route.snapshot.paramMap.get('organizationId')||'';
 readonly workspaceId=this.route.snapshot.paramMap.get('workspaceId')||'';
 readonly workspace=signal<WorkspacePlanning['workspace']|null>(null);
 readonly tasks=signal<PlanningTask[]>([]);
 readonly templates=signal<TaskTemplate[]>([]);
 readonly canManageTemplates=signal(false);
 readonly activeTimer=signal<PlanningTimeEntry|null>(null);
 readonly report=signal<WorkspaceReport|null>(null);
 readonly loading=signal(false);
 readonly saving=signal(false);
 readonly error=signal('');
 readonly message=signal('');
 readonly scheduleOpen=signal('');
 readonly dependencyEditor=signal('');
 readonly dependencyDraft=signal<Record<string,string[]>>({});
 readonly scheduleDraft=signal<Record<string,ScheduleDraft>>({});
 readonly templateDraft=signal<TemplateDraft>({name:'',title:'',description:'',category:'general',priority:'medium',estimateMinutes:''});

 ngOnInit():void {
  if(!this.organizationId||!this.workspaceId){this.error.set('Workspace information is missing.');return;}
  this.api.generateDueRecurringTasks(this.workspaceId).subscribe({next:()=>this.load(),error:()=>this.load()});
 }

 load():void {
  if(!this.workspaceId)return;
  this.loading.set(true);this.error.set('');
  this.api.workspacePlanning(this.workspaceId).subscribe({
   next:r=>{
    this.workspace.set(r.data.workspace);this.canManageTemplates.set(!!r.data.canManageTemplates);this.tasks.set(r.data.tasks||[]);this.templates.set(r.data.templates||[]);this.activeTimer.set(r.data.activeTimer||null);
    const drafts:Record<string,ScheduleDraft>={};
    for(const task of r.data.tasks||[])drafts[task._id]={plannedStartAt:this.toLocalInput(task.plannedStartAt),deadline:this.toLocalInput(task.deadline),estimateMinutes:task.estimateMinutes?String(task.estimateMinutes):''};
    this.scheduleDraft.set(drafts);this.loading.set(false);this.loadReport();
   },
   error:e=>{this.error.set(e.error?.message||'Could not load workspace planning.');this.loading.set(false);}
  });
 }
 loadReport():void{this.api.workspaceReport(this.workspaceId).subscribe({next:r=>this.report.set(r.data),error:e=>this.error.set(e.error?.message||'Could not load time report.')});}
 dependencyCount():number{return this.tasks().reduce((sum,task)=>sum+(task.dependencies?.length||0),0);}
 recurringCount():number{return this.tasks().filter(task=>task.recurrence?.enabled).length;}
 private range():{start:number;end:number}{
  const values=this.tasks().flatMap(task=>[task.plannedStartAt?new Date(task.plannedStartAt).getTime():new Date(task.createdAt).getTime(),task.deadline?new Date(task.deadline).getTime():0]).filter(value=>Number.isFinite(value)&&value>0);
  if(!values.length){const now=Date.now();return{start:now,end:now+86400000};}
  const start=Math.min(...values);const max=Math.max(...values);return{start,end:Math.max(max,start+86400000)};
 }
 bar(task:PlanningTask):{left:number;width:number}{
  const range=this.range();const start=task.plannedStartAt?new Date(task.plannedStartAt).getTime():new Date(task.createdAt).getTime();const end=task.deadline?new Date(task.deadline).getTime():start+86400000;const span=range.end-range.start;
  const left=Math.max(0,Math.min(100,((start-range.start)/span)*100));const width=Math.max(1.5,Math.min(100-left,((Math.max(end,start+3600000)-start)/span)*100));return{left,width};
 }
 scheduleLabel(task:PlanningTask):string{
  const start=task.plannedStartAt?new Date(task.plannedStartAt).toLocaleDateString():'Start not planned';const end=task.deadline?new Date(task.deadline).toLocaleDateString():'No deadline';return start+' → '+end;
 }
 statusLabel(status:string):string{return status==='done'?'Completed':status==='in-progress'?'In progress':'Not started';}
 schedule(task:PlanningTask):ScheduleDraft{return this.scheduleDraft()[task._id]||{plannedStartAt:'',deadline:'',estimateMinutes:''};}
 setSchedule(id:string,field:keyof ScheduleDraft,value:string):void{this.scheduleDraft.update(all=>({...all,[id]:{...(all[id]||{plannedStartAt:'',deadline:'',estimateMinutes:''}),[field]:value}}));}
 toggleSchedule(id:string):void{this.scheduleOpen.set(this.scheduleOpen()===id?'':id);}
 private toLocalInput(value?:string|null):string{
  if(!value)return '';const d=new Date(value);if(Number.isNaN(d.getTime()))return '';const pad=(n:number)=>String(n).padStart(2,'0');return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
 }
 saveSchedule(task:PlanningTask):void{
  const draft=this.schedule(task);this.saving.set(true);this.error.set('');this.message.set('');
  this.api.updateTaskSchedule(task._id,{plannedStartAt:draft.plannedStartAt||null,deadline:draft.deadline||null,estimateMinutes:draft.estimateMinutes?Number(draft.estimateMinutes):null}).subscribe({
   next:()=>{this.saving.set(false);this.scheduleOpen.set('');this.message.set('Task schedule updated.');this.load();},
   error:e=>{this.saving.set(false);this.error.set(e.error?.message||'Could not update task schedule.');}
  });
 }
 openDependencies(task:PlanningTask):void{
  if(this.dependencyEditor()===task._id){this.dependencyEditor.set('');return;}
  this.dependencyEditor.set(task._id);this.dependencyDraft.update(all=>({...all,[task._id]:(task.dependencies||[]).map(String)}));
 }
 isDependency(taskId:string,candidateId:string):boolean{return(this.dependencyDraft()[taskId]||[]).includes(candidateId);}
 toggleDependency(taskId:string,candidateId:string,checked:boolean):void{
  this.dependencyDraft.update(all=>{const current=all[taskId]||[];const next=checked?[...new Set([...current,candidateId])]:current.filter(id=>id!==candidateId);return{...all,[taskId]:next};});
 }
 saveDependencies(task:PlanningTask):void{
  this.saving.set(true);this.api.updateTaskDependencies(task._id,this.dependencyDraft()[task._id]||[]).subscribe({
   next:()=>{this.saving.set(false);this.dependencyEditor.set('');this.message.set('Dependencies saved.');this.load();},
   error:e=>{this.saving.set(false);this.error.set(e.error?.message||'Could not save dependencies.');}
  });
 }
 changeRecurrence(task:PlanningTask,value:string):void{
  const payload=value?{enabled:true,frequency:value as RecurrenceFrequency,interval:1}:{enabled:false};
  this.api.configureTaskRecurrence(task._id,payload).subscribe({
   next:()=>{this.message.set(value?'Recurring schedule enabled.':'Recurring schedule disabled.');this.load();},
   error:e=>this.error.set(e.error?.message||'Could not update recurring schedule.')
  });
 }
 createTemplate():void{
  const draft=this.templateDraft();this.saving.set(true);this.error.set('');this.message.set('');
  this.api.createTaskTemplate(this.workspaceId,{...draft,estimateMinutes:draft.estimateMinutes?Number(draft.estimateMinutes):null}).subscribe({
   next:r=>{this.templates.update(items=>[r.data,...items]);this.templateDraft.set({name:'',title:'',description:'',category:'general',priority:'medium',estimateMinutes:''});this.saving.set(false);this.message.set('Task template saved.');},
   error:e=>{this.saving.set(false);this.error.set(e.error?.message||'Could not save task template.');}
  });
 }
 setTemplate(field:keyof TemplateDraft,value:string):void{
  if(field==='priority'&& !['low','medium','high'].includes(value))return;
  this.templateDraft.update(draft=>({...draft,[field]:value} as TemplateDraft));
 }
 applyTemplate(template:TaskTemplate):void{
  this.api.applyTaskTemplate(template._id,{}).subscribe({next:()=>{this.message.set('Task created from template.');this.load();},error:e=>this.error.set(e.error?.message||'Could not create task from template.')});
 }
 deleteTemplate(template:TaskTemplate):void{
  if(!confirm('Delete template "'+template.name+'"?'))return;
  this.api.deleteTaskTemplate(template._id).subscribe({next:()=>{this.templates.update(items=>items.filter(item=>item._id!==template._id));this.message.set('Template deleted.');},error:e=>this.error.set(e.error?.message||'Could not delete template.')});
 }
 get activeTimerTaskTitle():string{
  const task=this.activeTimer()?.taskId;return typeof task==='object'&&task?task.title:'A task in this workspace';
 }
 startTimer(task:PlanningTask):void{
  this.api.startTimer(task._id).subscribe({next:()=>{this.message.set('Timer started for '+task.title+'.');this.load();},error:e=>this.error.set(e.error?.message||'Could not start timer.')});
 }
 stopTimer():void{
  this.api.stopTimer().subscribe({next:()=>{this.message.set('Timer stopped.');this.load();},error:e=>this.error.set(e.error?.message||'Could not stop timer.')});
 }
 formatDuration(seconds:number):string{
  const total=Math.max(0,Math.floor(seconds||0));const hours=Math.floor(total/3600);const minutes=Math.floor((total%3600)/60);return hours+'h '+String(minutes).padStart(2,'0')+'m';
 }
 formatEstimate(minutes:number):string{return minutes>=60?Math.floor(minutes/60)+'h '+minutes%60+'m':minutes+'m';}
 memberName(user:{fname:string;lname:string;username:string}):string{return[user.fname,user.lname].filter(Boolean).join(' ')||user.username||'Team member';}
}
