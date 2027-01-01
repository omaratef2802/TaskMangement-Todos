export type TodoStatus='not-started'|'in-progress'|'done';
export type TodoPriority='low'|'medium'|'high';
export type TodoType='task'|'todo';
export interface Pagination{page:number;limit:number;total:number;totalPages:number}
export interface ApiResponse<T>{message?:string;data:T;pagination?:Pagination;unreadCount?:number}
export interface OrganizationMember{userId:User|string;role:'owner'|'admin'|'member';joinedAt?:string}
export interface Organization{_id:string;name:string;slug:string;description:string;ownerId:User|string;members:OrganizationMember[];createdAt:string;status?:'active'|'suspended'}
export interface OrganizationInvitation{_id:string;organizationId:Organization|string;inviteeId?:User|string;invitedBy?:User|string;role:'member'|'admin';status:'pending'|'accepted'|'declined'|'cancelled';createdAt:string;respondedAt?:string|null}
export interface PlatformOverview{users:number;organizations:number;workspaces:number;tasks:number}
export interface PlatformActivity{_id:string;actorId?:User|string|null;deletedActorName?:string;action:string;entityType?:string;entityId?:string;organizationId?:string;details?:Record<string,unknown>;createdAt:string}
export interface PlatformListQuery{page?:number;limit?:number;status?:string;search?:string;platformRole?:string}
export interface PlatformConversation{_id:string;organizationId:Organization|string;name?:string;type:"direct"|"group";participantIds:User[];lastMessage?:string;lastMessageAt:string;lastMessageBy?:User|string|null;messageCount:number}
export interface ApiPage<T>{items:T[];pagination:Pagination}
export interface Workspace{_id:string;organizationId:string;name:string;key:string;description:string;createdBy:string;createdAt:string;visibility?:'organization'|'restricted';archivedAt?:string|null;members?:{userId:User|string;role:'member'|'manager'}[]}
export interface Project{_id:string;organizationId:string;workspaceId:string;name:string;description:string;status:'active'|'completed'|'archived';dueDate?:string|null;createdBy:string;createdAt:string}
export interface PlatformUserAuthMethods{local:boolean;google:boolean}
export interface PlatformUserDetails{
 user:User;
 authMethods:PlatformUserAuthMethods;
 statistics:{createdTasks:number;assignedTasks:number;completedTasks:number;organizations:number;workspaces:number};
 organizations:{_id:string;name:string;slug:string;description?:string;status:'active'|'suspended';role:string;membersCount:number;createdAt:string}[];
 workspaces:{_id:string;name:string;key:string;description?:string;organizationName:string;role:string;visibility:'organization'|'restricted';archived:boolean;createdAt:string}[];
 recentTasks:{_id:string;title:string;status:TodoStatus;priority:TodoPriority;deadline?:string|null;updatedAt:string;relation:'created'|'assigned'|'created-and-assigned'}[];
 platformHistory:{_id:string;action:string;createdAt:string;actor:string;details?:Record<string,unknown>}[];
}
export interface User{_id:string;fname:string;lname:string;username:string;mail:string;image?:string;jobTitle?:string;aboutMe?:string;role?:'user'|'Admin';platformRole?:'user'|'platformAdmin'|'superAdmin';isActive?:boolean;authProvider?:'local'|'google';authMethods?:PlatformUserAuthMethods;createdAt?:string;updatedAt?:string;lastLoginAt?:string|null;lastLoginMethod?:'local'|'google'|null;lastActivityAt?:string|null;lastActivityAction?:string}
export interface AssignedStatus{userId:User|string;status:TodoStatus;completedAt?:string|null}
export interface Attachment{_id:string;publicId:string;url:string;name:string;format:string;mimeType:string;resourceType:'image'|'raw'|'video';size:number;uploadedBy:User|string|null;uploadedAt:string}
export type ReviewStatus='not-submitted'|'pending'|'changes-requested'|'approved';
export interface Todo{_id:string;type:TodoType;title:string;description:string;status:TodoStatus;priority:TodoPriority;category:string;deadline?:string|null;completedAt?:string|null;createdAt:string;updatedAt:string;userId:User|string|null;deletedUserName?:string;assignedTo:User[];assignedStatuses:AssignedStatus[];attachments:Attachment[];reviewStatus:ReviewStatus;reviewNote:string;submittedAt?:string|null;reviewedAt?:string|null;reviewedBy?:User|string|null;organizationId?:string|null;workspaceId?:string|null;projectId?:Project|string|null}
export interface TodoStats{total:number;notStarted:number;inProgress:number;completed:number;overdue:number;priorities:{low:number;medium:number;high:number};assignments:{assignedToMe:number;assignedByMe:number;unassigned:number}}
export interface TodoComment{_id:string;todoId:string;userId?:User|null;deletedUserName?:string;text:string;createdAt:string;updatedAt:string}
export interface TodoActivity{_id:string;todoId:string;actorId?:User|null;deletedActorName?:string;action:string;details:Record<string,unknown>;createdAt:string}
export interface NotificationItem{_id:string;title:string;message:string;type:string;isRead:boolean;createdAt:string;actorId?:User|null;organizationId?:Organization|string|null;organizationInvitationId?:OrganizationInvitation|string|null;todoId?:{_id:string;title:string}|null;conversationId?:{_id:string;name?:string;type?:string;organizationId?:string|{_id:string}}|string|null;messageId?:{_id:string;text?:string}|string|null}
export interface ListQuery{page?:number;limit?:number;sortBy?:'createdAt'|'updatedAt'|'deadline'|'title'|'status'|'priority';order?:'asc'|'desc';status?:TodoStatus;priority?:TodoPriority;type?:TodoType;category?:string;search?:string;overdue?:boolean;reviewStatus?:ReviewStatus;includeAssigned?:boolean;projectId?:string;workspaceId?:string}

