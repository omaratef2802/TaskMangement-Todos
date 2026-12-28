# Backend — TaskFlow API

Node.js and Express API for the TaskFlow task-management application. The server uses MongoDB/Mongoose for persistence and Socket.IO for authenticated real-time updates.

## Requirements

- Node.js 24+
- npm
- MongoDB local instance or MongoDB Atlas

Optional integrations:
- Cloudinary for task attachments and profile images.
- SMTP credentials for OTP email and deadline reminders.
- Google OAuth credentials for Google sign-in.

## Installation

```bash
cd backend
npm install
```

Create a `.env` file in the `backend` directory. Configure only the integrations you use:

```dotenv
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/todos
SECRET=replace_with_a_long_random_jwt_secret
SUPER_ADMIN_SETUP_KEY=replace_with_a_private_random_key_at_least_16_characters
RESET_PASSWORD_SECRET=use_a_different_long_random_secret
CLIENT_URL=http://localhost:4200

# Cloudinary uploads (use the Cloudinary URL from your dashboard)
CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>

# Email (Gmail SMTP)
Email_User=
Email_Password=

# Google OAuth (optional)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:3000/api/user/google/callback
```

Use your actual Cloudinary and OAuth configuration names from your provider dashboard. Keep the file private and never commit real credentials.

## Run

```bash
npm start
```

The server connects to MongoDB before starting the HTTP server and Socket.IO. The default port is `3000`.

## Checks

```bash
npm run check
```

This runs Node.js syntax checks on `server.js` and JavaScript files under `src`. It is a syntax check, not a substitute for API, database, upload, or multi-user Socket.IO integration tests.

## Architecture

- `server.js` — environment loading, MongoDB connection, HTTP server, Socket.IO, and reminder scheduler.
- `src/app.js` — Express middleware, CORS, routes, and centralized error handling.
- `src/config` — database, Cloudinary, email, Passport, Multer, and Socket.IO configuration.
- `src/routers` — user, task, notification, and admin routes.
- `src/controllers` — HTTP request handlers.
- `src/services` — business logic for users, tasks, collaboration, invitations, attachments, notifications, and reminders.
- `src/modules` — Mongoose models.
- `src/middlewares` — authentication and request middleware.

## API and real-time contract

- REST base path: `/api`.
- Task endpoints: `/api/todo`.
- Notification endpoints: `/api/notifications`.
- Admin endpoints: `/api/admin`.
- JWT is sent directly in the `Authorization` header without the `Bearer` prefix.
- Socket.IO authenticates with `auth: { token }` and joins the authenticated user's private room.
- Relevant socket events include `notification:new` and `todo:changed`.

See [TODO_API.md](TODO_API.md) for endpoint details and payload examples.

## Platform Super Admin and organization roles

TaskFlow has exactly one platform-wide Super Admin. The account is provisioned once using a private `SUPER_ADMIN_SETUP_KEY`; a unique MongoDB partial index and a shared atomic bootstrap lock prevent a second Super Admin from being created.

Use the one-time `POST /api/admin/setup` endpoint (or the legacy recovery alias `POST /api/admin/setup-super-admin`) with the account fields and `setupKey`. This works for a brand-new database and for a database that contains old Admin accounts but no Super Admin yet. Configure the key only in the backend environment, never in Angular or a public repository. After setup, remove or rotate the key in the backend environment.

Only the account whose `platformRole` is exactly `superAdmin` can access platform-wide users, organizations, audit activity and platform controls. Legacy `platformAdmin` records are not granted platform access, and no new Platform Admin accounts can be created.

Organization Owner/Admin roles apply only inside their own organization. Workspace Manager/Member roles apply only inside their workspace. None of these roles grants platform-wide access.

## Organizations, workload, and workflow automation

Organizations can contain multiple workspaces. Workspace visibility and membership are enforced by the organization service on every workload and workflow request.

### Team workload
- `GET /api/organizations/workspaces/:workspaceId/workload`
- Returns workspace task totals and per-member assigned, not-started, in-progress, completed, overdue, high-priority and completion-rate metrics.
- Restricted workspaces return only the organization admins/owner and members of that workspace. User data is limited to display fields.

