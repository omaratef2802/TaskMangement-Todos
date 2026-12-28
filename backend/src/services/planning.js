const mongoose = require("mongoose");
const Todo = require("../modules/dbTodos");
const TimeEntry = require("../modules/dbTimeEntry");
const TaskTemplate = require("../modules/dbTaskTemplate");
const Workspace = require("../modules/dbWorkspace");
const Organization = require("../modules/dbOrganization");
const ApiError = require("../utils/ApiError");
const { assertWorkspaceAccess } = require("./organizations");
const { createTodos } = require("./todos");
const { logTodoActivity } = require("./todoActivity");

const shiftOccurrenceDate = (value, previousAnchor, nextAnchor) => {
  if (!value) return null;
  const offset = new Date(nextAnchor).getTime() - new Date(previousAnchor).getTime();
  return new Date(new Date(value).getTime() + offset);
};

const validDate = (value, label) => {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new ApiError(400, `Invalid ${label}`);
  return date;
};

const canManageWorkspace = (access, userId) =>
  access.superAdmin ||
  ["owner", "admin"].includes(access.member?.role) ||
  access.workspaceMember?.role === "manager" ||
  String(access.workspace.createdBy) === String(userId);

const addFrequency = (input, frequency, interval = 1) => {
  const date = new Date(input);
  if (frequency === "daily") date.setDate(date.getDate() + interval);
  else if (frequency === "weekly") date.setDate(date.getDate() + (7 * interval));
  else if (frequency === "monthly") {
    const day = date.getDate();
    date.setDate(1);
    date.setMonth(date.getMonth() + interval);
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(day, lastDay));
  } else {
    throw new ApiError(400, "Invalid recurrence frequency");
  }
  return date;
};

const wouldCreateDependencyCycle = (targetId, dependencyIds, graph) => {
  const target = String(targetId);
  const visited = new Set();
  const stack = dependencyIds.map(String);
  while (stack.length) {
    const current = stack.pop();
    if (current === target) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    for (const next of graph.get(current) || []) stack.push(String(next));
  }
  return false;
};

const getWorkspacePlanning = async (workspaceId, userId) => {
  const access = await assertWorkspaceAccess(workspaceId, userId);
  const { workspace } = access;
  const [tasks, templates, activeTimer] = await Promise.all([
    Todo.find({ workspaceId: workspace._id, deletedAt: null })
      .select("_id title description status priority category plannedStartAt deadline estimateMinutes dependencies recurrence createdAt updatedAt userId assignedTo")
      .populate("assignedTo", "fname lname username image")
      .sort({ plannedStartAt: 1, deadline: 1, createdAt: -1 })
      .limit(300),
    TaskTemplate.find({ workspaceId: workspace._id }).sort({ createdAt: -1 }).limit(100),
    TimeEntry.findOne({ userId, status: "running" }).populate("taskId", "title"),
  ]);
  return { workspace: { _id: String(workspace._id), name: workspace.name, key: workspace.key }, canManageTemplates: canManageWorkspace(access, userId), tasks, templates, activeTimer };
};

const updateTaskSchedule = async (taskId, userId, payload = {}) => {
  if (!mongoose.isValidObjectId(taskId)) throw new ApiError(400, "Invalid task ID");
  const task = await Todo.findOne({ _id: taskId, deletedAt: null });
  if (!task || !task.workspaceId) throw new ApiError(404, "Workspace task not found");
  const access = await assertWorkspaceAccess(task.workspaceId, userId);
  const update = {};
  if (payload.plannedStartAt !== undefined) update.plannedStartAt = validDate(payload.plannedStartAt, "planned start date");
  if (payload.deadline !== undefined) update.deadline = validDate(payload.deadline, "deadline");
  if (payload.estimateMinutes !== undefined) {
    if (payload.estimateMinutes === null || payload.estimateMinutes === "") update.estimateMinutes = null;
    else if (!Number.isInteger(Number(payload.estimateMinutes)) || Number(payload.estimateMinutes) < 1 || Number(payload.estimateMinutes) > 100000) {
      throw new ApiError(400, "Estimated time must be a whole number between 1 and 100000 minutes");
    } else update.estimateMinutes = Number(payload.estimateMinutes);
  }
  if (!Object.keys(update).length) throw new ApiError(400, "No schedule fields provided");
  const result = await Todo.findOneAndUpdate({ _id: task._id, workspaceId: access.workspace._id, deletedAt: null }, { $set: update }, { new: true, runValidators: true });
  await logTodoActivity(task._id, userId, "schedule_updated", { fields: Object.keys(update) });
  return result;
};

