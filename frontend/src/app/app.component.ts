import {AfterViewInit,Component,ElementRef,HostListener,OnDestroy,inject} from '@angular/core';
import {RouterOutlet} from '@angular/router';

@Component({
 selector:'app-root',
 standalone:true,
 imports:[RouterOutlet],
 template:'<div class="tf-pointer-aura" aria-hidden="true"></div><router-outlet />'
})
export class AppComponent implements AfterViewInit,OnDestroy {
 private readonly host=inject(ElementRef<HTMLElement>);
 private aura?:HTMLDivElement;
 private targetX=0;
 private targetY=0;
 private currentX=0;
 private currentY=0;
 private frame=0;

 ngAfterViewInit():void {
  this.aura=this.host.nativeElement.querySelector<HTMLDivElement>('.tf-pointer-aura')??undefined;
 }

 @HostListener('document:pointermove',['$event'])
 onPointerMove(event:PointerEvent):void {
  if(event.pointerType==='touch'||!this.aura)return;
  this.targetX=event.clientX;
  this.targetY=event.clientY;
  if(!this.aura.classList.contains('is-visible')){
   this.currentX=this.targetX;
   this.currentY=this.targetY;
   this.aura.style.transform=`translate3d(${this.currentX}px,${this.currentY}px,0) translate(-50%,-50%)`;
   this.aura.classList.add('is-visible');
  }
  if(!this.frame)this.frame=window.requestAnimationFrame(()=>this.animateAura());
 }

 @HostListener('document:mouseleave')
 onPointerLeave():void {
  this.aura?.classList.remove('is-visible');
 }

 private animateAura():void {
  if(!this.aura){this.frame=0;return;}
  const dx=this.targetX-this.currentX;
  const dy=this.targetY-this.currentY;
  this.currentX+=dx*.38;
  this.currentY+=dy*.38;
  this.aura.style.transform=`translate3d(${this.currentX}px,${this.currentY}px,0) translate(-50%,-50%)`;
  if(Math.abs(dx)>.3||Math.abs(dy)>.3){
   this.frame=window.requestAnimationFrame(()=>this.animateAura());
  }else{
   this.frame=0;
  }
 }

 ngOnDestroy():void {
  if(this.frame)window.cancelAnimationFrame(this.frame);
 }
}
