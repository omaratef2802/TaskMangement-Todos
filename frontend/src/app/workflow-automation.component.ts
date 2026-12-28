import {CommonModule} from '@angular/common';
import {Component,OnInit,inject,signal} from '@angular/core';
import {ActivatedRoute,RouterLink} from '@angular/router';
import {ApiService} from './core/api.service';
import {WorkflowAction,WorkflowPriority,WorkflowRule,WorkflowTaskStatus,WorkflowTrigger} from './features.models';

@Component({
 standalone:true,
 selector:'app-workflow-automation',
 imports:[CommonModule,RouterLink],
 template:`
<div class="automation-page">
 <a class="back-link" [routerLink]="['/app/organizations',organizationId]"><i class="bi bi-arrow-left"></i> Back to organization</a>
 <header class="page-heading"><div><span class="eyebrow">WORKSPACE AUTOMATION</span><h1>Workflow rules</h1><p class="muted">Automate repetitive task actions with triggers, conditions and actions.</p></div></header>
 @if(error()){<div class="alert-error">{{error()}}</div>}
 @if(message()){<div class="alert-success">{{message()}}</div>}
 <section class="surface rule-builder">
  <div class="section-heading"><div><h2>Create a workflow</h2><p class="muted">Choose what starts the rule, optional conditions and the action to run.</p></div><span class="flow-label">Trigger <i class="bi bi-arrow-right"></i> Condition <i class="bi bi-arrow-right"></i> Action</span></div>
  <div class="builder-grid">
   <label class="field"><span>Rule name</span><input [value]="name()" (input)="name.set($any($event.target).value)" maxlength="80" placeholder="Example: Notify team when a task is done"></label>
   <label class="field"><span>Trigger</span><select [value]="trigger()" (change)="trigger.set($any($event.target).value)"><option value="task_created">When a task is created</option><option value="task_status_changed">When task status changes</option><option value="task_assigned">When a task is assigned</option></select></label>
   <label class="field"><span>Status condition <small>Optional</small></span><select [value]="conditionStatus()" (change)="conditionStatus.set($any($event.target).value)"><option value="">Any status</option><option value="not-started">Not started</option><option value="in-progress">In progress</option><option value="done">Completed</option></select></label>
   <label class="field"><span>Priority condition <small>Optional</small></span><select [value]="conditionPriority()" (change)="conditionPriority.set($any($event.target).value)"><option value="">Any priority</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
   <label class="field"><span>Action</span><select [value]="actionType()" (change)="actionType.set($any($event.target).value)"><option value="notify_creator">Notify task creator</option><option value="notify_assignees">Notify assigned teammates</option><option value="set_priority">Change task priority</option></select></label>
   @if(actionType()==='set_priority'){<label class="field"><span>New priority</span><select [value]="actionPriority()" (change)="actionPriority.set($any($event.target).value)"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>}
  </div>
  <div class="builder-footer"><p class="muted">Rules are scoped to this workspace. Only workspace managers and organization admins can manage them.</p><button class="btn-primary" [disabled]="saving()||name().trim().length<2" (click)="createRule()"><i class="bi bi-plus-lg"></i> {{saving()?'Creating…':'Create workflow'}}</button></div>
 </section>
 <section class="surface rules-panel">
  <div class="section-heading"><div><h2>Workspace rules</h2><p class="muted">{{rules().length}} automation rules configured</p></div><button class="btn-secondary small" (click)="load()" [disabled]="loading()"><i class="bi bi-arrow-clockwise"></i> Refresh</button></div>
  @if(loading()){<div class="empty-inline">Loading workflow rules…</div>}
  @else if(!rules().length){<div class="empty-state"><i class="bi bi-diagram-3"></i><h3>No workflows yet</h3><p>Create your first automation rule above.</p></div>}
  @else {
   @for(rule of rules();track rule._id){
    <article class="workflow-row">
     <div class="rule-icon"><i class="bi bi-lightning-charge"></i></div>
     <div class="rule-details"><div class="rule-title"><b>{{rule.name}}</b><span class="state-pill" [class.disabled]="!rule.enabled">{{rule.enabled?'Active':'Paused'}}</span></div>
      <p><span class="step">When</span> {{triggerLabel(rule.trigger)}}</p>
      @if(rule.conditions?.status||rule.conditions?.priority){<p><span class="step">Only if</span> {{conditionLabel(rule)}}</p>}
      <p><span class="step">Then</span> {{actionLabel(rule)}}</p>
     </div>
     <div class="rule-actions"><button class="btn-secondary small" (click)="toggleRule(rule)" [disabled]="savingId()===rule._id">{{rule.enabled?'Pause':'Enable'}}</button><button class="icon-button danger" title="Delete workflow" (click)="deleteRule(rule)" [disabled]="savingId()===rule._id"><i class="bi bi-trash3"></i></button></div>
    </article>
   }
  }
 </section>
</div>
`,
 styles:[`
.automation-page{max-width:1100px;margin:0 auto}.back-link{display:inline-flex;gap:8px;align-items:center;color:var(--muted);font-size:13px;text-decoration:none;margin-bottom:16px}.page-heading{margin-bottom:18px}.page-heading h1{font-size:25px;font-weight:780;margin:4px 0}.page-heading p{font-size:13px;margin:0}.surface{background:var(--surface,#fff);border:1px solid var(--border,#e8e8ef);border-radius:15px;padding:20px;box-shadow:0 4px 18px rgba(30,25,70,.035)}.rule-builder{margin-bottom:17px}.section-heading{display:flex;justify-content:space-between;align-items:center;gap:14px;margin-bottom:17px}.section-heading h2{font-size:17px;font-weight:750;margin:0 0 5px}.section-heading p{font-size:12px;margin:0}.flow-label{font-size:11px;color:#7455d9;background:rgba(112,82,220,.1);border-radius:20px;padding:8px 11px;white-space:nowrap}.flow-label i{margin:0 5px}.builder-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.field{display:grid;gap:7px;font-size:12px;font-weight:650}.field span{display:flex;align-items:center;gap:7px}.field small{font-size:10px;font-weight:500;color:var(--muted)}.field input,.field select{width:100%;min-width:0;border:1px solid var(--border);border-radius:9px;padding:11px 12px;background:var(--input-bg);color:inherit;font-size:13px;outline:none}.field input:focus,.field select:focus{border-color:#8065df;box-shadow:0 0 0 3px rgba(128,101,223,.12)}.builder-footer{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:17px;padding-top:15px;border-top:1px solid var(--border)}.builder-footer p{font-size:11px;margin:0}.rules-panel .section-heading{margin-bottom:4px}.workflow-row{display:flex;align-items:flex-start;gap:13px;padding:17px 0;border-top:1px solid var(--border)}.rule-icon{width:37px;height:37px;display:grid;place-items:center;border-radius:10px;background:rgba(112,82,220,.12);color:#7455d9;font-size:17px;flex-shrink:0}.rule-details{flex:1;min-width:0}.rule-title{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.rule-title b{font-size:13px}.state-pill{font-size:10px;color:#16865d;background:rgba(25,166,107,.12);padding:4px 8px;border-radius:20px}.state-pill.disabled{color:var(--muted);background:var(--border)}.rule-details p{font-size:12px;color:var(--muted);margin:7px 0 0}.step{display:inline-block;min-width:48px;color:#7455d9;font-size:10px;font-weight:750;text-transform:uppercase}.rule-actions{display:flex;align-items:center;gap:8px}.empty-state,.empty-inline{text-align:center;padding:30px;color:var(--muted)}.empty-state>i{font-size:27px;color:#7455d9}.empty-state h3{font-size:16px;color:var(--text);margin:10px 0 3px}.empty-state p{font-size:12px;margin:0}@media(max-width:700px){.section-heading{align-items:flex-start;flex-direction:column}.flow-label{white-space:normal}.builder-grid{grid-template-columns:1fr}.builder-footer{align-items:stretch;flex-direction:column}.builder-footer .btn-primary{width:100%}.workflow-row{flex-wrap:wrap}.rule-actions{width:100%;justify-content:flex-end}}
`]
})
export class WorkflowAutomationComponent implements OnInit {
 private readonly api=inject(ApiService);
 private readonly route=inject(ActivatedRoute);
 readonly rules=signal<WorkflowRule[]>([]);
 readonly loading=signal(true);
 readonly saving=signal(false);
 readonly savingId=signal('');
 readonly error=signal('');
 readonly message=signal('');
 readonly name=signal('');
 readonly trigger=signal<WorkflowTrigger>('task_status_changed');
 readonly conditionStatus=signal('');
 readonly conditionPriority=signal('');
 readonly actionType=signal<WorkflowAction>('notify_assignees');
 readonly actionPriority=signal<WorkflowPriority>('high');
 organizationId='';
 workspaceId='';
 ngOnInit():void{this.organizationId=this.route.snapshot.paramMap.get('organizationId')||'';this.workspaceId=this.route.snapshot.paramMap.get('workspaceId')||'';this.load();}
 load():void{if(!this.workspaceId)return;this.loading.set(true);this.error.set('');this.api.workflowRules(this.workspaceId).subscribe({next:r=>{this.rules.set(r.data||[]);this.loading.set(false);},error:e=>{this.error.set(e.error?.message||'Could not load workflow rules.');this.loading.set(false);}});}
 createRule():void{
  if(this.name().trim().length<2||!this.workspaceId)return;
  const conditions:{status?:WorkflowTaskStatus;priority?:WorkflowPriority}={};
  if(this.conditionStatus())conditions.status=this.conditionStatus() as WorkflowTaskStatus;
  if(this.conditionPriority())conditions.priority=this.conditionPriority() as WorkflowPriority;
  const action=this.actionType()==='set_priority'?{type:this.actionType(),priority:this.actionPriority()}:{type:this.actionType()};
  this.saving.set(true);this.error.set('');this.message.set('');
  this.api.createWorkflowRule(this.workspaceId,{name:this.name().trim(),trigger:this.trigger(),conditions,action,enabled:true}).subscribe({
   next:r=>{this.rules.update(items=>[r.data,...items]);this.name.set('');this.conditionStatus.set('');this.conditionPriority.set('');this.saving.set(false);this.message.set('Workflow created successfully.');},
   error:e=>{this.saving.set(false);this.error.set(e.error?.message||'Could not create workflow.');}
  });
 }
 toggleRule(rule:WorkflowRule):void{this.savingId.set(rule._id);this.error.set('');this.api.updateWorkflowRule(rule._id,{enabled:!rule.enabled}).subscribe({next:r=>{this.rules.update(items=>items.map(item=>item._id===rule._id?r.data:item));this.savingId.set('');},error:e=>{this.savingId.set('');this.error.set(e.error?.message||'Could not update workflow.');}});}
 deleteRule(rule:WorkflowRule):void{if(!confirm('Delete the workflow “'+rule.name+'”?'))return;this.savingId.set(rule._id);this.api.deleteWorkflowRule(rule._id).subscribe({next:()=>{this.rules.update(items=>items.filter(item=>item._id!==rule._id));this.savingId.set('');this.message.set('Workflow deleted.');},error:e=>{this.savingId.set('');this.error.set(e.error?.message||'Could not delete workflow.');}});}
 triggerLabel(trigger:WorkflowTrigger):string{return trigger==='task_created'?'a task is created':trigger==='task_assigned'?'a task is assigned':'a task status changes';}
 conditionLabel(rule:WorkflowRule):string{const parts:string[]=[];if(rule.conditions?.status)parts.push('status is '+this.statusLabel(rule.conditions.status));if(rule.conditions?.priority)parts.push('priority is '+rule.conditions.priority);return parts.join(' and ');}
 actionLabel(rule:WorkflowRule):string{if(rule.action.type==='notify_creator')return 'notify the task creator';if(rule.action.type==='notify_assignees')return 'notify assigned teammates';return 'set priority to '+(rule.action.priority||'medium');}
 statusLabel(status:WorkflowTaskStatus):string{return status==='done'?'completed':status==='in-progress'?'in progress':'not started';}
}
