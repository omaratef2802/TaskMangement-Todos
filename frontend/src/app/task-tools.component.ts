import {CommonModule,DatePipe} from '@angular/common';
import {Component,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {forkJoin} from 'rxjs';
import {RouterLink} from '@angular/router';
import {ApiService} from './core/api.service';
import {User} from './core/models';
import {TaskFlowFeaturesService,TaskSearchItem} from './taskflow-features.service';

interface SearchFilters{q:string;status:string;priority:string;assigneeId:string;dueFrom:string;dueTo:string;sortBy:string;order:string;}
interface SavedView{_id:string;name:string;filters:Record<string,string>;}
@Component({
 standalone:true,selector:'app-task-tools',imports:[CommonModule,FormsModule,DatePipe,RouterLink],
 template:`
 <main class="tools-page">
  <header class="page-head"><div><span class="eyebrow">PRODUCTIVITY</span><h1>Task tools</h1><p>Search, organize, update and move task data in batches.</p></div><a class="link-btn" routerLink="/app/activity">View activity <i class="bi bi-arrow-up-right"></i></a></header>
  <section class="panel search-panel">
   <div class="panel-title"><div><h2>Advanced search</h2><p>Search titles, descriptions and categories, then narrow the results.</p></div><button class="quiet" (click)="resetFilters()">Reset</button></div>
   <div class="filter-grid">
    <label class="wide">Search<input [(ngModel)]="filters.q" name="q" placeholder="Search tasks, descriptions or categories…" (keyup.enter)="search()"></label>
    <label>Status<select [(ngModel)]="filters.status" name="status"><option value="">All statuses</option><option value="not-started">Not started</option><option value="in-progress">In progress</option><option value="done">Completed</option></select></label>
    <label>Priority<select [(ngModel)]="filters.priority" name="priority"><option value="">All priorities</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
    <label>Assignee<select [(ngModel)]="filters.assigneeId" name="assigneeId"><option value="">All assignees</option>@for(user of users();track user._id){<option [value]="user._id">{{user.fname}} {{user.lname}}</option>}</select></label>
    <label>Due from<input type="date" [(ngModel)]="filters.dueFrom" name="dueFrom"></label>
    <label>Due to<input type="date" [(ngModel)]="filters.dueTo" name="dueTo"></label>
    <label>Sort by<select [(ngModel)]="filters.sortBy" name="sortBy"><option value="updatedAt">Recently updated</option><option value="createdAt">Recently created</option><option value="deadline">Due date</option><option value="priority">Priority</option><option value="title">Title</option></select></label>
    <label>Order<select [(ngModel)]="filters.order" name="order"><option value="desc">Descending</option><option value="asc">Ascending</option></select></label>
   </div>
   <div class="search-actions"><button class="primary" (click)="search()" [disabled]="loading()"><i class="bi bi-search"></i> {{loading()?'Searching…':'Search tasks'}}</button><div class="save-view"><input [(ngModel)]="viewName" name="viewName" placeholder="Saved view name"><button class="soft" (click)="saveView()" [disabled]="!viewName.trim()">Save view</button></div></div>
   @if(savedViews().length){<div class="saved-views"><b>Saved views</b>@for(view of savedViews();track view.name){<button class="view-chip" (click)="applyView(view)">{{view.name}}<span (click)="deleteView(view,$event)" title="Delete saved view">×</span></button>}</div>}
  </section>
  @if(error()){<div class="notice error">{{error()}}</div>}@if(notice()){<div class="notice">{{notice()}}</div>}
  <section class="panel results-panel">
   <div class="panel-title"><div><h2>Results <small>{{paginationTotal()}}</small></h2><p>Select tasks to apply changes in one action.</p></div><div class="export-actions"><button class="soft" (click)="exportCsv()" [disabled]="!items().length"><i class="bi bi-filetype-csv"></i> Export CSV</button><button class="soft" (click)="printPdf()" [disabled]="!items().length"><i class="bi bi-file-pdf"></i> Save PDF</button><label class="soft file-label"><i class="bi bi-upload"></i> Import CSV<input type="file" accept=".csv,text/csv" (change)="importCsv($event)" hidden></label></div></div>
   @if(selectedIds().length){<div class="bulk-bar">
    <b>{{selectedIds().length}} selected</b>
    <select [(ngModel)]="bulkStatus" aria-label="Bulk status"><option value="">Status…</option><option value="not-started">Not started</option><option value="in-progress">In progress</option><option value="done">Done</option></select>
    <select [(ngModel)]="bulkPriority" aria-label="Bulk priority"><option value="">Priority…</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select>
    <input type="date" [(ngModel)]="bulkDeadline" aria-label="Bulk due date">
    <select multiple [(ngModel)]="bulkAssignees" aria-label="Bulk assignees" class="assignee-select">@for(user of users();track user._id){<option [value]="user._id">{{user.fname}} {{user.lname}}</option>}</select>
    <button class="primary" (click)="applyBulk()">Apply</button><button class="danger-btn" (click)="deleteSelected()">Move to trash</button><button class="quiet" (click)="selectedIds.set([])">Clear</button>
   </div>}
   <div class="table-wrap"><table><thead><tr><th><input type="checkbox" [checked]="allSelected()" (change)="toggleAll($any($event.target).checked)" aria-label="Select all"></th><th>Task</th><th>Status</th><th>Priority</th><th>Assignees</th><th>Due date</th></tr></thead><tbody>
    @for(task of items();track task._id){<tr><td><input type="checkbox" [checked]="selectedIds().includes(task._id)" (change)="toggleOne(task._id,$any($event.target).checked)" [attr.aria-label]="'Select '+task.title"></td><td><b>{{task.title}}</b><small>{{task.category||'General'}}</small></td><td><span class="status" [class.done]="task.status==='done'" [class.progress]="task.status==='in-progress'">{{statusLabel(task.status)}}</span></td><td><span class="priority" [class.high]="task.priority==='high'">{{task.priority}}</span></td><td>{{assigneeNames(task)}}</td><td>{{task.deadline?(task.deadline|date:'mediumDate'):'—'}}</td></tr>}
   </tbody></table></div>
   @if(!items().length&&!loading()){<div class="empty">No tasks match these filters. Try changing your search.</div>}
   <footer class="table-footer"><span>Showing {{items().length}} of {{paginationTotal()}} tasks</span><div><button class="quiet" (click)="changePage(-1)" [disabled]="page()<=1">Previous</button><span>Page {{page()}} / {{totalPages()}}</span><button class="quiet" (click)="changePage(1)" [disabled]="page()>=totalPages()">Next</button></div></footer>
  </section>
 </main>`,
 styles:[`
 :host{display:block;color:var(--ink)}.tools-page{max-width:1400px;margin:0 auto}.page-head{display:flex;align-items:center;justify-content:space-between;margin:8px 0 22px}.eyebrow{font-size:10px;font-weight:800;letter-spacing:1.4px;color:var(--a1)}h1{font-size:28px;font-weight:800;margin:5px 0}.page-head p,.panel-title p{color:var(--muted);font-size:12px;margin:0}.link-btn{color:var(--a1);text-decoration:none;font-size:12px;font-weight:700}.panel{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:20px;margin-bottom:16px;box-shadow:0 10px 28px #17142a08}.panel-title{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:17px}.panel-title h2{font-size:15px;font-weight:800;margin:0 0 5px}.panel-title h2 small{font-size:11px;color:var(--muted);font-weight:500}.filter-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.filter-grid label{display:grid;gap:6px;font-size:11px;font-weight:700;color:var(--muted)}.filter-grid .wide{grid-column:span 2}.filter-grid input,.filter-grid select,.bulk-bar select,.bulk-bar input,.save-view input{min-width:0;width:100%;border:1px solid var(--line);background:var(--field,var(--surface-alt));color:var(--ink);border-radius:9px;padding:10px 11px;font:inherit;font-size:12px}.search-actions{display:flex;align-items:center;gap:10px;margin-top:15px}.primary,.soft,.quiet,.danger-btn{border-radius:9px;padding:9px 13px;border:1px solid var(--line);font-size:11px;font-weight:700;cursor:pointer}.primary{background:var(--grad-btn,var(--a1));color:#fff;border-color:transparent}.soft{background:var(--surface-alt);color:var(--ink)}.quiet{background:transparent;color:var(--muted)}.danger-btn{background:color-mix(in srgb,#d94c65 10%,var(--surface));border-color:color-mix(in srgb,#d94c65 25%,var(--line));color:#d94c65}.save-view{display:flex;gap:7px;margin-left:auto;max-width:340px}.saved-views{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}.saved-views>b{font-size:11px;color:var(--muted)}.view-chip{border:1px solid var(--line);border-radius:20px;background:var(--surface-alt);padding:6px 10px;font-size:10px;color:var(--ink)}.view-chip span{padding-left:8px;color:var(--muted);font-size:14px}.export-actions{display:flex;gap:7px;flex-wrap:wrap}.file-label{cursor:pointer}.bulk-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px;margin-bottom:12px;border-radius:10px;background:var(--surface-alt)}.bulk-bar>b{font-size:11px}.bulk-bar select,.bulk-bar input{width:auto;max-width:140px;padding:8px}.bulk-bar .assignee-select{max-width:170px;min-width:130px;height:36px}.table-wrap{overflow:auto}table{width:100%;border-collapse:collapse;min-width:690px}th,td{padding:12px 10px;border-bottom:1px solid var(--line);text-align:left;font-size:11px}th{color:var(--muted);font-size:10px;font-weight:800;text-transform:uppercase}td b{display:block;font-size:12px}td small{display:block;color:var(--muted);margin-top:4px}.status,.priority{display:inline-flex;padding:5px 8px;border-radius:20px;background:var(--surface-alt);font-size:10px;color:var(--muted)}.status.done{color:var(--ok)}.status.progress{color:var(--a2)}.priority.high{color:#d95a70}.table-footer{display:flex;align-items:center;justify-content:space-between;padding-top:13px;color:var(--muted);font-size:10px}.table-footer>div{display:flex;align-items:center;gap:10px}.empty{text-align:center;padding:45px 10px;color:var(--muted);font-size:12px}.notice{margin-bottom:12px;padding:11px 14px;background:var(--surface-alt);border-radius:9px;font-size:11px}.notice.error{color:#d95a70}@media(max-width:850px){.filter-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.page-head{align-items:flex-start;gap:10px}.panel-title{align-items:flex-start;flex-direction:column}}@media(max-width:540px){.panel{padding:14px}.filter-grid{grid-template-columns:1fr}.filter-grid .wide{grid-column:auto}.search-actions{align-items:stretch;flex-direction:column}.save-view{margin:0;max-width:none}.table-footer{align-items:flex-start;gap:10px;flex-direction:column}}@media print{.page-head,.search-panel,.bulk-bar,.export-actions,.table-footer{display:none!important}.panel{box-shadow:none;border:0;padding:0}.tools-page{max-width:none}}`
 ]
})
export class TaskToolsComponent{
 private readonly features=inject(TaskFlowFeaturesService);
 private readonly api=inject(ApiService);
 readonly filters:SearchFilters={q:'',status:'',priority:'',assigneeId:'',dueFrom:'',dueTo:'',sortBy:'updatedAt',order:'desc'};
 readonly items=signal<TaskSearchItem[]>([]);
 readonly users=signal<User[]>([]);
 readonly savedViews=signal<SavedView[]>([]);
 readonly selectedIds=signal<string[]>([]);
 readonly loading=signal(false);
 readonly error=signal('');
 readonly notice=signal('');
 viewName='';
 bulkStatus='';bulkPriority='';bulkDeadline='';bulkAssignees:string[]=[];
 readonly page=signal(1);readonly paginationTotal=signal(0);readonly totalPages=signal(1);
 
 constructor(){this.loadViews();this.loadUsers();this.search();}
 allSelected():boolean{return this.items().length>0&&this.items().every(item=>this.selectedIds().includes(item._id));}
 search():void{
  this.loading.set(true);this.error.set('');this.notice.set('');
  this.features.searchTasks({...this.filters,page:this.page(),limit:25}).subscribe({
   next:r=>{this.items.set(r.data.items||[]);this.paginationTotal.set(r.data.pagination?.total||0);this.totalPages.set(Math.max(1,r.data.pagination?.totalPages||1));this.selectedIds.set([]);this.loading.set(false);},
   error:e=>{this.error.set(e.error?.message||'Could not search tasks.');this.loading.set(false);}
  });
 }
 resetFilters():void{Object.assign(this.filters,{q:'',status:'',priority:'',assigneeId:'',dueFrom:'',dueTo:'',sortBy:'updatedAt',order:'desc'});this.page.set(1);this.search();}
 changePage(delta:number):void{this.page.update(v=>Math.max(1,Math.min(this.totalPages(),v+delta)));this.search();}
 toggleOne(id:string,checked:boolean):void{this.selectedIds.update(ids=>checked?[...new Set([...ids,id])]:ids.filter(item=>item!==id));}
 toggleAll(checked:boolean):void{this.selectedIds.set(checked?this.items().map(item=>item._id):[]);}
 loadUsers():void{this.api.usersList(1,100).subscribe({next:r=>this.users.set(r.data||[]),error:()=>this.users.set([])});}
 saveView():void{
  const name=this.viewName.trim();if(!name)return;
  this.features.createSavedView(name,{...this.filters}).subscribe({
   next:r=>{this.savedViews.update(items=>[r.data,...items.filter(item=>item._id!==r.data._id)]);this.notice.set('Saved view created.');},
   error:e=>this.error.set(e.error?.message||'Could not save this view.')
  });
 }
 applyView(view:SavedView):void{Object.assign(this.filters,view.filters);this.page.set(1);this.search();}
 deleteView(view:SavedView,event:Event):void{event.stopPropagation();this.features.deleteSavedView(view._id).subscribe({next:()=>this.savedViews.update(items=>items.filter(item=>item._id!==view._id)),error:e=>this.error.set(e.error?.message||'Could not delete this view.')});}
 loadViews():void{this.features.savedViews().subscribe({next:r=>this.savedViews.set(r.data||[]),error:()=>this.savedViews.set([])});}
 applyBulk():void{
  if(!this.selectedIds().length)return;
  const payload:{taskIds:string[];status?:string;priority?:string;deadline?:string|null;assignedUserIds?:string[]}={taskIds:this.selectedIds()};
  if(this.bulkStatus)payload.status=this.bulkStatus;if(this.bulkPriority)payload.priority=this.bulkPriority;
  if(this.bulkDeadline)payload.deadline=new Date(this.bulkDeadline+'T12:00:00').toISOString();
  if(this.bulkAssignees.length)payload.assignedUserIds=this.bulkAssignees;
  if(Object.keys(payload).length===1){this.error.set('Choose at least one bulk change.');return;}
  this.loading.set(true);
  this.features.bulkUpdate(payload).subscribe({next:r=>{const d=r.data;this.notice.set(`${d.updatedCount} task(s) updated. ${d.failedCount} failed.`);this.loading.set(false);this.selectedIds.set([]);this.bulkStatus='';this.bulkPriority='';this.bulkDeadline='';this.bulkAssignees=[];this.search();},error:e=>{this.loading.set(false);this.error.set(e.error?.message||'Bulk update failed.');}});
 }
 deleteSelected():void{
  if(!this.selectedIds().length)return;
  if(!window.confirm('Move the selected tasks to Trash?'))return;
  this.loading.set(true);this.features.bulkUpdate({taskIds:this.selectedIds(),action:'delete'}).subscribe({
   next:r=>{this.notice.set(`${r.data.updatedCount} task(s) moved to Trash. ${r.data.failedCount} failed.`);this.loading.set(false);this.selectedIds.set([]);this.search();},
   error:e=>{this.loading.set(false);this.error.set(e.error?.message||'Could not move tasks to Trash.');}
  });
 }
 exportCsv():void{
  this.fetchExportItems(items=>{
   const header=['title','description','status','priority','category','deadline','assignees'];
   const rows=[header,...items.map(task=>[task.title,task.description,task.status,task.priority,task.category,task.deadline||'',(task.assignedTo||[]).map(user=>user.fname+' '+user.lname).join('; ')])];
   const csv=rows.map(row=>row.map(value=>this.csvCell(String(value??''))).join(',')).join('\r\n');
   this.download(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}),'taskflow-tasks.csv');
  });
 }
 printPdf():void{
  this.fetchExportItems(items=>{
   const popup=window.open('','_blank');
   if(!popup){this.error.set('Your browser blocked the print window. Allow pop-ups and try again.');return;}
   popup.opener=null;
   const escape=(value:unknown)=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]||char));
   const rows=items.map(task=>'<tr><td>'+escape(task.title)+'</td><td>'+escape(task.status)+'</td><td>'+escape(task.priority)+'</td><td>'+escape(task.deadline||'—')+'</td><td>'+escape((task.assignedTo||[]).map(user=>user.fname+' '+user.lname).join(', ')||'Unassigned')+'</td></tr>').join('');
   popup.document.write('<!doctype html><html><head><title>TaskFlow task export</title><meta charset="utf-8"><style>body{font:12px Arial,sans-serif;padding:28px;color:#222}h1{font-size:22px}p{color:#666}table{width:100%;border-collapse:collapse;margin-top:22px}th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f2f2f2}tr{page-break-inside:avoid}@media print{body{padding:0}}</style></head><body><h1>TaskFlow – Task Export</h1><p>Generated '+new Date().toLocaleString()+' · '+items.length+' tasks</p><table><thead><tr><th>Task</th><th>Status</th><th>Priority</th><th>Due date</th><th>Assignees</th></tr></thead><tbody>'+rows+'</tbody></table><script>window.onload=()=>window.print()<\/script></body></html>');
   popup.document.close();
  });
 }
 private fetchExportItems(done:(items:TaskSearchItem[])=>void):void{
  this.loading.set(true);this.error.set('');
  this.features.searchTasks({...this.filters,page:1,limit:100}).subscribe({
   next:first=>{
    const pages=Math.min(first.data.pagination?.totalPages||1,10);
    const requests=Array.from({length:Math.max(0,pages-1)},(_,index)=>this.features.searchTasks({...this.filters,page:index+2,limit:100}));
    if(!requests.length){this.loading.set(false);done(first.data.items||[]);return;}
    forkJoin(requests).subscribe({
     next:rest=>{this.loading.set(false);if((first.data.pagination?.totalPages||1)>10)this.notice.set('Export limited to the first 1,000 matching tasks. Add filters to export a smaller result set.');done([...(first.data.items||[]),...rest.flatMap(result=>result.data.items||[])]);},
     error:e=>{this.loading.set(false);this.error.set(e.error?.message||'Could not load all export rows.');}
    });
   },
   error:e=>{this.loading.set(false);this.error.set(e.error?.message||'Could not export tasks.');}
  });
 }
 private csvCell(value:string):string{const safe=/^[\s\t\r]*[=+\-@]/.test(value)?"'"+value:value;return '"'+safe.replace(/"/g,'""')+'"';}
 private download(blob:Blob,name:string):void{const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=name;link.click();URL.revokeObjectURL(url);}
 importCsv(event:Event):void{
  const input=event.target as HTMLInputElement;const file=input.files?.[0];input.value='';if(!file)return;
  if(file.size>2*1024*1024){this.error.set('CSV file must be 2 MB or smaller.');return;}
  const reader=new FileReader();reader.onload=()=>{
   try{
    const rows=this.parseCsv(String(reader.result||''));if(rows.length<2)throw new Error('The CSV file has no task rows.');
    const headers=rows[0].map(value=>value.trim().toLowerCase());
    const titleIndex=headers.indexOf('title');if(titleIndex<0)throw new Error('CSV must include a title column.');
    const tasks=rows.slice(1).filter(row=>row.some(value=>value.trim())).map(row=>{
     const value=(key:string)=>{const index=headers.indexOf(key);return index>=0?row[index]||'':'';};
     return {title:row[titleIndex],description:value('description'),status:value('status'),priority:value('priority'),category:value('category'),deadline:value('deadline')||null};
    });
    if(tasks.length>100)throw new Error('Import is limited to 100 tasks per file.');
    this.loading.set(true);this.features.importTasks(tasks).subscribe({next:r=>{this.loading.set(false);this.notice.set(`${r.data.importedCount} task(s) imported. ${r.data.failedCount} row(s) failed.`);this.search();},error:e=>{this.loading.set(false);this.error.set(e.error?.message||'Import failed.');}});
   }catch(error){this.error.set(error instanceof Error?error.message:'Invalid CSV file.');}
  };reader.onerror=()=>this.error.set('Could not read the selected file.');reader.readAsText(file);
 }
 private parseCsv(input:string):string[][]{
  const rows:string[][]=[];let row:string[]=[];let cell='';let quoted=false;
  for(let i=0;i<input.length;i++){const char=input[i];if(char==='"'&&quoted&&input[i+1]==='"'){cell+='"';i++;}else if(char==='"'){quoted=!quoted;}else if(char===','&&!quoted){row.push(cell);cell='';}else if((char==='\n'||char==='\r')&&!quoted){if(char==='\r'&&input[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}else{cell+=char;}}
  row.push(cell);if(row.some(value=>value.length))rows.push(row);return rows;
 }

 statusLabel(value:string):string{return value==='not-started'?'Not started':value==='in-progress'?'In progress':'Done';}
 assigneeNames(task:TaskSearchItem):string{return (task.assignedTo||[]).map(user=>user.fname+' '+user.lname).join(', ')||'Unassigned';}
}
