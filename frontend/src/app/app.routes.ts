import {Routes} from '@angular/router';
import {authGuard,adminGuard,superAdminGuard,guestGuard} from './core/auth.guard';
import {AuthComponent} from './auth.component';
import {WorkspaceComponent} from './workspace.component';
import {DashboardComponent,TaskListComponent} from './tasks.component';
import {TaskDetailComponent} from './task-detail.component';
import {CalendarComponent} from './calendar.component';
import {NotificationsComponent,TrashComponent} from './personal-pages.component';
import {ProfileComponent,AdminComponent} from './account-pages.component';
import {ReviewQueueComponent} from './review-queue.component';
import {SetupAdminComponent} from './setup-admin.component';
import {OrganizationsComponent} from './organizations.component';
import {OrganizationDetailComponent} from './organization-detail.component';
import {PlatformAdminComponent} from './platform-admin.component';
export const routes:Routes=[
 {path:'login',component:AuthComponent,canActivate:[guestGuard]},
 {path:'setup-admin',component:SetupAdminComponent,canActivate:[guestGuard]},
 {path:'register',component:AuthComponent,canActivate:[guestGuard],data:{mode:'register'}},
 {path:'forgot-password',component:AuthComponent,canActivate:[guestGuard],data:{mode:'forgot'}},
 {path:'app',component:WorkspaceComponent,canActivate:[authGuard],children:[
  {path:'',component:DashboardComponent},
  {path:'organizations',component:OrganizationsComponent},
  {path:'organizations/:organizationId/workspaces/:workspaceId',component:TaskListComponent,data:{mode:'workspace'}},
  {path:'organizations/:organizationId',component:OrganizationDetailComponent},
  {path:'tasks',component:TaskListComponent,data:{mode:'mine'}},
  {path:'assigned',component:TaskListComponent,data:{mode:'assigned'}},
  {path:'assigned-by',component:TaskListComponent,data:{mode:'assignedBy'}},
  {path:'tasks/:id',component:TaskDetailComponent},
  {path:'calendar',component:CalendarComponent},
  {path:'notifications',component:NotificationsComponent},
  {path:'trash',component:TrashComponent},
  {path:'profile',component:ProfileComponent},
  {path:'admin',component:AdminComponent,canActivate:[adminGuard]},
  {path:'platform',component:PlatformAdminComponent,canActivate:[superAdminGuard]},
  {path:'reviews',component:ReviewQueueComponent},
 ]},
 {path:'',pathMatch:'full',redirectTo:'app'},
 {path:'**',redirectTo:'app'}
];
