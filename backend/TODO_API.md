# Todo API

JWT is sent directly in the `Authorization` header without the `Bearer` prefix.

## Organizations, Workspaces, and Projects

All endpoints below use the base URL `/api/organizations` and require authentication.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | List organizations the current user belongs to |
| POST | `/` | Create an organization; creator becomes owner |
| GET | `/:organizationId` | Get organization details and members |
| PATCH | `/:organizationId` | Update organization name/description (owner/admin) |
| POST | `/:organizationId/members` | Add an existing registered user by email (owner/admin) |
| DELETE | `/:organizationId/members/:userId` | Remove an organization member (owner/admin) |
| GET | `/:organizationId/workspaces` | List workspaces in an organization |
| POST | `/:organizationId/workspaces` | Create a workspace (owner/admin) |
| PATCH | `/workspaces/:workspaceId` | Update workspace (owner/admin) |
| DELETE | `/workspaces/:workspaceId` | Archive workspace (owner/admin) |
| GET | `/workspaces/:workspaceId/projects` | List workspace projects |
| POST | `/workspaces/:workspaceId/projects` | Create a project |
| PATCH | `/projects/:projectId` | Update a project (creator or organization admin) |
| DELETE | `/projects/:projectId` | Archive a project (creator or organization admin) |

Organization creation body: `{ "name": "Engineering", "description": "Product engineering team" }`.
Member addition body: `{ "email": "teammate@example.com", "role": "member" }`; role can be `admin` or `member`. Only existing registered accounts can be added.
Workspace creation body: `{ "name": "Backend", "key": "BACK", "description": "Backend engineering" }`; key is optional and is generated from the name when omitted.
Project creation body: `{ "name": "TaskFlow API", "description": "Project description", "dueDate": "2026-12-31T00:00:00.000Z" }`.

Every organization member can access its workspaces and the tasks inside them. Organization owners/admins manage members and workspaces. Removing a member also removes their assignments from that organization's tasks. Workspace task detail, comments, activity, and attachments require current organization membership.

The application hierarchy is `Organizations → Workspaces → Tasks`. To create a task directly inside a workspace, send `workspaceId` in the normal `POST /api/todo/addTodo` body. The API derives `organizationId` from the workspace; clients cannot choose the organization independently. When listing tasks, add `workspaceId` to `GET /api/todo/AllTodos`; every current member of that organization can see tasks in the selected workspace. Assignees on workspace tasks must also be organization members. Personal Todo lists and statistics exclude organization workspace tasks. The optional project-scoped API remains available for compatibility, but it is not part of the main frontend navigation.

Base URL for personal and workspace task operations: `/api/todo`. Personal Todo queries omit organization tasks; workspace queries must include the authenticated member's `workspaceId`.

## Todo and assignment endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/addTodo` | Create todo |
| GET | `/AllTodos` | List active todos with pagination/filter/sort |
| GET | `/AllTodosUsers` | Admin: list active todos for all users |
| GET | `/todo/:id` | Get one active personal todo or a workspace task accessible to the current member |
| GET | `/AllTodoByTitle?title=...` | Search by title |
| GET | `/AllTodoByStatus?status=...` | Filter by owner status |
| GET | `/stats` | Active todo statistics |
| PATCH | `/updateTodo/:id` | Update todo |
| PATCH | `/assign/:id` | Owner assigns users |
| PATCH | `/unassign/:id` | Owner removes assignee |
| GET | `/assignableUsers` | Search assignable users |
| GET | `/assignedToMe` | Todos assigned to current user |
| GET | `/assignedByMe` | Todos assigned by current user |
| PATCH | `/assigned/:id/status` | Update only current assignee's status |
| DELETE | `/deleteTodo/:id` | Move todo to trash |
| DELETE | `/clearTodo` | Move all active todos to trash |
| GET | `/trash` | List deleted todos |
| PATCH | `/restore/:id` | Restore a todo |
| DELETE | `/permanent/:id` | Permanently delete a todo already in trash |

Assignment payloads: `{ "userIds": ["USER_ID_1", "USER_ID_2"] }`; unassign: `{ "userId": "USER_ID_1" }`; assignee status: `{ "status": "in-progress" }`.

Each assignee has a separate status in `assignedStatuses`; updating one assignee does not change the owner's status or another assignee's status. Maximum 20 assignees.

## Review workflow

