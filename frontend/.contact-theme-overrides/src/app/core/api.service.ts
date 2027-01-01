import {Injectable,inject} from '@angular/core';
import {HttpClient,HttpHeaders,HttpParams} from '@angular/common/http';
import {Observable,Subject} from 'rxjs';
import {environment} from '../../environments/environment';
import {ApiResponse,Pagination,Attachment,ListQuery,NotificationItem,Todo,TodoActivity,TodoComment,TodoStats,User,Organization,OrganizationInvitation,Workspace,Project,PlatformOverview,PlatformActivity,PlatformListQuery,PlatformUserDetails,PlatformOrganizationInspector,PlatformConversation,TaskTemplate,WorkflowRule,TimeEntry,ApiPage,ContactSubmission,ContactSubmissionResult,ContactMessage,ContactMessageQuery,ContactMessageStats,ContactMessageStatus} from './models';
import {WorkspaceWorkload,WorkflowRule as WorkspaceWorkflowRule,WorkflowAction,WorkflowPriority,WorkflowTaskStatus,WorkflowTrigger,PlanningTask,PlanningTimeEntry as WorkspacePlanningTimeEntry,TaskTemplate as WorkspaceTaskTemplate,WorkspacePlanning,WorkspaceReport,RecurrenceFrequency} from '../features.models';
@Injectable({providedIn:'root'})
export class ApiService{
 private readonly http=inject(HttpClient);
 private readonly categoriesChanged=new Subject<void>();
 private readonly notificationsChanged=new Subject<void>();
 readonly notificationsChanged$=this.notificationsChanged.asObservable();
 notifyNotificationsChanged():void{this.notificationsChanged.next();}
 private readonly todoChanged=new Subject<{todoId:string;action:string}>();
 readonly todoChanged$=this.todoChanged.asObservable();
 notifyTodoChanged(event:{todoId:string;action:string}):void{this.todoChanged.next(event);this.categoriesChanged.next();}
 readonly categoriesChanged$=this.categoriesChanged.asObservable();
 notifyCategoriesChanged():void{this.categoriesChanged.next();}
 private readonly users=environment.apiUrl+'/user';
 private readonly todos=environment.apiUrl+'/todo';
 private readonly notificationsUrl=environment.apiUrl+'/notifications';
 private params(query:object):HttpParams{
  let params=new HttpParams();for(const [key,value] of Object.entries(query))if(value!==undefined&&value!=='')params=params.set(key,String(value));return params;
 }
 private resetHeaders(token:string):HttpHeaders{return new HttpHeaders({Authorization:token});}
 login(mail:string,password:string):Observable<ApiResponse<string>>{return this.http.post<ApiResponse<string>>(this.users+'/login',{mail,password});}
 register(payload:{fname:string;lname:string;username:string;mail:string;password:string}):Observable<ApiResponse<User>>{return this.http.post<ApiResponse<User>>(this.users+'/signin',payload);}
 forgotPassword(mail:string):Observable<ApiResponse<string>>{return this.http.post<ApiResponse<string>>(this.users+'/forgetPassword',{mail});}
 verifyOtp(otp:string,token:string):Observable<ApiResponse<string>>{return this.http.post<ApiResponse<string>>(this.users+'/verifyOTP',{otp},{headers:this.resetHeaders(token)});}
 resetPassword(newPassword:string,token:string):Observable<ApiResponse<unknown>>{return this.http.patch<ApiResponse<unknown>>(this.users+'/resetPassword',{newPassword},{headers:this.resetHeaders(token)});}
 profile():Observable<ApiResponse<User>>{return this.http.get<ApiResponse<User>>(this.users+'/MyProfile');}
 updateProfile(payload:Partial<Pick<User,'fname'|'lname'|'username'|'jobTitle'|'aboutMe'>>):Observable<ApiResponse<User>>{return this.http.patch<ApiResponse<User>>(this.users+'/updateProfile',payload);}
 updatePassword(currentPassword:string,newPassword:string,confirmPassword:string):Observable<ApiResponse<User>>{return this.http.patch<ApiResponse<User>>(this.users+'/updatePassword',{Password:currentPassword,newPassword,confirmPassword});}
 uploadProfileImage(file:File):Observable<ApiResponse<User>>{const body=new FormData();body.append('image',file);return this.http.patch<ApiResponse<User>>(this.users+'/uploadImage',body);}
 removeProfileImage():Observable<ApiResponse<User>>{return this.http.delete<ApiResponse<User>>(this.users+'/removeImage');}
 usersList(page=1,limit=20):Observable<ApiResponse<User[]>>{return this.http.get<ApiResponse<User[]>>(this.users+'/MyUsers',{params:this.params({page,limit})});}
 adminsList():Observable<ApiResponse<User[]>>{return this.http.get<ApiResponse<User[]>>(environment.apiUrl+'/admin/admins');}
 createAdmin(payload:{fname:string;lname:string;username:string;mail:string;password:string}):Observable<ApiResponse<User>>{return this.http.post<ApiResponse<User>>(environment.apiUrl+'/admin/create-admin',payload);}
 setupFirstAdmin(payload:{fname:string;lname:string;username:string;mail:string;password:string;setupKey:string}):Observable<ApiResponse<User>>{return this.http.post<ApiResponse<User>>(environment.apiUrl+'/admin/setup',payload);}
 setupFirstSuperAdmin(payload:{fname:string;lname:string;username:string;mail:string;password:string;setupKey?:string}):Observable<ApiResponse<User>>{return this.http.post<ApiResponse<User>>(environment.apiUrl+'/admin/setup-super-admin',payload);}
 platformOverview():Observable<ApiResponse<PlatformOverview>>{return this.http.get<ApiResponse<PlatformOverview>>(environment.apiUrl+'/platform/overview');}
 platformOrganizations(query:PlatformListQuery={}):Observable<ApiResponse<ApiPage<Organization>>>{return this.http.get<ApiResponse<ApiPage<Organization>>>(environment.apiUrl+'/platform/organizations',{params:this.params(query)});}
 setOrganizationStatus(id:string,status:'active'|'suspended'):Observable<ApiResponse<Organization>>{return this.http.patch<ApiResponse<Organization>>(environment.apiUrl+'/platform/organizations/'+id+'/status',{status});}
 platformUsers(query:PlatformListQuery={}):Observable<ApiResponse<ApiPage<User>>>{return this.http.get<ApiResponse<ApiPage<User>>>(environment.apiUrl+'/platform/users',{params:this.params(query)});}
 platformUserDetails(id:string):Observable<ApiResponse<PlatformUserDetails>>{return this.http.get<ApiResponse<PlatformUserDetails>>(environment.apiUrl+'/platform/users/'+encodeURIComponent(id));}

