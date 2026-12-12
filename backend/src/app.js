const express = require("express");
const mongoose = require("mongoose");
const crypto = require("crypto");
const passport = require("./config/passport");
const connectDB = require("./config/connectDb");
const ApiError = require("./utils/ApiError");
const {
  sendDueTodoReminders,
  migrateAssigneeStatuses,
} = require("./services/todoReminders");

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:4200")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    );
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.use(express.json());

let reminderMigrationPromise;

const handleTodoReminderCron = async (req, res, next) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return res.status(503).json({ message: "CRON_SECRET is not configured" });
  }

  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(req.get("authorization") || "");
  const isAuthorized =
    received.length === expected.length &&
    crypto.timingSafeEqual(received, expected);

  if (!isAuthorized) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    await connectDB();

    if (!reminderMigrationPromise) {
      reminderMigrationPromise = migrateAssigneeStatuses().catch((error) => {
        reminderMigrationPromise = null;
        throw error;
      });
    }

    await reminderMigrationPromise;
    await sendDueTodoReminders();

    return res.status(200).json({
      success: true,
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    return next(error);
  }
};

app.route("/api/cron/todo-reminders")
  .get(handleTodoReminderCron)
  .post(handleTodoReminderCron);

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

app.use(passport.initialize());

const users = require("./routers/users");
const todos = require("./routers/todos");
const notifications = require("./routers/notifications");
const admin = require("./routers/admin");
const organizations = require("./routers/organizations");

app.use("/api/user", users);
app.use("/api/todo", todos);
app.use("/api/notifications", notifications);
app.use("/api/admin", admin);
app.use("/api/organizations", organizations);

app.use((req, res, next) => {
  next(new ApiError(404, "Route not found"));
});

app.use((err, req, res, next) => {
  const statusCode = err.status || 500;
  const message = err.message || "Internal Server Error";

  res.status(statusCode).json({ message });
});

module.exports = { app };
