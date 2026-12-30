const express = require("express");
const mongoose = require("mongoose");
const passport = require("./config/passport");
const ApiError = require("./utils/ApiError");
const connectDB = require("./config/connectDb");

const app = express();
app.set("trust proxy", 1);

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:4200")
  .split(",").map((origin) => origin.trim()).filter(Boolean);
const productionFrontendOrigins = new Set([
  "https://taskflow-frontend-seven-lime.vercel.app",
  "https://taskflow-frontend-e-learmomg.vercel.app",
  "https://taskflow-hub-app.vercel.app",
]);
const isTaskFlowPreviewOrigin = (origin) =>
  /^https:\/\/taskflow-frontend-[a-z0-9-]+-e-learmomg\.vercel\.app$/i.test(origin || "");

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && (allowedOrigins.includes(origin) || productionFrontendOrigins.has(origin) || isTaskFlowPreviewOrigin(origin))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    res.status(503).json({ message: "Database connection unavailable" });
  }
});

app.use(express.json());

app.get("/healthz", (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;
  res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? "ok" : "database_unavailable",
    database: databaseConnected ? "connected" : "disconnected",
  });
});
app.use(passport.initialize());

const users = require("./routers/users");
const todos = require("./routers/todos");
const notifications = require("./routers/notifications");
const admin = require("./routers/admin");
const organizations = require("./routers/organizations");
const platform = require("./routers/platform");
const internal = require("./routers/internal");
const workflows = require("./routers/workflows");
const planning = require("./routers/planning");
const contact = require("./routers/contact");
const chat = require("./routers/chat");
const productivity = require("./routers/productivity");
const savedViews = require("./routers/savedViews");

app.use("/api/user", users);
app.use("/api/todo", todos);
app.use("/api/notifications", notifications);
app.use("/api/admin", admin);
app.use("/api/organizations", organizations);
app.use("/api/platform", platform);
app.use("/api/internal", internal);
app.use("/api/workflows", workflows);
app.use("/api/planning", planning);
app.use("/api/contact", contact);
app.use("/api/chat", chat);
app.use("/api/productivity", productivity);
app.use("/api/productivity/views", savedViews);

app.use((req, res, next) => {
  next(new ApiError(404, "Route not found"));
});

app.use((err, req, res, next) => {
  const statusCode = err.status || 500;
  const message = err.message || "Internal Server Error";
  res.status(statusCode).json({ message });
});

module.exports = { app };
