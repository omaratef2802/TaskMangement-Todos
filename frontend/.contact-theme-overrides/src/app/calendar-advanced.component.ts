import {CommonModule,DatePipe} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {Component,computed,inject,signal} from '@angular/core';
import {forkJoin} from 'rxjs';
import {ApiService} from './core/api.service';
import {Router} from '@angular/router';
import {Organization} from './core/models';
import {TaskFlowFeaturesService,TaskSearchItem} from './taskflow-features.service';

type CalendarView='month'|'week'|'day';
type CalendarTask=Pick<TaskSearchItem,'_id'|'title'|'status'|'priority'|'category'|'deadline'>;
@Component({
 standalone:true,selector:'app-calendar-advanced',imports:[CommonModule,DatePipe,FormsModule],
 template:`
 <section class="calendar-page">
  <header class="calendar-heading">
   <div><span class="eyebrow">SCHEDULE</span><h1>Calendar</h1><p>Plan your tasks and move deadlines by dragging them to a new date.</p><label class="scope-picker">Calendar scope <select [ngModel]="organizationId()" (ngModelChange)="chooseScope($event)"><option value="">My tasks</option>@for(org of organizations();track org._id){<option [value]="org._id">{{org.name}}</option>}</select></label></div>
   <div class="view-switch"><button [class.active]="view()==='month'" (click)="setView('month')">Month</button><button [class.active]="view()==='week'" (click)="setView('week')">Week</button><button [class.active]="view()==='day'" (click)="setView('day')">Day</button></div>
  </header>
  @if(error()){<div class="notice error">{{error()}}</div>}
  <section class="calendar-card">
   <div class="calendar-toolbar">
    <div class="month-title"><button class="icon-btn" (click)="move(-1)" aria-label="Previous period"><i class="bi bi-chevron-left"></i></button><h2>{{periodTitle()}}</h2><button class="icon-btn" (click)="move(1)" aria-label="Next period"><i class="bi bi-chevron-right"></i></button></div>
    <div><button class="soft-btn" (click)="today()">Today</button><button class="icon-btn" (click)="load()" aria-label="Refresh"><i class="bi bi-arrow-clockwise"></i></button></div>
   </div>
   @if(view()==='month'||view()==='week'){
    <div class="calendar-grid" [class.month-view]="view()==='month'">
     @for(day of weekDays;track day){<div class="weekday">{{day}}</div>}
     @for(date of visibleDates();track date.toISOString()){
      <div class="day-cell" [class.outside]="view()==='month'&&date.getMonth()!==selected().getMonth()" [class.today-cell]="sameDay(date,now)" [class.selected]="sameDay(date,selected())" [class.drag-over]="dropTargetDate()===dateKey(date)" (click)="selectDate(date)" (dragover)="allowDrop($event,date)" (dragenter)="allowDrop($event,date)" (dragleave)="leaveDrop($event,date)" (drop)="dropTask($event,date)">
       <button type="button" class="day-number" (click)="$event.stopPropagation();selectDate(date)">{{date.getDate()}}</button>
       @for(task of tasksFor(date).slice(0,3);track task._id){<div class="calendar-task" draggable="true" (dragstart)="dragTask($event,task)" (dragend)="endDrag()" (click)="openTask(task,$event)" [class.done]="task.status==='done'" [title]="task.title">{{task.title}}</div>}
       @if(tasksFor(date).length>3){<small class="more-count">+{{tasksFor(date).length-3}} more</small>}
      </div>
     }
    </div>
    <section class="selected-day-panel">
     <header class="selected-day-header">
      <div><span class="eyebrow">SELECTED DAY</span><h3>{{selected()|date:'EEEE, MMMM d, y'}}</h3><p>{{tasksFor(selected()).length}} scheduled task(s)</p></div>
      <button class="add-task-button" type="button" (click)="openCreate()"><i class="bi bi-plus-lg"></i> Add task</button>
     </header>
     <div class="selected-day-list">
      @for(task of tasksFor(selected());track task._id){<button class="selected-task" type="button" (click)="openTask(task,$event)"><span class="selected-task-time">{{task.deadline|date:'shortTime'}}</span><span class="selected-task-copy"><b>{{task.title}}</b><small>{{task.category||'General'}} · {{task.priority}} priority</small></span><span class="status-chip" [class.completed]="task.status==='done'">{{statusLabel(task.status)}}</span><i class="bi bi-arrow-up-right"></i></button>}
      @if(!tasksFor(selected()).length){<div class="empty-day selected-empty"><i class="bi bi-calendar2-plus"></i><b>No tasks scheduled for this day</b><span>Add a task and it will appear here automatically.</span></div>}
     </div>
    </section>
   }@else{
    <div class="day-agenda" [class.drag-over]="dropTargetDate()===dateKey(selected())" (dragover)="allowDrop($event,selected())" (dragenter)="allowDrop($event,selected())" (dragleave)="leaveDrop($event,selected())" (drop)="dropTask($event,selected())">
     <div class="agenda-date"><div><span class="eyebrow">DAY AGENDA</span><b>{{selected()|date:'EEEE, MMMM d, y'}}</b><span>{{tasksFor(selected()).length}} tasks</span></div><button class="add-task-button" type="button" (click)="openCreate()"><i class="bi bi-plus-lg"></i> Add task</button></div>
     @for(task of tasksFor(selected());track task._id){<article class="agenda-task" draggable="true" (dragstart)="dragTask($event,task)" (dragend)="endDrag()"><span class="task-time">{{task.deadline|date:'h:mm a'}}</span><button type="button" class="task-copy" (click)="openTask(task,$event)"><b>{{task.title}}</b><small>{{task.category||'General'}} · {{task.priority}} · {{statusLabel(task.status)}}</small></button><i class="bi bi-grip-vertical drag-handle" aria-hidden="true"></i></article>}
     @if(!tasksFor(selected()).length){<div class="empty-day"><i class="bi bi-calendar2-plus"></i><b>No tasks scheduled for this day</b><span>Use Add task to create the first one.</span></div>}
    </div>
   }
   <footer class="calendar-footer"><span><i class="dot due"></i> Scheduled tasks</span><span><i class="dot completed"></i> Completed</span><small>Drag a task to another day to update its deadline.</small></footer>
  </section>
  @if(createOpen()){
   <div class="calendar-modal-backdrop" (click)="closeCreate()">
    <section class="calendar-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-create-title" (click)="$event.stopPropagation()">
     <header><div><span class="eyebrow">NEW TASK</span><h2 id="calendar-create-title">Add task to {{selected()|date:'MMM d'}}</h2></div><button type="button" class="icon-btn" aria-label="Close" (click)="closeCreate()"><i class="bi bi-x-lg"></i></button></header>
     <form (ngSubmit)="createTask()">
      <label>Task title<input name="taskTitle" [(ngModel)]="draftTitle" required minlength="4" maxlength="100" placeholder="What needs to get done?"></label>
      <label>Description<textarea name="taskDescription" [(ngModel)]="draftDescription" rows="3" placeholder="Add details (optional)"></textarea></label>
      <div class="calendar-form-row"><label>Due date<input type="date" name="taskDate" [(ngModel)]="draftDate" required></label><label>Time<input type="time" name="taskTime" [(ngModel)]="draftTime" required></label></div>
      <div class="calendar-form-row"><label>Priority<select name="taskPriority" [(ngModel)]="draftPriority"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label><label>Category<input name="taskCategory" [(ngModel)]="draftCategory" maxlength="60" placeholder="General"></label></div>
      @if(createError()){<div class="notice error" role="alert">{{createError()}}</div>}
      <footer><button type="button" class="soft-btn" (click)="closeCreate()">Cancel</button><button type="submit" class="add-task-button" [disabled]="saving()||draftTitle.trim().length<4">{{saving()?'Saving…':'Create task'}}</button></footer>
     </form>
    </section>
   </div>
  }
  @if(notice()){<div class="notice">{{notice()}}</div>}
 </section>`,
 styles:[`
 :host{display:block;color:var(--ink)}.calendar-page{max-width:1400px;margin:0 auto}.calendar-heading{display:flex;align-items:end;justify-content:space-between;gap:20px;margin:8px 0 22px}.eyebrow{color:var(--a1);font-size:10px;font-weight:800;letter-spacing:1.4px}.calendar-heading h1{font-size:28px;margin:5px 0;font-weight:800}.calendar-heading p{color:var(--muted);margin:0;font-size:13px}.scope-picker{display:flex;align-items:center;gap:9px;margin-top:10px;font-size:10px;color:var(--muted)}.scope-picker select{border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);padding:7px 9px;font-size:11px}.view-switch{display:flex;gap:3px;padding:4px;background:var(--surface-alt);border:1px solid var(--line);border-radius:11px}.view-switch button{border:0;background:transparent;border-radius:8px;padding:8px 13px;color:var(--muted);font-size:12px}.view-switch button.active{background:var(--surface);color:var(--ink);box-shadow:0 2px 7px #0001}.calendar-card{border:1px solid var(--line);border-radius:18px;background:var(--surface);overflow:hidden;box-shadow:0 10px 28px #17142a08}.calendar-toolbar{padding:18px 20px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--line)}.calendar-toolbar>div{display:flex;align-items:center;gap:8px}.month-title h2{font-size:17px;margin:0 7px;font-weight:800;min-width:180px;text-align:center}.icon-btn,.soft-btn{border:1px solid var(--line);background:var(--surface-alt);color:var(--ink);border-radius:9px;padding:7px 10px}.soft-btn{font-size:12px}.calendar-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}.weekday{padding:12px 8px;text-align:center;color:var(--muted);font-size:10px;font-weight:800;text-transform:uppercase;border-bottom:1px solid var(--line)}.day-cell{min-height:135px;border-right:1px solid var(--line);border-bottom:1px solid var(--line);padding:7px;min-width:0;cursor:pointer}.day-cell:nth-child(7n){border-right:0}.month-view .day-cell{min-height:118px}.day-cell.outside{background:var(--surface-alt);opacity:.5}.day-cell.selected{box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--a1) 65%,transparent)}.day-number{width:27px;height:27px;border:0;border-radius:50%;background:transparent;color:var(--ink);font-size:11px}.today-cell .day-number{background:var(--a1);color:#fff;font-weight:800}.calendar-task{margin:3px 0;padding:5px 7px;background:color-mix(in srgb,var(--a2) 13%,var(--surface));border-left:3px solid var(--a2);border-radius:6px;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:grab}.calendar-task.done{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 10%,var(--surface))}.more-count{color:var(--muted);font-size:10px;padding:3px}.day-agenda{padding:18px;min-height:300px}.agenda-date{display:flex;justify-content:space-between;align-items:center;padding-bottom:13px;border-bottom:1px solid var(--line);font-size:13px}.agenda-date span{color:var(--muted);font-size:11px}.agenda-task{display:flex;align-items:center;gap:15px;padding:13px 4px;border-bottom:1px solid var(--line);cursor:grab}.task-time{width:78px;color:var(--muted);font-size:11px}.task-copy{display:grid;gap:4px;flex:1}.task-copy b{font-size:13px}.task-copy small{font-size:11px;color:var(--muted)}.agenda-task>i{color:var(--muted)}.empty-day{text-align:center;color:var(--muted);padding:45px}.calendar-footer{display:flex;align-items:center;gap:18px;padding:13px 18px;color:var(--muted);font-size:10px}.calendar-footer span{display:flex;align-items:center;gap:6px}.calendar-footer small{margin-left:auto}.dot{width:7px;height:7px;border-radius:50%;background:var(--a2)}.dot.completed{background:var(--ok)}.notice{margin-top:12px;padding:11px 14px;border-radius:10px;background:var(--surface-alt);font-size:12px}.notice.error{color:var(--danger,#d44)}@media(max-width:800px){.calendar-heading{align-items:flex-start;flex-direction:column}.day-cell{min-height:105px;padding:4px}.month-view .day-cell{min-height:88px}.calendar-task{font-size:9px;padding:4px}.calendar-footer{flex-wrap:wrap}.calendar-footer small{width:100%;margin-left:0}}@media(max-width:540px){.calendar-toolbar{padding:12px}.month-title h2{min-width:130px;font-size:14px}.day-cell{min-height:80px}.month-view .day-cell{min-height:72px}.weekday{font-size:8px;padding:9px 3px}.calendar-task{font-size:8px}.more-count{display:none}}
 .day-cell.drag-over,.day-agenda.drag-over{background:color-mix(in srgb,var(--a1) 18%,var(--surface));box-shadow:inset 0 0 0 2px var(--a1)}
 .calendar-task{display:block;width:100%;border:0;text-align:left;color:var(--ink);user-select:none}
 .selected-day-panel{padding:17px 19px 18px;border-top:1px solid var(--line);background:var(--surface)}
 .selected-day-header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:13px}
 .selected-day-header h3{font-size:16px;margin:5px 0 3px}.selected-day-header p{margin:0;color:var(--muted);font-size:11px}
 .add-task-button{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:9px 14px;border:0;border-radius:10px;background:var(--grad-btn,var(--a1));color:#fff;font-weight:750;font-size:11px;box-shadow:0 6px 16px color-mix(in srgb,var(--a1) 20%,transparent);cursor:pointer}
 .selected-day-list{display:grid;gap:7px}.selected-task{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface-alt);color:var(--ink);text-align:left;cursor:pointer}
 .selected-task-time{min-width:65px;color:var(--muted);font-size:10px}.selected-task-copy{display:grid;gap:3px;flex:1;min-width:0}.selected-task-copy b{font-size:12px}.selected-task-copy small{font-size:10px;color:var(--muted)}
 .status-chip{padding:4px 7px;border-radius:20px;background:var(--surface);color:var(--muted);font-size:9px}.status-chip.completed{color:var(--ok)}
 .calendar-modal-backdrop{position:fixed;inset:0;z-index:500;display:grid;place-items:center;padding:18px;background:rgba(5,10,16,.62);backdrop-filter:blur(7px)}
 .calendar-modal{width:min(100%,520px);max-height:90vh;overflow:auto;padding:23px;border:1px solid var(--line);border-radius:18px;background:var(--surface);color:var(--ink);box-shadow:0 26px 80px rgba(0,0,0,.32)}
 .calendar-modal>header{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:18px}.calendar-modal h2{font-size:19px;margin:5px 0 0}.calendar-modal form{display:grid;gap:13px}
 .calendar-modal label{display:grid;gap:6px;color:var(--muted);font-size:11px;font-weight:700}.calendar-modal input,.calendar-modal textarea,.calendar-modal select{width:100%;padding:10px 11px;border:1px solid var(--line);border-radius:9px;background:var(--field,var(--surface-alt));color:var(--ink);font:inherit;font-size:12px}
 .calendar-form-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}.calendar-modal form>footer{display:flex;justify-content:flex-end;gap:9px;padding-top:8px}
 .selected-empty{min-height:130px;padding:28px}
 @media(max-width:600px){.selected-day-header{align-items:flex-start;flex-direction:column}.selected-task{gap:8px;padding:9px}.calendar-form-row{grid-template-columns:1fr}}`,
 ],
})
export class AdvancedCalendarComponent{
 private readonly api=inject(ApiService);
 private readonly router=inject(Router);
 private readonly features=inject(TaskFlowFeaturesService);
 readonly view=signal<CalendarView>('month');
 readonly selected=signal(new Date());
 readonly tasks=signal<CalendarTask[]>([]);
 readonly organizations=signal<Organization[]>([]);
 readonly organizationId=signal('');
 readonly loading=signal(false);
 readonly error=signal('');
 readonly notice=signal('');
 readonly now=new Date();
 readonly weekDays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
 readonly createOpen=signal(false);
 readonly saving=signal(false);
 readonly createError=signal('');
 readonly dropTargetDate=signal<string|null>(null);
 draftTitle='';draftDescription='';draftPriority:'low'|'medium'|'high'='medium';draftCategory='general';draftDate='';draftTime='09:00';
 readonly visibleDates=computed(()=>{
  const selected=this.selected(), mode=this.view();
  const start=new Date(selected.getFullYear(),selected.getMonth(),selected.getDate());
  if(mode==='day')return [start];
  if(mode==='week'){
   start.setDate(start.getDate()-start.getDay());
   return Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return d;});
  }
  const first=new Date(selected.getFullYear(),selected.getMonth(),1);
  first.setDate(first.getDate()-first.getDay());
  return Array.from({length:42},(_,i)=>{const d=new Date(first);d.setDate(first.getDate()+i);return d;});
 });
 readonly periodTitle=computed(()=>{
  const date=this.selected();
  if(this.view()==='day')return date.toLocaleDateString(undefined,{month:'long',year:'numeric',day:'numeric'});
  if(this.view()==='week'){const dates=this.visibleDates();return dates[0].toLocaleDateString(undefined,{month:'short',day:'numeric'})+' – '+dates[6].toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});}
  return date.toLocaleDateString(undefined,{month:'long',year:'numeric'});
 });
 constructor(){this.api.organizations().subscribe({next:r=>this.organizations.set(r.data||[]),error:()=>this.organizations.set([])});this.load();}
 chooseScope(id:string):void{this.organizationId.set(id);this.load();}
 load():void{
  this.loading.set(true);this.error.set('');
  const range=this.visibleDates();const from=new Date(range[0]);from.setHours(0,0,0,0);
  const to=new Date(range[range.length-1]);to.setHours(23,59,59,999);
  const query:Record<string,string|number|undefined|null>={page:1,limit:100,sortBy:'deadline',order:'asc',dueFrom:from.toISOString(),dueTo:to.toISOString()};
  if(this.organizationId())query['organizationId']=this.organizationId();
  this.features.searchTasks(query).subscribe({
   next:first=>{
    const totalPages=first.data.pagination?.totalPages||1;const pages=Math.min(totalPages,10);
    const requests=Array.from({length:Math.max(0,pages-1)},(_,index)=>this.features.searchTasks({...query,page:index+2}));
    if(!requests.length){this.applyLoadedTasks(first.data.items||[],totalPages);return;}
    forkJoin(requests).subscribe({
     next:rest=>this.applyLoadedTasks([...(first.data.items||[]),...rest.flatMap(result=>result.data.items||[])],totalPages),
     error:e=>{this.loading.set(false);this.error.set(e.error?.message||'Could not load all calendar tasks.');}
    });
   },
   error:e=>{this.loading.set(false);this.error.set(e.error?.message||'Could not load calendar tasks.');}
  });
 }
 private applyLoadedTasks(tasks:TaskSearchItem[],totalPages:number):void{
  this.tasks.set(tasks.filter(task=>!!task.deadline));this.loading.set(false);
  this.notice.set(totalPages>10?'Showing the first 1,000 tasks in this date range. Narrow the calendar scope if there are more.':'');
 }
 tasksFor(date:Date):CalendarTask[]{return this.tasks().filter(task=>task.deadline&&this.sameDay(new Date(task.deadline),date)).sort((a,b)=>new Date(a.deadline||0).getTime()-new Date(b.deadline||0).getTime());}
 sameDay(a:Date,b:Date):boolean{return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();}
 dateKey(date:Date):string{return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');}
 selectDate(date:Date):void{const oldMonth=this.selected().getMonth(),oldYear=this.selected().getFullYear();this.selected.set(new Date(date));if(oldMonth!==date.getMonth()||oldYear!==date.getFullYear())this.load();}
 setView(view:CalendarView):void{if(this.view()===view)return;this.view.set(view);this.load();}
 move(delta:number):void{const date=new Date(this.selected());if(this.view()==='month')date.setMonth(date.getMonth()+delta);else date.setDate(date.getDate()+delta*(this.view()==='week'?7:1));this.selected.set(date);this.load();}
 today():void{this.selected.set(new Date());this.view.set('day');this.load();}
 dragTask(event:DragEvent,task:CalendarTask):void{if(!event.dataTransfer)return;event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',task._id);event.dataTransfer.setData('application/x-taskflow-task',task._id);}
 allowDrop(event:DragEvent,date:Date):void{event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect='move';this.dropTargetDate.set(this.dateKey(date));}
 leaveDrop(event:DragEvent,date:Date):void{const target=event.currentTarget as HTMLElement;if(event.relatedTarget instanceof Node&&target.contains(event.relatedTarget))return;if(this.dropTargetDate()===this.dateKey(date))this.dropTargetDate.set(null);}
 endDrag():void{this.dropTargetDate.set(null);}
 dropTask(event:DragEvent,date:Date):void{
  event.preventDefault();const id=event.dataTransfer?.getData('text/plain')||event.dataTransfer?.getData('application/x-taskflow-task');this.dropTargetDate.set(null);
  const task=this.tasks().find(item=>item._id===id);if(!task||!id)return;
  const previous=task.deadline?new Date(task.deadline):new Date();const next=new Date(date);next.setHours(previous.getHours(),previous.getMinutes(),0,0);
  this.notice.set('Updating task deadline…');this.error.set('');
  this.api.rescheduleTodoDeadline(id,next.toISOString()).subscribe({
   next:r=>{this.tasks.update(items=>items.map(item=>item._id===id?{...item,deadline:r.data.deadline||next.toISOString()}:item));this.notice.set('Task deadline updated.');},
   error:e=>{this.error.set(e.error?.message||'You do not have permission to reschedule this task.');this.notice.set('');}
  });
 }
 openCreate():void{this.draftTitle='';this.draftDescription='';this.draftPriority='medium';this.draftCategory='general';this.draftDate=this.dateKey(this.selected());this.draftTime='09:00';this.createError.set('');this.createOpen.set(true);}
 closeCreate():void{if(this.saving())return;this.createOpen.set(false);}
 createTask():void{
  const title=this.draftTitle.trim();if(title.length<4){this.createError.set('Task title must be at least 4 characters.');return;}
  if(!this.draftDate||!this.draftTime){this.createError.set('Choose a due date and time.');return;}
  const deadline=new Date(this.draftDate+'T'+this.draftTime+':00');if(Number.isNaN(deadline.getTime())){this.createError.set('Choose a valid date and time.');return;}
  const organizationId=this.organizationId();this.saving.set(true);this.createError.set('');
  this.api.createTodo({title,description:this.draftDescription.trim(),type:'task',status:'not-started',priority:this.draftPriority,category:this.draftCategory.trim()||'general',deadline:deadline.toISOString(),...(organizationId?{organizationId}:{})}).subscribe({
   next:()=>{this.saving.set(false);this.createOpen.set(false);this.notice.set('Task created and added to this day.');this.load();},
   error:e=>{this.saving.set(false);this.createError.set(e.error?.message||'Could not create task.');}
  });
 }
 openTask(task:CalendarTask,event:Event):void{event.stopPropagation();this.router.navigate(['/app/tasks',task._id]);}
 statusLabel(status:string):string{return status==='done'?'Completed':status==='in-progress'?'In progress':'Not started';}
}
