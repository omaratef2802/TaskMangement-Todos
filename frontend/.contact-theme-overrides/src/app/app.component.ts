import {AfterViewInit,Component,HostListener,OnDestroy,OnInit,inject} from '@angular/core';
import {NavigationEnd,Router,RouterOutlet} from '@angular/router';
import {filter,Subscription} from 'rxjs';
import {SocketService} from './core/socket.service';

@Component({
 selector:'app-root',
 standalone:true,
 imports:[RouterOutlet],
 template:'<div class="tf-pointer-aura" aria-hidden="true"></div><router-outlet />'
})
export class AppComponent implements AfterViewInit,OnInit,OnDestroy {
 private aura?:HTMLDivElement;
 private readonly router=inject(Router);
 private readonly socket=inject(SocketService);
 private routerSubscription?:Subscription;

 ngOnInit():void{
  this.syncSocket();
  this.routerSubscription=this.router.events.pipe(filter(event=>event instanceof NavigationEnd)).subscribe(()=>this.syncSocket());
 }

 ngOnDestroy():void{this.routerSubscription?.unsubscribe();}

 private syncSocket():void{
  const token=sessionStorage.getItem('todos_access_token');
  if(token)this.socket.connect(token,()=>{});
  else if(this.socket.connected())this.socket.disconnect();
 }

 ngAfterViewInit():void {
  this.aura=document.querySelector<HTMLDivElement>('.tf-pointer-aura')??undefined;
 }

 @HostListener('document:pointermove',['$event'])
 onPointerMove(event:PointerEvent):void {
  if(event.pointerType==='touch'||!this.aura)return;
  this.aura.style.transform=`translate3d(${event.clientX}px,${event.clientY}px,0) translate(-50%,-50%)`;
  this.aura.classList.add('is-visible');
 }

 @HostListener('document:mouseleave')
 onPointerLeave():void {
  this.aura?.classList.remove('is-visible');
 }
}