const updateTaskDependencies = async (taskId, userId, dependencyIds) => {
  if (!mongoose.isValidObjectId(taskId)) throw new ApiError(400, "Invalid task ID");
  if (!Array.isArray(dependencyIds) || dependencyIds.length > 20) throw new ApiError(400, "Dependencies must be an array of up to 20 task IDs");
  const normalized = [...new Set(dependencyIds.map((id) => String(id)))];
  if (normalized.some((id) => !mongoose.isValidObjectId(id))) throw new ApiError(400, "One or more dependency IDs are invalid");
  if (normalized.includes(String(taskId))) throw new ApiError(400, "A task cannot depend on itself");

  const task = await Todo.findOne({ _id: taskId, deletedAt: null }).select("_id workspaceId projectId status");
  if (!task || !task.workspaceId) throw new ApiError(404, "Workspace task not found");
  const access = await assertWorkspaceAccess(task.workspaceId, userId);
  const allTasks = await Todo.find({ workspaceId: access.workspace._id, deletedAt: null }).select("_id dependencies status").limit(5001).lean();
  if (allTasks.length > 5000) throw new ApiError(413, "Dependency planning is limited to workspaces with 5000 active tasks");
  const byId = new Map(allTasks.map((item) => [String(item._id), item]));
  if (normalized.some((id) => !byId.has(id))) throw new ApiError(400, "Dependencies must belong to the same workspace");
  if (task.status === "done" && normalized.some((id) => byId.get(id).status !== "done")) {
    throw new ApiError(409, "Complete the selected prerequisites before adding them to an already completed task");
  }
  const graph = new Map(allTasks.map((item) => [String(item._id), (item.dependencies || []).map(String)]));
  if (wouldCreateDependencyCycle(taskId, normalized, graph)) throw new ApiError(409, "These dependencies would create a circular task dependency");
  const result = await Todo.findOneAndUpdate(
    { _id: taskId, workspaceId: access.workspace._id, deletedAt: null },
    { $set: { dependencies: normalized } },
    { new: true, runValidators: true },
  );
  await logTodoActivity(taskId, userId, "dependencies_updated", { dependencyIds: normalized });
  return result;
};

const listTaskTemplates = async (workspaceId, userId) => {
  const { workspace } = await assertWorkspaceAccess(workspaceId, userId);
  return TaskTemplate.find({ workspaceId: workspace._id }).sort({ createdAt: -1 }).limit(100);
};

const createTaskTemplate = async (workspaceId, userId, payload = {}) => {
  const access = await assertWorkspaceAccess(workspaceId, userId);
  if (!canManageWorkspace(access, userId)) throw new ApiError(403, "Workspace manager permission required to manage templates");
  const name = String(payload.name || "").trim();
  const title = String(payload.title || "").trim();
  const description = String(payload.description || "").trim();
  const category = String(payload.category || "general").trim().slice(0, 60);
  const priority = payload.priority || "medium";
  if (name.length < 2 || name.length > 80) throw new ApiError(400, "Template name must be between 2 and 80 characters");
  if (title.length < 4 || title.length > 100) throw new ApiError(400, "Task title must be between 4 and 100 characters");
  if (description.length > 5000) throw new ApiError(400, "Description must be 5000 characters or less");
  if (!["low", "medium", "high"].includes(priority)) throw new ApiError(400, "Invalid task priority");
  let estimateMinutes = null;
  if (payload.estimateMinutes !== undefined && payload.estimateMinutes !== null && payload.estimateMinutes !== "") {
    if (!Number.isInteger(Number(payload.estimateMinutes)) || Number(payload.estimateMinutes) < 1 || Number(payload.estimateMinutes) > 100000) {
      throw new ApiError(400, "Estimated time must be a whole number between 1 and 100000 minutes");
    }
    estimateMinutes = Number(payload.estimateMinutes);
  }
  return TaskTemplate.create({
    organizationId: access.org._id, workspaceId: access.workspace._id,
    name, title, description, category, priority, estimateMinutes, createdBy: userId,
  });
};