 platformCreateUser(payload:{fname:string;lname:string;username:string;mail:string;password:string;platformRole?:'user'|'platformAdmin'}):Observable<ApiResponse<User>>{return this.http.post<ApiResponse<User>>(environment.apiUrl+'/platform/users',payload);}
 platformUpdateUser(id:string,payload:Partial<User>&{password?:string}):Observable<ApiResponse<User>>{return this.http.patch<ApiResponse<User>>(environment.apiUrl+'/platform/users/'+id,payload);}
 platformDeleteUser(id:string):Observable<ApiResponse<{deleted:boolean}>>{return this.http.delete<ApiResponse<{deleted:boolean}>>(environment.apiUrl+'/platform/users/'+id);}
 platformRemoveUserPhoto(id:string):Observable<ApiResponse<{removed:boolean}>>{return this.http.delete<ApiResponse<{removed:boolean}>>(environment.apiUrl+'/platform/users/'+id+'/photo');}
 platformOrganizationInspector(id:string):Observable<ApiResponse<PlatformOrganizationInspector>>{return this.http.get<ApiResponse<PlatformOrganizationInspector>>(environment.apiUrl+'/platform/organizations/'+id+'/inspect');}
 platformCreateOrganization(payload:{name:string;description?:string;ownerId?:string}):Observable<ApiResponse<Organization>>{return this.http.post<ApiResponse<Organization>>(environment.apiUrl+'/platform/organizations',payload);}
 platformUpdateOrganization(id:string,payload:Partial<Organization>&{ownerId?:string}):Observable<ApiResponse<Organization>>{return this.http.patch<ApiResponse<Organization>>(environment.apiUrl+'/platform/organizations/'+id,payload);}
 platformDeleteOrganization(id:string):Observable<ApiResponse<{deleted:boolean}>>{return this.http.delete<ApiResponse<{deleted:boolean}>>(environment.apiUrl+'/platform/organizations/'+id);}
 updateWorkspaceMemberRole(workspaceId:string,userId:string,role:'member'|'manager'):Observable<ApiResponse<Workspace>>{return this.http.patch<ApiResponse<Workspace>>(environment.apiUrl+'/organizations/workspaces/'+workspaceId+'/members/'+userId+'/role',{role});}
 platformWorkspaces(query:PlatformListQuery&{organizationId?:string;includeArchived?:boolean}={}):Observable<ApiResponse<ApiPage<Workspace>>>{return this.http.get<ApiResponse<ApiPage<Workspace>>>(environment.apiUrl+'/platform/workspaces',{params:this.params(query)});}
 platformWorkspaceDetails(id:string):Observable<ApiResponse<{workspace:Workspace;projects:Project[];tasks:Todo[];counts:{projects:number;tasks:number}}>>{return this.http.get<ApiResponse<{workspace:Workspace;projects:Project[];tasks:Todo[];counts:{projects:number;tasks:number}}>>(environment.apiUrl+'/platform/workspaces/'+id);}
 platformCreateWorkspace(payload:{organizationId:string;name:string;key?:string;description?:string;visibility?:'organization'|'restricted'}):Observable<ApiResponse<Workspace>>{return this.http.post<ApiResponse<Workspace>>(environment.apiUrl+'/platform/workspaces',payload);}
 platformUpdateWorkspace(id:string,payload:Partial<Workspace>&{archivedAt?:string|null}):Observable<ApiResponse<Workspace>>{return this.http.patch<ApiResponse<Workspace>>(environment.apiUrl+'/platform/workspaces/'+id,payload);}
 platformDeleteWorkspace(id:string):Observable<ApiResponse<{deleted:boolean;tasksDeleted:number}>>{return this.http.delete<ApiResponse<{deleted:boolean;tasksDeleted:number}>>(environment.apiUrl+'/platform/workspaces/'+id);}

