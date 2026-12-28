const service = require("../services/planning");

const wrap = (handler, status = 200) => async (req, res, next) => {
  try {
    const data = await handler(req);
    res.status(status).json({ message: "success", data });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getWorkspacePlanning: wrap((req) => service.getWorkspacePlanning(req.params.workspaceId, req.id)),
  updateTaskSchedule: wrap((req) => service.updateTaskSchedule(req.params.taskId, req.id, req.body)),
  updateTaskDependencies: wrap((req) => service.updateTaskDependencies(req.params.taskId, req.id, req.body.dependencies)),
  listTaskTemplates: wrap((req) => service.listTaskTemplates(req.params.workspaceId, req.id)),
  createTaskTemplate: wrap((req) => service.createTaskTemplate(req.params.workspaceId, req.id, req.body), 201),
  deleteTaskTemplate: wrap((req) => service.deleteTaskTemplate(req.params.templateId, req.id)),
  applyTaskTemplate: wrap((req) => service.applyTaskTemplate(req.params.templateId, req.id, req.body), 201),
  configureTaskRecurrence: wrap((req) => service.configureTaskRecurrence(req.params.taskId, req.id, req.body)),
  generateDueRecurringTasks: wrap((req) => service.generateDueRecurringTasks(req.params.workspaceId, req.id)),
  startTimer: wrap((req) => service.startTimer(req.params.taskId, req.id), 201),
  stopTimer: wrap((req) => service.stopTimer(req.id, req.body?.taskId || null)),
  getActiveTimer: wrap((req) => service.getActiveTimer(req.id)),
  getWorkspaceReports: wrap((req) => service.getWorkspaceReports(req.params.workspaceId, req.id, req.query)),
};
