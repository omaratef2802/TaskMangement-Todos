const mongoose = require("mongoose");
const Todo = require("../modules/dbTodos");
const Activity = require("../modules/dbTodoActivity");
const ApiError = require("../utils/ApiError");
const { assertOrganizationAccess, assertWorkspaceAccess, assertProjectAccess } = require("./organizations");
const {
  createTodos, updateTodoService, updateAssignedTodoStatusService,
  assignTodoService, deleteTodoService,
} = require("./todos");

const pagination = (query = {}) => {
  const page = Number(query.page ?? 1), limit = Number(query.limit ?? 25);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new ApiError(400, "Invalid pagination values");
  }
  return { page, limit, skip: (page - 1) * limit };
};
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const scopeFilter = async (userId, query, includeAllInScope = true) => {
  const filter = { deletedAt: null };
  if (query.projectId) {
    const { project } = await assertProjectAccess(query.projectId, userId);
    filter.projectId = project._id;
  } else if (query.workspaceId) {
    const { workspace } = await assertWorkspaceAccess(query.workspaceId, userId);
    filter.workspaceId = workspace._id;
  } else if (query.organizationId) {
    const { org, member, superAdmin } = await assertOrganizationAccess(query.organizationId, userId);
    filter.organizationId = org._id;
    if (!superAdmin && !["owner", "admin"].includes(member?.role)) {
      const Workspace = require("../modules/dbWorkspace");
      const visibleWorkspaces = await Workspace.find({
        organizationId: org._id,
        archivedAt: null,
        $or: [
          { visibility: { $ne: "restricted" } },
          { "members.userId": userId },
        ],
      }).select("_id");
      filter.$or = [
        { workspaceId: null },
        { workspaceId: { $in: visibleWorkspaces.map((workspace) => workspace._id) } },
      ];
    }
  } else {
    filter.$or = [{ userId }, { assignedTo: userId }];
  }
  if (!includeAllInScope && !query.projectId && !query.workspaceId && !query.organizationId) {
    filter.$or = [{ userId }, { assignedTo: userId }];
  }
  return filter;
};

const searchTasks = async (userId, query = {}) => {
  const p = pagination(query);
  const filter = await scopeFilter(userId, query);
  if (query.q !== undefined) {
    const q = String(query.q).trim();
    if (!q || q.length > 120) throw new ApiError(400, "Search text must be between 1 and 120 characters");
    const pattern = new RegExp(escapeRegex(q), "i");
    filter.$and = [...(filter.$and || []), { $or: [{ title: pattern }, { description: pattern }, { category: pattern }] }];
  }
  if (query.status) {
    if (!["not-started", "in-progress", "done"].includes(query.status)) throw new ApiError(400, "Invalid status filter");
    filter.status = query.status;
  }
  if (query.priority) {
    if (!["low", "medium", "high"].includes(query.priority)) throw new ApiError(400, "Invalid priority filter");
    filter.priority = query.priority;
  }
  if (query.assigneeId) {
    if (!mongoose.isValidObjectId(query.assigneeId)) throw new ApiError(400, "Invalid assignee ID");
    filter.assignedTo = query.assigneeId;
  }
  if (query.dueFrom || query.dueTo) {
    const due = {};
    if (query.dueFrom) {
      const from = new Date(query.dueFrom);
      if (Number.isNaN(from.getTime())) throw new ApiError(400, "Invalid start date");
      due.$gte = from;
    }
    if (query.dueTo) {
      const to = new Date(query.dueTo);
      if (Number.isNaN(to.getTime())) throw new ApiError(400, "Invalid end date");
      // Date-only filters include the full local calendar day; ISO timestamps stay exact.
      if (!query.dueTo.includes("T")) to.setHours(23, 59, 59, 999);
      due.$lte = to;
    }
    filter.deadline = due;
  }
  const sortBy = ["createdAt", "updatedAt", "deadline", "priority", "title"].includes(query.sortBy) ? query.sortBy : "updatedAt";
  const order = query.order === "asc" ? 1 : -1;
  const [items, total] = await Promise.all([
    Todo.find(filter)
      .populate("userId", "fname lname username image")
      .populate("assignedTo", "fname lname username image")
      .populate("projectId", "name")
      .populate("workspaceId", "name key")
      .sort({ [sortBy]: order }).skip(p.skip).limit(p.limit),
    Todo.countDocuments(filter),
  ]);
  return { items, pagination: { page: p.page, limit: p.limit, total, totalPages: Math.ceil(total / p.limit) } };
};

