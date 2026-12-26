import {CanActivateFn,Router} from '@angular/router';
import {inject} from '@angular/core';
import {ApiService} from './api.service';
import {catchError,map,of} from 'rxjs';

export const authGuard:CanActivateFn=()=>{
 const token=sessionStorage.getItem('todos_access_token');
 return token?true:inject(Router).createUrlTree(['/login']);
};
export const guestGuard:CanActivateFn=()=>{
 const token=sessionStorage.getItem('todos_access_token');
 return token?inject(Router).createUrlTree(['/app']):true;
};
export const adminGuard:CanActivateFn=()=>{
 const router=inject(Router);
 if(!sessionStorage.getItem('todos_access_token'))return router.createUrlTree(['/login']);
 return inject(ApiService).profile().pipe(
  map(response=>response.data.role==='Admin'||response.data.platformRole==='platformAdmin'||response.data.platformRole==='superAdmin'?true:router.createUrlTree(['/app'])),
  catchError(()=>of(router.createUrlTree(['/login'])))
 );
};
export const superAdminGuard:CanActivateFn=()=>{
 const router=inject(Router);
 if(!sessionStorage.getItem('todos_access_token'))return router.createUrlTree(['/login']);
 return inject(ApiService).profile().pipe(
  map(response=>response.data.platformRole==='superAdmin'?true:router.createUrlTree(['/app'])),
  catchError(()=>of(router.createUrlTree(['/login'])))
 );
};
