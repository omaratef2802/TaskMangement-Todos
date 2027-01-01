import {Injectable,inject} from '@angular/core';
import {HttpClient,HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {environment} from '../environments/environment';

export interface FeatureResponse<T>{message?:string;data:T;pagination?:{page:number;limit:number;total:number;totalPages:number};}
export interface ChatPerson{_id:string;fname:string;lname:string;username:string;image?:string;isOnline:boolean;lastSeenAt:string|null;}
export interface ChatAttachment{_id:string;url:string;name:string;mimeType:string;size:number;}
export interface ChatMessage{
 _id:string;conversationId:string;senderId:ChatPerson|string|null;deletedSenderName?:string;text:string;attachments:ChatAttachment[];
 mentions:ChatPerson[];replyTo?:{_id:string;text:string;senderId:ChatPerson|string|null;deletedSenderName?:string}|null;
 readBy:string[];editedAt:string|null;createdAt:string;deletedAt?:string|null;
}
export interface ChatConversation{
 _id:string;organizationId:string;type:'direct'|'group';name:string;
 participantIds:ChatPerson[];lastMessage:string;lastMessageAt:string;lastMessageBy:ChatPerson|string|null;unreadCount:number;
}
export interface TaskSearchItem{
 _id:string;title:string;description:string;status:'not-started'|'in-progress'|'done';
 priority:'low'|'medium'|'high';category:string;deadline?:string|null;
 userId:{_id:string;fname:string;lname:string;username:string}|string;
 assignedTo:Array<{_id:string;fname:string;lname:string;username:string}>;
}
export interface FeedItem{
 _id:string;todoId:{_id:string;title:string;status:string;priority:string}|string;
 actorId:{_id:string;fname:string;lname:string;username:string;image?:string}|string;
 action:string;details:Record<string,unknown>;createdAt:string;
}
@Injectable({providedIn:'root'})
export class TaskFlowFeaturesService{
 private readonly http=inject(HttpClient);
 private readonly api=environment.apiUrl;
 private params(query:Record<string,string|number|undefined|null>):HttpParams{
  let params=new HttpParams();
  for(const [key,value] of Object.entries(query))if(value!==undefined&&value!==null&&String(value)!=='')params=params.set(key,String(value));
  return params;
 }
 organizationPresence(organizationId:string):Observable<FeatureResponse<{organizationId:string;onlineUserIds:string[]}>>{return this.http.get<FeatureResponse<{organizationId:string;onlineUserIds:string[]}>>(this.api+'/organizations/'+encodeURIComponent(organizationId)+'/presence');}
 people(organizationId:string):Observable<FeatureResponse<ChatPerson[]>>{
  return this.http.get<FeatureResponse<ChatPerson[]>>(this.api+'/chat/people',{params:this.params({organizationId})});
 }
 conversations(organizationId:string):Observable<FeatureResponse<ChatConversation[]>>{
  return this.http.get<FeatureResponse<ChatConversation[]>>(this.api+'/chat/conversations',{params:this.params({organizationId})});
 }
 createDirect(organizationId:string,userId:string):Observable<FeatureResponse<ChatConversation>>{
  return this.http.post<FeatureResponse<ChatConversation>>(this.api+'/chat/conversations/direct',{organizationId,userId});
 }
 createGroup(organizationId:string,name:string,participantIds:string[]):Observable<FeatureResponse<ChatConversation>>{
  return this.http.post<FeatureResponse<ChatConversation>>(this.api+'/chat/conversations/group',{organizationId,name,participantIds});
 }
 messages(conversationId:string,page=1):Observable<FeatureResponse<ChatMessage[]>>{
  return this.http.get<FeatureResponse<ChatMessage[]>>(this.api+'/chat/conversations/'+encodeURIComponent(conversationId)+'/messages',{params:this.params({page,limit:50})});
 }
 sendMessage(conversationId:string,text:string,replyTo:string|null,files:File[]):Observable<FeatureResponse<ChatMessage>>{
  const body=new FormData();body.append('text',text);if(replyTo)body.append('replyTo',replyTo);
  for(const file of files)body.append('attachments',file);
  return this.http.post<FeatureResponse<ChatMessage>>(this.api+'/chat/conversations/'+encodeURIComponent(conversationId)+'/messages',body);
 }
 markRead(conversationId:string):Observable<FeatureResponse<{readAt:string}>>{
  return this.http.post<FeatureResponse<{readAt:string}>>(this.api+'/chat/conversations/'+encodeURIComponent(conversationId)+'/read',{});
 }
 editMessage(conversationId:string,messageId:string,text:string):Observable<FeatureResponse<ChatMessage>>{
  return this.http.patch<FeatureResponse<ChatMessage>>(this.api+'/chat/conversations/'+encodeURIComponent(conversationId)+'/messages/'+encodeURIComponent(messageId),{text});
 }
 deleteMessage(conversationId:string,messageId:string):Observable<FeatureResponse<{deleted:boolean}>>{
  return this.http.delete<FeatureResponse<{deleted:boolean}>>(this.api+'/chat/conversations/'+encodeURIComponent(conversationId)+'/messages/'+encodeURIComponent(messageId));
 }
 searchTasks(query:Record<string,string|number|undefined|null>):Observable<FeatureResponse<{items:TaskSearchItem[];pagination:{page:number;limit:number;total:number;totalPages:number}}>>{
  return this.http.get<FeatureResponse<{items:TaskSearchItem[];pagination:{page:number;limit:number;total:number;totalPages:number}}>>(this.api+'/productivity/search',{params:this.params(query)});
 }
 activity(query:Record<string,string|number|undefined|null>):Observable<FeatureResponse<{items:FeedItem[];pagination:{page:number;limit:number;total:number;totalPages:number}}>>{
  return this.http.get<FeatureResponse<{items:FeedItem[];pagination:{page:number;limit:number;total:number;totalPages:number}}>>(this.api+'/productivity/activity',{params:this.params(query)});
 }
 bulkUpdate(payload:{taskIds:string[];status?:string;priority?:string;deadline?:string|null;assignedUserIds?:string[];action?:'delete'}):Observable<FeatureResponse<{updatedCount:number;failedCount:number;results:Array<{id:string;ok:boolean;message?:string}>}>>{
  return this.http.patch<FeatureResponse<{updatedCount:number;failedCount:number;results:Array<{id:string;ok:boolean;message?:string}>}>>(this.api+'/productivity/bulk',payload);
 }
 importTasks(tasks:Array<Record<string,unknown>>):Observable<FeatureResponse<{importedCount:number;failedCount:number;results:Array<{index:number;ok:boolean;title?:string;message?:string}>}>>{
  return this.http.post<FeatureResponse<{importedCount:number;failedCount:number;results:Array<{index:number;ok:boolean;title?:string;message?:string}>}>>(this.api+'/productivity/import',{tasks});
 }
 savedViews():Observable<FeatureResponse<Array<{_id:string;name:string;filters:Record<string,string>}>>>{
  return this.http.get<FeatureResponse<Array<{_id:string;name:string;filters:Record<string,string>}>>>(this.api+'/productivity/views');
 }
 createSavedView(name:string,filters:Record<string,string>):Observable<FeatureResponse<{_id:string;name:string;filters:Record<string,string>}>>{
  return this.http.post<FeatureResponse<{_id:string;name:string;filters:Record<string,string>}>>(this.api+'/productivity/views',{name,filters});
 }
 deleteSavedView(id:string):Observable<FeatureResponse<{deleted:boolean}>>{
  return this.http.delete<FeatureResponse<{deleted:boolean}>>(this.api+'/productivity/views/'+encodeURIComponent(id));
 }
}
