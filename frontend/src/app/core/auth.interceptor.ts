import {HttpInterceptorFn} from '@angular/common/http';
import {environment} from '../../environments/environment';
/* The backend verifies req.headers.authorization as a raw JWT, without a Bearer prefix. */
export const authInterceptor:HttpInterceptorFn=(request,next)=>{
 const token=sessionStorage.getItem('todos_access_token');
 if(!token||!request.url.startsWith(environment.apiUrl))return next(request);
 return next(request.clone({setHeaders:{Authorization:token}}));
};
