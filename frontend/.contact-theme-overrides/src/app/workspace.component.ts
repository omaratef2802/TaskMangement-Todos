import {CommonModule} from '@angular/common';
import {Component,HostListener,OnDestroy,OnInit,inject,signal} from '@angular/core';
import {Subscription,filter} from 'rxjs';
import {NavigationEnd,Router,RouterLink,RouterLinkActive,RouterOutlet} from '@angular/router';
import {ApiService} from './core/api.service';
import {SocketService} from './core/socket.service';
import {ThemeService} from './core/theme.service';
import {I18nService} from './core/i18n.service';
import {NotificationItem,User} from './core/models';
import {UserAvatarComponent} from './core/user-avatar.component';
@Component({standalone:true,selector:'app-workspace',imports:[CommonModule,RouterOutlet,RouterLink,RouterLinkActive,UserAvatarComponent],template:`
<div class="app-shell" [class.collapsed]="collapsed()">
@if(menuOpen()){<div class="drawer-scrim" (click)="closeMenu()"></div>}
<aside id="taskflow-sidebar" class="sidebar" [class.open]="menuOpen()">
<div class="side-head"><a class="brand" routerLink="/app" (click)="closeMenu()"><span class="brand-mark"><i class="bi bi-check2"></i></span><span class="nav-text">TaskFlow</span></a><button type="button" class="icon-button side-toggle" (click)="toggleCollapse()" [attr.aria-label]="i.t('collapse')"><i class="bi bi-layout-sidebar"></i></button></div>
<button type="button" class="side-search" data-cmdk><i class="bi bi-search"></i><span class="nav-text">{{i.t('search')}}</span><kbd class="nav-text">{{kbd}}</kbd></button>
<nav class="side-nav">
<a class="nav-link" routerLink="/app/notifications" (click)="closeMenu()" routerLinkActive="active"><i class="bi bi-bell"></i><span class="nav-text">{{i.t('notifications')}}</span>@if(unread()){<span class="nav-badge">{{unread()}}</span>}</a>
<a class="nav-link" routerLink="/app/chat" (click)="closeMenu()" routerLinkActive="active"><i class="bi bi-chat-dots"></i><span class="nav-text">Chat</span></a>
<a class="nav-link" routerLink="/app/assigned" (click)="closeMenu()" routerLinkActive="active"><i class="bi bi-inbox"></i><span class="nav-text">{{i.t('assignedToMe')}}</span></a>
<a class="nav-link" routerLink="/app/reviews" (click)="closeMenu()" routerLinkActive="active"><i class="bi bi-clipboard-check"></i><span class="nav-text">{{i.t('reviewQueue')}}</span></a>
<span class="nav-label">{{i.t('workspace')}}</span>
<a class="nav-link" routerLink="/app" (click)="closeMenu()" routerLinkActive="active" [routerLinkActiveOptions]="{exact:true}"><i class="bi bi-grid"></i><span class="nav-text">{{i.t('overview')}}</span></a>
<a class="nav-link" routerLink="/app/tasks" (click)="closeMenu()" routerLinkActive="active"><i class="bi bi-list-task"></i><span class="nav-text">{{i.t('todo')}}</span></a>
<a class="nav-link" routerLink="/app/board" (click)="closeMenu()" routerLinkActive="active"><i class="bi bi-kanban"></i><span class="nav-text">Kanban board</span></a>
<a class="nav-link" routerLink="/app/assigned-by" (click)="closeMenu()" routerLinkActive="active"><i class="bi bi-send"></i><span class="nav-text">{{i.t('assignedByMe')}}</span></a>
<a class="nav-link" routerLink="/app/calendar" (click)="closeMenu()" routerLinkActive="active"><i class="bi bi-calendar3"></i><span class="nav-text">{{i.t('calendar')}}</span></a>
<a class="nav-link" routerLink="/app/tools" (click)="closeMenu()" routerLinkActive="active"><i class="bi bi-sliders"></i><span class="nav-text">Task tools</span></a>
<a class="nav-link" routerLink="/app/activity" (click)="closeMenu()" routerLinkActive="active"><i class="bi bi-clock-history"></i><span class="nav-text">Activity log</span></a>
<a class="nav-link" routerLink="/app/organizations" (click)="closeMenu()" routerLinkActive="active"><i class="bi bi-building"></i><span class="nav-text">{{i.t('organizations')}}</span></a>
<button type="button" class="nav-label nav-fold" (click)="toggleLists()"><span class="nav-text">{{i.t('myLists')}}</span><i class="bi" [class.bi-chevron-down]="listsOpen()" [class.bi-chevron-right]="!listsOpen()"></i></button>
@if(listsOpen()){
<a class="nav-link category-nav-link" routerLink="/app/tasks" [queryParams]="{}" (click)="closeMenu()" [routerLinkActive]="'active'" [routerLinkActiveOptions]="{exact:true}"><i class="bi bi-grid"></i><span class="nav-text">{{i.t('allCategories')}}</span></a>
@for(item of categories();track item.name){<a class="nav-link category-nav-link" [routerLink]="['/app/tasks']" [queryParams]="{category:item.name}" (click)="closeMenu()"><span class="category-dot"></span><span class="category-name nav-text">{{item.name}}</span><span class="nav-count nav-text">{{item.count}}</span></a>}
@if(!categories().length){<small class="category-empty nav-text">{{i.t('noCategories')}}</small>}}

@if(isSuperAdmin()){<a class="nav-link" routerLink="/app/platform" (click)="closeMenu()" routerLinkActive="active"><i class="bi bi-shield-lock"></i><span class="nav-text">Platform control</span></a>}
</nav>
<div class="side-foot"><a class="nav-link" routerLink="/" (click)="closeMenu()"><i class="bi bi-house"></i><span class="nav-text">Home</span></a><a class="nav-link" routerLink="/app/trash" (click)="closeMenu()" routerLinkActive="active"><i class="bi bi-trash3"></i><span class="nav-text">{{i.t('trash')}}</span></a></div>
</aside>
<main class="main-area"><header class="topbar"><button type="button" class="icon-button mobile-menu" (click)="toggleMenu()"><i class="bi bi-list"></i></button>
<div class="breadcrumb"><span>TaskFlow</span><i class="bi bi-chevron-right"></i><b>{{i.t(sectionKey())}}</b></div>
<div class="topbar-right"><button type="button" class="cmdk-btn" data-cmdk><i class="bi bi-search"></i><span>{{i.t('search')}}</span><kbd>{{kbd}}</kbd></button>
<button type="button" class="icon-button notification-button" routerLink="/app/notifications"><i class="bi bi-bell"></i>@if(unread()){<em></em>}</button><button type="button" class="language-switch" (click)="i.toggle()" [attr.aria-label]="i.lang()==='en'?'Switch to Arabic':'Switch to English'" [attr.title]="i.lang()==='en'?'Switch to Arabic':'Switch to English'"><i class="bi bi-translate" aria-hidden="true"></i><span>{{i.lang()==='en'?'عربي':'EN'}}</span></button><div class="theme-toolbar"><button type="button" aria-label="Light theme" [class.active]="theme.preference()==='light'" (click)="theme.set('light')"><i class="bi bi-sun"></i></button><button type="button" aria-label="Dark theme" [class.active]="theme.preference()==='dark'" (click)="theme.set('dark')"><i class="bi bi-moon-stars"></i></button><button type="button" aria-label="System theme" [class.active]="theme.preference()==='system'" (click)="theme.set('system')"><i class="bi bi-display"></i></button></div>
<div class="acct"><button type="button" class="top-avatar" (click)="acctOpen.update(v=>!v)" aria-haspopup="menu"><app-user-avatar [user]="profile()" size="34px"></app-user-avatar></button>
@if(acctOpen()){<div class="menu-scrim" (click)="acctOpen.set(false)"></div><div class="acct-menu" role="menu">
<div class="menu-head"><b>{{profile()?.fname}} {{profile()?.lname}}</b><small>{{profile()?.mail}}</small></div>
<a class="menu-item" routerLink="/app/profile"><i class="bi bi-person"></i>{{i.t('profile')}}</a>
<div class="menu-row"><span>{{i.t('language')}}</span><span class="seg"><button type="button" [class.on]="i.lang()==='en'" (click)="i.set('en')">EN</button><button type="button" [class.on]="i.lang()==='ar'" (click)="i.set('ar')">ع</button></span></div>
<div class="menu-row"><span>{{i.t('themeLbl')}}</span><span class="seg"><button type="button" [class.on]="theme.preference()==='system'" (click)="theme.set('system')"><i class="bi bi-display"></i></button><button type="button" [class.on]="theme.preference()==='light'" (click)="theme.set('light')"><i class="bi bi-sun"></i></button><button type="button" [class.on]="theme.preference()==='dark'" (click)="theme.set('dark')"><i class="bi bi-moon-stars"></i></button></span></div>
<button type="button" class="menu-item danger" (click)="logout()"><i class="bi bi-box-arrow-right"></i>{{i.t('signOut')}}</button></div>}</div></div></header>
<div class="page-content"><router-outlet /></div>
<nav class="tabbar"><a routerLink="/app" routerLinkActive="active" [routerLinkActiveOptions]="{exact:true}"><i class="bi bi-grid"></i><span>{{i.t('overview')}}</span></a><a routerLink="/app/tasks" routerLinkActive="active"><i class="bi bi-list-task"></i><span>{{i.t('todo')}}</span></a><a routerLink="/app/notifications" routerLinkActive="active"><i class="bi bi-bell"></i><span>{{i.t('notifications')}}</span>@if(unread()){<em></em>}</a><a routerLink="/app/calendar" routerLinkActive="active"><i class="bi bi-calendar3"></i><span>{{i.t('calendar')}}</span></a><button type="button" (click)="toggleMenu()" [attr.aria-expanded]="menuOpen()" aria-controls="taskflow-sidebar" aria-label="More navigation"><i class="bi bi-three-dots"></i><span>{{i.t('more')}}</span></button></nav>
<div class="toast-stack" aria-live="polite" aria-relevant="additions">
@for(toast of toasts();track toast.id){<article class="app-toast">
<button class="toast-open" (click)="openToast(toast)"><span class="toast-icon"><i class="bi bi-bell"></i></span><span class="toast-copy"><b>{{toast.title}}</b><small>{{toast.message}}</small><em>{{toast.conversationId?'Open chat':toast.todoId&&!['todo_unassigned','todo_deleted'].includes(toast.type)?i.t('openTask'):i.t('viewNotifications')}}</em></span></button>
<button class="toast-dismiss" (click)="dismissToast(toast.id)" aria-label="Dismiss notification"><i class="bi bi-x-lg"></i></button>
</article>}
</div>
</main></div>`})
export class WorkspaceComponent implements OnInit,OnDestroy{
 private readonly api=inject(ApiService);private readonly socket=inject(SocketService);private readonly router=inject(Router);
 readonly theme=inject(ThemeService);readonly i=inject(I18nService);readonly profile=signal<User|null>(null);readonly unread=signal(0);readonly menuOpen=signal(false);readonly collapsed=signal(localStorage.getItem('tf_collapsed')==='1');readonly listsOpen=signal(localStorage.getItem('tf_lists')!=='0');readonly acctOpen=signal(false);readonly section=signal('');readonly kbd=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘K':'Ctrl K';private gPending=false;private routerSub?:Subscription;readonly categories=signal<{name:string;count:number}[]>([]);readonly toasts=signal<{id:number;notificationId:string;title:string;message:string;todoId:string|null;conversationId:string|null;conversationOrganizationId:string|null;type:string}[]>([]);
 private categoriesSubscription?:Subscription;private notificationsChangedSubscription?:Subscription;private todoChangesSubscription?:Subscription;private notificationSubscription?:Subscription;private toastTimers=new Map<number,number>();private toastSequence=0;
 ngOnInit():void{const sync=()=>{this.section.set(this.router.url.split(/[?#]/)[0].split('/')[2]||'');this.acctOpen.set(false);this.menuOpen.set(false);};sync();this.routerSub=this.router.events.pipe(filter(e=>e instanceof NavigationEnd)).subscribe(sync);this.api.profile().subscribe({next:r=>this.profile.set(r.data),error:()=>this.logout()});this.refreshUnread();this.notificationsChangedSubscription=this.api.notificationsChanged$.subscribe(()=>this.refreshUnread());this.refreshCategories();this.categoriesSubscription=this.api.categoriesChanged$.subscribe(()=>this.refreshCategories());this.todoChangesSubscription=this.socket.todoChanged$.subscribe(event=>this.api.notifyTodoChanged(event));
 this.notificationSubscription=this.socket.notification$.subscribe(value=>{this.showNotification(value);this.refreshUnread();this.refreshCategories();});
 }
 ngOnDestroy():void{this.routerSub?.unsubscribe();this.categoriesSubscription?.unsubscribe();this.notificationsChangedSubscription?.unsubscribe();this.todoChangesSubscription?.unsubscribe();this.notificationSubscription?.unsubscribe();this.toastTimers.forEach(timer=>window.clearTimeout(timer));this.toastTimers.clear();}
 showNotification(value:unknown):void{
  const notification=value as NotificationItem;
  if(!notification||typeof notification.title!=='string')return;
  const todoId=typeof notification.todoId==='object'&&notification.todoId?notification.todoId._id:typeof notification.todoId==='string'?notification.todoId:null;
  const rawConversation=(notification as unknown as {conversationId?:string|{_id?:string;organizationId?:string|{_id?:string}}}).conversationId;
  const conversationId=typeof rawConversation==='object'&&rawConversation?rawConversation._id||null:typeof rawConversation==='string'?rawConversation:null;
  const rawOrganization=typeof rawConversation==='object'&&rawConversation?rawConversation.organizationId:null;
  const conversationOrganizationId=typeof rawOrganization==='object'&&rawOrganization?rawOrganization._id||null:typeof rawOrganization==='string'?rawOrganization:null;
  const id=++this.toastSequence;
  const toast={id,notificationId:notification._id||'',title:notification.title,message:notification.message||'You have a new update.',todoId,conversationId,conversationOrganizationId,type:notification.type||'info'};
  this.toasts.update(items=>[...items.slice(-3),toast]);
  const timer=window.setTimeout(()=>this.dismissToast(id),6500);
  this.toastTimers.set(id,timer);
 }
 dismissToast(id:number):void{const timer=this.toastTimers.get(id);if(timer)window.clearTimeout(timer);this.toastTimers.delete(id);this.toasts.update(items=>items.filter(item=>item.id!==id));}
 openToast(toast:{id:number;notificationId:string;todoId:string|null;conversationId:string|null;conversationOrganizationId:string|null;type:string}):void{
  if(toast.notificationId)this.api.markNotificationRead(toast.notificationId).subscribe({next:()=>this.refreshUnread(),error:()=>undefined});
  this.dismissToast(toast.id);
  if(toast.conversationId)this.router.navigate(['/app/chat'],{queryParams:{organizationId:toast.conversationOrganizationId,conversationId:toast.conversationId}});else if(toast.todoId&&!['todo_unassigned','todo_deleted'].includes(toast.type))this.router.navigate(['/app/tasks',toast.todoId]);else this.router.navigateByUrl('/app/notifications');
 }
 sectionKey():string{const m:Record<string,string>={'':'overview',tasks:'todo',board:'todo',assigned:'assignedToMe','assigned-by':'assignedByMe',calendar:'calendar',chat:'chat',tools:'tools',activity:'activity',notifications:'notifications',trash:'trash',reviews:'reviewQueue',organizations:'organizations',admin:'adminPanel',profile:'profile'};return m[this.section()]??'overview';}
 toggleCollapse():void{const v=!this.collapsed();this.collapsed.set(v);try{localStorage.setItem('tf_collapsed',v?'1':'0');}catch{}}
 toggleLists():void{const v=!this.listsOpen();this.listsOpen.set(v);try{localStorage.setItem('tf_lists',v?'1':'0');}catch{}}
 @HostListener('document:keydown',['$event']) onKey(e:KeyboardEvent):void{const t=e.target as HTMLElement;if(e.metaKey||e.ctrlKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable)return;
  if(e.key==='['){this.toggleCollapse();return;}
  if(this.gPending){this.gPending=false;const m:Record<string,string>={i:'/app/notifications',t:'/app/tasks',o:'/app',c:'/app/calendar',m:'/app/assigned'};if(m[e.key]){e.preventDefault();this.router.navigateByUrl(m[e.key]);}return;}
  if(e.key==='g'){this.gPending=true;window.setTimeout(()=>this.gPending=false,900);}}
 toggleMenu():void{this.menuOpen.update(v=>!v);}
 closeMenu():void{this.menuOpen.set(false);}
 isAdmin():boolean{return false;}
 isSuperAdmin():boolean{return this.profile()?.platformRole==='superAdmin';}
 initials():string{const u=this.profile();return u?((u.fname?.[0]||'')+(u.lname?.[0]||'')).toUpperCase():'TF';}
 refreshUnread():void{this.api.unreadCount().subscribe({next:r=>this.unread.set(r.data.unreadCount),error:()=>undefined});}
 refreshCategories():void{this.api.categories().subscribe({next:r=>this.categories.set(r.data||[]),error:()=>this.categories.set([])});}
 logout():void{sessionStorage.removeItem('todos_access_token');this.socket.disconnect();this.router.navigateByUrl('/login');}
}