| Method | Endpoint | Description |
|---|---|---|
| GET | `/review-queue` | List tasks waiting for owner/admin review |
| POST | `/:id/submit-review` | Assignee submits completed work for review |
| PATCH | `/:id/review` | Owner/Admin approves or requests changes | 

A task can be submitted after all assigned teammates have completed their individual work. While review is pending or approved, assignees cannot change their progress status. If the owner or an administrator requests changes, the task and all assignee progress statuses return to `in-progress`; the review note is retained and assignees can work and submit again. The owner or an administrator can also revoke an earlier approval by requesting changes. An approved assignee cannot change their status; only the task owner can edit the task's overall status.

## Attachments

| Method | Endpoint | Description |
|---|---|---|
| POST | `/:id/attachments` | Upload one or more task attachments |
| DELETE | `/:id/attachments/:attachmentId` | Delete an attachment |

Upload using `multipart/form-data` with the field name `attachments`. Send up to 5 files per request, 10 MB per file, and 20 files per task. Supported types: JPG, PNG, WEBP, PDF, TXT, CSV, DOC, DOCX, XLS, XLSX, PPT, PPTX, and ZIP.

Personal task owners and assignees can upload and view attachments. Current organization members can upload and view workspace task attachments. Only the task owner or the user who uploaded a specific file can delete it. Files are stored in Cloudinary; metadata (original name, secure URL, MIME type, size, uploader and upload date) is stored on the task document. The existing profile-image Multer configuration is kept separate and unchanged.

## Comments and activity

| Method | Endpoint | Description |
|---|---|---|
| GET | `/comments/:todoId` | Owner/assignee or workspace member lists comments |
| POST | `/comments/:todoId` | Owner/assignee or workspace member adds comment |
| PATCH | `/comments/:todoId/:commentId` | Author or owner edits comment |
| DELETE | `/comments/:todoId/:commentId` | Author or owner deletes comment |
| GET | `/activity/:id` | Owner/assignee or workspace member reads activity history |

Comment body: `{ "text": "I have started working on this task." }`. Comment length: 1-2000 characters. Activity tracks creation, edits, assignment, unassignment, individual status changes, comments, attachments, soft deletion and restoration.

## Due date reminders

After MongoDB connects, a background check runs immediately and every 15 minutes. It emails the owner and current assignees once when an active, incomplete todo enters the 24-hour deadline window. Configure `Email_User` and `Email_Password` for Gmail SMTP. A unique index prevents duplicate reminders per todo and recipient.

## Soft delete

Normal lists and stats exclude trashed todos. Delete and clear operations set `deletedAt`; use trash and restore endpoints to recover. Permanent delete also removes comments, activity and reminder records.

## Query options

`workspaceId` (optional; returns all tasks in a workspace the user can access), `projectId` (optional; legacy project filter), `page` (default 1), `limit` (1-100, default 10), `sortBy` (createdAt, updatedAt, deadline, title, status, priority), `order` (asc/desc), `status` (not-started/in-progress/done), `priority` (low/medium/high), `type` (task/todo), `category`, `search` (partial title), `overdue` (true/false). Dates use ISO 8601.

Recurring todos are intentionally not included.

## Notifications and Socket.IO

All notification REST endpoints require the same JWT in the `Authorization` header used by the rest of the API (without the `Bearer ` prefix).

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/notifications?page=1&limit=20` | List the current user's notifications |
| GET | `/api/notifications?isRead=false` | List unread notifications |
| GET | `/api/notifications/unread-count` | Get unread count |
| PATCH | `/api/notifications/:id/read` | Mark one notification as read |
| PATCH | `/api/notifications/read-all` | Mark all notifications as read |
| DELETE | `/api/notifications/:id` | Delete one notification |
| DELETE | `/api/notifications/clear` | Clear current user's notifications |

Socket.IO connects to the same HTTP server. The client sends its JWT in the Socket.IO handshake auth object:

```js
import { io } from "socket.io-client";

const socket = io("http://localhost:3000", {
  auth: { token: YOUR_JWT_TOKEN },
});

