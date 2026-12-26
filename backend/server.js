require("dotenv").config();
const { app } = require("./src/app");
const connectDB = require("./src/config/connectDb");
const { initSocket } = require("./src/config/socket");
const {
  startTodoReminderScheduler,
  migrateAssigneeStatuses,
} = require("./src/services/todoReminders");

(async function start() {
  try {
    await connectDB();

    const port = process.env.PORT || 3000;
    const server = app.listen(port, () => {
      console.log(`TaskFlow API is running on port ${port}`);
    });

    initSocket(server);

    // Vercel Functions are request-driven, so they must not run setInterval.
    // The protected /api/internal/todo-reminders endpoint is called by an external scheduler.
    if (process.env.VERCEL === "1") {
      await migrateAssigneeStatuses();
    } else {
      await startTodoReminderScheduler();
    }
  } catch (error) {
    console.error("Startup failed", error);
    process.exit(1);
  }
})();
