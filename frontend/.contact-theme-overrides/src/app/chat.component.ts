import {CommonModule,DatePipe} from '@angular/common';
import {Component,OnDestroy,OnInit,computed,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {Subscription} from 'rxjs';
import {ApiService} from './core/api.service';
import {SocketService} from './core/socket.service';
import {Organization} from './core/models';
import {ChatConversation,ChatMessage,ChatPerson,TaskFlowFeaturesService} from './taskflow-features.service';

@Component({
 standalone:true,selector:'app-chat',imports:[CommonModule,FormsModule,DatePipe],
 template:`
 <main class="chat-page">
  <header class="chat-heading"><div><span class="eyebrow">TEAM COMMUNICATION</span><h1>Messages</h1><p>Talk to your teammates and keep project conversations in one place.</p></div>
   <label class="org-picker">Organization<select [ngModel]="organizationId()" (ngModelChange)="chooseOrganization($event)" name="organization"><option value="">Choose organization</option>@for(org of organizations();track org._id){<option [value]="org._id">{{org.name}}</option>}</select></label>
  </header>
  @if(error()){<div class="notice error">{{error()}}</div>}
  @if(!organizationId()){<div class="empty-state"><i class="bi bi-chat-dots"></i><b>Choose an organization</b><span>Chat is available between members of the same organization.</span></div>}
  @else{
   <section class="chat-layout">
    <aside class="chat-sidebar">
     <div class="sidebar-head"><b>Conversations</b><button class="icon-btn" (click)="groupMode.set(!groupMode())" title="Create group"><i class="bi bi-people"></i></button></div>
     @if(groupMode()){
      <div class="group-create"><input [(ngModel)]="groupName" name="groupName" placeholder="Group name"><small>Select at least two teammates:</small>@for(person of people();track person._id){@if(person._id!==currentUserId()){<label><input type="checkbox" [checked]="groupIds().includes(person._id)" (change)="toggleGroupMember(person._id,$any($event.target).checked)">{{person.fname}} {{person.lname}}</label>}}<div class="group-actions"><button class="soft" (click)="createGroup()" [disabled]="!groupName.trim()||groupIds().length<2">Create</button><button class="quiet" (click)="groupMode.set(false)">Cancel</button></div></div>
     }
     <div class="conversation-list">
      @for(conversation of conversations();track conversation._id){<button class="conversation-item" [class.active]="selectedConversationId()===conversation._id" (click)="selectConversation(conversation)">
       <span class="avatar-wrap"><span class="avatar">{{conversationInitials(conversation)}}</span>@if(conversationOnline(conversation)){<i class="online-dot"></i>}</span>
       <span class="conversation-copy"><b>{{conversationTitle(conversation)}}</b><small>{{conversation.lastMessage||'Start a conversation'}}</small></span>
       @if(conversation.unreadCount){<em>{{conversation.unreadCount>99?'99+':conversation.unreadCount}}</em>}
      </button>}
      @if(!conversations().length){<div class="small-empty">No conversations yet. Start one from the people list.</div>}
     </div>
     <div class="people-section"><div class="section-title"><b>People</b><span>{{onlineCount()}} online</span></div>
      @for(person of people();track person._id){@if(person._id!==currentUserId()){<button class="person-item" (click)="startDirect(person)"><span class="avatar-wrap"><span class="avatar">{{initials(person)}}</span>@if(person.isOnline){<i class="online-dot"></i>}</span><span><b>{{person.fname}} {{person.lname}}</b><small>{{person.isOnline?'Online':lastSeen(person.lastSeenAt)}}</small></span><i class="bi bi-chat"></i></button>}}
     </div>
    </aside>
    <section class="conversation-panel">
     @if(selectedConversation()){
      <header class="conversation-head"><div class="head-avatar">{{conversationInitials(selectedConversation()!)}}</div><div><b>{{conversationTitle(selectedConversation()!)}}</b><small>{{selectedConversation()!.type==='group'?'Group chat':conversationStatus(selectedConversation()!)}}</small></div><span class="connection" [class.connected]="socket.connected()"><i></i>{{socket.connected()?'Live':'Reconnecting'}}</span></header>
      <div class="messages" #messageList>
       @for(message of messages();track message._id){<article class="message-row" [class.own]="isMine(message)">
        <div class="message-bubble">
         @if(!isMine(message)){<b class="sender">{{senderName(message)}}</b>}
         @if(message.replyTo){<div class="reply-preview"><b>{{senderNameFrom(message.replyTo.senderId)}}</b><span>{{message.replyTo.text||'Original message unavailable'}}</span></div>}
         @if(message.deletedAt){<p class="deleted-message">This message was deleted.</p>}@else{
          @if(message.text){<p>{{message.text}}</p>}
          @for(file of message.attachments||[];track file._id){<a class="attachment" [href]="file.url" target="_blank" rel="noopener"><i class="bi bi-paperclip"></i>{{file.name}}</a>}
         }
         <footer><time>{{message.createdAt|date:'shortTime'}}</time>@if(message.editedAt){<small>edited</small>}@if(isMine(message)&&wasRead(message)){<small class="read-label">Seen</small>}
          @if(isMine(message)&&!message.deletedAt){<button (click)="beginEdit(message)" title="Edit message"><i class="bi bi-pencil"></i></button><button (click)="removeMessage(message)" title="Delete message"><i class="bi bi-trash"></i></button>}
          @if(!message.deletedAt){<button (click)="replyTo(message)" title="Reply"><i class="bi bi-reply"></i></button>}
         </footer>
        </div>
       </article>}
       @if(!messages().length){<div class="empty-messages">No messages yet. Say hello.</div>}
       @if(typingName()){<div class="typing">{{typingName()}} is typing…</div>}
      </div>
      @if(replyTarget()){<div class="replying"><span>Replying to {{senderName(replyTarget()!)}}</span><button (click)="replyTarget.set(null)">×</button></div>}
      @if(editingId()){<div class="edit-note">Editing message <button (click)="cancelEdit()">Cancel</button></div>}
      <form class="composer" (ngSubmit)="sendMessage()">
       <div class="mention-suggestions">@for(person of mentionSuggestions();track person._id){<button type="button" (click)="insertMention(person)">@{{person.username}} <small>{{person.fname}} {{person.lname}}</small></button>}</div>
       <textarea [(ngModel)]="draftText" name="draft" rows="2" maxlength="4000" placeholder="Write a message… Use @ to mention a teammate." (input)="onDraftInput()" (keydown)="onComposerKey($event)"></textarea>
       <div class="composer-bottom"><label class="attach-btn"><i class="bi bi-paperclip"></i><span>Attach</span><input type="file" multiple (change)="selectFiles($event)" hidden></label><small>{{files().length}}/5 files selected</small><button class="send-btn" type="submit" [disabled]="sending()||(!draftText.trim()&&!files().length)">{{sending()?'Sending…':'Send'}} <i class="bi bi-send"></i></button></div>
       @if(files().length){<div class="file-list">@for(file of files();track file.name){<span>{{file.name}} <button type="button" (click)="removeFile(file)">×</button></span>}</div>}
      </form>
     }@else{<div class="empty-state"><i class="bi bi-chat-square-text"></i><b>Select a conversation</b><span>Pick a teammate or create a group to start chatting.</span></div>}
    </section>
   </section>
  }
 </main>`,
 styles:[`
 :host{display:block;color:var(--ink)}.chat-page{height:calc(100vh - 112px);min-height:560px;max-width:1500px;margin:0 auto;display:flex;flex-direction:column}.chat-heading{display:flex;align-items:end;justify-content:space-between;gap:15px;margin:3px 0 16px;flex:none}.eyebrow{font-size:10px;color:var(--a1);letter-spacing:1.3px;font-weight:800}.chat-heading h1{font-size:27px;font-weight:800;margin:5px 0}.chat-heading p{font-size:12px;color:var(--muted);margin:0}.org-picker{display:grid;gap:5px;font-size:10px;color:var(--muted);font-weight:700}.org-picker select{min-width:210px;padding:9px 10px;border-radius:9px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}.chat-layout{display:grid;grid-template-columns:320px minmax(0,1fr);gap:12px;flex:1;min-height:0}.chat-sidebar,.conversation-panel{background:var(--surface);border:1px solid var(--line);border-radius:16px;overflow:hidden;min-height:0}.chat-sidebar{display:flex;flex-direction:column}.sidebar-head{display:flex;justify-content:space-between;align-items:center;padding:15px 16px;border-bottom:1px solid var(--line);font-size:12px}.icon-btn{width:30px;height:30px;border-radius:8px;border:1px solid var(--line);background:var(--surface-alt);color:var(--ink)}.conversation-list{padding:7px;overflow:auto;max-height:42%}.conversation-item,.person-item{width:100%;display:flex;align-items:center;gap:10px;padding:10px;border:0;border-radius:10px;background:transparent;color:var(--ink);text-align:left;cursor:pointer}.conversation-item:hover,.person-item:hover{background:var(--surface-alt)}.conversation-item.active{background:color-mix(in srgb,var(--a1) 12%,var(--surface-alt))}.avatar-wrap{position:relative;flex:none}.avatar,.head-avatar{width:37px;height:37px;border-radius:12px;background:color-mix(in srgb,var(--a2) 17%,var(--surface-alt));color:var(--a2);display:grid;place-items:center;font-size:12px;font-weight:800}.online-dot{position:absolute;right:-2px;bottom:-1px;width:10px;height:10px;border:2px solid var(--surface);border-radius:50%;background:#24b47e}.conversation-copy{display:grid;gap:4px;min-width:0;flex:1}.conversation-copy b,.person-item b{font-size:11px}.conversation-copy small,.person-item small{display:block;color:var(--muted);font-size:9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px}.conversation-item em{font-style:normal;background:var(--a1);color:#fff;border-radius:20px;min-width:19px;height:19px;display:grid;place-items:center;font-size:9px}.people-section{border-top:1px solid var(--line);padding:10px;overflow:auto;flex:1}.section-title{display:flex;justify-content:space-between;color:var(--muted);font-size:10px;padding:3px 6px 8px}.person-item{padding:7px}.person-item>span:nth-child(2){display:grid;gap:3px;flex:1;min-width:0}.person-item>i{color:var(--muted);font-size:12px}.conversation-panel{display:flex;flex-direction:column}.conversation-head{display:flex;align-items:center;gap:11px;padding:13px 17px;border-bottom:1px solid var(--line);flex:none}.head-avatar{width:38px;height:38px}.conversation-head>div:nth-child(2){display:grid;gap:4px}.conversation-head b{font-size:12px}.conversation-head small{font-size:10px;color:var(--muted)}.connection{display:flex;align-items:center;gap:6px;margin-left:auto;color:var(--muted);font-size:9px}.connection i{width:7px;height:7px;border-radius:50%;background:#d7a23b}.connection.connected i{background:#24b47e}.messages{padding:18px;overflow:auto;display:flex;flex-direction:column;gap:10px;flex:1;min-height:0;background:var(--page)}.message-row{display:flex;justify-content:flex-start}.message-row.own{justify-content:flex-end}.message-bubble{max-width:min(78%,620px);padding:10px 12px;border-radius:13px;background:var(--surface);border:1px solid var(--line);box-shadow:0 2px 7px #00000008}.own .message-bubble{background:color-mix(in srgb,var(--a1) 11%,var(--surface));border-color:color-mix(in srgb,var(--a1) 18%,var(--line))}.sender{font-size:10px;color:var(--a2)}.message-bubble p{font-size:12px;line-height:1.6;margin:4px 0;white-space:pre-wrap;overflow-wrap:anywhere}.message-bubble footer{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:6px;color:var(--muted)}.message-bubble time,.message-bubble footer small{font-size:9px}.message-bubble footer button{border:0;background:transparent;color:var(--muted);padding:1px 3px;font-size:10px}.message-bubble footer .read-label{color:var(--a1)}.attachment{display:flex;align-items:center;gap:5px;font-size:10px;color:var(--a1);text-decoration:none;padding:4px 0}.reply-preview{padding:6px 8px;border-left:2px solid var(--a2);background:var(--surface-alt);border-radius:5px;display:grid;gap:3px;margin-bottom:7px}.reply-preview b{font-size:9px}.reply-preview span{font-size:10px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:360px}.deleted-message{font-style:italic;color:var(--muted)}.typing{font-size:10px;color:var(--muted);padding:3px}.empty-messages{margin:auto;color:var(--muted);font-size:12px}.composer{padding:12px 15px;border-top:1px solid var(--line);position:relative;flex:none}.composer textarea{width:100%;resize:vertical;max-height:130px;min-height:52px;border:1px solid var(--line);background:var(--field,var(--surface-alt));color:var(--ink);border-radius:10px;padding:10px;font:inherit;font-size:12px;outline:none}.composer textarea:focus{border-color:var(--a1)}.composer-bottom{display:flex;align-items:center;gap:10px;padding-top:8px}.attach-btn{display:flex;align-items:center;gap:5px;font-size:10px;color:var(--muted);cursor:pointer}.composer-bottom>small{font-size:9px;color:var(--muted)}.send-btn{margin-left:auto;border:0;border-radius:9px;padding:9px 14px;background:var(--grad-btn,var(--a1));color:white;font-size:10px;font-weight:800}.send-btn:disabled{opacity:.5}.mention-suggestions{display:flex;gap:5px;flex-wrap:wrap}.mention-suggestions button{border:1px solid var(--line);border-radius:8px;background:var(--surface-alt);padding:5px 8px;font-size:9px;color:var(--a1)}.mention-suggestions small{color:var(--muted);padding-left:5px}.file-list{display:flex;gap:6px;flex-wrap:wrap;padding-top:6px}.file-list span{font-size:9px;background:var(--surface-alt);padding:5px 7px;border-radius:6px}.file-list button,.replying button{border:0;background:transparent;color:var(--muted)}.replying,.edit-note{padding:7px 15px;background:var(--surface-alt);font-size:10px;display:flex;justify-content:space-between}.edit-note button{border:0;background:transparent;color:var(--a1)}.group-create{padding:10px;border-bottom:1px solid var(--line);display:grid;gap:7px}.group-create>input{border:1px solid var(--line);background:var(--field,var(--surface-alt));color:var(--ink);border-radius:8px;padding:8px;font-size:11px}.group-create small{font-size:9px;color:var(--muted)}.group-create label{font-size:10px;display:flex;align-items:center;gap:7px}.group-actions{display:flex;gap:6px}.soft,.quiet{border:1px solid var(--line);border-radius:8px;background:var(--surface-alt);color:var(--ink);font-size:10px;padding:7px 10px}.quiet{background:transparent;color:var(--muted)}.small-empty{padding:20px 10px;text-align:center;color:var(--muted);font-size:10px}.empty-state{display:grid;place-items:center;gap:10px;min-height:300px;background:var(--surface);border:1px solid var(--line);border-radius:16px;color:var(--muted);text-align:center}.empty-state i{font-size:30px;color:var(--a1)}.empty-state b{color:var(--ink);font-size:14px}.empty-state span{font-size:11px}.notice{padding:10px 13px;background:var(--surface-alt);border-radius:9px;font-size:11px;margin-bottom:10px}.notice.error{color:#d95a70}@media(max-width:900px){.chat-layout{grid-template-columns:260px minmax(0,1fr)}}@media(max-width:700px){.chat-page{height:auto;min-height:calc(100vh - 120px)}.chat-heading{align-items:flex-start;flex-direction:column}.org-picker select{min-width:0;width:100%}.chat-layout{grid-template-columns:1fr;grid-template-rows:280px minmax(430px,1fr)}.chat-sidebar{min-height:280px}.conversation-list{max-height:110px}.people-section{max-height:120px}.message-bubble{max-width:90%}}`
 ]
})
export class ChatComponent implements OnInit,OnDestroy{
 readonly socket=inject(SocketService);
 private readonly api=inject(ApiService);
 private readonly features=inject(TaskFlowFeaturesService);
 private readonly route=inject(ActivatedRoute);
 readonly organizations=signal<Organization[]>([]);
 readonly people=signal<ChatPerson[]>([]);
 readonly conversations=signal<ChatConversation[]>([]);
 readonly selectedConversation=computed(()=>this.conversations().find(item=>item._id===this.selectedConversationId())||null);
 readonly messages=signal<ChatMessage[]>([]);
 readonly organizationId=signal('');
 readonly selectedConversationId=signal('');
 readonly currentUserId=signal('');
 draftText='';
 readonly draftSignal=signal('');
 readonly files=signal<File[]>([]);
 readonly replyTarget=signal<ChatMessage|null>(null);
 readonly editingId=signal('');
 readonly editingText=signal('');
 readonly loading=signal(false);
 readonly sending=signal(false);
 readonly error=signal('');
 readonly groupMode=signal(false);
 readonly groupIds=signal<string[]>([]);
 readonly typingName=signal('');
 readonly onlineCount=signal(0);
 groupName='';private typingTimer?:number;private readonly subs:Subscription[]=[];

 ngOnInit():void{
  this.api.profile().subscribe({next:r=>this.currentUserId.set(r.data._id),error:()=>undefined});
  this.api.organizations().subscribe({next:r=>{
   this.organizations.set(r.data||[]);
   const requested=this.route.snapshot.queryParamMap.get('organizationId');
   const first=(r.data||[]).find(item=>item._id===requested)||(r.data||[])[0];
   if(first)this.chooseOrganization(first._id);
  },error:e=>this.error.set(e.error?.message||'Could not load organizations.')});
  this.subs.push(this.socket.organizationPresence$.subscribe(event=>{
   if(event.organizationId!==this.organizationId())return;
   const online=new Set(event.onlineUserIds||[]);
   this.people.update(items=>items.map(person=>({...person,isOnline:online.has(person._id)})));
   this.onlineCount.set(online.size);
  }));
  this.subs.push(this.socket.chatMessage$.subscribe(value=>this.onIncomingMessage(value as ChatMessage)));
  this.subs.push(this.socket.chatMessageUpdated$.subscribe(value=>this.onMessageUpdated(value as ChatMessage)));
  this.subs.push(this.socket.chatMessageDeleted$.subscribe(event=>{
   if(event.conversationId===this.selectedConversationId())this.messages.update(items=>items.filter(item=>item._id!==event.messageId));
  }));
  this.subs.push(this.socket.chatTyping$.subscribe(event=>{
   if(event.conversationId!==this.selectedConversationId()||event.userId===this.currentUserId())return;
   const person=this.people().find(item=>item._id===event.userId);
   this.typingName.set(event.typing?(person?.fname||'A teammate'):'');
   if(this.typingTimer!==undefined)window.clearTimeout(this.typingTimer);
   if(event.typing)this.typingTimer=window.setTimeout(()=>this.typingName.set(''),2200);
  }));
  this.subs.push(this.socket.chatRead$.subscribe(event=>{
   if(event.conversationId!==this.selectedConversationId()||event.userId===this.currentUserId())return;
   this.messages.update(items=>items.map(item=>({...item,readBy:[...new Set([...(item.readBy||[]),event.userId])]})));
  }));
  this.subs.push(this.socket.conversationUpdated$.subscribe(()=>this.loadConversations()));
  this.subs.push(this.route.queryParamMap.subscribe(params=>{
   const organizationId=params.get('organizationId');if(organizationId&&organizationId!==this.organizationId()){const org=this.organizations().find(item=>item._id===organizationId);if(org)this.chooseOrganization(org._id);}const id=params.get('conversationId');if(id){const found=this.conversations().find(item=>item._id===id);if(found&&this.selectedConversationId()!==id)this.selectConversation(found);}
  }));
 }
 ngOnDestroy():void{
  if(this.organizationId())this.socket.leaveOrganization(this.organizationId());
  if(this.selectedConversationId())this.socket.leaveConversation(this.selectedConversationId());
  this.subs.forEach(item=>item.unsubscribe());if(this.typingTimer!==undefined)window.clearTimeout(this.typingTimer);
 }
 chooseOrganization(id:string):void{
  if(!id||id===this.organizationId())return;
  if(this.organizationId())this.socket.leaveOrganization(this.organizationId());
  if(this.selectedConversationId())this.socket.leaveConversation(this.selectedConversationId());
  this.organizationId.set(id);this.selectedConversationId.set('');this.messages.set([]);this.socket.joinOrganization(id);
  this.error.set('');this.loadPeople();this.loadConversations();
  this.features.organizationPresence(id).subscribe({next:r=>{
   const online=new Set(r.data.onlineUserIds||[]);
   this.people.update(items=>items.map(person=>({...person,isOnline:online.has(person._id)})));
   this.onlineCount.set(online.size);
  },error:()=>undefined});
 }
 loadPeople():void{this.features.people(this.organizationId()).subscribe({next:r=>{this.people.set(r.data||[]);this.onlineCount.set((r.data||[]).filter(p=>p.isOnline).length);},error:e=>this.error.set(e.error?.message||'Could not load people. Check your organization access.')});}
 loadConversations():void{if(!this.organizationId())return;this.features.conversations(this.organizationId()).subscribe({next:r=>{this.conversations.set(r.data||[]);const requested=this.route.snapshot.queryParamMap.get('conversationId');if(requested){const found=(r.data||[]).find(item=>item._id===requested);if(found&&this.selectedConversationId()!==requested)this.selectConversation(found);}},error:e=>this.error.set(e.error?.message||'Could not load conversations.')});}
 selectConversation(conversation:ChatConversation):void{
  if(this.selectedConversationId()===conversation._id)return;
  if(this.selectedConversationId())this.socket.leaveConversation(this.selectedConversationId());
  this.selectedConversationId.set(conversation._id);this.messages.set([]);this.replyTarget.set(null);
  this.socket.joinConversation(conversation._id);this.loading.set(true);
  this.features.messages(conversation._id).subscribe({
   next:r=>{this.messages.set(r.data||[]);this.loading.set(false);this.markRead();},
   error:e=>{this.loading.set(false);this.error.set(e.error?.message||'Could not load messages.');}
  });
  this.conversations.update(items=>items.map(item=>item._id===conversation._id?{...item,unreadCount:0}:item));
 }
 startDirect(person:ChatPerson):void{
  this.features.createDirect(this.organizationId(),person._id).subscribe({
   next:r=>{this.upsertConversation(r.data);this.selectConversation(r.data);},
   error:e=>this.error.set(e.error?.message||'Could not start this conversation.')
  });
 }
 createGroup():void{
  this.features.createGroup(this.organizationId(),this.groupName,this.groupIds()).subscribe({
   next:r=>{this.groupMode.set(false);this.groupName='';this.groupIds.set([]);this.upsertConversation(r.data);this.selectConversation(r.data);},
   error:e=>this.error.set(e.error?.message||'Could not create the group.')
  });
 }
 toggleGroupMember(id:string,checked:boolean):void{this.groupIds.update(items=>checked?[...new Set([...items,id])]:items.filter(item=>item!==id));}
 onDraftInput():void{
  this.draftSignal.set(this.draftText);
  const id=this.selectedConversationId();if(!id)return;
  this.socket.emitChatTyping(id,true);if(this.typingTimer!==undefined)window.clearTimeout(this.typingTimer);
  this.typingTimer=window.setTimeout(()=>this.socket.emitChatTyping(id,false),1100);
 }
 onComposerKey(event:KeyboardEvent):void{if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();this.sendMessage();}}
 sendMessage():void{
  const conversationId=this.selectedConversationId();if(!conversationId||this.sending())return;
  if(this.editingId()){this.saveEdit();return;}
  const text=this.draftText.trim();const files=this.files();
  if(!text&&!files.length)return;
  this.sending.set(true);
  this.features.sendMessage(conversationId,text,this.replyTarget()?this.replyTarget()!._id:null,files).subscribe({
   next:r=>{this.appendMessage(r.data);this.draftText='';this.draftSignal.set('');this.files.set([]);this.replyTarget.set(null);this.sending.set(false);this.socket.emitChatTyping(conversationId,false);this.markRead();},
   error:e=>{this.sending.set(false);this.error.set(e.error?.message||'Message could not be sent.');}
  });
 }
 markRead():void{const id=this.selectedConversationId();if(!id)return;this.features.markRead(id).subscribe({next:()=>this.loadConversations(),error:()=>undefined});}
 onIncomingMessage(message:ChatMessage):void{
  if(!message?.conversationId)return;
  if(message.conversationId===this.selectedConversationId()){this.appendMessage(message);this.markRead();}
  this.loadConversations();
 }
 onMessageUpdated(message:ChatMessage):void{if(message.conversationId===this.selectedConversationId())this.messages.update(items=>items.map(item=>item._id===message._id?message:item));}
 appendMessage(message:ChatMessage):void{this.messages.update(items=>items.some(item=>item._id===message._id)?items:[...items,message]);}
 beginEdit(message:ChatMessage):void{this.editingId.set(message._id);this.editingText.set(message.text);this.draftText=message.text;this.draftSignal.set(message.text);}
 saveEdit():void{
  const id=this.selectedConversationId(),messageId=this.editingId(),text=this.draftSignal().trim();if(!text)return;
  this.features.editMessage(id,messageId,text).subscribe({next:r=>{this.onMessageUpdated(r.data);this.cancelEdit();},error:e=>this.error.set(e.error?.message||'Could not edit the message.')});
 }
 cancelEdit():void{this.editingId.set('');this.editingText.set('');this.draftText='';this.draftSignal.set('');}
 removeMessage(message:ChatMessage):void{
  if(!window.confirm('Delete this message?'))return;
  this.features.deleteMessage(this.selectedConversationId(),message._id).subscribe({next:()=>this.messages.update(items=>items.filter(item=>item._id!==message._id)),error:e=>this.error.set(e.error?.message||'Could not delete the message.')});
 }
 replyTo(message:ChatMessage):void{this.replyTarget.set(message);this.draftSignal.update(value=>value);}
 selectFiles(event:Event):void{
  const input=event.target as HTMLInputElement;const selected=Array.from(input.files||[]);input.value='';
  if(this.files().length+selected.length>5){this.error.set('You can attach up to 5 files per message.');return;}
  if(selected.some(file=>file.size>10*1024*1024)){this.error.set('Each attachment must be 10 MB or smaller.');return;}
  this.files.update(current=>[...current,...selected]);
 }
 removeFile(file:File):void{this.files.update(items=>items.filter(item=>item!==file));}
 mentionSuggestions():ChatPerson[]{
  const last=this.draftSignal().split(/\s/).pop()||'';if(!last.startsWith('@')||last.length<2)return [];
  const q=last.slice(1).toLowerCase();return this.people().filter(person=>person._id!==this.currentUserId()&&person.username.toLowerCase().startsWith(q)).slice(0,5);
 }
 insertMention(person:ChatPerson):void{
  const parts=this.draftSignal().split(/\s/);parts[parts.length-1]='@'+person.username;
  this.draftText=parts.join(' ')+' ';this.draftSignal.set(this.draftText);
 }
 isMine(message:ChatMessage):boolean{return String((message.senderId as ChatPerson)?._id||message.senderId)===this.currentUserId();}
 senderName(message:ChatMessage):string{return this.senderNameFrom(message.senderId,message.deletedSenderName);}
 senderNameFrom(value:ChatPerson|string|null|undefined,deletedName=''):string{const person=value as ChatPerson|null;return person?.fname?person.fname+' '+person.lname:person?.username||deletedName||'Deleted User';}
 wasRead(message:ChatMessage):boolean{return (message.readBy||[]).some(id=>String(id)!==this.currentUserId());}
 initials(person:ChatPerson):string{return ((person.fname||'?')[0]+(person.lname||'')[0]).toUpperCase();}
 conversationInitials(conversation:ChatConversation):string{return this.initials(this.otherPerson(conversation)||{fname:conversation.name||'G',lname:''} as ChatPerson);}
 conversationTitle(conversation:ChatConversation):string{return conversation.type==='group'?conversation.name:(this.otherPerson(conversation)?.fname+' '+this.otherPerson(conversation)?.lname||'Direct message');}
 otherPerson(conversation:ChatConversation):ChatPerson|null{return conversation.participantIds.find(person=>person._id!==this.currentUserId())||null;}
 conversationOnline(conversation:ChatConversation):boolean{return !!this.otherPerson(conversation)?.isOnline;}
 conversationStatus(conversation:ChatConversation):string{return this.conversationOnline(conversation)?'Online':'Offline';}
 lastSeen(value:string|null):string{return value?'Last seen '+new Date(value).toLocaleString():'Offline';}
 upsertConversation(conversation:ChatConversation):void{this.conversations.update(items=>[conversation,...items.filter(item=>item._id!==conversation._id)]);}
}