const deleteTaskTemplate = async (templateId, userId) => {
  if (!mongoose.isValidObjectId(templateId)) throw new ApiError(400, "Invalid template ID");
  const template = await TaskTemplate.findById(templateId);
  if (!template) throw new ApiError(404, "Task template not found");
  const access = await assertWorkspaceAccess(template.workspaceId, userId);
  if (!canManageWorkspace(access, userId)) throw new ApiError(403, "Workspace manager permission required to delete templates");
  await TaskTemplate.deleteOne({ _id: template._id, workspaceId: access.workspace._id });
  return { deleted: true };
};

const applyTaskTemplate = async (templateId, userId, payload = {}) => {
  if (!mongoose.isValidObjectId(templateId)) throw new ApiError(400, "Invalid template ID");
  const template = await TaskTemplate.findById(templateId);
  if (!template) throw new ApiError(404, "Task template not found");
  await assertWorkspaceAccess(template.workspaceId, userId);
  const todo = await createTodos({
    type: "task",
    title: template.title,
    description: template.description,
    category: template.category,
    priority: template.priority,
    estimateMinutes: template.estimateMinutes,
    workspaceId: String(template.workspaceId),
    plannedStartAt: payload.plannedStartAt,
    deadline: payload.deadline,
  }, userId);
  return todo;
};

const configureTaskRecurrence = async (taskId, userId, payload = {}) => {
  if (!mongoose.isValidObjectId(taskId)) throw new ApiError(400, "Invalid task ID");
  const task = await Todo.findOne({ _id: taskId, deletedAt: null });
  if (!task || !task.workspaceId) throw new ApiError(404, "Workspace task not found");
  await assertWorkspaceAccess(task.workspaceId, userId);
  if (payload.enabled === false) {
    return Todo.findOneAndUpdate({ _id: task._id }, { $set: { "recurrence.enabled": false } }, { new: true });
  }
  const frequency = payload.frequency;
  const interval = Number(payload.interval ?? 1);
  if (!["daily", "weekly", "monthly"].includes(frequency)) throw new ApiError(400, "Choose daily, weekly or monthly recurrence");
  if (!Number.isInteger(interval) || interval < 1 || interval > 12) throw new ApiError(400, "Recurrence interval must be between 1 and 12");
  const endsAt = validDate(payload.endsAt, "recurrence end date");
  const anchor = task.deadline || task.plannedStartAt || new Date();
  const nextOccurrenceAt = addFrequency(anchor, frequency, interval);
  if (endsAt && nextOccurrenceAt > endsAt) throw new ApiError(400, "The end date must be after the next occurrence");
  return Todo.findOneAndUpdate(
    { _id: task._id, deletedAt: null },
    { $set: {
      recurrence: { enabled: true, anchorAt: anchor, frequency, interval, endsAt, nextOccurrenceAt },
      recurrenceSeriesId: task._id,
      recurrenceOccurrenceAt: null,
    } },
    { new: true, runValidators: true },
  );
};