### Workflow rules
- `GET /api/workflows/workspaces/:workspaceId`
- `POST /api/workflows/workspaces/:workspaceId`
- `PATCH /api/workflows/:ruleId`
- `DELETE /api/workflows/:ruleId`

Rules are scoped to one workspace. Only organization owners/admins and workspace managers can create, update, pause or delete rules. Supported triggers are `task_created`, `task_assigned`, and `task_status_changed`. Optional conditions match task status and priority. Actions can notify the task creator, notify assignees, or set task priority.

Status conditions use the status value from the event that fired the rule. This includes an assignee's individual progress status, not only the task owner's overall status.

### Online presence
- `GET /api/organizations/:organizationId/presence`
- Socket.IO clients join an organization using `organization:join` and leave using `organization:leave`.
- The server verifies active organization membership before joining a room.
- `organization:presence` publishes online user IDs. Clients send `presence:heartbeat`; presence records expire automatically if a connection disappears.
- Removing an organization member immediately clears their stored presence and removes their active sockets from that organization's room on the current Socket.IO instance.

## Automated tests

```bash
npm test
npm run check
```

The workflow and workload tests run without modifying a production database. Production multi-user Socket.IO behavior, authenticated API calls and database integration still require an environment with test users and a test database.


## Workspace planning, reusable tasks and time tracking

All planning endpoints require the normal authenticated JWT. They use the current member's workspace access and do not expose another workspace's data.

### Planning and Gantt data
- `GET /api/planning/workspaces/:workspaceId` — tasks (up to 300), task templates, and the current user's active timer.
- `PATCH /api/planning/tasks/:taskId/schedule` — update `plannedStartAt`, `deadline`, and/or `estimateMinutes`.
- `PATCH /api/planning/tasks/:taskId/dependencies` — replace dependency IDs. Dependencies must be tasks in the same workspace; self-dependencies, cycles and more than 20 prerequisites are rejected.
- A task cannot be marked complete while one of its non-deleted prerequisites is not complete. This is enforced for the task owner and an assignee updating their own progress.

### Task templates
- `GET /api/planning/workspaces/:workspaceId/templates`
- `POST /api/planning/workspaces/:workspaceId/templates`
- `DELETE /api/planning/templates/:templateId`
- `POST /api/planning/templates/:templateId/apply`

Only the workspace creator, manager, organization owner/admin or platform super-admin can create or delete templates. Workspace members can apply an existing template to create a new task.

### Recurring tasks
- `PATCH /api/planning/tasks/:taskId/recurrence` — enable daily, weekly or monthly recurrence with an interval from 1 to 12 and an optional end date; send `{ "enabled": false }` to disable it.
- `POST /api/planning/workspaces/:workspaceId/recurring/generate` — create due occurrences (maximum five catch-up occurrences per source task per request).
- Recurrences are generated when the workspace planning screen is opened or when the generation endpoint is called. Future occurrences shift the original planned start and deadline together, preserving the task's planned duration. A unique series/occurrence index makes repeated requests idempotent. An hourly Vercel Schedule invokes the protected internal endpoint after deployment.

### Time tracking and reports
- `GET /api/planning/timer` — current user's active timer.
- `POST /api/planning/tasks/:taskId/timer/start` — start tracking time for a workspace task.
- `POST /api/planning/timer/stop` — stop the current timer; optional body: `{ "taskId": "..." }`.
- `GET /api/planning/workspaces/:workspaceId/reports?from=...&to=...` — report tracked time by member and task. Defaults to the last 30 days, maximum range 180 days, and returns at most 5,000 sessions.

Only one timer can run per user at a time. Time entries are attributed to the authenticated user and workspace. Duration is calculated on the server when the timer stops.

- Recurring tasks are generated by the workspace planning screen and by a CRON_SECRET-protected internal endpoint. The backend Vercel Schedules configuration registers an hourly production invocation at `/api/internal/recurring-tasks`; each run processes up to 200 due series and creates up to five catch-up occurrences per series. The endpoint returns only aggregate counts.