const getActivityFeed = async (userId, query = {}) => {
  const p = pagination(query);
  const taskFilter = await scopeFilter(userId, query);
  const taskIds = await Todo.find(taskFilter).distinct("_id");
  if (!taskIds.length) return { items: [], pagination: { page: p.page, limit: p.limit, total: 0, totalPages: 0 } };
  const [items, total] = await Promise.all([
    Activity.find({ todoId: { $in: taskIds } })
      .populate("actorId", "fname lname username image")
      .populate({ path: "todoId", select: "title status priority workspaceId projectId" })
      .sort({ createdAt: -1 }).skip(p.skip).limit(p.limit),
    Activity.countDocuments({ todoId: { $in: taskIds } }),
  ]);
  return { items, pagination: { page: p.page, limit: p.limit, total, totalPages: Math.ceil(total / p.limit) } };
};

const bulkUpdate = async (userId, payload = {}) => {
  const ids = Array.isArray(payload.taskIds) ? [...new Set(payload.taskIds.map(String))] : [];
  if (!ids.length || ids.length > 50 || ids.some((id) => !mongoose.isValidObjectId(id))) {
    throw new ApiError(400, "Select between 1 and 50 valid tasks");
  }
  const update = {};
  for (const key of ["status", "priority", "deadline"]) {
    if (payload[key] !== undefined) update[key] = payload[key];
  }
  if (update.status && !["not-started", "in-progress", "done"].includes(update.status)) throw new ApiError(400, "Invalid status");
  if (update.priority && !["low", "medium", "high"].includes(update.priority)) throw new ApiError(400, "Invalid priority");
  if (update.deadline !== undefined && update.deadline !== null && Number.isNaN(new Date(update.deadline).getTime())) throw new ApiError(400, "Invalid deadline");
  const hasAssignment = Array.isArray(payload.assignedUserIds);
  const isDelete = payload.action === "delete";
  if (!Object.keys(update).length && !hasAssignment && !isDelete) throw new ApiError(400, "Choose a bulk action");
  const outcomes = await Promise.all(ids.map(async (id) => {
    try {
      const task = await Todo.findOne({ _id: id, deletedAt: null }).select("userId assignedTo projectId workspaceId");
      if (!task) throw new ApiError(404, "Task not found");
      const isOwner = String(task.userId) === String(userId);
      const isAssignee = (task.assignedTo || []).some((item) => String(item) === String(userId));
      if (!isOwner && !isAssignee) throw new ApiError(404, "Task not found");
      if (task.projectId) await assertProjectAccess(task.projectId, userId);
      else if (task.workspaceId) await assertWorkspaceAccess(task.workspaceId, userId);

      if (isDelete) {
        if (!isOwner) throw new ApiError(403, "Only the task owner can move it to trash");
        await deleteTodoService(id, userId);
      } else if (hasAssignment) {
        if (!isOwner) throw new ApiError(403, "Only the task owner can change assignees");
        await assignTodoService(id, userId, payload.assignedUserIds);
        if (Object.keys(update).length) await updateTodoService(id, userId, update, false);
      } else if (isOwner) {
        await updateTodoService(id, userId, update, false);
      } else {
        if (Object.keys(update).some((key) => key !== "status") || update.status === undefined) {
          throw new ApiError(403, "Assignees can only update their own task status");
        }
        await updateAssignedTodoStatusService(id, userId, update.status);
      }
      return { id, ok: true };
    } catch (error) { return { id, ok: false, message: error.message || "Update failed" }; }
  }));
  return {
    updatedCount: outcomes.filter((item) => item.ok).length,
    failedCount: outcomes.filter((item) => !item.ok).length,
    results: outcomes,
  };
};

const importTasks = async (userId, tasks) => {
  if (!Array.isArray(tasks) || !tasks.length || tasks.length > 100) throw new ApiError(400, "Import between 1 and 100 tasks");
  const outcomes = await Promise.all(tasks.map(async (task, index) => {
    try {
      const data = {
        title: task.title, description: task.description || "",
        type: task.type === "task" ? "task" : "todo",
        status: ["not-started", "in-progress", "done"].includes(task.status) ? task.status : "not-started",
        priority: ["low", "medium", "high"].includes(task.priority) ? task.priority : "medium",
        category: String(task.category || "general").slice(0, 60),
        deadline: task.deadline || null,
      };
      if (task.workspaceId) data.workspaceId = task.workspaceId;
      if (task.projectId) data.projectId = task.projectId;
      const created = await createTodos(data, userId);
      return { index, ok: true, id: String(created._id), title: created.title };
    } catch (error) { return { index, ok: false, title: String(task.title || ""), message: error.message || "Import failed" }; }
  }));
  return { importedCount: outcomes.filter((item) => item.ok).length, failedCount: outcomes.filter((item) => !item.ok).length, results: outcomes };
};

module.exports = { searchTasks, getActivityFeed, bulkUpdate, importTasks };