const processDueRecurringTasks = async (filter, actorUserId, now = new Date()) => {
  const sources = await Todo.find({
    ...filter,
    deletedAt: null,
    "recurrence.enabled": true,
    "recurrence.nextOccurrenceAt": { $lte: now },
  }).sort({ "recurrence.nextOccurrenceAt": 1 }).limit(filter.workspaceId ? 50 : 200);

  const created = [];
  const workspaceEligibility = new Map();
  for (const source of sources) {
    const workspaceId = String(source.workspaceId || "");
    if (!workspaceId || !source.organizationId) continue;
    if (!workspaceEligibility.has(workspaceId)) {
      workspaceEligibility.set(workspaceId, Promise.all([
        Workspace.exists({
          _id: source.workspaceId,
          organizationId: source.organizationId,
          archivedAt: null,
        }),
        Organization.exists({
          _id: source.organizationId,
          status: "active",
        }),
      ]).then(([workspace, organization]) => Boolean(workspace && organization)));
    }
    if (!await workspaceEligibility.get(workspaceId)) continue;

    for (let count = 0; count < 5; count += 1) {
      const expected = source.recurrence?.nextOccurrenceAt;
      if (!expected || expected > now) break;

      const occurrenceAt = new Date(expected);
      const previousAnchor = source.recurrence.anchorAt || source.deadline || source.plannedStartAt || source.createdAt || occurrenceAt;
      const shiftedStartAt = shiftOccurrenceDate(source.plannedStartAt, previousAnchor, occurrenceAt);
      const shiftedDeadline = shiftOccurrenceDate(source.deadline, previousAnchor, occurrenceAt);
      const next = addFrequency(occurrenceAt, source.recurrence.frequency, source.recurrence.interval || 1);
      const nextEnabled = !source.recurrence.endsAt || next <= source.recurrence.endsAt;

      // The unique (series, occurrence) index makes concurrent invocations idempotent.
      // Create before advancing the cursor so a failed insert cannot skip an occurrence.
      let createdTask = null;
      try {
        createdTask = await Todo.create({
          type: source.type,
          title: source.title,
          description: source.description,
          userId: source.userId,
          organizationId: source.organizationId,
          workspaceId: source.workspaceId,
          projectId: source.projectId,
          deadline: shiftedDeadline,
          plannedStartAt: shiftedStartAt,
          estimateMinutes: source.estimateMinutes,
          category: source.category,
          priority: source.priority,
          assignedTo: source.assignedTo || [],
          assignedStatuses: (source.assignedTo || []).map((id) => ({
            userId: id, status: "not-started", completedAt: null,
          })),
          recurrenceSeriesId: source.recurrenceSeriesId || source._id,
          recurrenceOccurrenceAt: occurrenceAt,
          recurrence: {
            enabled: false, anchorAt: null, frequency: null, interval: 1, endsAt: null, nextOccurrenceAt: null,
          },
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
      }

      const advanced = await Todo.findOneAndUpdate(
        { _id: source._id, "recurrence.enabled": true, "recurrence.nextOccurrenceAt": expected },
        { $set: { "recurrence.nextOccurrenceAt": next, "recurrence.enabled": nextEnabled } },
        { new: true },
      );

      if (createdTask) {
        await logTodoActivity(createdTask._id, actorUserId || source.userId, "recurring_task_created", {
          seriesId: String(source.recurrenceSeriesId || source._id), occurrenceAt,
        });
        created.push(createdTask);
      }

      if (!advanced) break;
      source.recurrence.nextOccurrenceAt = next;
      source.recurrence.enabled = nextEnabled;
      if (!nextEnabled) break;
    }
  }
  return { createdCount: created.length, tasks: created, processedSeriesCount: sources.length };
};

const generateDueRecurringTasks = async (workspaceId, userId, now = new Date()) => {
  const { workspace } = await assertWorkspaceAccess(workspaceId, userId);
  return processDueRecurringTasks({ workspaceId: workspace._id }, userId, now);
};

// Called only by the CRON_SECRET-protected internal scheduler endpoint.
const generateDueRecurringTasksInternal = async (now = new Date()) =>
  processDueRecurringTasks({}, null, now);

const startTimer = async (taskId, userId) => {
  if (!mongoose.isValidObjectId(taskId)) throw new ApiError(400, "Invalid task ID");
  const task = await Todo.findOne({ _id: taskId, deletedAt: null });
  if (!task || !task.workspaceId) throw new ApiError(404, "Workspace task not found");
  if (task.status === "done") throw new ApiError(409, "Completed tasks cannot have a running timer");
  const access = await assertWorkspaceAccess(task.workspaceId, userId);
  try {
    return await TimeEntry.create({
      taskId: task._id, organizationId: access.org._id, workspaceId: access.workspace._id,
      userId, startedAt: new Date(), status: "running",
    });
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, "You already have a running timer. Stop it before starting another.");
    throw error;
  }
};

const stopTimer = async (userId, taskId = null) => {
  const filter = { userId, status: "running" };
  if (taskId) filter.taskId = taskId;
  const entry = await TimeEntry.findOne(filter);
  if (!entry) throw new ApiError(404, "No matching running timer was found");

  const endedAt = new Date();
  const durationSeconds = Math.max(
    0,
    Math.floor((endedAt.getTime() - entry.startedAt.getTime()) / 1000),
  );
  const stopped = await TimeEntry.findOneAndUpdate(
    { _id: entry._id, userId, status: "running" },
    { $set: { endedAt, durationSeconds, status: "stopped" } },
    { new: true, runValidators: true },
  );
  if (!stopped) throw new ApiError(409, "This timer has already been stopped");
  return stopped;
};

const getActiveTimer = async (userId) =>
  TimeEntry.findOne({ userId, status: "running" }).populate("taskId", "title");

const getWorkspaceReports = async (workspaceId, userId, query = {}) => {
  const { workspace } = await assertWorkspaceAccess(workspaceId, userId);
  const now = new Date();
  const from = validDate(query.from, "report start date") || new Date(now.getTime() - (30 * 86400000));
  const to = validDate(query.to, "report end date") || now;
  if (from > to) throw new ApiError(400, "Report start date must be before its end date");
  if (to.getTime() - from.getTime() > 180 * 86400000) throw new ApiError(400, "Report range cannot exceed 180 days");

  const fetchedEntries = await TimeEntry.find({
    workspaceId: workspace._id,
    startedAt: { $gte: from, $lte: to },
  }).sort({ startedAt: -1 }).limit(5001).lean();
  const truncated = fetchedEntries.length > 5000;
  const entries = fetchedEntries.slice(0, 5000);
  const memberTotals = new Map();
  const taskTotals = new Map();
  let totalSeconds = 0;
  for (const entry of entries) {
    const seconds = entry.status === "running"
      ? Math.max(0, Math.floor((now.getTime() - new Date(entry.startedAt).getTime()) / 1000))
      : Number(entry.durationSeconds || 0);
    totalSeconds += seconds;
    const memberId = String(entry.userId);
    const taskId = String(entry.taskId);
    memberTotals.set(memberId, (memberTotals.get(memberId) || 0) + seconds);
    taskTotals.set(taskId, (taskTotals.get(taskId) || 0) + seconds);
  }
  const [users, tasks] = await Promise.all([
    memberTotals.size ? require("../modules/dbUser").find({ _id: { $in: [...memberTotals.keys()] } }).select("_id fname lname username image").lean() : [],
    taskTotals.size ? Todo.find({ _id: { $in: [...taskTotals.keys()] } }).select("_id title status").lean() : [],
  ]);
  const userMap = new Map(users.map((item) => [String(item._id), item]));
  const taskMap = new Map(tasks.map((item) => [String(item._id), item]));
  const byMember = [...memberTotals].map(([id, seconds]) => ({ user: userMap.get(id) || { _id: id, fname: "", lname: "", username: "" }, totalSeconds: seconds }))
    .sort((a, b) => b.totalSeconds - a.totalSeconds);
  const byTask = [...taskTotals].map(([id, seconds]) => ({ task: taskMap.get(id) || { _id: id, title: "Deleted task" }, totalSeconds: seconds }))
    .sort((a, b) => b.totalSeconds - a.totalSeconds);
  return { from, to, totalSeconds, entryCount: entries.length, truncated, byMember, byTask };
};

module.exports = {
  addFrequency,
  shiftOccurrenceDate,
  wouldCreateDependencyCycle,
  getWorkspacePlanning,
  updateTaskSchedule,
  updateTaskDependencies,
  listTaskTemplates,
  createTaskTemplate,
  deleteTaskTemplate,
  applyTaskTemplate,
  configureTaskRecurrence,
  generateDueRecurringTasks,
  generateDueRecurringTasksInternal,
  startTimer,
  stopTimer,
  getActiveTimer,
  getWorkspaceReports,
};