 platformTemplates(query:PlatformListQuery&{organizationId?:string;workspaceId?:string}={}):Observable<ApiResponse<ApiPage<TaskTemplate>>>{return this.http.get<ApiResponse<ApiPage<TaskTemplate>>>(environment.apiUrl+'/platform/templates',{params:this.params(query)});}
 platformCreateTemplate(payload:{workspaceId:string;name:string;title:string;description?:string;category?:string;priority?:Todo['priority'];estimateMinutes?:number|null}):Observable<ApiResponse<TaskTemplate>>{return this.http.post<ApiResponse<TaskTemplate>>(environment.apiUrl+'/platform/templates',payload);}
 platformUpdateTemplate(id:string,payload:Partial<TaskTemplate>):Observable<ApiResponse<TaskTemplate>>{return this.http.patch<ApiResponse<TaskTemplate>>(environment.apiUrl+'/platform/templates/'+id,payload);}
 platformDeleteTemplate(id:string):Observable<ApiResponse<{deleted:boolean}>>{return this.http.delete<ApiResponse<{deleted:boolean}>>(environment.apiUrl+'/platform/templates/'+id);}
 platformWorkflows(query:PlatformListQuery&{organizationId?:string;workspaceId?:string;enabled?:boolean}={}):Observable<ApiResponse<ApiPage<WorkflowRule>>>{return this.http.get<ApiResponse<ApiPage<WorkflowRule>>>(environment.apiUrl+'/platform/workflows',{params:this.params(query)});}
 platformCreateWorkflow(payload:{workspaceId:string;name:string;trigger:WorkflowRule['trigger'];conditions?:WorkflowRule['conditions'];action:WorkflowRule['action'];enabled?:boolean}):Observable<ApiResponse<WorkflowRule>>{return this.http.post<ApiResponse<WorkflowRule>>(environment.apiUrl+'/platform/workflows',payload);}
 platformUpdateWorkflow(id:string,payload:Partial<WorkflowRule>):Observable<ApiResponse<WorkflowRule>>{return this.http.patch<ApiResponse<WorkflowRule>>(environment.apiUrl+'/platform/workflows/'+id,payload);}
 platformDeleteWorkflow(id:string):Observable<ApiResponse<{deleted:boolean}>>{return this.http.delete<ApiResponse<{deleted:boolean}>>(environment.apiUrl+'/platform/workflows/'+id);}
 platformTimeEntries(query:PlatformListQuery&{organizationId?:string;workspaceId?:string;taskId?:string;userId?:string;status?:'running'|'stopped'}={}):Observable<ApiResponse<ApiPage<TimeEntry>>>{return this.http.get<ApiResponse<ApiPage<TimeEntry>>>(environment.apiUrl+'/platform/time-entries',{params:this.params(query)});}
 platformCreateTimeEntry(payload:{taskId:string;userId?:string;status?:'running'|'stopped';startedAt?:string;endedAt?:string;durationSeconds?:number;note?:string}):Observable<ApiResponse<TimeEntry>>{return this.http.post<ApiResponse<TimeEntry>>(environment.apiUrl+'/platform/time-entries',payload);}
 platformUpdateTimeEntry(id:string,payload:Partial<TimeEntry>):Observable<ApiResponse<TimeEntry>>{return this.http.patch<ApiResponse<TimeEntry>>(environment.apiUrl+'/platform/time-entries/'+id,payload);}
 platformDeleteTimeEntry(id:string):Observable<ApiResponse<{deleted:boolean}>>{return this.http.delete<ApiResponse<{deleted:boolean}>>(environment.apiUrl+'/platform/time-entries/'+id);}
 platformProjects(query:PlatformListQuery&{organizationId?:string;workspaceId?:string}={}):Observable<ApiResponse<ApiPage<Project>>>{return this.http.get<ApiResponse<ApiPage<Project>>>(environment.apiUrl+'/platform/projects',{params:this.params(query)});}
 platformProjectDetails(id:string):Observable<ApiResponse<{project:Project;tasks:Todo[]}>>{return this.http.get<ApiResponse<{project:Project;tasks:Todo[]}>>(environment.apiUrl+'/platform/projects/'+id);}
 platformCreateProject(payload:{workspaceId:string;name:string;description?:string;status?:Project['status'];dueDate?:string|null}):Observable<ApiResponse<Project>>{return this.http.post<ApiResponse<Project>>(environment.apiUrl+'/platform/projects',payload);}
 platformUpdateProject(id:string,payload:Partial<Project>):Observable<ApiResponse<Project>>{return this.http.patch<ApiResponse<Project>>(environment.apiUrl+'/platform/projects/'+id,payload);}
 platformDeleteProject(id:string):Observable<ApiResponse<{deleted:boolean;tasksDeleted:number}>>{return this.http.delete<ApiResponse<{deleted:boolean;tasksDeleted:number}>>(environment.apiUrl+'/platform/projects/'+id);}
 platformTasks(query:PlatformListQuery&{organizationId?:string;workspaceId?:string;projectId?:string;userId?:string;status?:string;includeDeleted?:boolean}={}):Observable<ApiResponse<ApiPage<Todo>>>{return this.http.get<ApiResponse<ApiPage<Todo>>>(environment.apiUrl+'/platform/tasks',{params:this.params(query)});}
 platformCreateTask(payload:Partial<Todo>&{userId:string;assignedTo?:string[]}):Observable<ApiResponse<Todo>>{return this.http.post<ApiResponse<Todo>>(environment.apiUrl+'/platform/tasks',payload);}
 platformUpdateTask(id:string,payload:Partial<Todo>):Observable<ApiResponse<Todo>>{return this.http.patch<ApiResponse<Todo>>(environment.apiUrl+'/platform/tasks/'+id,payload);}
 platformDeleteTask(id:string):Observable<ApiResponse<{deleted:boolean}>>{return this.http.delete<ApiResponse<{deleted:boolean}>>(environment.apiUrl+'/platform/tasks/'+id);}
 platformConversations(query:PlatformListQuery&{organizationId?:string}={}):Observable<ApiResponse<ApiPage<PlatformConversation>>>{return this.http.get<ApiResponse<ApiPage<PlatformConversation>>>(environment.apiUrl+'/platform/conversations',{params:this.params(query)});}
 platformSendChatMessage(id:string,text:string):Observable<ApiResponse<any>>{return this.http.post<ApiResponse<any>>(environment.apiUrl+'/platform/conversations/'+id+'/messages',{text});}