socket.on("notification:new", (notification) => {
  console.log(notification);
});
```

The server authenticates the socket with the JWT and joins it to a private `user:<userId>` room. Notifications are stored in MongoDB before the `notification:new` event is emitted. Events are created for task assignment/removal, assignee status changes, task updates/deletion/restoration, comments, attachment uploads/deletions, review actions, invitation acceptance, and successful 24-hour deadline reminders. Attachment notifications include the affected file name(s). When a participant changes a task or its attachments, the server also emits `todo:changed` to the task owner and assigned users so open task views can reload the latest task data.

Install dependencies after pulling the changes with `npm install`. For a frontend running on another origin, set `CLIENT_URL` in `.env` to its allowed origin (comma-separated origins are supported). The server defaults to permissive CORS when `CLIENT_URL` is not set; configure it for production.


## Admin endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/admin/setup` | One-time initial Admin setup while no Admin account exists |
| POST | `/api/admin/create-admin` | Admin creates another Admin account |
| GET | `/api/admin/admins` | List Admin accounts |

The setup endpoint is intended only for the initial bootstrap. The create-admin and list-admins endpoints require an authenticated Admin account.


## Platform roles and organization permissions

TaskFlow separates platform permissions from organization membership roles:

- Platform Super Admin (platformRole=superAdmin): full platform control. Can list every organization and user, suspend/reactivate organizations and users, create Platform Admin accounts, and review the platform audit log.
- Platform Admin (platformRole=platformAdmin): legacy platform-level administrator. Retains the existing Admin-level operational screens but cannot create Platform Admins or access the Super Admin platform-control API.
- Organization Owner (members.role=owner): the account that created the organization. There is one owner per organization. The owner can appoint multiple Organization Admins, demote/remove administrators, manage members/workspaces, and transfer ownership.
- Organization Admin (members.role=admin): manages organization settings, regular members, and workspaces. An Organization Admin cannot appoint/remove another Organization Admin or transfer ownership.
- Organization Member (members.role=member): can access organization-wide workspaces and only restricted workspaces they have explicitly joined.

A user can have different organization roles in different organizations. Organization roles are independent of platform roles.

### Super Admin bootstrap

On a brand-new database, POST /api/admin/setup creates the first account as the Platform Super Admin. If the database already contains a legacy Admin account but has no Super Admin, configure SUPER_ADMIN_SETUP_KEY on the backend and call POST /api/admin/setup-super-admin with the normal account fields plus setupKey. The setup key is one-time and must be kept private. After a Super Admin exists, the endpoint is locked. Public registration cannot choose or modify platform roles.

New accounts default to platformRole=user. Legacy accounts with role=Admin are treated as Platform Admins unless explicitly created as the Super Admin.

### Organization membership management

| Method | Endpoint | Description |
|---|---|---|
| PATCH | /:organizationId/members/:userId/role | Owner changes a member between admin and member |
| POST | /:organizationId/transfer-ownership | Owner transfers ownership to an existing organization member |
| POST | /workspaces/:workspaceId/members | Owner/Admin adds an organization member to a workspace |
| DELETE | /workspaces/:workspaceId/members/:userId | Owner/Admin removes a workspace member |

Member addition body: { "email": "person@example.com", "role": "member" }. Only the owner can add a member directly as an Organization Admin. An Organization Admin can add regular members only.

Role update body: { "role": "admin" } or { "role": "member" }. Ownership transfer body: { "newOwnerId": "USER_ID" }. The new owner must already belong to the organization. The previous owner becomes an Organization Admin.

Workspace creation accepts optional visibility="organization" or visibility="restricted". The default is organization-wide and preserves the existing behavior. A restricted workspace is accessible only to organization owners/admins and explicitly added workspace members. Workspace member body: { "userId": "USER_ID", "role": "member" }; role can be member or manager.

Task creation, assignment, comments, activity, attachments, review and invitations check current organization/workspace access. Workspace assignees must be organization members and, for restricted workspaces, must have workspace access. A person must be added to the organization before they can be assigned to an organization task. Removing an organization member also removes their workspace memberships and task assignments.

### Platform control API

All /api/platform endpoints require an authenticated Platform Super Admin.

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/platform/overview | Platform-wide user, organization, workspace and task counts |
| GET | /api/platform/organizations | Paginated organization list; supports page, limit, status, search |
| PATCH | /api/platform/organizations/:organizationId/status | Suspend/reactivate an organization with status=suspended or status=active |
| GET | /api/platform/users | Paginated user list; supports page, limit, status, search |
| PATCH | /api/platform/users/:userId/status | Suspend/reactivate a user with isActive=false or isActive=true |
| POST | /api/platform/admins | Create a Platform Admin account |
| GET | /api/platform/activity | Paginated platform audit log |

