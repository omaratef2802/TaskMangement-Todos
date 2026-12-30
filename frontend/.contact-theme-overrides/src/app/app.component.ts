import {AfterViewInit,Component,HostListener} from '@angular/core';
import {RouterOutlet} from '@angular/router';

@Component({
 selector:'app-root',
 standalone:true,
 imports:[RouterOutlet],
 template:'<div class="tf-pointer-aura" aria-hidden="true"></div><router-outlet />'
})
export class AppComponent implements AfterViewInit {
 private aura?:HTMLDivElement;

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