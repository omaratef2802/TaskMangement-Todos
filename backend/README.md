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
RESET_PASSWORD_SECRET=use_a_different_long_random_secret
CLIENT_URL=http://localhost:4200

# Required to run the protected reminder endpoint
CRON_SECRET=replace_with_a_long_random_secret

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

## Run locally

```bash
npm start
```

The server connects to MongoDB before starting the HTTP server and Socket.IO. The default port is `3000`.

## Deploy on Vercel

Create two Vercel projects from the same GitHub repository and select the `vercel-deploy` branch:

1. **Backend project:** set Root Directory to `backend`. Vercel uses `server.js` as the Express/HTTP server entry point.
2. **Frontend project:** set Root Directory to `frontend`. The included `vercel.json` builds Angular and publishes `dist/todos/browser`.

Add these environment variables to the backend Vercel project:

- `MONGODB_URI` — MongoDB Atlas connection string.
- `SECRET` and `RESET_PASSWORD_SECRET` — strong, separate secrets.
- `CLIENT_URL` — the deployed frontend URL, without a trailing slash.
- `CRON_SECRET` — a strong random value used only by the reminder scheduler.
- `CLOUDINARY_URL` — required for image and attachment uploads.
- `Email_User` and `Email_Password` — required for email and deadline reminders.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL` — add these only when enabling Google sign-in. The callback URL must be `https://YOUR-BACKEND-PROJECT.vercel.app/api/user/google/callback`.

After the backend has a Vercel domain, replace `YOUR-BACKEND-PROJECT` in `frontend/src/environments/environment.ts` with that exact project name, then deploy the frontend. Set `CLIENT_URL` in the backend to the frontend's deployed URL and redeploy the backend.

### Deadline reminders every 15 minutes

The backend exposes `GET` and `POST /api/cron/todo-reminders`. It requires this request header:

```http
Authorization: Bearer YOUR_CRON_SECRET
```

Use [Upstash QStash](https://upstash.com/qstash) to call the endpoint every 15 minutes. Create a schedule with destination `https://YOUR-BACKEND-PROJECT.vercel.app/api/cron/todo-reminders`, cron expression `*/15 * * * *`, and method `POST`. Add the forwarded header `Upstash-Forward-Authorization: Bearer YOUR_CRON_SECRET` using the same value configured in Vercel. QStash retries failed deliveries; its free tier includes 1,000 messages per day and a 15-minute maximum HTTP response duration. Vercel Hobby Functions still have their own 5-minute maximum, which is the effective limit for this endpoint. The endpoint returns `401` if the secret is missing or incorrect, and `503` if `CRON_SECRET` is not configured.

The in-process `setInterval` was removed because Vercel Functions are request-driven and should not be relied on to run background timers continuously.

### Socket.IO on Vercel

The Socket.IO server and Angular client use the Vercel WebSocket path `/api/socket-io/socket.io` and the WebSocket transport directly. Vercel closes long-lived connections when the Function reaches its maximum duration, so the client reconnects automatically. Vercel may route a new connection to a different Function instance; the current in-memory Socket.IO adapter does not relay events between separate instances. For reliable cross-instance real-time delivery, configure a shared Socket.IO adapter such as Redis before using this as a multi-instance production service.

## Checks

```bash
npm run check
```

This runs Node.js syntax checks on `server.js` and JavaScript files under `src`. It is a syntax check, not a substitute for API, database, upload, or multi-user Socket.IO integration tests.

## Architecture

- `server.js` — HTTP server, Socket.IO, and local development startup.
- `src/app.js` — Express middleware, database connection, CORS, protected reminder endpoint, routes, and centralized error handling.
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
