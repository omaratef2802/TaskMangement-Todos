const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');

const chunksDirectory = path.join(__dirname, '.original-source');
const chunkNames = Array.from({ length: 11 }, (_, index) =>
  'part-' + String(index).padStart(2, '0'),
);

const encodedArchive = chunkNames
  .map((name) => fs.readFileSync(path.join(chunksDirectory, name), 'utf8').trim())
  .join('');

if (encodedArchive.length !== 82560) {
  throw new Error(
    'Original frontend archive is incomplete (' + encodedArchive.length + '/82560 characters).',
  );
}

const compressedArchive = Buffer.from(encodedArchive, 'base64');
const archiveHash = crypto.createHash('sha1').update(compressedArchive).digest('hex');

if (archiveHash !== '9f1b8444161e7d6b5c078e20452b2bf0ad3b0f00') {
  throw new Error('Original frontend archive integrity check failed.');
}

const archive = zlib.inflateSync(compressedArchive);
const temporaryArchivePath = path.join(__dirname, '.original-source.tar');

try {
  fs.writeFileSync(temporaryArchivePath, archive);

  const entries = execFileSync('tar', ['-tf', temporaryArchivePath], {
    encoding: 'utf8',
  })
    .split(/\r?\n/)
    .filter(Boolean);

  for (const entry of entries) {
    const normalized = path.posix.normalize(entry.replace(/\\/g, '/'));
    if (normalized.startsWith('/') || normalized === '..' || normalized.startsWith('../')) {
      throw new Error('Unsafe path in original frontend archive: ' + entry);
    }
  }

  execFileSync('tar', ['-xf', temporaryArchivePath, '-C', __dirname], {
    stdio: 'inherit',
  });

  const mainPath = path.join(__dirname, 'src', 'main.ts');
  let mainSource = fs.readFileSync(mainPath, 'utf8');

  if (!mainSource.includes('friendlyErrorInterceptor')) {
    const importLine = "import {authInterceptor} from './app/core/auth.interceptor';";
    const friendlyImport =
      "import {friendlyErrorInterceptor} from './app/core/friendly-error.interceptor';";

    if (!mainSource.includes(importLine)) {
      throw new Error('The original Angular bootstrap file did not match the expected source.');
    }

    mainSource = mainSource.replace(importLine, importLine + '\n' + friendlyImport);

    const interceptorList = 'withInterceptors([authInterceptor])';
    if (!mainSource.includes(interceptorList)) {
      throw new Error('Could not attach the friendly error handler to the HTTP client.');
    }

    mainSource = mainSource.replace(
      interceptorList,
      'withInterceptors([authInterceptor,friendlyErrorInterceptor])',
    );

    fs.writeFileSync(mainPath, mainSource);
  }

  // Re-apply notification count synchronization after restoring the original source archive.
  const patchSource = (relativePath, marker, find, replacement) => {
    const targetPath = path.join(__dirname, relativePath);
    let source = fs.readFileSync(targetPath, 'utf8');
    if (source.includes(marker)) return;
    if (!source.includes(find)) {
      throw new Error('Could not apply notification sync patch to ' + relativePath);
    }
    source = source.replace(find, replacement);
    fs.writeFileSync(targetPath, source);
  };

  patchSource(
    path.join('src', 'app', 'core', 'api.service.ts'),
    'notificationsChanged$',
    ' private readonly categoriesChanged=new Subject<void>();',
    ' private readonly categoriesChanged=new Subject<void>();\n private readonly notificationsChanged=new Subject<void>();\n readonly notificationsChanged$=this.notificationsChanged.asObservable();\n notifyNotificationsChanged():void{this.notificationsChanged.next();}',
  );

  patchSource(
    path.join('src', 'app', 'workspace.component.ts'),
    'this.notificationsChangedSubscription=this.api.notificationsChanged$',
    'this.api.profile().subscribe({next:r=>this.profile.set(r.data),error:()=>this.logout()});this.refreshUnread();this.refreshCategories();',
    'this.api.profile().subscribe({next:r=>this.profile.set(r.data),error:()=>this.logout()});this.refreshUnread();this.notificationsChangedSubscription=this.api.notificationsChanged$.subscribe(()=>this.refreshUnread());this.refreshCategories();',
  );

  patchSource(
    path.join('src', 'app', 'workspace.component.ts'),
    'notificationsChangedSubscription?:Subscription;',
    'private categoriesSubscription?:Subscription;',
    'private categoriesSubscription?:Subscription;private notificationsChangedSubscription?:Subscription;',
  );

  patchSource(
    path.join('src', 'app', 'workspace.component.ts'),
    'this.notificationsChangedSubscription?.unsubscribe()',
    'this.categoriesSubscription?.unsubscribe();this.todoChangesSubscription?.unsubscribe();',
    'this.categoriesSubscription?.unsubscribe();this.notificationsChangedSubscription?.unsubscribe();this.todoChangesSubscription?.unsubscribe();',
  );

  const notificationsPath = path.join(__dirname, 'src', 'app', 'personal-pages.component.ts');
  let notificationsSource = fs.readFileSync(notificationsPath, 'utf8');
  const notificationActions = [
    ["this.api.markNotificationRead(n._id).subscribe({next:()=>this.load()});",
     "this.api.markNotificationRead(n._id).subscribe({next:()=>{this.load();this.api.notifyNotificationsChanged();}});"],
    ["this.api.markAllNotificationsRead().subscribe({next:()=>this.load()});",
     "this.api.markAllNotificationsRead().subscribe({next:()=>{this.load();this.api.notifyNotificationsChanged();}});"],
    ["this.api.deleteNotification(n._id).subscribe({next:()=>this.load()});",
     "this.api.deleteNotification(n._id).subscribe({next:()=>{this.load();this.api.notifyNotificationsChanged();}});"],
    ["this.api.clearNotifications().subscribe({next:()=>this.load()});",
     "this.api.clearNotifications().subscribe({next:()=>{this.load();this.api.notifyNotificationsChanged();}});"],
  ];
  for (const [before, after] of notificationActions) {
    if (!notificationsSource.includes(after)) {
      if (!notificationsSource.includes(before)) {
        throw new Error('Could not apply notification action sync patch.');
      }
      notificationsSource = notificationsSource.replace(before, after);
    }
  }
  fs.writeFileSync(notificationsPath, notificationsSource);


  // Restore new TaskFlow frontend routes and service integrations after the original archive is extracted.
  patchSource(
    path.join('src', 'app', 'core', 'api.service.ts'),
    'workspaceWorkload(id:string)',
    "import {ApiResponse,Attachment,ListQuery,NotificationItem,Todo,TodoActivity,TodoComment,TodoStats,User,Organization,Workspace,Project,PlatformOverview,PlatformActivity,PlatformListQuery,ApiPage} from './models';",
    "import {ApiResponse,Attachment,ListQuery,NotificationItem,Todo,TodoActivity,TodoComment,TodoStats,User,Organization,Workspace,Project,PlatformOverview,PlatformActivity,PlatformListQuery,ApiPage} from './models';\nimport {WorkspaceWorkload,WorkflowRule,WorkflowAction,WorkflowPriority,WorkflowTaskStatus,WorkflowTrigger,PlanningTask,PlanningTimeEntry,TaskTemplate,WorkspacePlanning,WorkspaceReport,RecurrenceFrequency} from '../features.models';",
  );

  patchSource(
    path.join('src', 'app', 'core', 'api.service.ts'),
    'workflowRules(id:string)',
    " notifications(query:{page?:number;limit?:number;isRead?:boolean}={}):Observable<ApiResponse<NotificationItem[]>>",
    [
      " workspaceWorkload(id:string):Observable<ApiResponse<WorkspaceWorkload>>{return this.http.get<ApiResponse<WorkspaceWorkload>>(environment.apiUrl+'/organizations/workspaces/'+id+'/workload');}",
      " organizationPresence(id:string):Observable<ApiResponse<{organizationId:string;onlineUserIds:string[]}>>{return this.http.get<ApiResponse<{organizationId:string;onlineUserIds:string[]}>>(environment.apiUrl+'/organizations/'+id+'/presence');}",
      " workflowRules(id:string):Observable<ApiResponse<WorkflowRule[]>>{return this.http.get<ApiResponse<WorkflowRule[]>>(environment.apiUrl+'/workflows/workspaces/'+id);}",
      " createWorkflowRule(id:string,payload:{name:string;trigger:WorkflowTrigger;conditions?:{status?:WorkflowTaskStatus;priority?:WorkflowPriority};action:{type:WorkflowAction;priority?:WorkflowPriority};enabled?:boolean}):Observable<ApiResponse<WorkflowRule>>{return this.http.post<ApiResponse<WorkflowRule>>(environment.apiUrl+'/workflows/workspaces/'+id,payload);}",
      " updateWorkflowRule(id:string,payload:{name?:string;trigger?:WorkflowTrigger;conditions?:{status?:WorkflowTaskStatus;priority?:WorkflowPriority};action?:{type:WorkflowAction;priority?:WorkflowPriority};enabled?:boolean}):Observable<ApiResponse<WorkflowRule>>{return this.http.patch<ApiResponse<WorkflowRule>>(environment.apiUrl+'/workflows/'+id,payload);}",
      " deleteWorkflowRule(id:string):Observable<ApiResponse<{deleted:boolean}>>{return this.http.delete<ApiResponse<{deleted:boolean}>>(environment.apiUrl+'/workflows/'+id);}",
      " workspacePlanning(id:string):Observable<ApiResponse<WorkspacePlanning>>{return this.http.get<ApiResponse<WorkspacePlanning>>(environment.apiUrl+'/planning/workspaces/'+id);}",
      " updateTaskSchedule(id:string,payload:{plannedStartAt?:string|null;deadline?:string|null;estimateMinutes?:number|null}):Observable<ApiResponse<PlanningTask>>{return this.http.patch<ApiResponse<PlanningTask>>(environment.apiUrl+'/planning/tasks/'+id+'/schedule',payload);}",
      " updateTaskDependencies(id:string,dependencies:string[]):Observable<ApiResponse<PlanningTask>>{return this.http.patch<ApiResponse<PlanningTask>>(environment.apiUrl+'/planning/tasks/'+id+'/dependencies',{dependencies});}",
      " createTaskTemplate(id:string,payload:{name:string;title:string;description:string;category:string;priority:'low'|'medium'|'high';estimateMinutes:number|null}):Observable<ApiResponse<TaskTemplate>>{return this.http.post<ApiResponse<TaskTemplate>>(environment.apiUrl+'/planning/workspaces/'+id+'/templates',payload);}",
      " deleteTaskTemplate(id:string):Observable<ApiResponse<{deleted:boolean}>>{return this.http.delete<ApiResponse<{deleted:boolean}>>(environment.apiUrl+'/planning/templates/'+id);}",
      " applyTaskTemplate(id:string,payload:{plannedStartAt?:string;deadline?:string}={}):Observable<ApiResponse<PlanningTask>>{return this.http.post<ApiResponse<PlanningTask>>(environment.apiUrl+'/planning/templates/'+id+'/apply',payload);}",
      " configureTaskRecurrence(id:string,payload:{enabled:boolean;frequency?:RecurrenceFrequency;interval?:number;endsAt?:string}):Observable<ApiResponse<PlanningTask>>{return this.http.patch<ApiResponse<PlanningTask>>(environment.apiUrl+'/planning/tasks/'+id+'/recurrence',payload);}",
      " generateDueRecurringTasks(id:string):Observable<ApiResponse<{createdCount:number;tasks:PlanningTask[]}>>{return this.http.post<ApiResponse<{createdCount:number;tasks:PlanningTask[]}>>(environment.apiUrl+'/planning/workspaces/'+id+'/recurring/generate',{});}",
      " workspaceReport(id:string,query:{from?:string;to?:string}={}):Observable<ApiResponse<WorkspaceReport>>{return this.http.get<ApiResponse<WorkspaceReport>>(environment.apiUrl+'/planning/workspaces/'+id+'/reports',{params:this.params(query)});}",
      " startTimer(id:string):Observable<ApiResponse<PlanningTimeEntry>>{return this.http.post<ApiResponse<PlanningTimeEntry>>(environment.apiUrl+'/planning/tasks/'+id+'/timer/start',{});}",
      " stopTimer(taskId?:string):Observable<ApiResponse<PlanningTimeEntry>>{return this.http.post<ApiResponse<PlanningTimeEntry>>(environment.apiUrl+'/planning/timer/stop',taskId?{taskId}:{});}",
      " notifications(query:{page?:number;limit?:number;isRead?:boolean}={}):Observable<ApiResponse<NotificationItem[]>>"
    ].join("\n"),
  );

  const socketServicePath = path.join(__dirname, 'src', 'app', 'core', 'socket.service.ts');
  let socketServiceSource = fs.readFileSync(socketServicePath, 'utf8');
  const socketPatches = [
    [
      '  private socket?: Socket;',
      '  private socket?: Socket;\n  private readonly joinedOrganizations = new Set<string>();\n  private heartbeatTimer?: number;',
      'joinedOrganizations = new Set'
    ],
    [
      '  readonly profileUpdated$ = new Subject<{ userId: string; image: string }>();',
      '  readonly profileUpdated$ = new Subject<{ userId: string; image: string }>();\n  readonly organizationPresence$ = new Subject<{ organizationId: string; onlineUserIds: string[] }>();',
      'organizationPresence$ = new Subject'
    ],
    [
      '    this.disconnect();',
      '    this.disconnect(false);',
      'this.disconnect(false)'
    ],
    [
      "    this.socket.on('connect', () => this.connected.set(true));",
      "    this.socket.on('connect', () => {\n      this.connected.set(true);\n      for (const organizationId of this.joinedOrganizations) this.socket?.emit('organization:join', { organizationId });\n      this.startHeartbeat();\n    });",
      'this.startHeartbeat();'
    ],
    [
      "    this.socket.on('disconnect', () => this.connected.set(false));",
      "    this.socket.on('disconnect', () => { this.connected.set(false); this.stopHeartbeat(); });",
      'this.stopHeartbeat();'
    ],
    [
      "    this.socket.on('profile:updated', (event: { userId: string; image: string }) => {\n      this.profileUpdated$.next(event);\n    });",
      "    this.socket.on('profile:updated', (event: { userId: string; image: string }) => {\n      this.profileUpdated$.next(event);\n    });\n\n    this.socket.on('organization:presence', (event: { organizationId: string; onlineUserIds: string[] }) => {\n      this.organizationPresence$.next(event);\n    });",
      'this.organizationPresence$.next(event)'
    ],
    [
      "  disconnect(): void {\n    this.socket?.removeAllListeners();\n    this.socket?.disconnect();\n    this.socket = undefined;\n    this.connected.set(false);\n  }",
      "  joinOrganization(organizationId: string): void {\n    if (!organizationId) return;\n    this.joinedOrganizations.add(organizationId);\n    this.socket?.emit('organization:join', { organizationId });\n  }\n\n  leaveOrganization(organizationId: string): void {\n    if (!organizationId) return;\n    this.joinedOrganizations.delete(organizationId);\n    this.socket?.emit('organization:leave', { organizationId });\n  }\n\n  private startHeartbeat(): void {\n    this.stopHeartbeat();\n    this.heartbeatTimer = window.setInterval(() => this.socket?.emit('presence:heartbeat'), 15000);\n  }\n\n  private stopHeartbeat(): void {\n    if (this.heartbeatTimer !== undefined) {\n      window.clearInterval(this.heartbeatTimer);\n      this.heartbeatTimer = undefined;\n    }\n  }\n\n  disconnect(clearOrganizations = true): void {\n    this.stopHeartbeat();\n    this.socket?.removeAllListeners();\n    this.socket?.disconnect();\n    this.socket = undefined;\n    this.connected.set(false);\n    if (clearOrganizations) this.joinedOrganizations.clear();\n  }",
      'joinOrganization(organizationId: string)'
    ]
  ];

  for (const [before, after, marker] of socketPatches) {
    if (!socketServiceSource.includes(marker)) {
      if (!socketServiceSource.includes(before)) {
        throw new Error('Could not apply live presence patch to socket.service.ts near ' + marker);
      }
      socketServiceSource = socketServiceSource.replace(before, after);
    }
  }
  fs.writeFileSync(socketServicePath, socketServiceSource);

  patchSource(
    path.join('src', 'app', 'app.routes.ts'),
    'LandingComponent',
    "import {PlatformAdminComponent} from './platform-admin.component';",
    "import {PlatformAdminComponent} from './platform-admin.component';\nimport {LandingComponent} from './landing.component';\nimport {PublicPageComponent} from './public-page.component';\nimport {WorkspaceWorkloadComponent} from './workspace-workload.component';\nimport {WorkflowAutomationComponent} from './workflow-automation.component';\nimport {WorkspacePlanningComponent} from './workspace-planning.component';",
  );

  patchSource(
    path.join('src', 'app', 'app.routes.ts'),
    'WorkspaceWorkloadComponent',
    "{path:'organizations/:organizationId/workspaces/:workspaceId',component:TaskListComponent,data:{mode:'workspace'}},",
    "{path:'organizations/:organizationId/workspaces/:workspaceId/plan',component:WorkspacePlanningComponent},\n  {path:'organizations/:organizationId/workspaces/:workspaceId/insights',component:WorkspaceWorkloadComponent},\n  {path:'organizations/:organizationId/workspaces/:workspaceId/automation',component:WorkflowAutomationComponent},\n  {path:'organizations/:organizationId/workspaces/:workspaceId',component:TaskListComponent,data:{mode:'workspace'}},",
  );

  patchSource(
    path.join('src', 'app', 'app.routes.ts'),
    "path:'about'",
    "{path:'',pathMatch:'full',redirectTo:'app'},\n {path:'**',redirectTo:'app'}",
    "{path:'',component:LandingComponent,pathMatch:'full'},\n {path:'about',component:PublicPageComponent,data:{page:'about'}},\n {path:'contact',component:PublicPageComponent,data:{page:'contact'}},\n {path:'faq',component:PublicPageComponent,data:{page:'faq'}},\n {path:'**',component:PublicPageComponent,data:{page:'not-found'}}",
  );

  patchSource(
    path.join('src', 'app', 'organization-detail.component.ts'),
    'workspace-shortcuts',
    '@for(ws of workspaces();track ws._id){<a class="surface workspace-card"',
    '@for(ws of workspaces();track ws._id){<div class="workspace-item"><a class="surface workspace-card"',
  );

  patchSource(
    path.join('src', 'app', 'organization-detail.component.ts'),
    "'/workspaces',ws._id,'automation'",
    '</span><i class="bi bi-arrow-up-right"></i></a>}</div>}',
    '</span><i class="bi bi-arrow-up-right"></i></a><div class="workspace-shortcuts"><a [routerLink]="[\'/app/organizations\',org._id,\'workspaces\',ws._id,\'insights\']"><i class="bi bi-graph-up-arrow"></i> Team workload</a><a [routerLink]="[\'/app/organizations\',org._id,\'workspaces\',ws._id,\'automation\']"><i class="bi bi-lightning-charge"></i> Workflows</a></div></div>}</div>}',
  );

  patchSource(
    path.join('src', 'app', 'organization-detail.component.ts'),
    '.workspace-shortcuts{display:flex',
    '.workspace-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:13px}',
    '.workspace-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:13px}.workspace-item{display:flex;flex-direction:column;gap:8px;min-width:0}.workspace-shortcuts{display:flex;gap:8px;flex-wrap:wrap}.workspace-shortcuts a{display:inline-flex;align-items:center;gap:5px;padding:7px 9px;border:1px solid var(--border);border-radius:8px;color:var(--muted);font-size:10px;text-decoration:none}.workspace-shortcuts a:hover{color:#8065df;border-color:#8065df}',
  );





  // Restore the workspace planning hub, keyboard command palette and first-run onboarding.
  const organizationDetailPath = path.join(__dirname, 'src', 'app', 'organization-detail.component.ts');
  let organizationDetailSource = fs.readFileSync(organizationDetailPath, 'utf8');
  if (!organizationDetailSource.includes("ws._id,'plan']")) {
    const shortcutAnchor = 'Workflows</a></div></div>}';
    if (!organizationDetailSource.includes(shortcutAnchor)) {
      throw new Error('Could not add the planning shortcut to workspace cards.');
    }
    organizationDetailSource = organizationDetailSource.replace(
      shortcutAnchor,
      "Workflows</a><a [routerLink]=\"['/app/organizations',org._id,'workspaces',ws._id,'plan']\"><i class=\"bi bi-calendar-range\"></i> Planning</a></div></div>}",
    );
    fs.writeFileSync(organizationDetailPath, organizationDetailSource);
  }

  const shellPath = path.join(__dirname, 'src', 'app', 'workspace.component.ts');
  let shell = fs.readFileSync(shellPath, 'utf8');
  if (!shell.includes('commandOpen=signal(false)')) {
    const stateAnchor = "readonly theme=inject(ThemeService);readonly i=inject(I18nService);";
    if (!shell.includes(stateAnchor)) throw new Error('Could not find the TaskFlow shell state insertion point.');
    shell = shell.replace(
      stateAnchor,
      "readonly theme=inject(ThemeService);readonly i=inject(I18nService);readonly commandOpen=signal(false);readonly commandQuery=signal('');readonly onboardingOpen=signal(false);",
    );
    shell = shell.replace('class="side-search" data-cmdk', 'class="side-search" data-cmdk (click)="openCommand()"');
    shell = shell.replace('class="cmdk-btn" data-cmdk', 'class="cmdk-btn" data-cmdk (click)="openCommand()"');

    const profileAnchor = 'this.api.profile().subscribe({next:r=>this.profile.set(r.data),error:()=>this.logout()});';
    if (!shell.includes(profileAnchor)) throw new Error('Could not find the TaskFlow profile initialization point.');
    shell = shell.replace(
      profileAnchor,
      "this.api.profile().subscribe({next:r=>{this.profile.set(r.data);try{this.onboardingOpen.set(localStorage.getItem('tf_onboarding_'+r.data._id)!=='1');}catch{}},error:()=>this.logout()});",
    );

    const keyAnchor = "@HostListener('document:keydown',['$event']) onKey(e:KeyboardEvent):void{const t=e.target as HTMLElement;";
    if (!shell.includes(keyAnchor)) throw new Error('Could not find the TaskFlow keyboard shortcut handler.');
    const methods = [
      "  openCommand():void{this.commandQuery.set('');this.commandOpen.set(true);this.closeMenu();}",
      " closeCommand():void{this.commandOpen.set(false);this.commandQuery.set('');}",
      " commands():{label:string;path:string;icon:string;keywords:string}[]{const all=[{label:'Overview',path:'/app',icon:'bi-grid',keywords:'home dashboard'},{label:'Tasks',path:'/app/tasks',icon:'bi-list-task',keywords:'todo work'},{label:'Assigned to me',path:'/app/assigned',icon:'bi-inbox',keywords:'inbox tasks'},{label:'Calendar',path:'/app/calendar',icon:'bi-calendar3',keywords:'schedule dates'},{label:'Organizations',path:'/app/organizations',icon:'bi-building',keywords:'teams workspaces'},{label:'Notifications',path:'/app/notifications',icon:'bi-bell',keywords:'alerts'},{label:'Profile',path:'/app/profile',icon:'bi-person',keywords:'account settings'}];const q=this.commandQuery().trim().toLowerCase();return all.filter(item=>(item.label+' '+item.keywords).toLowerCase().includes(q));}",
      " runCommand(path:string):void{this.closeCommand();this.router.navigateByUrl(path);}",
      " dismissOnboarding():void{try{const id=this.profile()?._id;if(id)localStorage.setItem('tf_onboarding_'+id,'1');}catch{}this.onboardingOpen.set(false);}",
      " @HostListener('document:keydown',['$event']) onKey(e:KeyboardEvent):void{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();this.openCommand();return;}if(e.key==='Escape'&&this.commandOpen()){this.closeCommand();return;}const t=e.target as HTMLElement;"
    ].join('\n');
    shell = shell.replace(keyAnchor, methods);

    const endMarker = '</div>\n</main></div>' + String.fromCharCode(96) + '})';
    if (!shell.includes(endMarker)) throw new Error('Could not find the TaskFlow shell template end marker.');
    const overlay = [
      '</div>',
      '@if(commandOpen()){<div class="tf-overlay" (click)="closeCommand()"><section class="tf-command" role="dialog" aria-modal="true" aria-label="Command palette" (click)="$event.stopPropagation()"><div class="tf-command-search"><i class="bi bi-search"></i><input autofocus placeholder="Search pages and actions…" [value]="commandQuery()" (input)="commandQuery.set($any($event.target).value)"><kbd>ESC</kbd></div><div class="tf-command-label">NAVIGATION</div>@for(item of commands();track item.path){<button class="tf-command-item" (click)="runCommand(item.path)"><i class="bi" [ngClass]="item.icon"></i><span>{{item.label}}</span><kbd>↵</kbd></button>}@if(!commands().length){<p class="tf-command-empty">No matching destination.</p>}</section></div>}',
      '@if(onboardingOpen()){<div class="tf-overlay"><section class="tf-onboarding" role="dialog" aria-modal="true" aria-labelledby="tf-welcome-title"><button class="tf-onboarding-close" (click)="dismissOnboarding()" aria-label="Close">×</button><span class="tf-onboarding-mark"><i class="bi bi-check2"></i></span><span class="eyebrow">WELCOME TO TASKFLOW</span><h2 id="tf-welcome-title">Let&#39;s get your workspace moving.</h2><p>Start with a few simple steps. You can return to any section whenever you need it.</p><a routerLink="/app/organizations" (click)="dismissOnboarding()"><i class="bi bi-people"></i><span><b>Set up your team</b><small>Create an organization and invite teammates.</small></span><i class="bi bi-arrow-up-right"></i></a><a routerLink="/app/tasks" (click)="dismissOnboarding()"><i class="bi bi-list-check"></i><span><b>Add your first tasks</b><small>Break work into clear actions and deadlines.</small></span><i class="bi bi-arrow-up-right"></i></a><a routerLink="/app/calendar" (click)="dismissOnboarding()"><i class="bi bi-calendar3"></i><span><b>Plan your week</b><small>See what is coming up and what is overdue.</small></span><i class="bi bi-arrow-up-right"></i></a><button class="btn-primary" (click)="dismissOnboarding()">Explore TaskFlow</button></section></div>}',
      '</main></div>' + String.fromCharCode(96) + '})',
    ].join('\n');
    shell = shell.replace(endMarker, overlay);
    fs.writeFileSync(shellPath, shell);

    const stylesPath = path.join(__dirname, 'src', 'styles.css');
    let styles = fs.readFileSync(stylesPath, 'utf8');
    if (!styles.includes('/* TaskFlow command palette and first-run guide */')) {
      const extraStyles = [
        '/* TaskFlow command palette and first-run guide */',
        '.tf-overlay{position:fixed;inset:0;z-index:1200;background:rgba(17,14,32,.58);backdrop-filter:blur(7px);display:flex;align-items:flex-start;justify-content:center;padding:14vh 18px 20px}',
        '.tf-command,.tf-onboarding{width:min(560px,100%);background:var(--surface,#fff);border:1px solid var(--border,#e7e5ef);border-radius:18px;box-shadow:0 28px 90px rgba(0,0,0,.3);padding:15px;color:var(--text,#27243a)}',
        '.tf-command-search{display:flex;gap:10px;align-items:center;padding:8px 9px;border-bottom:1px solid var(--border)}.tf-command-search input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:inherit;font-size:14px}',
        '.tf-command-search kbd,.tf-command-item kbd{font-size:9px;color:var(--muted);border:1px solid var(--border);border-radius:5px;padding:3px 6px}.tf-command-label{font-size:9px;font-weight:800;letter-spacing:1px;color:var(--muted);padding:15px 8px 7px}',
        '.tf-command-item{display:flex;align-items:center;gap:11px;width:100%;padding:10px;border:0;border-radius:9px;background:transparent;text-align:left;color:inherit;cursor:pointer;font-size:12px}.tf-command-item:hover{background:var(--surface-2,#f1eff8)}.tf-command-item i{color:#8065df}.tf-command-item span{flex:1}.tf-command-empty{padding:14px;color:var(--muted);font-size:12px}',
        '.tf-onboarding{position:relative;max-width:500px;padding:27px}.tf-onboarding-close{position:absolute;right:14px;top:12px;border:0;background:none;font-size:24px;color:var(--muted)}.tf-onboarding-mark{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:#8065df;color:#fff;font-size:22px;margin-bottom:18px}',
        '.tf-onboarding h2{font-size:24px;margin:7px 0}.tf-onboarding>p{font-size:12px;line-height:1.6;color:var(--muted);margin-bottom:18px}.tf-onboarding>a{display:flex;align-items:center;gap:11px;padding:11px 0;border-top:1px solid var(--border);text-decoration:none;color:inherit}',
        '.tf-onboarding>a>i:first-child{width:34px;height:34px;display:grid;place-items:center;border-radius:10px;background:var(--surface-2);color:#8065df}.tf-onboarding>a span{flex:1}.tf-onboarding>a b,.tf-onboarding>a small{display:block}.tf-onboarding>a b{font-size:11px}.tf-onboarding>a small{font-size:9px;color:var(--muted);margin-top:3px}.tf-onboarding>.btn-primary{margin-top:15px;width:100%}',
        '@media(max-width:560px){.tf-overlay{padding-top:10vh}.tf-onboarding h2{font-size:20px}}'
      ].join('\n');
      fs.appendFileSync(stylesPath, '\n' + extraStyles + '\n');
    }
  }




  // Enforce a single platform-wide Super Admin after each frontend source restore.
  patchSource(
    path.join('src', 'app', 'core', 'api.service.ts'),
    'setupKey:string}):Observable<ApiResponse<User>>',
    " setupFirstAdmin(payload:{fname:string;lname:string;username:string;mail:string;password:string}):Observable<ApiResponse<User>>",
    " setupFirstAdmin(payload:{fname:string;lname:string;username:string;mail:string;password:string;setupKey:string}):Observable<ApiResponse<User>>",
  );

  patchSource(
    path.join('src', 'app', 'core', 'auth.guard.ts'),
    "response.data.platformRole==='superAdmin'?true",
    "map(response=>response.data.role==='Admin'||response.data.platformRole==='platformAdmin'||response.data.platformRole==='superAdmin'?true:router.createUrlTree(['/app'])),",
    "map(response=>response.data.platformRole==='superAdmin'?true:router.createUrlTree(['/app'])),",
  );
  patchSource(
    path.join('src', 'app', 'app.routes.ts'),
    "import {authGuard,superAdminGuard,guestGuard}",
    "import {authGuard,adminGuard,superAdminGuard,guestGuard} from './core/auth.guard';",
    "import {authGuard,superAdminGuard,guestGuard} from './core/auth.guard';",
  );
  patchSource(
    path.join('src', 'app', 'app.routes.ts'),
    "import {ProfileComponent} from './account-pages.component';",
    "import {ProfileComponent,AdminComponent} from './account-pages.component';",
    "import {ProfileComponent} from './account-pages.component';",
  );
  patchSource(
    path.join('src', 'app', 'app.routes.ts'),
    "{path:'admin',component:PlatformAdminComponent,canActivate:[superAdminGuard]}",
    "{path:'admin',component:AdminComponent,canActivate:[adminGuard]},",
    "{path:'admin',component:PlatformAdminComponent,canActivate:[superAdminGuard]},",
  );
  patchSource(
    path.join('src', 'app', 'workspace.component.ts'),
    'isAdmin():boolean{return false;}',
    "isAdmin():boolean{return this.profile()?.role==='Admin'||this.profile()?.platformRole==='platformAdmin'||this.profile()?.platformRole==='superAdmin';}",
    'isAdmin():boolean{return false;}',
  );

  const setupAdminPath = path.join(__dirname, 'src', 'app', 'setup-admin.component.ts');
  let setupAdminSource = fs.readFileSync(setupAdminPath, 'utf8');
  setupAdminSource = setupAdminSource.replace(/<span class="eyebrow">[^<]*<\/span>/, '<span class="eyebrow">PLATFORM SUPER ADMIN SETUP</span>');
  setupAdminSource = setupAdminSource.replace(/<h1>[\s\S]*?<\/h1>/, '<h1>Create the platform Super Admin</h1>');
  setupAdminSource = setupAdminSource.replace(/<p class="muted">[\s\S]*?<\/p>/, '<p class="muted">This creates the single account with control over the entire TaskFlow platform. The setup key is configured privately on the backend.</p>');
  setupAdminSource = setupAdminSource.replace(/<div class="alert-success">[\s\S]*?<\/div>/, '<div class="alert-success">Platform Super Admin created. You can now sign in.</div>');
  if (!setupAdminSource.includes('formControlName="setupKey"')) {
    const passwordInput = /(<input type="password" formControlName="password"[^>]*>)/;
    if (!passwordInput.test(setupAdminSource)) throw new Error('Could not add the private Super Admin setup key input.');
    setupAdminSource = setupAdminSource.replace(passwordInput, '$1\n            <label>Private platform setup key</label><input type="password" formControlName="setupKey" placeholder="Enter the server-configured setup key" autocomplete="off">');
  }
  if (!setupAdminSource.includes('setupKey:')) {
    const passwordControl = /(password:\s*\[[^\n]+\]),?/;
    if (!passwordControl.test(setupAdminSource)) throw new Error('Could not add the Super Admin setup key form control.');
    setupAdminSource = setupAdminSource.replace(passwordControl, "$1,\n    setupKey: ['', [Validators.required, Validators.minLength(16)]]");
  }
  setupAdminSource = setupAdminSource.replace(/Creating administrator…/g, 'Creating Super Admin…');
  setupAdminSource = setupAdminSource.replace(/Create first administrator/g, 'Create Super Admin');
  setupAdminSource = setupAdminSource.replace(/After this account is created, first-time setup is permanently closed\./g, 'Only one platform Super Admin can exist. Keep the setup key secret and remove it from the backend environment after setup.');
  if (!setupAdminSource.includes('formControlName="setupKey"') || !setupAdminSource.includes('setupKey:')) {
    throw new Error('The Super Admin setup form is missing its protected setup key.');
  }
  fs.writeFileSync(setupAdminPath, setupAdminSource);

  const platformAdminPath = path.join(__dirname, 'src', 'app', 'platform-admin.component.ts');
  let platformAdminSource = fs.readFileSync(platformAdminPath, 'utf8');
  platformAdminSource = platformAdminSource.replace(/import \{FormBuilder,ReactiveFormsModule,Validators\} from '@angular\/forms';\r?\n/, '');
  platformAdminSource = platformAdminSource.replace('imports:[CommonModule,DatePipe,ReactiveFormsModule]', 'imports:[CommonModule,DatePipe]');
  platformAdminSource = platformAdminSource.replace('Manage organizations, users, platform administrators and audit activity.', 'Manage every organization and user across the platform. Organization admins remain scoped to their own organizations.');
  const legacyAdminTab = "<button [class.active]=\"tab()==='admins'\" (click)=\"tab.set('admins')\">Platform Admins</button>";
  platformAdminSource = platformAdminSource.replace(legacyAdminTab, '');
  platformAdminSource = platformAdminSource.replace("tab()==='activity'?'Platform audit log':'Platform administrator creation'", "'Platform audit log'");
  platformAdminSource = platformAdminSource.replace('Use the form above to create a Platform Admin.', 'No platform activity recorded yet.');
  platformAdminSource = platformAdminSource.replace("<span class=\"role-pill\">{{user.platformRole||user.role||'user'}}</span>", '<span class="role-pill">{{roleLabel(user)}}</span>');
  platformAdminSource = platformAdminSource.replace('private readonly api=inject(ApiService);private readonly fb=inject(FormBuilder);', 'private readonly api=inject(ApiService);');
  platformAdminSource = platformAdminSource.replace("readonly loading=signal(false);readonly busy=signal(false);readonly error=signal('');", "readonly loading=signal(false);readonly error=signal('');");
  platformAdminSource = platformAdminSource.replace("readonly tab=signal<'organizations'|'users'|'admins'|'activity'>('organizations');", "readonly tab=signal<'organizations'|'users'|'activity'>('organizations');");
  platformAdminSource = platformAdminSource.replace("actor(value:unknown):string{", "roleLabel(user:User):string{return user.platformRole==='superAdmin'?'Super Admin':user.platformRole==='platformAdmin'?'Legacy Admin (restricted)':'User';}\n actor(value:unknown):string{");
  const legacyAdminSectionStart = platformAdminSource.indexOf("@if(tab()==='admins'){");
  const legacyAdminSectionEnd = platformAdminSource.indexOf('\n<section class="surface platform-table">', legacyAdminSectionStart);
  if (legacyAdminSectionStart >= 0 && legacyAdminSectionEnd > legacyAdminSectionStart) {
    platformAdminSource = platformAdminSource.slice(0, legacyAdminSectionStart) + platformAdminSource.slice(legacyAdminSectionEnd + 1);
  }
  platformAdminSource = platformAdminSource.replace(/\n readonly adminForm=this\.fb\.nonNullable\.group\(\{[^\n]*\}\);\n/, '\n');
  platformAdminSource = platformAdminSource.replace(/\n createAdmin\(\):void\{[^\n]*\}\n reloadOverviewOnly/, '\n reloadOverviewOnly');
  if (platformAdminSource.includes('FormBuilder') || platformAdminSource.includes('Platform Admins</button>') || platformAdminSource.includes("tab()==='admins'")) {
    throw new Error('Legacy Platform Admin management is still present in the restored source.');
  }
  fs.writeFileSync(platformAdminPath, platformAdminSource);


  const metadataPath = path.join(__dirname, 'src', 'index.html');
  let metadata = fs.readFileSync(metadataPath, 'utf8');

  const upsertMetadataTag = (pattern, replacement) => {
    if (pattern.test(metadata)) {
      metadata = metadata.replace(pattern, replacement);
    } else {
      metadata = metadata.replace('</head>', '  ' + replacement + '\n</head>');
    }
  };

  upsertMetadataTag(
    /<title>[\s\S]*?<\/title>/,
    '<title>TaskFlow Hub — Organize work. Stay in flow.</title>',
  );
  upsertMetadataTag(
    /<meta name="description"[^>]*>/,
    '<meta name="description" content="TaskFlow Hub brings your tasks, projects, calendar, and team collaboration together in one organized workspace.">',
  );
  upsertMetadataTag(
    /<meta name="application-name"[^>]*>/,
    '<meta name="application-name" content="TaskFlow Hub">',
  );
  upsertMetadataTag(
    /<meta name="theme-color"[^>]*>/,
    '<meta name="theme-color" content="#15102f">',
  );
  upsertMetadataTag(
    /<meta name="robots"[^>]*>/,
    '<meta name="robots" content="index, follow">',
  );
  upsertMetadataTag(
    /<link rel="canonical"[^>]*>/,
    '<link rel="canonical" href="https://taskflow-hub-app.vercel.app/">',
  );

  const socialMetadata = [
    [/\<meta property="og:type"[^>]*\>/, '<meta property="og:type" content="website">'],
    [/\<meta property="og:site_name"[^>]*\>/, '<meta property="og:site_name" content="TaskFlow Hub">'],
    [/\<meta property="og:title"[^>]*\>/, '<meta property="og:title" content="TaskFlow Hub — Organize work. Stay in flow.">'],
    [/\<meta property="og:description"[^>]*\>/, '<meta property="og:description" content="Plan projects, manage tasks, coordinate with your team, and keep work moving with TaskFlow Hub.">'],
    [/\<meta property="og:url"[^>]*\>/, '<meta property="og:url" content="https://taskflow-hub-app.vercel.app/">'],
    [/\<meta property="og:image"[^>]*\>/, '<meta property="og:image" content="https://taskflow-hub-app.vercel.app/og-image.jpg?v=6">'],
    [/\<meta property="og:image:secure_url"[^>]*\>/, '<meta property="og:image:secure_url" content="https://taskflow-hub-app.vercel.app/og-image.jpg?v=6">'],
    [/\<meta property="og:image:type"[^>]*\>/, '<meta property="og:image:type" content="image/jpeg">'],
    [/\<meta property="og:image:width"[^>]*\>/, '<meta property="og:image:width" content="400">'],
    [/\<meta property="og:image:height"[^>]*\>/, '<meta property="og:image:height" content="210">'],
    [/\<meta property="og:image:alt"[^>]*\>/, '<meta property="og:image:alt" content="TaskFlow Hub — Organize work. Stay in flow. A modern workspace for tasks, projects, calendars, and team collaboration.">'],
    [/\<meta property="og:locale"[^>]*\>/, '<meta property="og:locale" content="en_US">'],
    [/\<meta name="twitter:card"[^>]*\>/, '<meta name="twitter:card" content="summary_large_image">'],
    [/\<meta name="twitter:title"[^>]*\>/, '<meta name="twitter:title" content="TaskFlow Hub — Organize work. Stay in flow.">'],
    [/\<meta name="twitter:description"[^>]*\>/, '<meta name="twitter:description" content="Plan projects, manage tasks, coordinate with your team, and keep work moving with TaskFlow Hub.">'],
    [/\<meta name="twitter:image"[^>]*\>/, '<meta name="twitter:image" content="https://taskflow-hub-app.vercel.app/og-image.jpg?v=6">'],
    [/\<meta name="twitter:image:alt"[^>]*\>/, '<meta name="twitter:image:alt" content="TaskFlow Hub productivity workspace preview">'],
  ];

  for (const [pattern, replacement] of socialMetadata) {
    upsertMetadataTag(pattern, replacement);
  }

  // The original source archive can restore an outdated favicon link.
  // Remove legacy browser-tab icon links and enforce the current TaskFlow icon.
  metadata = metadata.replace(
    /<link\b(?=[^>]*\brel=["'](?:shortcut\s+)?icon["'])[^>]*>\s*/gi,
    '',
  );
  metadata = metadata.replace(
    '</head>',
    '  <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=3">\n</head>',
  );

  fs.writeFileSync(metadataPath, metadata);

  // Keep the custom TaskFlow brand icon after the original source archive is restored.
  const faviconPath = path.join(__dirname, 'src', 'favicon.svg');
  const taskflowFavicon = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\">\n  <defs>\n    <linearGradient id=\"bg\" x1=\"12\" y1=\"10\" x2=\"116\" y2=\"120\" gradientUnits=\"userSpaceOnUse\">\n      <stop stop-color=\"#211347\"/>\n      <stop offset=\"1\" stop-color=\"#0D102B\"/>\n    </linearGradient>\n    <linearGradient id=\"purple\" x1=\"27\" y1=\"18\" x2=\"95\" y2=\"110\" gradientUnits=\"userSpaceOnUse\">\n      <stop stop-color=\"#E5A0FF\"/>\n      <stop offset=\".48\" stop-color=\"#A34BFF\"/>\n      <stop offset=\"1\" stop-color=\"#6632E8\"/>\n    </linearGradient>\n    <linearGradient id=\"check\" x1=\"52\" y1=\"77\" x2=\"103\" y2=\"42\" gradientUnits=\"userSpaceOnUse\">\n      <stop stop-color=\"#2563EB\"/>\n      <stop offset=\"1\" stop-color=\"#67E8F9\"/>\n    </linearGradient>\n    <filter id=\"glow\" x=\"-30%\" y=\"-30%\" width=\"160%\" height=\"160%\">\n      <feGaussianBlur stdDeviation=\"3\" result=\"blur\"/>\n      <feMerge><feMergeNode in=\"blur\"/><feMergeNode in=\"SourceGraphic\"/></feMerge>\n    </filter>\n  </defs>\n  <rect width=\"128\" height=\"128\" rx=\"30\" fill=\"url(#bg)\"/>\n  <path d=\"M48 22h32a8 8 0 0 1 8 8v5h7a9 9 0 0 1 9 9v56a9 9 0 0 1-9 9H33a9 9 0 0 1-9-9V44a9 9 0 0 1 9-9h7v-5a8 8 0 0 1 8-8Z\" fill=\"none\" stroke=\"url(#purple)\" stroke-width=\"8\" stroke-linejoin=\"round\"/>\n  <path d=\"M45 52h28M45 68h21\" fill=\"none\" stroke=\"#D8C7FF\" stroke-width=\"6\" stroke-linecap=\"round\" opacity=\".9\"/>\n  <path d=\"m48 83 15 14 35-39\" fill=\"none\" stroke=\"url(#check)\" stroke-width=\"12\" stroke-linecap=\"round\" stroke-linejoin=\"round\" filter=\"url(#glow)\"/>\n  <path d=\"M14 55h8M13 72h9M15 89h8\" stroke=\"#9B5CFF\" stroke-width=\"5\" stroke-linecap=\"round\"/>\n  <path d=\"M102 19 105 27 113 30 105 33 102 41 99 33 91 30 99 27Z\" fill=\"#DDA2FF\"/>\n</svg>";
  fs.writeFileSync(faviconPath, taskflowFavicon);

  console.log('Restored ' + entries.length + ' original frontend files from the supplied ZIP.');
} finally {
  if (fs.existsSync(temporaryArchivePath)) {
    fs.unlinkSync(temporaryArchivePath);
  }
}
