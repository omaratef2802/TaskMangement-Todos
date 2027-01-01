import {CommonModule,DatePipe} from '@angular/common';
import {Component,OnDestroy,OnInit,computed,inject,signal} from '@angular/core';
import {ActivatedRoute,RouterLink} from '@angular/router';
import {Subscription} from 'rxjs';
import {ApiService} from './core/api.service';
import {Todo,TodoStatus,User} from './core/models';

type BoardScope='mine'|'assigned';
interface BoardColumn{status:TodoStatus;label:string;description:string;}

@Component({
 standalone:true,
 selector:'app-kanban-board',
 imports:[CommonModule,DatePipe,RouterLink],
 templateUrl:'./kanban.component.html',
 styleUrl:'./kanban.component.css'
})
export class KanbanBoardComponent implements OnInit,OnDestroy{
 private readonly api=inject(ApiService);
 private readonly route=inject(ActivatedRoute);
 private routeSubscription?:Subscription;
 readonly tasks=signal<Todo[]>([]);
 readonly loading=signal(true);
 readonly error=signal('');
 readonly notice=signal('');
 readonly scope=signal<BoardScope>('mine');
 readonly searchQuery=signal('');
 readonly currentUserId=signal('');
 readonly organizationId=signal('');
 readonly workspaceId=signal('');
 readonly dragOver=signal<TodoStatus|null>(null);
 readonly draggingId=signal('');
 readonly pendingIds=signal<string[]>([]);
 readonly columns:BoardColumn[]=[
  {status:'not-started',label:'To do',description:'Ready to be picked up'},
  {status:'in-progress',label:'In progress',description:'Work currently underway'},
  {status:'done',label:'Done',description:'Completed work'}
 ];
 readonly filteredTasks=computed(()=>{
  const query=this.searchQuery().trim().toLowerCase();
  if(!query)return this.tasks();
  return this.tasks().filter(task=>(task.title+' '+(task.description||'')+' '+(task.category||'')).toLowerCase().includes(query));
 });
 ngOnInit():void{
  this.routeSubscription=this.route.paramMap.subscribe(params=>{
   this.organizationId.set(params.get('organizationId')||'');
   this.workspaceId.set(params.get('workspaceId')||'');
   this.load();
  });
 }
 ngOnDestroy():void{this.routeSubscription?.unsubscribe();}
 setScope(value:string):void{
  if(value!=='mine'&&value!=='assigned')return;
  if(this.scope()===value)return;
  this.scope.set(value);this.searchQuery.set('');this.load();
 }
 load():void{
  this.loading.set(true);this.error.set('');this.notice.set('');
  this.api.profile().subscribe({
   next:profile=>{
    this.currentUserId.set(profile.data._id);
    const query={page:1,limit:100,sortBy:'updatedAt' as const,order:'desc' as const,...(this.workspaceId()?{workspaceId:this.workspaceId()}:{})};
    const request=this.workspaceId()?this.api.list(query):this.scope()==='assigned'?this.api.assignedToMe(query):this.api.list(query);
    request.subscribe({
     next:response=>{this.tasks.set(response.data||[]);this.loading.set(false);},
     error:error=>{this.error.set(error.error?.message||'Could not load tasks for this board.');this.loading.set(false);}
    });
   },
   error:error=>{this.error.set(error.error?.message||'Could not load your profile.');this.loading.set(false);}
  });
 }
 idOf(value:User|string|null|undefined):string{
  if(typeof value==='string')return value;
  return value&&typeof value==='object'?value._id:'';
 }
 isOwner(task:Todo):boolean{return this.idOf(task.userId)===this.currentUserId();}
 myAssignment(task:Todo){return (task.assignedStatuses||[]).find(item=>this.idOf(item.userId)===this.currentUserId())||null;}
 hasMyAssignment(task:Todo):boolean{return !!this.myAssignment(task);}
 displayStatus(task:Todo):TodoStatus{return this.isOwner(task)?task.status:this.myAssignment(task)?.status||task.status;}
 canMove(task:Todo):boolean{
  if(task.reviewStatus==='pending'||task.reviewStatus==='approved')return false;
  return this.isOwner(task)||this.hasMyAssignment(task);
 }
 isPending(id:string):boolean{return this.pendingIds().includes(id);}
 columnTasks(status:TodoStatus):Todo[]{return this.filteredTasks().filter(task=>this.displayStatus(task)===status);}
 setPending(id:string,pending:boolean):void{
  this.pendingIds.update(items=>pending?[...items.filter(value=>value!==id),id]:items.filter(value=>value!==id));
 }
 moveFromSelect(task:Todo,event:Event):void{
  const value=(event.target as HTMLSelectElement).value as TodoStatus;
  if(this.columns.some(column=>column.status===value))this.moveTask(task,value);
 }
 moveTask(task:Todo,status:TodoStatus):void{
  if(status===this.displayStatus(task)||!this.canMove(task)||this.isPending(task._id))return;
  this.error.set('');this.notice.set('');this.setPending(task._id,true);
  const request=this.isOwner(task)?this.api.updateTodo(task._id,{status}):this.api.updateAssignedStatus(task._id,status);
  request.subscribe({
   next:()=>{this.setPending(task._id,false);const message=this.isOwner(task)?'Task status updated.':'Your progress was updated.';this.load();this.notice.set(message);},
   error:error=>{this.setPending(task._id,false);this.error.set(error.error?.message||'Could not update this task status.');}
  });
 }
 startDrag(event:DragEvent,task:Todo):void{
  if(!this.canMove(task)){event.preventDefault();return;}
  this.draggingId.set(task._id);
  if(event.dataTransfer){event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',task._id);}
 }
 allowDrop(event:DragEvent,status:TodoStatus):void{
  event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect='move';this.dragOver.set(status);
 }
 leaveDrop(event:DragEvent,status:TodoStatus):void{
  const element=event.currentTarget as HTMLElement;
  if(event.relatedTarget instanceof Node&&element.contains(event.relatedTarget))return;
  if(this.dragOver()===status)this.dragOver.set(null);
 }
 dropTask(event:DragEvent,status:TodoStatus):void{
  event.preventDefault();const id=event.dataTransfer?.getData('text/plain')||'';
  const task=this.tasks().find(item=>item._id===id);
  this.dragOver.set(null);this.draggingId.set('');
  if(task)this.moveTask(task,status);
 }
 endDrag():void{this.dragOver.set(null);this.draggingId.set('');}
 ownerName(task:Todo):string{
  const owner=task.userId as User|string;
  return owner&&typeof owner==='object'?[owner.fname,owner.lname].filter(Boolean).join(' ')||owner.username||'Task owner':'Task owner';
 }
 ownerInitials(task:Todo):string{
  const owner=task.userId as User|string;
  return owner&&typeof owner==='object'?((owner.fname?.[0]||'T')+(owner.lname?.[0]||'F')).toUpperCase():'TF';
 }
 assigneesLabel(task:Todo):string{
  return (task.assignedTo||[]).map(person=>typeof person==='string'?'Teammate':[person.fname,person.lname].filter(Boolean).join(' ')||person.username).join(', ')||'No assignees';
 }
 isOverdue(task:Todo):boolean{return !!task.deadline&&new Date(task.deadline).getTime()<Date.now()&&this.displayStatus(task)!=='done';}
}
