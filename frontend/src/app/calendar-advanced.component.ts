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
   <div class="view-switch"><button [class.active]="view()==='month'" (click)="view.set('month')">Month</button><button [class.active]="view()==='week'" (click)="view.set('week')">Week</button><button [class.active]="view()==='day'" (click)="view.set('day')">Day</button></div>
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
      <div class="day-cell" [class.outside]="view()==='month'&&date.getMonth()!==selected().getMonth()" [class.today-cell]="sameDay(date,now)" [class.selected]="sameDay(date,selected())" (click)="selected.set(date)" (dragover)="allowDrop($event)" (drop)="dropTask($event,date)">
       <button class="day-number" (click)="selected.set(date)">{{date.getDate()}}</button>
       @for(task of tasksFor(date).slice(0,3);track task._id){<div class="calendar-task" draggable="true" (dragstart)="dragTask($event,task)" (click)="openTask(task,$event)" [class.done]="task.status==='done'" [title]="task.title">{{task.title}}</div>}
       @if(tasksFor(date).length>3){<small class="more-count">+{{tasksFor(date).length-3}} more</small>}
      </div>
     }
    </div>
   }@else{
    <div class="day-agenda" (dragover)="allowDrop($event)" (drop)="dropTask($event,selected())">
     <div class="agenda-date"><b>{{selected()|date:'EEEE, MMMM d, y'}}</b><span>{{tasksFor(selected()).length}} tasks</span></div>
     @for(task of tasksFor(selected());track task._id){<article class="agenda-task" draggable="true" (dragstart)="dragTask($event,task)" (click)="openTask(task,$event)">
      <span class="task-time">{{task.deadline|date:'h:mm a'}}</span><span class="task-copy"><b>{{task.title}}</b><small>{{task.category||'General'}} · {{task.priority}} · {{task.status}}</small></span><i class="bi bi-grip-vertical"></i>
     </article>}
     @if(!tasksFor(selected()).length){<div class="empty-day">No tasks scheduled for this day.</div>}
    </div>
   }
   <footer class="calendar-footer"><span><i class="dot due"></i> Scheduled tasks</span><span><i class="dot completed"></i> Completed</span><small>Drag a task to another day to update its deadline.</small></footer>
  </section>
  @if(notice()){<div class="notice">{{notice()}}</div>}
 </section>`,
 styles:[`
 :host{display:block;color:var(--ink)}.calendar-page{max-width:1400px;margin:0 auto}.calendar-heading{display:flex;align-items:end;justify-content:space-between;gap:20px;margin:8px 0 22px}.eyebrow{color:var(--a1);font-size:10px;font-weight:800;letter-spacing:1.4px}.calendar-heading h1{font-size:28px;margin:5px 0;font-weight:800}.calendar-heading p{color:var(--muted);margin:0;font-size:13px}.scope-picker{display:flex;align-items:center;gap:9px;margin-top:10px;font-size:10px;color:var(--muted)}.scope-picker select{border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);padding:7px 9px;font-size:11px}.view-switch{display:flex;gap:3px;padding:4px;background:var(--surface-alt);border:1px solid var(--line);border-radius:11px}.view-switch button{border:0;background:transparent;border-radius:8px;padding:8px 13px;color:var(--muted);font-size:12px}.view-switch button.active{background:var(--surface);color:var(--ink);box-shadow:0 2px 7px #0001}.calendar-card{border:1px solid var(--line);border-radius:18px;background:var(--surface);overflow:hidden;box-shadow:0 10px 28px #17142a08}.calendar-toolbar{padding:18px 20px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--line)}.calendar-toolbar>div{display:flex;align-items:center;gap:8px}.month-title h2{font-size:17px;margin:0 7px;font-weight:800;min-width:180px;text-align:center}.icon-btn,.soft-btn{border:1px solid var(--line);background:var(--surface-alt);color:var(--ink);border-radius:9px;padding:7px 10px}.soft-btn{font-size:12px}.calendar-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}.weekday{padding:12px 8px;text-align:center;color:var(--muted);font-size:10px;font-weight:800;text-transform:uppercase;border-bottom:1px solid var(--line)}.day-cell{min-height:135px;border-right:1px solid var(--line);border-bottom:1px solid var(--line);padding:7px;min-width:0;cursor:pointer}.day-cell:nth-child(7n){border-right:0}.month-view .day-cell{min-height:118px}.day-cell.outside{background:var(--surface-alt);opacity:.5}.day-cell.selected{box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--a1) 65%,transparent)}.day-number{width:27px;height:27px;border:0;border-radius:50%;background:transparent;color:var(--ink);font-size:11px}.today-cell .day-number{background:var(--a1);color:#fff;font-weight:800}.calendar-task{margin:3px 0;padding:5px 7px;background:color-mix(in srgb,var(--a2) 13%,var(--surface));border-left:3px solid var(--a2);border-radius:6px;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:grab}.calendar-task.done{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 10%,var(--surface))}.more-count{color:var(--muted);font-size:10px;padding:3px}.day-agenda{padding:18px;min-height:300px}.agenda-date{display:flex;justify-content:space-between;align-items:center;padding-bottom:13px;border-bottom:1px solid var(--line);font-size:13px}.agenda-date span{color:var(--muted);font-size:11px}.agenda-task{display:flex;align-items:center;gap:15px;padding:13px 4px;border-bottom:1px solid var(--line);cursor:grab}.task-time{width:78px;color:var(--muted);font-size:11px}.task-copy{display:grid;gap:4px;flex:1}.task-copy b{font-size:13px}.task-copy small{font-size:11px;color:var(--muted)}.agenda-task>i{color:var(--muted)}.empty-day{text-align:center;color:var(--muted);padding:45px}.calendar-footer{display:flex;align-items:center;gap:18px;padding:13px 18px;color:var(--muted);font-size:10px}.calendar-footer span{display:flex;align-items:center;gap:6px}.calendar-footer small{margin-left:auto}.dot{width:7px;height:7px;border-radius:50%;background:var(--a2)}.dot.completed{background:var(--ok)}.notice{margin-top:12px;padding:11px 14px;border-radius:10px;background:var(--surface-alt);font-size:12px}.notice.error{color:var(--danger,#d44)}@media(max-width:800px){.calendar-heading{align-items:flex-start;flex-direction:column}.day-cell{min-height:105px;padding:4px}.month-view .day-cell{min-height:88px}.calendar-task{font-size:9px;padding:4px}.calendar-footer{flex-wrap:wrap}.calendar-footer small{width:100%;margin-left:0}}@media(max-width:540px){.calendar-toolbar{padding:12px}.month-title h2{min-width:130px;font-size:14px}.day-cell{min-height:80px}.month-view .day-cell{min-height:72px}.weekday{font-size:8px;padding:9px 3px}.calendar-task{font-size:8px}.more-count{display:none}}`,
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
  if(this.organizationId()){
   this.features.searchTasks({organizationId:this.organizationId(),page:1,limit:100,sortBy:'deadline',order:'asc'}).subscribe({
    next:r=>{this.tasks.set((r.data.items||[]).filter(task=>!!task.deadline));this.loading.set(false);},
    error:e=>{this.error.set(e.error?.message||'Could not load organization calendar.');this.loading.set(false);}
   });
   return;
  }
  forkJoin({
   owned:this.api.list({page:1,limit:100,sortBy:'deadline',order:'asc'}),
   assigned:this.api.assignedToMe({page:1,limit:100,sortBy:'deadline',order:'asc'})
  }).subscribe({
   next:r=>{const all=[...(r.owned.data||[]),...(r.assigned.data||[])].filter((task,index,list)=>list.findIndex(item=>item._id===task._id)===index&&!!task.deadline);this.tasks.set(all);this.loading.set(false);},
   error:e=>{this.error.set(e.error?.message||'Could not load calendar tasks.');this.loading.set(false);}
  });
 }
 tasksFor(date:Date):CalendarTask[]{return this.tasks().filter(task=>task.deadline&&this.sameDay(new Date(task.deadline),date)).sort((a,b)=>new Date(a.deadline||0).getTime()-new Date(b.deadline||0).getTime());}
 sameDay(a:Date,b:Date):boolean{return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();}
 move(delta:number):void{const date=new Date(this.selected());if(this.view()==='month')date.setMonth(date.getMonth()+delta);else date.setDate(date.getDate()+delta*(this.view()==='week'?7:1));this.selected.set(date);}
 today():void{this.selected.set(new Date());this.view.set('day');}
 dragTask(event:DragEvent,task:CalendarTask):void{event.dataTransfer?.setData('text/plain',task._id);if(event.dataTransfer)event.dataTransfer.effectAllowed='move';}
 allowDrop(event:DragEvent):void{event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect='move';}
 dropTask(event:DragEvent,date:Date):void{
  event.preventDefault();const id=event.dataTransfer?.getData('text/plain');const task=this.tasks().find(item=>item._id===id);if(!task)return;
  const previous=task.deadline?new Date(task.deadline):new Date();const next=new Date(date);next.setHours(previous.getHours(),previous.getMinutes(),0,0);
  this.notice.set('Updating task deadline…');
  this.api.updateTodo(task._id,{deadline:next.toISOString()}).subscribe({
   next:r=>{this.tasks.update(items=>items.map(item=>item._id===task._id?r.data:item));this.notice.set('Task deadline updated.');},
   error:e=>this.notice.set(e.error?.message||'Only the task owner can change this deadline.')
  });
 }
 openTask(task:CalendarTask,event:Event):void{event.stopPropagation();this.router.navigate(['/app/tasks',task._id]);}
}
