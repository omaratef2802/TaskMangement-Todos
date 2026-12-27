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
    "import {ApiResponse,Attachment,ListQuery,NotificationItem,Todo,TodoActivity,TodoComment,TodoStats,User,Organization,Workspace,Project,PlatformOverview,PlatformActivity,PlatformListQuery,ApiPage} from './models';\nimport {WorkspaceWorkload,WorkflowRule,WorkflowAction,WorkflowPriority,WorkflowTaskStatus,WorkflowTrigger} from '../features.models';",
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
    "import {PlatformAdminComponent} from './platform-admin.component';\nimport {LandingComponent} from './landing.component';\nimport {PublicPageComponent} from './public-page.component';\nimport {WorkspaceWorkloadComponent} from './workspace-workload.component';\nimport {WorkflowAutomationComponent} from './workflow-automation.component';",
  );

  patchSource(
    path.join('src', 'app', 'app.routes.ts'),
    'WorkspaceWorkloadComponent',
    "{path:'organizations/:organizationId/workspaces/:workspaceId',component:TaskListComponent,data:{mode:'workspace'}},",
    "{path:'organizations/:organizationId/workspaces/:workspaceId/insights',component:WorkspaceWorkloadComponent},\n  {path:'organizations/:organizationId/workspaces/:workspaceId/automation',component:WorkflowAutomationComponent},\n  {path:'organizations/:organizationId/workspaces/:workspaceId',component:TaskListComponent,data:{mode:'workspace'}},",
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

  patchSource(
    path.join('src', 'index.html'),
    'TaskFlow — Projects, teams and workflows',
    '<title>TaskFlow</title>',
    '<title>TaskFlow — Projects, teams and workflows</title>',
  );

  patchSource(
    path.join('src', 'index.html'),
    'Organize projects, coordinate teams and automate everyday task workflows with TaskFlow.',
    '<meta name="description" content="TaskFlow helps you organize tasks, manage projects, and track progress in one simple workspace.">',
    '<meta name="description" content="Organize projects, coordinate teams and automate everyday task workflows with TaskFlow.">',
  );


  console.log('Restored ' + entries.length + ' original frontend files from the supplied ZIP.');
} finally {
  if (fs.existsSync(temporaryArchivePath)) {
    fs.unlinkSync(temporaryArchivePath);
  }
}
