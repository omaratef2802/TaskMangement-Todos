import {bootstrapApplication} from '@angular/platform-browser';
import {provideHttpClient,withInterceptors} from '@angular/common/http';
import {provideRouter,withComponentInputBinding,withViewTransitions} from '@angular/router';
import {AppComponent} from './app/app.component';
import {routes} from './app/app.routes';
import {authInterceptor} from './app/core/auth.interceptor';
import {friendlyErrorInterceptor} from './app/core/friendly-error.interceptor';
bootstrapApplication(AppComponent,{providers:[provideHttpClient(withInterceptors([authInterceptor,friendlyErrorInterceptor])),provideRouter(routes,withComponentInputBinding(),withViewTransitions())]}).catch(console.error);
