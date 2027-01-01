import {Routes} from '@angular/router';
import {authGuard,superAdminGuard,guestGuard} from './core/auth.guard';
import {AuthComponent} from './auth.component';
import {WorkspaceComponent} from './workspace.component';
import {DashboardComponent,TaskListComponent} from './tasks.component';
import {TaskDetailComponent} from './task-detail.component';
import {KanbanBoardComponent} from './kanban.component';
import {WorkspaceWorkloadComponent} from './workspace-workload.component';
import {WorkflowAutomationComponent} from './workflow-automation.component';
import {WorkspacePlanningComponent} from './workspace-planning.component';
import {AdvancedCalendarComponent} from './calendar-advanced.component';
import {TaskToolsComponent} from './task-tools.component';
import {ActivityFeedComponent} from './activity-feed.component';
import {ChatComponent} from './chat.component';
import {NotificationsComponent,TrashComponent} from './personal-pages.component';
import {ProfileComponent} from './account-pages.component';
import {ReviewQueueComponent} from './review-queue.component';
import {SetupAdminComponent} from './setup-admin.component';
import {OrganizationsComponent} from './organizations.component';
import {OrganizationDetailComponent} from './organization-detail.component';
import {PlatformAdminComponent} from './platform-admin.component';
import {PlatformUserDetailComponent} from './platform-user-detail.component';
import {PlatformOrganizationDetailComponent} from './platform-organization-detail.component';
import {LandingComponent} from './landing.component';
import {PublicPageComponent} from './public-page.component';
import {ContactPageComponent} from './contact-page.component';
import {ContactInboxComponent} from './contact-inbox.component';
export const routes:Routes=[
 {path:'login',component:AuthComponent,canActivate:[guestGuard]},
 {path:'setup-admin',component:SetupAdminComponent,canActivate:[guestGuard]},
 {path:'register',component:AuthComponent,canActivate:[guestGuard],data:{mode:'register'}},
 {path:'forgot-password',component:AuthComponent,canActivate:[guestGuard],data:{mode:'forgot'}},
 {path:'app',component:WorkspaceComponent,canActivate:[authGuard],children:[
  {path:'',component:DashboardComponent},
  {path:'organizations',component:OrganizationsComponent},
  {path:'organizations/:organizationId/workspaces/:workspaceId/board',component:KanbanBoardComponent},
  {path:'organizations/:organizationId/workspaces/:workspaceId/plan',component:WorkspacePlanningComponent},
  {path:'organizations/:organizationId/workspaces/:workspaceId/insights',component:WorkspaceWorkloadComponent},
  {path:'organizations/:organizationId/workspaces/:workspaceId/automation',component:WorkflowAutomationComponent},
  {path:'organizations/:organizationId/workspaces/:workspaceId',component:TaskListComponent,data:{mode:'workspace'}},
  {path:'organizations/:organizationId',component:OrganizationDetailComponent},
  {path:'tasks',component:TaskListComponent,data:{mode:'mine'}},
  {path:'board',component:KanbanBoardComponent},
  {path:'assigned',component:TaskListComponent,data:{mode:'assigned'}},
  {path:'assigned-by',component:TaskListComponent,data:{mode:'assignedBy'}},
  {path:'tasks/:id',component:TaskDetailComponent},
  {path:'calendar',component:AdvancedCalendarComponent},
  {path:'chat',component:ChatComponent},
  {path:'tools',component:TaskToolsComponent},
  {path:'activity',component:ActivityFeedComponent},
  {path:'notifications',component:NotificationsComponent},
  {path:'trash',component:TrashComponent},
  {path:'profile',component:ProfileComponent},
  {path:'platform/users/:userId',component:PlatformUserDetailComponent,canActivate:[superAdminGuard]},
  {path:'platform/organizations/:organizationId',component:PlatformOrganizationDetailComponent,canActivate:[superAdminGuard]},
  {path:'admin',component:PlatformAdminComponent,canActivate:[superAdminGuard]},
  {path:'platform',component:PlatformAdminComponent,canActivate:[superAdminGuard]},
  {path:'contact-messages',component:ContactInboxComponent,canActivate:[superAdminGuard]},
  {path:'reviews',component:ReviewQueueComponent},
 ]},
 {path:'',component:LandingComponent,pathMatch:'full'},
 {path:'about',component:PublicPageComponent,data:{page:'about'}},
 {path:'contact',component:ContactPageComponent},
 {path:'faq',component:PublicPageComponent,data:{page:'faq'}},
 {path:'**',component:PublicPageComponent,data:{page:'not-found'}}
];
