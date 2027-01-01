# TaskFlow — Angular Frontend

A standalone Angular 22 frontend for the integrated TaskFlow application. The `main` branch contains both frontend and backend.

## Requirements
- Node.js 24+
- npm
- MongoDB-backed API running locally (see the backend README / environment setup)

## Run locally
From the repository root:

```bash
cd frontend
npm install
npm start
```

Open http://localhost:4200.

The development API is configured in `src/environments/environment.development.ts`:
- REST API: `http://localhost:3000/api`
- Socket.IO: `http://localhost:3000`

For deployment, replace the sample host in `src/environments/environment.ts`.

If the frontend runs on a different origin, configure the backend `CLIENT_URL` to allow that origin.

## Implemented screens and workflows

### Authentication
- Sign in and registration
- Forgot password → email OTP → verify OTP → reset password
- Authenticated routes and admin-only route protection
- JWT sent in the `Authorization` header without the `Bearer` prefix

### Organizations and workspaces
- Browse organizations from a dedicated Organizations page, separately from personal Todo
- Open an organization to manage members and its workspaces
- Open a workspace to see and manage its shared tasks directly at `/app/organizations/:organizationId/workspaces/:workspaceId`
- Create tasks from inside a workspace; tasks are automatically linked to that workspace and organization
- Organization membership is checked by the backend for workspace tasks and collaboration

### Workspace
- Dashboard statistics and recent tasks
- My tasks, Assigned to me, Assigned by me
- Kanban board for personal, assigned and workspace tasks, with drag-and-drop and permission-aware status changes
- Search, status, priority, type, category, due-date and sorting filters
- Pagination, create, edit, status updates, move one/all tasks to trash
- Task detail page with owner/assignee-aware access
- Collaborator assignment and removal (up to the backend limit)
- Per-assignee status updates
- Comments: add, edit and delete according to backend permissions
- Activity history
- Attachments: upload up to 5 per request, image previews, open/download and permission-aware delete
- Calendar derived from task deadlines, including assigned tasks
- Notifications: live Socket.IO refresh, read one/all, delete one/all
- Trash: restore and permanently delete
- Profile: edit personal information, upload profile image, change password
- Admin panel: list/delete users and review all active tasks
- Light, Dark and System theme preferences
- Responsive desktop and mobile layout

## Backend contract
The UI uses the backend routes under `/api/user`, `/api/todo`, `/api/organizations` and `/api/notifications`. The API service is the single place for request definitions. Multipart uploads deliberately let the browser set the multipart content type and boundary.

The calendar is a frontend view built from task deadlines; the backend does not expose a separate calendar endpoint.

## Build
```bash
npm run build
```

The repository GitHub Actions workflow also builds this frontend on pushes to `main`.

## Branch separation
This branch contains the frontend implementation independently. It is not merged into `Backend-omaratef` or `main`. Integration should happen only after the frontend and backend are reviewed together.

## Integration note

The current backend Google OAuth callback responds with a JSON token payload rather than redirecting back into the Angular application. The frontend keeps the backend branch untouched; completing Google sign-in end-to-end requires a small callback redirect integration on the separate backend branch. Email/password authentication and OTP password recovery use the existing API directly.


### Public TaskFlow pages
- Public landing page with product overview and direct registration/login links.
- About, Contact & Feedback, and FAQ pages.
- Unknown public URLs display a branded not-found page; authenticated application pages remain under `/app`.

### Workspace insights and automation
- Team workload overview with assigned, in-progress, completed and overdue counts per visible workspace member.
- Direct workspace shortcuts for Kanban, Gantt planning, team insights and workflow automation.
- Live online indicators for organization members, refreshed through authenticated Socket.IO presence and a polling fallback.
- Workflow automation rules with task-created, task-assigned and task-status-changed triggers.
- Workspace managers, organization admins and owners can create, pause, update and delete automation rules.
- Workflow actions can notify the task creator, notify assignees, or set task priority.
- The prebuild restoration script reapplies the added routes, service methods and Socket.IO integration after restoring the original archived Angular source.


### Planning, Gantt and time management
- Workspace planning screen at `/app/organizations/:organizationId/workspaces/:workspaceId/plan`.
- Gantt-style task schedule using planned start dates and deadlines.
- Task dependencies with same-workspace validation, cycle prevention, and server-side prerequisite completion checks.
- Reusable task templates; only workspace managers, creators and organization admins can create or delete templates.
- Daily, weekly and monthly recurring tasks, generated on page access and by an hourly protected scheduler after deployment.
- Per-user task timers and workspace reports grouped by teammate and task.
- Command Palette opens with `Cmd+K` on macOS or `Ctrl+K` elsewhere.
- First-run onboarding guide is dismissed per user on the current browser.
- Added routes, service methods, and shell UI are restored by `restore-original-source.js`, so they survive the original source archive restoration during `prebuild`.