export interface ContactSubmission{name:string;email:string;subject:string;message:string;website?:string}
export interface ContactSubmissionResult{id?:string;emailSent:boolean;emailStatus?:'sent'|'failed'}
export type ContactMessageStatus='new'|'read'|'replied'|'archived';
export interface ContactMessage{_id:string;name:string;email:string;subject:string;message:string;status:ContactMessageStatus;emailStatus:'pending'|'sent'|'failed';senderMessageCount:number;createdAt:string;updatedAt?:string}
export interface ContactMessageQuery{page?:number;limit?:number;status?:ContactMessageStatus;search?:string}
export interface ContactMessageStats{totalMessages:number;uniqueSenders:number;unreadMessages:number;messagesThisWeek:number;topSenders:{email:string;name:string;messageCount:number;lastMessageAt:string}[]}

export interface PlatformOrganizationInspector{
 organization:Organization;
 members:{_id:string;fname:string;lname:string;username:string;mail:string;image?:string;role:string;isOnline:boolean;lastLoginAt?:string|null;lastActivityAt?:string|null;lastActivityAction?:string}[];
 workspaces:any[];
 projects:any[];
 tasks:Todo[];
 templates:TaskTemplate[];workflowRules:WorkflowRule[];timeEntries:TimeEntry[];
 conversations:{_id:string;name?:string;type:string;participantIds:User[];lastMessage?:string;lastMessageAt:string;messages:{_id:string;text:string;senderId?:User|null;deletedSenderName?:string;createdAt:string;editedAt?:string;deletedAt?:string|null;attachments?:Attachment[]}[]}[];
 activity:{_id:string;action:string;actorId?:User|null;deletedActorName?:string;details?:Record<string,unknown>;createdAt:string}[];
 comments:{_id:string;todoId:string;userId?:User|null;deletedUserName?:string;text:string;createdAt:string}[];
 counts:{members:number;workspaces:number;projects:number;tasks:number;conversations:number;messages:number;templates:number;workflowRules:number;timeEntries:number};
}


export interface TaskTemplate{_id:string;organizationId:Organization|string;workspaceId:Workspace|string;name:string;title:string;description:string;category:string;priority:TodoPriority;estimateMinutes:number|null;createdBy:User|string;createdAt:string;updatedAt:string}
export interface WorkflowRule{_id:string;organizationId:Organization|string;workspaceId:Workspace|string;name:string;trigger:'task_created'|'task_status_changed'|'task_assigned';conditions:{status?:TodoStatus|null;priority?:TodoPriority|null};action:{type:'notify_creator'|'notify_assignees'|'set_priority';priority?:TodoPriority|null};enabled:boolean;createdBy:User|string;createdAt:string;updatedAt:string}
export interface TimeEntry{_id:string;taskId:Todo|string;organizationId:Organization|string;workspaceId:Workspace|string;userId?:User|string|null;deletedUserName?:string;startedAt:string;endedAt?:string|null;durationSeconds:number;status:'running'|'stopped';note:string;createdAt:string;updatedAt:string}