 platformCreateTaskComment(taskId:string,text:string):Observable<ApiResponse<TodoComment>>{return this.http.post<ApiResponse<TodoComment>>(environment.apiUrl+'/platform/tasks/'+taskId+'/comments',{text});}
 platformUpdateTaskComment(commentId:string,text:string):Observable<ApiResponse<TodoComment>>{return this.http.patch<ApiResponse<TodoComment>>(environment.apiUrl+'/platform/comments/'+commentId,{text});}
 platformDeleteTaskComment(commentId:string):Observable<ApiResponse<{deleted:boolean}>>{return this.http.delete<ApiResponse<{deleted:boolean}>>(environment.apiUrl+'/platform/comments/'+commentId);}
 platformConversationMessages(id:string,page=1,limit=50):Observable<ApiResponse<{conversation:any;items:any[];pagination:Pagination}>>{return this.http.get<ApiResponse<{conversation:any;items:any[];pagination:Pagination}>>(environment.apiUrl+'/platform/conversations/'+id+'/messages',{params:this.params({page,limit})});}
 platformCreateConversation(payload:{organizationId:string;type:'direct'|'group';name?:string;participantIds:string[]}):Observable<ApiResponse<any>>{return this.http.post<ApiResponse<any>>(environment.apiUrl+'/platform/conversations',payload);}
 platformUpdateConversation(id:string,payload:{name?:string;type?:'direct'|'group';participantIds?:string[]}):Observable<ApiResponse<any>>{return this.http.patch<ApiResponse<any>>(environment.apiUrl+'/platform/conversations/'+id,payload);}
 platformDeleteConversation(id:string):Observable<ApiResponse<{deleted:boolean}>>{return this.http.delete<ApiResponse<{deleted:boolean}>>(environment.apiUrl+'/platform/conversations/'+id);}
 platformEditChatMessage(conversationId:string,messageId:string,text:string):Observable<ApiResponse<any>>{return this.http.patch<ApiResponse<any>>(environment.apiUrl+'/platform/conversations/'+conversationId+'/messages/'+messageId,{text});}
 platformDeleteChatMessage(conversationId:string,messageId:string):Observable<ApiResponse<{deleted:boolean}>>{return this.http.delete<ApiResponse<{deleted:boolean}>>(environment.apiUrl+'/platform/conversations/'+conversationId+'/messages/'+messageId);}
 setUserStatus(id:string,isActive:boolean):Observable<ApiResponse<User>>{return this.http.patch<ApiResponse<User>>(environment.apiUrl+'/platform/users/'+id+'/status',{isActive});}
 createPlatformAdmin(payload:{fname:string;lname:string;username:string;mail:string;password:string}):Observable<ApiResponse<User>>{return this.http.post<ApiResponse<User>>(environment.apiUrl+'/platform/admins',payload);}
 platformActivity(page=1,limit=30):Observable<ApiResponse<ApiPage<PlatformActivity>>>{return this.http.get<ApiResponse<ApiPage<PlatformActivity>>>(environment.apiUrl+'/platform/activity',{params:this.params({page,limit})});}
 submitContact(payload:ContactSubmission):Observable<ApiResponse<ContactSubmissionResult>>{return this.http.post<ApiResponse<ContactSubmissionResult>>(environment.apiUrl+'/contact',payload);}
 contactMessageStats():Observable<ApiResponse<ContactMessageStats>>{return this.http.get<ApiResponse<ContactMessageStats>>(environment.apiUrl+'/contact/messages/stats');}
 contactMessages(query:ContactMessageQuery={}):Observable<ApiResponse<ApiPage<ContactMessage>>>{return this.http.get<ApiResponse<ApiPage<ContactMessage>>>(environment.apiUrl+'/contact/messages',{params:this.params(query)});}
 updateContactMessageStatus(id:string,status:ContactMessageStatus):Observable<ApiResponse<ContactMessage>>{return this.http.patch<ApiResponse<ContactMessage>>(environment.apiUrl+'/contact/messages/'+id+'/status',{status});}
 updateOrganizationMemberRole(organizationId:string,userId:string,role:'admin'|'member'):Observable<ApiResponse<Organization>>{return this.http.patch<ApiResponse<Organization>>(environment.apiUrl+'/organizations/'+organizationId+'/members/'+userId+'/role',{role});}
 transferOrganizationOwnership(organizationId:string,newOwnerId:string):Observable<ApiResponse<Organization>>{return this.http.post<ApiResponse<Organization>>(environment.apiUrl+'/organizations/'+organizationId+'/transfer-ownership',{newOwnerId});}
 addWorkspaceMember(workspaceId:string,userId:string,role:'member'|'manager'='member'):Observable<ApiResponse<Workspace>>{return this.http.post<ApiResponse<Workspace>>(environment.apiUrl+'/organizations/workspaces/'+workspaceId+'/members',{userId,role});}
 removeWorkspaceMember(workspaceId:string,userId:string):Observable<ApiResponse<Workspace>>{return this.http.delete<ApiResponse<Workspace>>(environment.apiUrl+'/organizations/workspaces/'+workspaceId+'/members/'+userId);}
 deleteUser(id:string):Observable<unknown>{return this.http.delete(this.users+'/deleteUsers/'+id);}
 stats():Observable<ApiResponse<TodoStats>>{return this.http.get<ApiResponse<TodoStats>>(this.todos+'/stats');}
 categories():Observable<ApiResponse<{name:string;count:number}[]>>{return this.http.get<ApiResponse<{name:string;count:number}[]>>(this.todos+'/categories');}
 list(query:ListQuery={}):Observable<ApiResponse<Todo[]>>{return this.http.get<ApiResponse<Todo[]>>(this.todos+'/AllTodos',{params:this.params(query)});}
 allUsersTodos(query:ListQuery={}):Observable<ApiResponse<Todo[]>>{return this.http.get<ApiResponse<Todo[]>>(this.todos+'/AllTodosUsers',{params:this.params(query)});}
 reviewQueue(page=1,limit=20):Observable<ApiResponse<Todo[]>>{return this.http.get<ApiResponse<Todo[]>>(this.todos+'/review-queue',{params:this.params({page,limit,sortBy:'createdAt',order:'asc'})});}
 assignedToMe(query:ListQuery={}):Observable<ApiResponse<Todo[]>>{return this.http.get<ApiResponse<Todo[]>>(this.todos+'/assignedToMe',{params:this.params(query)});}
 assignedByMe(query:ListQuery={}):Observable<ApiResponse<Todo[]>>{return this.http.get<ApiResponse<Todo[]>>(this.todos+'/assignedByMe',{params:this.params(query)});}
 getTodo(id:string):Observable<ApiResponse<Todo>>{return this.http.get<ApiResponse<Todo>>(this.todos+'/todo/'+id);}
 createTodo(payload:Partial<Todo>&{inviteEmails?:string[];assignedUserIds?:string[]}):Observable<ApiResponse<Todo>&{invitations?:{email:string;status:string;message?:string}[]}>{return this.http.post<ApiResponse<Todo>&{invitations?:{email:string;status:string;message?:string}[]}>(this.todos+'/addTodo',payload);}
 updateTodo(id:string,payload:Partial<Todo>):Observable<ApiResponse<Todo>>{return this.http.patch<ApiResponse<Todo>>(this.todos+'/updateTodo/'+id,payload);}
 rescheduleTodoDeadline(id:string,deadline:string):Observable<ApiResponse<Todo>>{return this.http.patch<ApiResponse<Todo>>(this.todos+'/calendar/'+id+'/deadline',{deadline});}
 assignTodo(id:string,userIds:string[]):Observable<ApiResponse<Todo>>{return this.http.patch<ApiResponse<Todo>>(this.todos+'/assign/'+id,{userIds});}
 inviteTodo(id:string,email:string):Observable<{message:string;data:unknown;status:"assigned"|"invited"|"already-assigned"}>{return this.http.post<{message:string;data:unknown;status:"assigned"|"invited"|"already-assigned"}>(this.todos+'/invite/'+id,{email});}
 pendingInvitations(id:string):Observable<ApiResponse<{_id:string;email:string;status:string;createdAt:string}[]>>{return this.http.get<ApiResponse<{_id:string;email:string;status:string;createdAt:string}[]>>(this.todos+'/invitations/'+id);}
 unassignTodo(id:string,userId:string):Observable<ApiResponse<Todo>>{return this.http.patch<ApiResponse<Todo>>(this.todos+'/unassign/'+id,{userId});}
 assignableUsers(search='',page=1):Observable<ApiResponse<User[]>>{return this.http.get<ApiResponse<User[]>>(this.todos+'/assignableUsers',{params:this.params({search,page,limit:20})});}
 updateAssignedStatus(id:string,status:string):Observable<ApiResponse<Todo>>{return this.http.patch<ApiResponse<Todo>>(this.todos+'/assigned/'+id+'/status',{status});}
 submitForReview(id:string):Observable<ApiResponse<Todo>>{return this.http.post<ApiResponse<Todo>>(this.todos+'/'+id+'/submit-review',{});}
 reviewTodo(id:string,decision:'approved'|'changes-requested',note=''):Observable<ApiResponse<Todo>>{return this.http.patch<ApiResponse<Todo>>(this.todos+'/'+id+'/review',{decision,note});}
 moveToTrash(id:string):Observable<unknown>{return this.http.delete(this.todos+'/deleteTodo/'+id);}
 clearTodos():Observable<{message:string;deletedCount:number}>{return this.http.delete<{message:string;deletedCount:number}>(this.todos+'/clearTodo');}
 trash(query:ListQuery={}):Observable<ApiResponse<Todo[]>>{return this.http.get<ApiResponse<Todo[]>>(this.todos+'/trash',{params:this.params(query)});}
 restoreTodo(id:string):Observable<ApiResponse<Todo>>{return this.http.patch<ApiResponse<Todo>>(this.todos+'/restore/'+id,{});}
 permanentlyDeleteTodo(id:string):Observable<unknown>{return this.http.delete(this.todos+'/permanent/'+id);}
 comments(todoId:string,page=1):Observable<ApiResponse<TodoComment[]>>{return this.http.get<ApiResponse<TodoComment[]>>(this.todos+'/comments/'+todoId,{params:this.params({page,limit:50})});}
 addComment(todoId:string,text:string):Observable<ApiResponse<TodoComment>>{return this.http.post<ApiResponse<TodoComment>>(this.todos+'/comments/'+todoId,{text});}
 updateComment(todoId:string,commentId:string,text:string):Observable<ApiResponse<TodoComment>>{return this.http.patch<ApiResponse<TodoComment>>(this.todos+'/comments/'+todoId+'/'+commentId,{text});}
 deleteComment(todoId:string,commentId:string):Observable<unknown>{return this.http.delete(this.todos+'/comments/'+todoId+'/'+commentId);}
 activity(todoId:string,page=1):Observable<ApiResponse<TodoActivity[]>>{return this.http.get<ApiResponse<TodoActivity[]>>(this.todos+'/activity/'+todoId,{params:this.params({page,limit:50})});}
 uploadAttachments(todoId:string,files:File[]):Observable<ApiResponse<Attachment[]>>{const body=new FormData();files.forEach(file=>body.append('attachments',file));return this.http.post<ApiResponse<Attachment[]>>(this.todos+'/'+todoId+'/attachments',body);}
 deleteAttachment(todoId:string,attachmentId:string):Observable<unknown>{return this.http.delete(this.todos+'/'+todoId+'/attachments/'+attachmentId);}
 listMyOrganizationInvitations():Observable<ApiResponse<OrganizationInvitation[]>>{return this.http.get<ApiResponse<OrganizationInvitation[]>>(environment.apiUrl+'/organizations/invitations');}
 listOrganizationInvitations(organizationId:string):Observable<ApiResponse<OrganizationInvitation[]>>{return this.http.get<ApiResponse<OrganizationInvitation[]>>(environment.apiUrl+'/organizations/'+organizationId+'/invitations');}
 acceptOrganizationInvitation(invitationId:string):Observable<ApiResponse<Organization>>{return this.http.post<ApiResponse<Organization>>(environment.apiUrl+'/organizations/invitations/'+invitationId+'/accept',{});}
 declineOrganizationInvitation(invitationId:string):Observable<ApiResponse<{declined:boolean}>>{return this.http.post<ApiResponse<{declined:boolean}>>(environment.apiUrl+'/organizations/invitations/'+invitationId+'/decline',{});}
 cancelOrganizationInvitation(organizationId:string,invitationId:string):Observable<ApiResponse<{cancelled:boolean}>>{return this.http.delete<ApiResponse<{cancelled:boolean}>>(environment.apiUrl+'/organizations/'+organizationId+'/invitations/'+invitationId);}
 organizations():Observable<ApiResponse<Organization[]>>{return this.http.get<ApiResponse<Organization[]>>(environment.apiUrl+'/organizations');}
 createOrganization(payload:{name:string;description?:string}):Observable<ApiResponse<Organization>>{return this.http.post<ApiResponse<Organization>>(environment.apiUrl+'/organizations',payload);}
 organization(id:string):Observable<ApiResponse<Organization>>{return this.http.get<ApiResponse<Organization>>(environment.apiUrl+'/organizations/'+id);}
 updateOrganization(id:string,payload:{name?:string;description?:string}):Observable<ApiResponse<Organization>>{return this.http.patch<ApiResponse<Organization>>(environment.apiUrl+'/organizations/'+id,payload);}
 addOrganizationMember(id:string,email:string,role='member'):Observable<ApiResponse<OrganizationInvitation>>{return this.http.post<ApiResponse<OrganizationInvitation>>(environment.apiUrl+'/organizations/'+id+'/members',{email,role});}
 removeOrganizationMember(id:string,userId:string):Observable<ApiResponse<Organization>>{return this.http.delete<ApiResponse<Organization>>(environment.apiUrl+'/organizations/'+id+'/members/'+userId);}
 workspaces(organizationId:string):Observable<ApiResponse<Workspace[]>>{return this.http.get<ApiResponse<Workspace[]>>(environment.apiUrl+'/organizations/'+organizationId+'/workspaces');}
 createWorkspace(organizationId:string,payload:{name:string;key?:string;description?:string;visibility?:'organization'|'restricted'}):Observable<ApiResponse<Workspace>>{return this.http.post<ApiResponse<Workspace>>(environment.apiUrl+'/organizations/'+organizationId+'/workspaces',payload);}
 updateWorkspace(id:string,payload:{name?:string;key?:string;description?:string}):Observable<ApiResponse<Workspace>>{return this.http.patch<ApiResponse<Workspace>>(environment.apiUrl+'/organizations/workspaces/'+id,payload);}
 archiveWorkspace(id:string):Observable<ApiResponse<{archived:boolean}>>{return this.http.delete<ApiResponse<{archived:boolean}>>(environment.apiUrl+'/organizations/workspaces/'+id);}
 projects(workspaceId:string):Observable<ApiResponse<Project[]>>{return this.http.get<ApiResponse<Project[]>>(environment.apiUrl+'/organizations/workspaces/'+workspaceId+'/projects');}
 createProject(workspaceId:string,payload:{name:string;description?:string;dueDate?:string|null}):Observable<ApiResponse<Project>>{return this.http.post<ApiResponse<Project>>(environment.apiUrl+'/organizations/workspaces/'+workspaceId+'/projects',payload);}
 updateProject(id:string,payload:{name?:string;description?:string;status?:Project['status'];dueDate?:string|null}):Observable<ApiResponse<Project>>{return this.http.patch<ApiResponse<Project>>(environment.apiUrl+'/organizations/projects/'+id,payload);}
 archiveProject(id:string):Observable<ApiResponse<Project>>{return this.http.delete<ApiResponse<Project>>(environment.apiUrl+'/organizations/projects/'+id);}
 workspaceWorkload(id:string):Observable<ApiResponse<WorkspaceWorkload>>{return this.http.get<ApiResponse<WorkspaceWorkload>>(environment.apiUrl+'/organizations/workspaces/'+id+'/workload');}
 organizationPresence(id:string):Observable<ApiResponse<{organizationId:string;onlineUserIds:string[]}>>{return this.http.get<ApiResponse<{organizationId:string;onlineUserIds:string[]}>>(environment.apiUrl+'/organizations/'+id+'/presence');}
 workflowRules(id:string):Observable<ApiResponse<WorkspaceWorkflowRule[]>>{return this.http.get<ApiResponse<WorkspaceWorkflowRule[]>>(environment.apiUrl+'/workflows/workspaces/'+id);}
 createWorkflowRule(id:string,payload:{name:string;trigger:WorkflowTrigger;conditions?:{status?:WorkflowTaskStatus;priority?:WorkflowPriority};action:{type:WorkflowAction;priority?:WorkflowPriority};enabled?:boolean}):Observable<ApiResponse<WorkspaceWorkflowRule>>{return this.http.post<ApiResponse<WorkspaceWorkflowRule>>(environment.apiUrl+'/workflows/workspaces/'+id,payload);}
 updateWorkflowRule(id:string,payload:{name?:string;trigger?:WorkflowTrigger;conditions?:{status?:WorkflowTaskStatus;priority?:WorkflowPriority};action?:{type:WorkflowAction;priority?:WorkflowPriority};enabled?:boolean}):Observable<ApiResponse<WorkspaceWorkflowRule>>{return this.http.patch<ApiResponse<WorkspaceWorkflowRule>>(environment.apiUrl+'/workflows/'+id,payload);}
 deleteWorkflowRule(id:string):Observable<ApiResponse<{deleted:boolean}>>{return this.http.delete<ApiResponse<{deleted:boolean}>>(environment.apiUrl+'/workflows/'+id);}
 workspacePlanning(id:string):Observable<ApiResponse<WorkspacePlanning>>{return this.http.get<ApiResponse<WorkspacePlanning>>(environment.apiUrl+'/planning/workspaces/'+id);}
 updateTaskSchedule(id:string,payload:{plannedStartAt?:string|null;deadline?:string|null;estimateMinutes?:number|null}):Observable<ApiResponse<PlanningTask>>{return this.http.patch<ApiResponse<PlanningTask>>(environment.apiUrl+'/planning/tasks/'+id+'/schedule',payload);}
 updateTaskDependencies(id:string,dependencies:string[]):Observable<ApiResponse<PlanningTask>>{return this.http.patch<ApiResponse<PlanningTask>>(environment.apiUrl+'/planning/tasks/'+id+'/dependencies',{dependencies});}
 createTaskTemplate(id:string,payload:{name:string;title:string;description:string;category:string;priority:'low'|'medium'|'high';estimateMinutes:number|null}):Observable<ApiResponse<WorkspaceTaskTemplate>>{return this.http.post<ApiResponse<WorkspaceTaskTemplate>>(environment.apiUrl+'/planning/workspaces/'+id+'/templates',payload);}
 deleteTaskTemplate(id:string):Observable<ApiResponse<{deleted:boolean}>>{return this.http.delete<ApiResponse<{deleted:boolean}>>(environment.apiUrl+'/planning/templates/'+id);}
 applyTaskTemplate(id:string,payload:{plannedStartAt?:string;deadline?:string}={}):Observable<ApiResponse<PlanningTask>>{return this.http.post<ApiResponse<PlanningTask>>(environment.apiUrl+'/planning/templates/'+id+'/apply',payload);}
 configureTaskRecurrence(id:string,payload:{enabled:boolean;frequency?:RecurrenceFrequency;interval?:number;endsAt?:string}):Observable<ApiResponse<PlanningTask>>{return this.http.patch<ApiResponse<PlanningTask>>(environment.apiUrl+'/planning/tasks/'+id+'/recurrence',payload);}
 generateDueRecurringTasks(id:string):Observable<ApiResponse<{createdCount:number;tasks:PlanningTask[]}>>{return this.http.post<ApiResponse<{createdCount:number;tasks:PlanningTask[]}>>(environment.apiUrl+'/planning/workspaces/'+id+'/recurring/generate',{});}
 workspaceReport(id:string,query:{from?:string;to?:string}={}):Observable<ApiResponse<WorkspaceReport>>{return this.http.get<ApiResponse<WorkspaceReport>>(environment.apiUrl+'/planning/workspaces/'+id+'/reports',{params:this.params(query)});}
 startTimer(id:string):Observable<ApiResponse<WorkspacePlanningTimeEntry>>{return this.http.post<ApiResponse<WorkspacePlanningTimeEntry>>(environment.apiUrl+'/planning/tasks/'+id+'/timer/start',{});}
 stopTimer(taskId?:string):Observable<ApiResponse<WorkspacePlanningTimeEntry>>{return this.http.post<ApiResponse<WorkspacePlanningTimeEntry>>(environment.apiUrl+'/planning/timer/stop',taskId?{taskId}:{});}
 notifications(query:{page?:number;limit?:number;isRead?:boolean}={}):Observable<ApiResponse<NotificationItem[]>>{return this.http.get<ApiResponse<NotificationItem[]>>(this.notificationsUrl,{params:this.params(query)});}
 unreadCount():Observable<ApiResponse<{unreadCount:number}>>{return this.http.get<ApiResponse<{unreadCount:number}>>(this.notificationsUrl+'/unread-count');}
 markNotificationRead(id:string):Observable<unknown>{return this.http.patch(this.notificationsUrl+'/'+id+'/read',{});}
 markAllNotificationsRead():Observable<unknown>{return this.http.patch(this.notificationsUrl+'/read-all',{});}
 deleteNotification(id:string):Observable<unknown>{return this.http.delete(this.notificationsUrl+'/'+id);}
 clearNotifications():Observable<unknown>{return this.http.delete(this.notificationsUrl+'/clear');}
}
