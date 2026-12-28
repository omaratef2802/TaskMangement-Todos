const express = require("express");
const router = express.Router();
const { auth } = require("../middlewares/auth");
const controller = require("../controllers/planning");

router.use(auth);
router.get("/workspaces/:workspaceId", controller.getWorkspacePlanning);
router.get("/workspaces/:workspaceId/reports", controller.getWorkspaceReports);
router.post("/workspaces/:workspaceId/recurring/generate", controller.generateDueRecurringTasks);
router.get("/workspaces/:workspaceId/templates", controller.listTaskTemplates);
router.post("/workspaces/:workspaceId/templates", controller.createTaskTemplate);
router.delete("/templates/:templateId", controller.deleteTaskTemplate);
router.post("/templates/:templateId/apply", controller.applyTaskTemplate);
router.patch("/tasks/:taskId/schedule", controller.updateTaskSchedule);
router.patch("/tasks/:taskId/dependencies", controller.updateTaskDependencies);
router.patch("/tasks/:taskId/recurrence", controller.configureTaskRecurrence);
router.get("/timer", controller.getActiveTimer);
router.post("/tasks/:taskId/timer/start", controller.startTimer);
router.post("/timer/stop", controller.stopTimer);

module.exports = router;
