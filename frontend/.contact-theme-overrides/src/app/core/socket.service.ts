import {Injectable,signal} from '@angular/core';
import {Subject} from 'rxjs';
import {io,Socket} from 'socket.io-client';
import {environment} from '../../environments/environment';

@Injectable({providedIn:'root'})
export class SocketService{
 private socket?:Socket;
 private activeToken='';
 private heartbeatTimer?:number;
 private readonly joinedOrganizations=new Set<string>();
 private readonly joinedConversations=new Set<string>();
 readonly connected=signal(false);
 readonly notification$=new Subject<unknown>();
 readonly todoChanged$=new Subject<{todoId:string;action:string}>();
 readonly profileUpdated$=new Subject<{userId:string;image:string}>();
 readonly organizationPresence$=new Subject<{organizationId:string;onlineUserIds:string[]}>();
 readonly chatMessage$=new Subject<unknown>();
 readonly chatMessageUpdated$=new Subject<unknown>();
 readonly chatMessageDeleted$=new Subject<{conversationId:string;messageId:string}>();
 readonly chatTyping$=new Subject<{conversationId:string;userId:string;typing:boolean}>();
 readonly chatRead$=new Subject<{conversationId:string;userId:string;readAt:string}>();
 readonly conversationUpdated$=new Subject<{conversationId:string}>();

 connect(token:string,onNotification:()=>void):void{
  if(this.socket&&this.activeToken===token)return;
  this.disconnect();
  this.activeToken=token;
  this.socket=io(environment.socketUrl,{auth:{token},transports:['websocket','polling'],reconnection:true,reconnectionAttempts:8,reconnectionDelay:1000});
  this.socket.on('connect',()=>{
   this.connected.set(true);
   for(const id of this.joinedOrganizations)this.socket?.emit('organization:join',{organizationId:id});
   for(const id of this.joinedConversations)this.socket?.emit('chat:join',{conversationId:id});
   this.startHeartbeat();
  });
  this.socket.on('disconnect',()=>{this.connected.set(false);this.stopHeartbeat();});
  this.socket.on('notification:new',(value:unknown)=>{this.notification$.next(value);onNotification();});
  this.socket.on('todo:changed',(event:{todoId:string;action:string})=>this.todoChanged$.next(event));
  this.socket.on('profile:updated',(event:{userId:string;image:string})=>this.profileUpdated$.next(event));
  this.socket.on('organization:presence',(event:{organizationId:string;onlineUserIds:string[]})=>this.organizationPresence$.next(event));
  this.socket.on('chat:message:new',(event:unknown)=>this.chatMessage$.next(event));
  this.socket.on('chat:message:updated',(event:unknown)=>this.chatMessageUpdated$.next(event));
  this.socket.on('chat:message:deleted',(event:{conversationId:string;messageId:string})=>this.chatMessageDeleted$.next(event));
  this.socket.on('chat:typing',(event:{conversationId:string;userId:string;typing:boolean})=>this.chatTyping$.next(event));
  this.socket.on('chat:read',(event:{conversationId:string;userId:string;readAt:string})=>this.chatRead$.next(event));
  this.socket.on('chat:conversation:updated',(event:{conversationId:string})=>this.conversationUpdated$.next(event));
 }
 joinOrganization(organizationId:string):void{
  if(!organizationId)return;this.joinedOrganizations.add(organizationId);
  this.socket?.emit('organization:join',{organizationId});
 }
 leaveOrganization(organizationId:string):void{
  if(!organizationId)return;this.joinedOrganizations.delete(organizationId);
  this.socket?.emit('organization:leave',{organizationId});
 }
 joinConversation(conversationId:string):void{
  if(!conversationId)return;this.joinedConversations.add(conversationId);
  this.socket?.emit('chat:join',{conversationId});
 }
 leaveConversation(conversationId:string):void{
  if(!conversationId)return;this.joinedConversations.delete(conversationId);
  this.socket?.emit('chat:leave',{conversationId});
 }
 emitChatTyping(conversationId:string,typing:boolean):void{
  if(conversationId)this.socket?.emit('chat:typing',{conversationId,typing});
 }
 private startHeartbeat():void{
  this.stopHeartbeat();
  this.heartbeatTimer=window.setInterval(()=>this.socket?.emit('presence:heartbeat'),15000);
 }
 private stopHeartbeat():void{
  if(this.heartbeatTimer!==undefined){window.clearInterval(this.heartbeatTimer);this.heartbeatTimer=undefined;}
 }
 disconnect():void{
  this.stopHeartbeat();this.socket?.removeAllListeners();this.socket?.disconnect();this.socket=undefined;
  this.connected.set(false);this.activeToken='';this.joinedOrganizations.clear();this.joinedConversations.clear();
 }
}