Suspended users cannot log in, make authenticated API requests, or connect to Socket.IO. Suspended organizations are inaccessible to their members until reactivated. Platform status changes and organization membership/workspace changes are recorded in platformActivities.

Platform Admin accounts cannot suspend or create other platform administrators. A Super Admin cannot suspend their own account or another Super Admin through the user-status endpoint. User deletion is restricted to the Super Admin and is rejected while the user still belongs to an organization; suspension is the preferred reversible action.

## Workspace planning, task templates, dependencies and time tracking

All endpoints use the `/api/planning` base path and require authentication.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/workspaces/:workspaceId` | Get planning data, up to 300 workspace tasks, templates and the current user's active timer |
| PATCH | `/tasks/:taskId/schedule` | Update planned start, deadline and estimated minutes |
| PATCH | `/tasks/:taskId/dependencies` | Replace prerequisite task IDs |
| GET | `/workspaces/:workspaceId/templates` | List workspace task templates |
| POST | `/workspaces/:workspaceId/templates` | Create a template (workspace manager/admin) |
| DELETE | `/templates/:templateId` | Delete a template (workspace manager/admin) |
| POST | `/templates/:templateId/apply` | Create a task from a template |
| PATCH | `/tasks/:taskId/recurrence` | Configure daily, weekly or monthly recurrence |
| POST | `/workspaces/:workspaceId/recurring/generate` | Generate due recurring tasks |
| GET | `/timer` | Get the current user's active timer |
| POST | `/tasks/:taskId/timer/start` | Start a timer for a workspace task |
| POST | `/timer/stop` | Stop the current timer |
| GET | `/workspaces/:workspaceId/reports?from=...&to=...` | Time report by teammate and task |

Schedule payload example:
`{ "plannedStartAt": "2027-01-05T09:00:00.000Z", "deadline": "2027-01-06T17:00:00.000Z", "estimateMinutes": 240 }`.

Dependency payload example:
`{ "dependencies": ["TASK_ID_1", "TASK_ID_2"] }`. Dependencies must be in the same workspace. Self-links, circular dependency chains, foreign-workspace tasks and more than 20 dependencies are rejected. A task cannot be completed until all non-deleted prerequisite tasks are complete.

Template payload example:
`{ "name": "Weekly review", "title": "Review weekly metrics", "description": "Check the team's weekly results.", "category": "Operations", "priority": "medium", "estimateMinutes": 60 }`. Only the workspace creator, manager, organization owner/admin or platform super-admin can create/delete templates. Members who can access the workspace can apply templates.

Recurrence payload example:
`{ "enabled": true, "frequency": "weekly", "interval": 1, "endsAt": "2027-06-30T23:59:59.000Z" }`. Supported frequency values are `daily`, `weekly` and `monthly`. Set `enabled: false` to disable recurrence. The generator creates at most five overdue occurrences for each source task per request, skips archived workspaces and suspended organizations, and preserves the original gap between planned start and deadline. It is invoked on the workspace planning screen, by the explicit generation endpoint and by an hourly Vercel Schedule after deployment. A unique series/occurrence index prevents duplicate occurrences when requests race.

Timer requests are scoped to the authenticated user. Only one running timer is permitted per user. Stop requests accept an optional `{ "taskId": "..." }` body. Reports default to the previous 30 days, accept an optional ISO date range no longer than 180 days, and return up to 5,000 time entries.

The internal `GET /api/internal/recurring-tasks` endpoint is protected by `Authorization: Bearer <CRON_SECRET>`. `backend/vercel.json` registers an hourly Vercel invocation after deployment. Each run processes up to 200 due series and creates up to five catch-up occurrences per series; the endpoint returns aggregate counts only. The endpoint is intended for the scheduler, not normal user requests.


## Platform role policy

- Exactly one user can have `platformRole: "superAdmin"`; a unique partial MongoDB index enforces this at the database level.
- Only this explicit role can access `/api/platform/*` and the Super Admin area.
- Bootstrap endpoints `POST /api/admin/setup` and `POST /api/admin/setup-super-admin` require the server-side `SUPER_ADMIN_SETUP_KEY` and share one atomic one-time lock.
- There is no Platform Admin creation endpoint. Legacy `platformAdmin` accounts do not receive platform-wide permissions.
- Organization `owner/admin/member` roles and workspace `manager/member` roles remain scoped to their own resources.
