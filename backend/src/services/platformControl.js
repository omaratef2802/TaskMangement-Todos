const mongoose = require("mongoose");
const User = require("../modules/dbUser");
const Organization = require("../modules/dbOrganization");
const Workspace = require("../modules/dbWorkspace");
const Project = require("../modules/dbProject");
const Todo = require("../modules/dbTodos");
const Comment = require("../modules/dbTodoComment");
const TodoActivity = require("../modules/dbTodoActivity");
const Conversation = require("../modules/dbConversation");
const Message = require("../modules/dbChatMessage");
const Presence = require("../modules/dbOrganizationPresence");
const Notification = require("../modules/dbNotification");
const OTP = require("../modules/dbOTP");
const PlatformActivity = require("../modules/dbPlatformActivity");
const TimeEntry = require("../modules/dbTimeEntry");
const TaskTemplate = require("../modules/dbTaskTemplate");
const WorkflowRule = require("../modules/dbWorkflowRule");
const SavedView = require("../modules/dbSavedView");
const cloudinary = require("../config/cloudinary");
const ApiError = require("../utils/ApiError");
const { disconnectUser } = require("../config/socket");

const validId = (id, label) => {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, "Invalid " + label + " ID");
  return new mongoose.Types.ObjectId(id);
};
const pageOptions = (query = {}) => {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 30);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new ApiError(400, "Invalid pagination values");
  }
  return { page, limit, skip: (page - 1) * limit };
};
const safeRegex = (value) => String(value || "").slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const log = (actorId, action, entityType, entityId, organizationId = null, details = {}) =>
  PlatformActivity.create({ actorId, action, entityType, entityId: entityId || null, organizationId, details });
const displayName = (user) => [user.fname, user.lname].filter(Boolean).join(" ") || user.username || "Deleted User";
const cleanText = (value, max, label) => {
  const text = String(value == null ? "" : value).trim();
  if (text.length > max) throw new ApiError(400, label + " is too long");
  return text;
};

const deleteCloudinaryAssets = async (assets = []) => {
  const unique = new Map();
  assets.filter(Boolean).forEach((asset) => {
    if (asset.publicId) unique.set(asset.publicId, asset.resourceType || "image");
  });
  await Promise.allSettled([...unique.entries()].map(([publicId, resourceType]) =>
    cloudinary.uploader.destroy(publicId, { resource_type: resourceType }),
  ));
};
const removeTaskRecords = async (taskIds) => {
  if (!taskIds.length) return;
  const [tasks] = await Promise.all([
    Todo.find({ _id: { $in: taskIds } }).select("attachments").lean(),
    Comment.deleteMany({ todoId: { $in: taskIds } }),
    TodoActivity.deleteMany({ todoId: { $in: taskIds } }),
    Notification.deleteMany({ todoId: { $in: taskIds } }),
  ]);
  await deleteCloudinaryAssets(tasks.flatMap((task) => task.attachments || []));
  await TimeEntry.deleteMany({ taskId: { $in: taskIds } });
  try {
    const Invitation = require("../modules/dbTodoInvitation");
    const Reminder = require("../modules/dbTodoReminder");
    await Promise.all([Invitation.deleteMany({ todoId: { $in: taskIds } }), Reminder.deleteMany({ todoId: { $in: taskIds } })]);
  } catch (error) { throw error; }
  await Todo.deleteMany({ _id: { $in: taskIds } });
  await Todo.updateMany({ dependencies: { $in: taskIds } }, { $pull: { dependencies: { $in: taskIds } } });
};

const listAllTemplates = async (query = {}) => {
  const { page, limit, skip } = pageOptions(query);
  const filter = {};
  if (query.organizationId) filter.organizationId = validId(query.organizationId, "organization");
  if (query.workspaceId) filter.workspaceId = validId(query.workspaceId, "workspace");
  if (query.search) filter.name = { $regex: safeRegex(query.search), $options: "i" };
  const [items, total] = await Promise.all([
    TaskTemplate.find(filter).populate("organizationId", "name slug").populate("workspaceId", "name key")
      .populate("createdBy", "fname lname username").sort({ updatedAt: -1 }).skip(skip).limit(limit),
    TaskTemplate.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};
const createTemplate = async (payload, actorId) => {
  const workspaceId = validId(payload.workspaceId, "workspace");
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) throw new ApiError(404, "Workspace not found");
  const name = cleanText(payload.name, 80, "Template name");
  const title = cleanText(payload.title, 100, "Task title");
  if (name.length < 2 || title.length < 4) throw new ApiError(400, "Template name or task title is too short");
  const priority = payload.priority || "medium";
  if (!["low", "medium", "high"].includes(priority)) throw new ApiError(400, "Invalid template priority");
  const estimateMinutes = payload.estimateMinutes === "" || payload.estimateMinutes == null ? null : Number(payload.estimateMinutes);
  if (estimateMinutes != null && (!Number.isInteger(estimateMinutes) || estimateMinutes < 1 || estimateMinutes > 100000)) throw new ApiError(400, "Invalid estimate");
  const template = await TaskTemplate.create({
    organizationId: workspace.organizationId, workspaceId,
    name, title, description: cleanText(payload.description, 5000, "Description"),
    category: cleanText(payload.category || "general", 60, "Category"), priority, estimateMinutes,
    createdBy: actorId,
  });
  await log(actorId, "task_template_created", "task", template._id, workspace.organizationId, { name });
  return template.populate("createdBy", "fname lname username");
};
const updateTemplate = async (templateId, payload, actorId) => {
  const id = validId(templateId, "template");
  const template = await TaskTemplate.findById(id);
  if (!template) throw new ApiError(404, "Template not found");
  if (payload.name !== undefined) template.name = cleanText(payload.name, 80, "Template name");
  if (payload.title !== undefined) template.title = cleanText(payload.title, 100, "Task title");
  if (payload.description !== undefined) template.description = cleanText(payload.description, 5000, "Description");
  if (payload.category !== undefined) template.category = cleanText(payload.category, 60, "Category");
  if (payload.priority !== undefined) {
    if (!["low", "medium", "high"].includes(payload.priority)) throw new ApiError(400, "Invalid template priority");
    template.priority = payload.priority;
  }
  if (payload.estimateMinutes !== undefined) {
    const value = payload.estimateMinutes == null || payload.estimateMinutes === "" ? null : Number(payload.estimateMinutes);
    if (value != null && (!Number.isInteger(value) || value < 1 || value > 100000)) throw new ApiError(400, "Invalid estimate");
    template.estimateMinutes = value;
  }
  await template.save();
  await log(actorId, "task_template_updated", "task", id, template.organizationId, { fields: Object.keys(payload) });
  return template.populate("createdBy", "fname lname username");
};
const deleteTemplate = async (templateId, actorId) => {
  const id = validId(templateId, "template");
  const template = await TaskTemplate.findById(id);
  if (!template) throw new ApiError(404, "Template not found");
  await TaskTemplate.deleteOne({ _id: id });
  await log(actorId, "task_template_deleted", "task", id, template.organizationId, { name: template.name });
  return { deleted: true };
};

const listAllWorkflowRules = async (query = {}) => {
  const { page, limit, skip } = pageOptions(query);
  const filter = {};
  if (query.organizationId) filter.organizationId = validId(query.organizationId, "organization");
  if (query.workspaceId) filter.workspaceId = validId(query.workspaceId, "workspace");
  if (query.enabled !== undefined) filter.enabled = query.enabled === "true";
  if (query.search) filter.name = { $regex: safeRegex(query.search), $options: "i" };
  const [items, total] = await Promise.all([
    WorkflowRule.find(filter).populate("organizationId", "name slug").populate("workspaceId", "name key")
      .populate("createdBy", "fname lname username").sort({ updatedAt: -1 }).skip(skip).limit(limit),
    WorkflowRule.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};
const normalizeWorkflow = (payload, current = {}) => {
  const triggers = ["task_created", "task_status_changed", "task_assigned"];
  const actions = ["notify_creator", "notify_assignees", "set_priority"];
  const statuses = ["not-started", "in-progress", "done"];
  const priorities = ["low", "medium", "high"];
  const trigger = payload.trigger ?? current.trigger;
  if (!triggers.includes(trigger)) throw new ApiError(400, "Invalid workflow trigger");
  const sourceConditions = payload.conditions ?? current.conditions ?? {};
  const conditions = {};
  if (sourceConditions.status) {
    if (!statuses.includes(sourceConditions.status)) throw new ApiError(400, "Invalid workflow status condition");
    conditions.status = sourceConditions.status;
  }
  if (sourceConditions.priority) {
    if (!priorities.includes(sourceConditions.priority)) throw new ApiError(400, "Invalid workflow priority condition");
    conditions.priority = sourceConditions.priority;
  }
  const sourceAction = payload.action ?? current.action;
  if (!sourceAction || !actions.includes(sourceAction.type)) throw new ApiError(400, "Invalid workflow action");
  const action = { type: sourceAction.type };
  if (sourceAction.type === "set_priority") {
    if (!priorities.includes(sourceAction.priority)) throw new ApiError(400, "Choose a priority for this action");
    action.priority = sourceAction.priority;
  }
  return { trigger, conditions, action };
};
const createWorkflowRuleAdmin = async (payload, actorId) => {
  const workspaceId = validId(payload.workspaceId, "workspace");
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) throw new ApiError(404, "Workspace not found");
  const name = cleanText(payload.name, 80, "Workflow name");
  if (name.length < 2) throw new ApiError(400, "Workflow name is too short");
  const normalized = normalizeWorkflow(payload);
  const rule = await WorkflowRule.create({
    organizationId: workspace.organizationId, workspaceId, name,
    ...normalized, enabled: payload.enabled !== false, createdBy: actorId,
  });
  await log(actorId, "workflow_created", "workspace", rule._id, workspace.organizationId, { name });
  return rule.populate("createdBy", "fname lname username");
};
const updateWorkflowRuleAdmin = async (ruleId, payload, actorId) => {
  const id = validId(ruleId, "workflow");
  const rule = await WorkflowRule.findById(id);
  if (!rule) throw new ApiError(404, "Workflow rule not found");
  if (payload.name !== undefined) rule.name = cleanText(payload.name, 80, "Workflow name");
  const normalized = normalizeWorkflow(payload, rule.toObject());
  rule.trigger = normalized.trigger;
  rule.conditions = normalized.conditions;
  rule.action = normalized.action;
  if (payload.enabled !== undefined) rule.enabled = Boolean(payload.enabled);
  await rule.save();
  await log(actorId, "workflow_updated", "workspace", id, rule.organizationId, { fields: Object.keys(payload) });
  return rule.populate("createdBy", "fname lname username");
};
const deleteWorkflowRuleAdmin = async (ruleId, actorId) => {
  const id = validId(ruleId, "workflow");
  const rule = await WorkflowRule.findById(id);
  if (!rule) throw new ApiError(404, "Workflow rule not found");
  await WorkflowRule.deleteOne({ _id: id });
  await log(actorId, "workflow_deleted", "workspace", id, rule.organizationId, { name: rule.name });
  return { deleted: true };
};

const listAllTimeEntries = async (query = {}) => {
  const { page, limit, skip } = pageOptions(query);
  const filter = {};
  if (query.organizationId) filter.organizationId = validId(query.organizationId, "organization");
  if (query.workspaceId) filter.workspaceId = validId(query.workspaceId, "workspace");
  if (query.taskId) filter.taskId = validId(query.taskId, "task");
  if (query.userId) filter.userId = validId(query.userId, "user");
  if (query.status && ["running", "stopped"].includes(query.status)) filter.status = query.status;
  const [items, total] = await Promise.all([
    TimeEntry.find(filter).populate("taskId", "title status").populate("organizationId", "name slug")
      .populate("workspaceId", "name key").populate("userId", "fname lname username image")
      .sort({ startedAt: -1 }).skip(skip).limit(limit),
    TimeEntry.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};
const createTimeEntry = async (payload, actorId) => {
  const taskId = validId(payload.taskId, "task");
  const task = await Todo.findById(taskId).select("organizationId workspaceId userId title");
  if (!task || !task.workspaceId || !task.organizationId) throw new ApiError(404, "Workspace task not found");
  const userId = payload.userId ? validId(payload.userId, "user") : task.userId || actorId;
  if (!(await User.exists({ _id: userId }))) throw new ApiError(404, "Time entry user not found");
  const status = payload.status === "stopped" ? "stopped" : "running";
  if (status === "running" && await TimeEntry.exists({ userId, status: "running" })) throw new ApiError(409, "This user already has a running timer");
  const startedAt = payload.startedAt ? new Date(payload.startedAt) : new Date();
  if (Number.isNaN(startedAt.getTime())) throw new ApiError(400, "Invalid start time");
  const endedAt = payload.endedAt ? new Date(payload.endedAt) : (status === "stopped" ? new Date() : null);
  if (endedAt && (Number.isNaN(endedAt.getTime()) || endedAt < startedAt)) throw new ApiError(400, "Invalid end time");
  const durationSeconds = payload.durationSeconds === undefined
    ? (status === "stopped" ? Math.floor((endedAt.getTime() - startedAt.getTime()) / 1000) : 0)
    : Number(payload.durationSeconds);
  if (!Number.isInteger(durationSeconds) || durationSeconds < 0) throw new ApiError(400, "Invalid duration");
  const entry = await TimeEntry.create({
    taskId, organizationId: task.organizationId, workspaceId: task.workspaceId, userId,
    startedAt, endedAt, durationSeconds, status, note: cleanText(payload.note, 500, "Note"),
  });
  await log(actorId, "time_entry_created", "task", entry._id, task.organizationId, { taskId: String(taskId), userId: String(userId) });
  return entry.populate([{ path: "taskId", select: "title status" }, { path: "userId", select: "fname lname username" }]);
};
const updateTimeEntry = async (entryId, payload, actorId) => {
  const id = validId(entryId, "time entry");
  const entry = await TimeEntry.findById(id);
  if (!entry) throw new ApiError(404, "Time entry not found");
  if (payload.note !== undefined) entry.note = cleanText(payload.note, 500, "Note");
  if (payload.startedAt !== undefined) {
    const value = new Date(payload.startedAt);
    if (Number.isNaN(value.getTime())) throw new ApiError(400, "Invalid start time");
    entry.startedAt = value;
  }
  if (payload.endedAt !== undefined) {
    const value = payload.endedAt ? new Date(payload.endedAt) : null;
    if (value && Number.isNaN(value.getTime())) throw new ApiError(400, "Invalid end time");
    entry.endedAt = value;
  }
  if (payload.durationSeconds !== undefined) {
    const value = Number(payload.durationSeconds);
    if (!Number.isInteger(value) || value < 0) throw new ApiError(400, "Invalid duration");
    entry.durationSeconds = value;
  }
  if (payload.status !== undefined) {
    if (payload.status === "running" && !entry.userId) throw new ApiError(409, "A time entry without an active user cannot be restarted");
    if (!["running", "stopped"].includes(payload.status)) throw new ApiError(400, "Invalid time entry status");
    if (payload.status === "running") {
      const other = await TimeEntry.exists({ _id: { $ne: id }, userId: entry.userId, status: "running" });
      if (other) throw new ApiError(409, "This user already has a running timer");
      entry.endedAt = null;
    } else if (!entry.endedAt) {
      entry.endedAt = new Date();
      if (entry.durationSeconds === 0) entry.durationSeconds = Math.max(0, Math.floor((entry.endedAt.getTime() - entry.startedAt.getTime()) / 1000));
    }
    entry.status = payload.status;
  }
  if (entry.endedAt && entry.endedAt < entry.startedAt) throw new ApiError(400, "End time must be after start time");
  await entry.save();
  await log(actorId, "time_entry_updated", "task", id, entry.organizationId, { fields: Object.keys(payload) });
  return entry;
};
const deleteTimeEntry = async (entryId, actorId) => {
  const id = validId(entryId, "time entry");
  const entry = await TimeEntry.findById(id);
  if (!entry) throw new ApiError(404, "Time entry not found");
  await TimeEntry.deleteOne({ _id: id });
  await log(actorId, "time_entry_deleted", "task", id, entry.organizationId, { taskId: String(entry.taskId) });
  return { deleted: true };
};

const listAllWorkspaces = async (query = {}) => {
  const { page, limit, skip } = pageOptions(query);
  const filter = {};
  if (query.organizationId) filter.organizationId = validId(query.organizationId, "organization");
  if (query.includeArchived === "false") filter.archivedAt = null;
  if (query.search) filter.name = { $regex: safeRegex(query.search), $options: "i" };
  const [items, total] = await Promise.all([
    Workspace.find(filter).populate("organizationId", "name slug").populate("createdBy", "fname lname username image")
      .populate("members.userId", "fname lname username mail image").sort({ updatedAt: -1 }).skip(skip).limit(limit),
    Workspace.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};
const listAllTasks = async (query = {}) => {
  const { page, limit, skip } = pageOptions(query);
  const filter = {};
  if (query.organizationId) filter.organizationId = validId(query.organizationId, "organization");
  if (query.workspaceId) filter.workspaceId = validId(query.workspaceId, "workspace");
  if (query.projectId) filter.projectId = validId(query.projectId, "project");
  if (query.userId) filter.userId = validId(query.userId, "user");
  if (query.status) filter.status = query.status;
  if (query.search) filter.title = { $regex: safeRegex(query.search), $options: "i" };
  if (query.includeDeleted === "false") filter.deletedAt = null;
  const [items, total] = await Promise.all([
    Todo.find(filter).populate("userId", "fname lname username image mail")
      .populate("assignedTo", "fname lname username image mail")
      .populate("organizationId", "name slug").populate("workspaceId", "name key")
      .populate("projectId", "name").sort({ updatedAt: -1 }).skip(skip).limit(limit),
    Todo.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};
const listAllProjects = async (query = {}) => {
  const { page, limit, skip } = pageOptions(query);
  const filter = {};
  if (query.organizationId) filter.organizationId = validId(query.organizationId, "organization");
  if (query.workspaceId) filter.workspaceId = validId(query.workspaceId, "workspace");
  if (query.search) filter.name = { $regex: safeRegex(query.search), $options: "i" };
  const [items, total] = await Promise.all([
    Project.find(filter).populate("organizationId", "name slug").populate("workspaceId", "name key")
      .populate("createdBy", "fname lname username").sort({ updatedAt: -1 }).skip(skip).limit(limit),
    Project.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

const listAllConversations = async (query = {}) => {
  const { page, limit, skip } = pageOptions(query);
  const filter = {};
  if (query.organizationId) filter.organizationId = validId(query.organizationId, "organization");
  if (query.search) filter.$or = [
    { name: { $regex: safeRegex(query.search), $options: "i" } },
    { lastMessage: { $regex: safeRegex(query.search), $options: "i" } },
  ];
  const [items, total] = await Promise.all([
    Conversation.find(filter).populate("organizationId", "name slug")
      .populate("participantIds", "fname lname username image")
      .populate("createdBy", "fname lname username").populate("lastMessageBy", "fname lname username")
      .sort({ lastMessageAt: -1 }).skip(skip).limit(limit).lean(),
    Conversation.countDocuments(filter),
  ]);
  const ids = items.map((item) => item._id);
  const counts = ids.length ? await Message.aggregate([
    { $match: { conversationId: { $in: ids } } },
    { $group: { _id: "$conversationId", count: { $sum: 1 } } },
  ]) : [];
  const countByConversation = new Map(counts.map((item) => [String(item._id), item.count]));
  return {
    items: items.map((item) => ({ ...item, messageCount: countByConversation.get(String(item._id)) || 0 })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

const getOrganizationInspector = async (organizationId) => {
  const id = validId(organizationId, "organization");
  const org = await Organization.findById(id)
    .populate("ownerId", "fname lname username mail image lastLoginAt lastActivityAt lastActivityAction")
    .populate("members.userId", "fname lname username mail image lastLoginAt lastActivityAt lastActivityAction");
  if (!org) throw new ApiError(404, "Organization not found");
  const [workspaces, projects, tasks, conversations, activity, comments, presence, templates, workflowRules, timeEntries] = await Promise.all([
    Workspace.find({ organizationId: id }).populate("createdBy", "fname lname username image")
      .populate("members.userId", "fname lname username mail image lastActivityAt").sort({ createdAt: -1 }).lean(),
    Project.find({ organizationId: id }).populate("workspaceId", "name key").populate("createdBy", "fname lname username").sort({ updatedAt: -1 }).limit(200).lean(),
    Todo.find({ organizationId: id }).populate("userId", "fname lname username image")
      .populate("assignedTo", "fname lname username image").populate("workspaceId", "name key")
      .populate("projectId", "name").sort({ updatedAt: -1 }).limit(200).lean(),
    Conversation.find({ organizationId: id }).populate("participantIds", "fname lname username image")
      .populate("createdBy", "fname lname username").populate("lastMessageBy", "fname lname username")
      .sort({ lastMessageAt: -1 }).limit(100).lean(),
    TodoActivity.find({ todoId: { $in: await Todo.find({ organizationId: id }).distinct("_id") } })
      .populate("actorId", "fname lname username image").sort({ createdAt: -1 }).limit(200).lean(),
    Comment.find({ todoId: { $in: await Todo.find({ organizationId: id }).distinct("_id") } })
      .populate("userId", "fname lname username image").sort({ createdAt: -1 }).limit(200).lean(),
    Presence.find({ organizationId: id, expiresAt: { $gt: new Date() } }).select("userId lastSeenAt"),
    TaskTemplate.find({ organizationId: id }).populate("workspaceId", "name key").populate("createdBy", "fname lname username").sort({ createdAt: -1 }).lean(),
    WorkflowRule.find({ organizationId: id }).populate("workspaceId", "name key").populate("createdBy", "fname lname username").sort({ createdAt: -1 }).lean(),
    TimeEntry.find({ organizationId: id }).populate("taskId", "title status").populate("workspaceId", "name key").populate("userId", "fname lname username image").sort({ startedAt: -1 }).limit(500).lean(),
  ]);
  const conversationIds = conversations.map((item) => item._id);
  const messages = conversationIds.length
    ? await Message.find({ conversationId: { $in: conversationIds } })
      .populate("senderId", "fname lname username image").sort({ createdAt: -1 }).limit(500).lean()
    : [];
  const onlineIds = new Set(presence.map((item) => String(item.userId)));
  const members = (org.members || []).map((member) => {
    const user = member.userId;
    if (!user || !user._id) return null;
    return {
      _id: String(user._id), fname: user.fname, lname: user.lname, username: user.username,
      mail: user.mail, image: user.image || "", role: member.role,
      isOnline: onlineIds.has(String(user._id)),
      lastLoginAt: user.lastLoginAt || null,
      lastActivityAt: user.lastActivityAt || member.lastSeenAt || null,
      lastActivityAction: user.lastActivityAction || "",
    };
  }).filter(Boolean);
  const groupedMessages = new Map();
  messages.forEach((message) => {
    const key = String(message.conversationId);
    if (!groupedMessages.has(key)) groupedMessages.set(key, []);
    groupedMessages.get(key).push(message);
  });
  return {
    organization: org,
    members,
    workspaces,
    projects,
    tasks,
    conversations: conversations.map((conversation) => ({
      ...conversation,
      messages: (groupedMessages.get(String(conversation._id)) || []).reverse(),
    })),
    activity,
    comments,
    templates,
    workflowRules,
    timeEntries,
    counts: {
      members: members.length, workspaces: workspaces.length, projects: projects.length,
      tasks: tasks.length, conversations: conversations.length, messages: messages.length,
      templates: templates.length, workflowRules: workflowRules.length, timeEntries: timeEntries.length,
    },
  };
};

const createUser = async (payload, actorId) => {
  const fname = cleanText(payload.fname, 30, "First name");
  const lname = cleanText(payload.lname, 30, "Last name");
  const username = cleanText(payload.username, 100, "Username");
  const mail = cleanText(payload.mail, 254, "Email").toLowerCase();
  const password = String(payload.password || "");
  if (fname.length < 3 || lname.length < 3 || username.length < 5) throw new ApiError(400, "Name and username are too short");
  if (password.length < 8) throw new ApiError(400, "Password must contain at least 8 characters");
  const platformRole = payload.platformRole === "platformAdmin" ? "platformAdmin" : "user";
  const role = platformRole === "platformAdmin" || payload.role === "Admin" ? "Admin" : "user";
  const user = await User.create({ fname, lname, username, mail, password, authProvider: "local", role, platformRole, isActive: payload.isActive !== false });
  await log(actorId, "user_created", "user", user._id, null, { mail: user.mail });
  return User.findById(user._id).select("fname lname username mail image role platformRole isActive createdAt lastLoginAt lastActivityAt");
};
const updateUser = async (userId, payload, actorId) => {
  const id = validId(userId, "user");
  const user = await User.findById(id);
  if (!user) throw new ApiError(404, "User not found");
  if (user.platformRole === "superAdmin") throw new ApiError(403, "The Super Admin account cannot be edited here");
  const demotingAdmin = (user.platformRole === "platformAdmin" || user.role === "Admin") && (payload.platformRole === "user" || payload.role === "user");
  if (demotingAdmin) {
    const remainingAdmins = await User.countDocuments({ _id: { $ne: id }, $or: [{ platformRole: "platformAdmin" }, { role: "Admin" }] });
    if (remainingAdmins < 1) throw new ApiError(409, "The last platform administrator cannot be demoted");
  }
  const allowed = ["fname", "lname", "username", "mail"];
  allowed.forEach((field) => {
    if (payload[field] !== undefined) user[field] = cleanText(payload[field], field === "mail" ? 254 : 100, field);
  });
  if (payload.password !== undefined) {
    if (String(payload.password).length < 8) throw new ApiError(400, "Password must contain at least 8 characters");
    user.password = String(payload.password);
    user.authProvider = "local";
  }
  if (payload.platformRole !== undefined) {
    if (!["user", "platformAdmin"].includes(payload.platformRole)) throw new ApiError(400, "Invalid platform role");
    user.platformRole = payload.platformRole;
    user.role = payload.platformRole === "platformAdmin" ? "Admin" : "user";
  } else if (payload.role !== undefined) {
    if (!["user", "Admin"].includes(payload.role)) throw new ApiError(400, "Invalid account role");
    user.role = payload.role;
    user.platformRole = payload.role === "Admin" ? "platformAdmin" : "user";
  }
  if (payload.isActive !== undefined) user.isActive = Boolean(payload.isActive);
  await user.save();
  await log(actorId, "user_updated", "user", user._id, null, { fields: Object.keys(payload).filter((key) => key !== "password") });
  if (user.isActive === false) disconnectUser(user._id);
  return User.findById(user._id).select("fname lname username mail image role platformRole isActive createdAt updatedAt lastLoginAt lastLoginMethod lastActivityAt lastActivityAction");
};
const removeUserPhoto = async (userId, actorId) => {
  const id = validId(userId, "user");
  const user = await User.findById(id);
  if (!user) throw new ApiError(404, "User not found");
  if (user.platformRole === "superAdmin") throw new ApiError(403, "The Super Admin profile image cannot be removed here");
  if (user.image && user.image.includes("res.cloudinary.com")) {
    await cloudinary.uploader.destroy("todos/users/" + String(user._id), { resource_type: "image" });
  }
  user.image = "";
  await user.save();
  await log(actorId, "user_photo_removed", "user", user._id, null, { mail: user.mail });
  return { removed: true };
};
const deleteUser = async (userId, actorId) => {
  const id = validId(userId, "user");
  if (String(id) === String(actorId)) throw new ApiError(400, "You cannot delete your own account");
  const user = await User.findById(id);
  if (!user) throw new ApiError(404, "User not found");
  if (user.platformRole === "superAdmin") throw new ApiError(403, "The platform Super Admin cannot be deleted");
  if (user.platformRole === "platformAdmin" || user.role === "Admin") {
    const remaining = await User.countDocuments({ _id: { $ne: id }, $or: [{ platformRole: "platformAdmin" }, { role: "Admin" }] });
    if (remaining < 1) throw new ApiError(409, "The last platform administrator cannot be deleted");
  }
  if (await Organization.exists({ ownerId: id })) {
    throw new ApiError(409, "Transfer ownership of every organization before deleting this account");
  }
  const name = displayName(user);
  const oldImage = user.image;
  const organizationIds = await Organization.find({ "members.userId": id }).distinct("_id");
  const workspaceDocs = await Workspace.find({ createdBy: id }).select("organizationId");
  for (const workspace of workspaceDocs) {
    const org = await Organization.findById(workspace.organizationId).select("ownerId");
    if (org) await Workspace.updateOne({ _id: workspace._id }, { $set: { createdBy: org.ownerId } });
  }
  const projectDocs = await Project.find({ createdBy: id }).select("workspaceId");
  for (const project of projectDocs) {
    const workspace = await Workspace.findById(project.workspaceId).select("organizationId");
    const org = workspace ? await Organization.findById(workspace.organizationId).select("ownerId") : null;
    await Project.updateOne({ _id: project._id }, { $set: { createdBy: org?.ownerId || null } });
  }
  await Organization.updateMany({ "members.userId": id }, { $pull: { members: { userId: id } } });
  await Workspace.updateMany({ "members.userId": id }, { $pull: { members: { userId: id } } });
  await Todo.updateMany({ assignedTo: id }, { $pull: { assignedTo: id, assignedStatuses: { userId: id } } });
  await Todo.updateMany({ reviewedBy: id }, { $set: { reviewedBy: null } });
  await Todo.updateMany({ userId: id }, { $set: { userId: null, deletedUserName: "Deleted User" } });
  await Todo.updateMany({ "attachments.uploadedBy": id }, { $set: { "attachments.$[item].uploadedBy": null } }, { arrayFilters: [{ "item.uploadedBy": id }] });
  await Comment.updateMany({ userId: id }, { $set: { userId: null, deletedUserName: "Deleted User" } });
  await TodoActivity.updateMany({ actorId: id }, { $set: { actorId: null, deletedActorName: "Deleted User" } });
  await Conversation.updateMany({ createdBy: id }, { $set: { createdBy: null } });
  await Conversation.updateMany({ lastMessageBy: id }, { $set: { lastMessageBy: null } });
  await Conversation.updateMany({ participantIds: id }, { $pull: { participantIds: id } });
  await Message.updateMany({ senderId: id }, { $set: { senderId: null, deletedSenderName: "Deleted User" } });
  await Message.updateMany({ mentions: id }, { $pull: { mentions: id } });
  await Message.updateMany({ readBy: id }, { $pull: { readBy: id } });
  await PlatformActivity.updateMany({ actorId: id }, { $set: { actorId: null, deletedActorName: "Deleted User" } });
  await Presence.deleteMany({ userId: id });
  await OTP.deleteMany({ userId: id });
  const [templateDocs, workflowDocs] = await Promise.all([
    TaskTemplate.find({ createdBy: id }).select("organizationId").lean(),
    WorkflowRule.find({ createdBy: id }).select("organizationId").lean(),
  ]);
  const creatorOrganizationIds = [...new Set([...templateDocs, ...workflowDocs].map((item) => String(item.organizationId)))];
  for (const organizationId of creatorOrganizationIds) {
    const organization = await Organization.findById(organizationId).select("ownerId");
    if (organization?.ownerId) {
      await Promise.all([
        TaskTemplate.updateMany({ organizationId, createdBy: id }, { $set: { createdBy: organization.ownerId } }),
        WorkflowRule.updateMany({ organizationId, createdBy: id }, { $set: { createdBy: organization.ownerId } }),
      ]);
    }
  }
  await SavedView.deleteMany({ userId: id });
  const now = new Date();
  const runningEntries = await TimeEntry.find({ userId: id, status: "running" }).select("_id startedAt durationSeconds").lean();
  await Promise.all(runningEntries.map((entry) => TimeEntry.updateOne(
    { _id: entry._id },
    { $set: { status: "stopped", endedAt: now, durationSeconds: Math.max(0, Number(entry.durationSeconds || 0) + Math.floor((now.getTime() - new Date(entry.startedAt).getTime()) / 1000)), userId: null, deletedUserName: "Deleted User" } },
  )));
  await TimeEntry.updateMany({ userId: id }, { $set: { userId: null, deletedUserName: "Deleted User" } });

  await Notification.deleteMany({ $or: [{ userId: id }, { actorId: id }] });
  const Invitation = require("../modules/dbTodoInvitation");
  await Invitation.deleteMany({ email: user.mail });
  await Invitation.updateMany({ ownerId: id }, { $set: { ownerId: null, deletedOwnerName: "Deleted User" } });
  await Invitation.updateMany({ acceptedBy: id }, { $set: { acceptedBy: null } });
  const Reminder = require("../modules/dbTodoReminder");
  await Reminder.deleteMany({ userId: id });
  await User.deleteOne({ _id: id });
  if (oldImage && oldImage.includes("res.cloudinary.com")) {
    await cloudinary.uploader.destroy("todos/users/" + String(id), { resource_type: "image" }).catch(() => undefined);
  }
  await log(actorId, "user_deleted", "user", id, null, { name, mail: user.mail, anonymizedSharedContent: true });
  disconnectUser(id);
  return { deleted: true, preservedSharedContent: true, removedOrganizations: organizationIds.length };
};

const getAdminWorkspace = async (workspaceId) => {
  const id = validId(workspaceId, "workspace");
  const workspace = await Workspace.findById(id).populate("organizationId", "name slug")
    .populate("createdBy", "fname lname username").populate("members.userId", "fname lname username mail image");
  if (!workspace) throw new ApiError(404, "Workspace not found");
  const [projects, tasks] = await Promise.all([
    Project.find({ workspaceId: id }).populate("createdBy", "fname lname username").sort({ updatedAt: -1 }),
    Todo.find({ workspaceId: id }).populate("userId", "fname lname username image")
      .populate("assignedTo", "fname lname username image").populate("projectId", "name").sort({ updatedAt: -1 }).limit(300),
  ]);
  return { workspace, projects, tasks, counts: { projects: projects.length, tasks: tasks.length } };
};
const createWorkspace = async (payload, actorId) => {
  const organizationId = validId(payload.organizationId, "organization");
  const organization = await Organization.findById(organizationId);
  if (!organization) throw new ApiError(404, "Organization not found");
  const name = cleanText(payload.name, 80, "Workspace name");
  const key = cleanText(payload.key || name.replace(/[^a-z0-9]/gi, "").slice(0, 5), 8, "Workspace key").toUpperCase();
  if (name.length < 2 || !/^[A-Z0-9]{2,8}$/.test(key)) throw new ApiError(400, "Invalid workspace name or key");
  const createdBy = payload.createdBy ? validId(payload.createdBy, "creator") : organization.ownerId;
  if (!(await User.exists({ _id: createdBy }))) throw new ApiError(404, "Workspace creator not found");
  const workspace = await Workspace.create({ organizationId, name, key, description: cleanText(payload.description, 500, "Description"), visibility: payload.visibility === "restricted" ? "restricted" : "organization", createdBy });
  await log(actorId, "workspace_created", "workspace", workspace._id, organizationId, { name });
  return workspace;
};
const updateWorkspace = async (workspaceId, payload, actorId) => {
  const id = validId(workspaceId, "workspace");
  const workspace = await Workspace.findById(id);
  if (!workspace) throw new ApiError(404, "Workspace not found");
  const fields = ["name", "description", "key", "visibility", "archivedAt"];
  fields.forEach((field) => {
    if (payload[field] !== undefined) workspace[field] = payload[field];
  });
  if (payload.name !== undefined) workspace.name = cleanText(payload.name, 80, "Workspace name");
  if (payload.description !== undefined) workspace.description = cleanText(payload.description, 500, "Description");
  if (payload.key !== undefined) workspace.key = cleanText(payload.key, 8, "Workspace key").toUpperCase();
  if (payload.visibility !== undefined && !["organization", "restricted"].includes(payload.visibility)) throw new ApiError(400, "Invalid visibility");
  await workspace.save();
  await log(actorId, "workspace_updated", "workspace", id, workspace.organizationId, { fields: Object.keys(payload) });
  return workspace;
};
const deleteWorkspace = async (workspaceId, actorId) => {
  const id = validId(workspaceId, "workspace");
  const workspace = await Workspace.findById(id);
  if (!workspace) throw new ApiError(404, "Workspace not found");
  const projectIds = await Project.find({ workspaceId: id }).distinct("_id");
  const taskIds = await Todo.find({ $or: [{ workspaceId: id }, { projectId: { $in: projectIds } }] }).distinct("_id");
  await removeTaskRecords(taskIds);
  await Project.deleteMany({ workspaceId: id });
  await Promise.all([TaskTemplate.deleteMany({ workspaceId: id }), WorkflowRule.deleteMany({ workspaceId: id }), TimeEntry.deleteMany({ workspaceId: id })]);
  await Workspace.deleteOne({ _id: id });
  await log(actorId, "workspace_deleted", "workspace", id, workspace.organizationId, { name: workspace.name, taskCount: taskIds.length });
  return { deleted: true, tasksDeleted: taskIds.length };
};
const resolveTaskContext = async (organizationValue, workspaceValue, projectValue) => {
  let organizationId = organizationValue ? validId(organizationValue, "organization") : null;
  let workspaceId = workspaceValue ? validId(workspaceValue, "workspace") : null;
  let projectId = projectValue ? validId(projectValue, "project") : null;
  if (organizationId && !(await Organization.exists({ _id: organizationId }))) throw new ApiError(404, "Organization not found");
  let workspace = null;
  if (workspaceId) {
    workspace = await Workspace.findById(workspaceId).select("organizationId");
    if (!workspace) throw new ApiError(404, "Workspace not found");
    if (organizationId && String(organizationId) !== String(workspace.organizationId)) throw new ApiError(400, "Workspace does not belong to the selected organization");
    organizationId = workspace.organizationId;
  }
  if (projectId) {
    const project = await Project.findById(projectId).select("organizationId workspaceId");
    if (!project) throw new ApiError(404, "Project not found");
    if (workspaceId && String(workspaceId) !== String(project.workspaceId)) throw new ApiError(400, "Project does not belong to the selected workspace");
    if (organizationId && String(organizationId) !== String(project.organizationId)) throw new ApiError(400, "Project does not belong to the selected organization");
    workspaceId = project.workspaceId;
    organizationId = project.organizationId;
  }
  return { organizationId, workspaceId, projectId };
};
const validateExistingUsers = async (ids, label) => {
  const unique = [...new Set(ids.map(String))];
  if (unique.some((id) => !mongoose.isValidObjectId(id))) throw new ApiError(400, "Invalid " + label);
  const count = unique.length ? await User.countDocuments({ _id: { $in: unique } }) : 0;
  if (count !== unique.length) throw new ApiError(400, "One or more " + label + " do not exist");
  return unique;
};
const createTask = async (payload, actorId) => {
  const title = cleanText(payload.title, 100, "Task title");
  if (title.length < 4) throw new ApiError(400, "Task title must be at least 4 characters");
  const ownerId = validId(payload.userId, "task owner");
  if (!(await User.exists({ _id: ownerId }))) throw new ApiError(404, "Task owner not found");
  const context = await resolveTaskContext(payload.organizationId, payload.workspaceId, payload.projectId);
  const assignedTo = await validateExistingUsers(Array.isArray(payload.assignedTo) ? payload.assignedTo : [], "assignees");
  const task = await Todo.create({
    title, description: cleanText(payload.description, 10000, "Description"),
    userId: ownerId, status: ["not-started", "in-progress", "done"].includes(payload.status) ? payload.status : "not-started",
    priority: ["low", "medium", "high"].includes(payload.priority) ? payload.priority : "medium",
    category: cleanText(payload.category || "general", 80, "Category"),
    deadline: payload.deadline || undefined,
    ...context,
    assignedTo,
    assignedStatuses: assignedTo.map((userId) => ({ userId, status: "not-started" })),
  });
  await log(actorId, "task_created", "task", task._id, task.organizationId, { title: task.title });
  return task;
};
const updateTask = async (taskId, payload, actorId) => {
  const id = validId(taskId, "task");
  const task = await Todo.findById(id);
  if (!task) throw new ApiError(404, "Task not found");
  const allowed = ["title", "description", "status", "priority", "category", "deadline", "plannedStartAt", "estimateMinutes", "reviewStatus", "reviewNote", "completedAt"];
  allowed.forEach((field) => { if (payload[field] !== undefined) task[field] = payload[field]; });
  if (payload.userId !== undefined) {
    const ownerId = validId(payload.userId, "task owner");
    if (!(await User.exists({ _id: ownerId }))) throw new ApiError(404, "Task owner not found");
    task.userId = ownerId;
  }
  if (payload.assignedTo !== undefined) {
    if (!Array.isArray(payload.assignedTo)) throw new ApiError(400, "Assignees must be an array");
    task.assignedTo = await validateExistingUsers(payload.assignedTo, "assignees");
    task.assignedStatuses = task.assignedTo.map((userId) => ({ userId, status: "not-started" }));
  }
  const context = await resolveTaskContext(
    payload.organizationId === undefined ? task.organizationId : payload.organizationId,
    payload.workspaceId === undefined ? task.workspaceId : payload.workspaceId,
    payload.projectId === undefined ? task.projectId : payload.projectId,
  );
  task.organizationId = context.organizationId;
  task.workspaceId = context.workspaceId;
  task.projectId = context.projectId;
  await task.save();
  await log(actorId, "task_updated", "task", task._id, task.organizationId, { fields: Object.keys(payload) });
  return task;
};
const deleteTask = async (taskId, actorId) => {
  const id = validId(taskId, "task");
  const task = await Todo.findById(id);
  if (!task) throw new ApiError(404, "Task not found");
  await removeTaskRecords([id]);
  await log(actorId, "task_deleted", "task", id, task.organizationId, { title: task.title });
  return { deleted: true };
};

const createOrganization = async (payload, actorId) => {
  const name = cleanText(payload.name, 80, "Organization name");
  if (name.length < 2) throw new ApiError(400, "Organization name must be at least 2 characters");
  const ownerId = payload.ownerId ? validId(payload.ownerId, "owner") : validId(actorId, "owner");
  const owner = await User.findById(ownerId);
  if (!owner) throw new ApiError(404, "Organization owner not found");
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + new mongoose.Types.ObjectId().toString().slice(-6);
  const org = await Organization.create({ name, slug, description: cleanText(payload.description, 500, "Description"), ownerId, members: [{ userId: ownerId, role: "owner" }] });
  await log(actorId, "organization_created", "organization", org._id, org._id, { name });
  return org;
};
const updateOrganization = async (organizationId, payload, actorId) => {
  const id = validId(organizationId, "organization");
  const org = await Organization.findById(id);
  if (!org) throw new ApiError(404, "Organization not found");
  if (payload.name !== undefined) org.name = cleanText(payload.name, 80, "Organization name");
  if (payload.description !== undefined) org.description = cleanText(payload.description, 500, "Description");
  if (payload.status !== undefined) {
    if (!["active", "suspended"].includes(payload.status)) throw new ApiError(400, "Invalid organization status");
    org.status = payload.status;
  }
  if (payload.ownerId !== undefined) {
    const ownerId = validId(payload.ownerId, "owner");
    if (!(await User.exists({ _id: ownerId }))) throw new ApiError(404, "New owner not found");
    const current = org.members.find((member) => String(member.userId) === String(ownerId));
    if (!current) org.members.push({ userId: ownerId, role: "owner" });
    org.members.forEach((member) => { member.role = String(member.userId) === String(ownerId) ? "owner" : (member.role === "owner" ? "admin" : member.role); });
    org.ownerId = ownerId;
  }
  await org.save();
  await log(actorId, "organization_updated", "organization", id, id, { fields: Object.keys(payload) });
  return org;
};
const deleteOrganization = async (organizationId, actorId) => {
  const id = validId(organizationId, "organization");
  const org = await Organization.findById(id);
  if (!org) throw new ApiError(404, "Organization not found");
  const [workspaceIds, projectIds, taskIds, conversations] = await Promise.all([
    Workspace.find({ organizationId: id }).distinct("_id"),
    Project.find({ organizationId: id }).distinct("_id"),
    Todo.find({ $or: [{ organizationId: id }, { workspaceId: { $in: await Workspace.find({ organizationId: id }).distinct("_id") } }, { projectId: { $in: await Project.find({ organizationId: id }).distinct("_id") } }] }).distinct("_id"),
    Conversation.find({ organizationId: id }).select("_id"),
  ]);
  const conversationIds = conversations.map((item) => item._id);
  const [tasks, messages] = await Promise.all([
    Todo.find({ _id: { $in: taskIds } }).select("attachments").lean(),
    Message.find({ conversationId: { $in: conversationIds } }).select("attachments").lean(),
  ]);
  await deleteCloudinaryAssets(tasks.flatMap((task) => task.attachments || []).concat(messages.flatMap((message) => message.attachments || [])));
  await removeTaskRecords(taskIds);
  await Promise.all([
    TaskTemplate.deleteMany({ organizationId: id }), WorkflowRule.deleteMany({ organizationId: id }),
    TimeEntry.deleteMany({ organizationId: id }),
    Notification.deleteMany({ conversationId: { $in: conversationIds } }),
    Message.deleteMany({ conversationId: { $in: conversationIds } }),
    Conversation.deleteMany({ _id: { $in: conversationIds } }),
    Presence.deleteMany({ organizationId: id }),
    Project.deleteMany({ _id: { $in: projectIds } }),
    Workspace.deleteMany({ _id: { $in: workspaceIds } }),
    Organization.deleteOne({ _id: id }),
  ]);
  await log(actorId, "organization_deleted", "organization", id, id, { name: org.name, workspaceCount: workspaceIds.length, projectCount: projectIds.length, taskCount: taskIds.length });
  return { deleted: true, workspacesDeleted: workspaceIds.length, projectsDeleted: projectIds.length, tasksDeleted: taskIds.length };
};

const createAdminTaskComment = async (taskId, textValue, actorId) => {
  const id = validId(taskId, "task");
  const task = await Todo.findById(id);
  if (!task) throw new ApiError(404, "Task not found");
  const text = cleanText(textValue, 2000, "Comment");
  if (!text) throw new ApiError(400, "Comment text is required");
  const comment = await Comment.create({ todoId: id, userId: actorId, text });
  await log(actorId, "task_comment_created", "taskComment", comment._id, task.organizationId, { todoId: String(id) });
  return comment.populate("userId", "fname lname username image");
};
const updateAdminTaskComment = async (commentId, textValue, actorId) => {
  const id = validId(commentId, "comment");
  const text = cleanText(textValue, 2000, "Comment");
  if (!text) throw new ApiError(400, "Comment text is required");
  const comment = await Comment.findById(id);
  if (!comment) throw new ApiError(404, "Comment not found");
  comment.text = text;
  await comment.save();
  await log(actorId, "task_comment_updated", "taskComment", id, null, { todoId: String(comment.todoId) });
  return comment.populate("userId", "fname lname username image");
};
const deleteAdminTaskComment = async (commentId, actorId) => {
  const id = validId(commentId, "comment");
  const comment = await Comment.findById(id);
  if (!comment) throw new ApiError(404, "Comment not found");
  await Comment.deleteOne({ _id: id });
  await log(actorId, "task_comment_deleted", "taskComment", id, null, { todoId: String(comment.todoId) });
  return { deleted: true };
};

const getConversationMessages = async (conversationId, query = {}) => {
  const id = validId(conversationId, "conversation");
  const conversation = await Conversation.findById(id).populate("participantIds", "fname lname username image");
  if (!conversation) throw new ApiError(404, "Conversation not found");
  const { page, limit, skip } = pageOptions(query);
  const [items, total] = await Promise.all([
    Message.find({ conversationId: id }).populate("senderId", "fname lname username image")
      .populate("mentions", "fname lname username image").sort({ createdAt: -1 }).skip(skip).limit(limit),
    Message.countDocuments({ conversationId: id }),
  ]);
  return { conversation, items: items.reverse(), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};
const editChatMessage = async (conversationId, messageId, text, actorId) => {
  const conversation = validId(conversationId, "conversation");
  const message = validId(messageId, "message");
  const clean = cleanText(text, 4000, "Message");
  const updated = await Message.findOneAndUpdate({ _id: message, conversationId: conversation }, { $set: { text: clean, editedAt: new Date() } }, { new: true, runValidators: true }).populate("senderId", "fname lname username image");
  if (!updated) throw new ApiError(404, "Chat message not found");
  await log(actorId, "chat_message_edited", "chatMessage", message, null, { conversationId: String(conversation) });
  return updated;
};
const deleteChatMessage = async (conversationId, messageId, actorId) => {
  const conversation = validId(conversationId, "conversation");
  const message = validId(messageId, "message");
  const existing = await Message.findOne({ _id: message, conversationId: conversation });
  if (!existing) throw new ApiError(404, "Chat message not found");
  await deleteCloudinaryAssets(existing.attachments || []);
  existing.text = "";
  existing.attachments = [];
  existing.deletedAt = new Date();
  await existing.save();
  await log(actorId, "chat_message_deleted", "chatMessage", message, null, { conversationId: String(conversation) });
  return { deleted: true };
};

const getAdminProject = async (projectId) => {
  const id = validId(projectId, "project");
  const project = await Project.findById(id).populate("organizationId", "name slug")
    .populate("workspaceId", "name key").populate("createdBy", "fname lname username");
  if (!project) throw new ApiError(404, "Project not found");
  const tasks = await Todo.find({ projectId: id }).populate("userId", "fname lname username")
    .populate("assignedTo", "fname lname username").sort({ updatedAt: -1 }).limit(300);
  return { project, tasks };
};
const createProject = async (payload, actorId) => {
  const workspaceId = validId(payload.workspaceId, "workspace");
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) throw new ApiError(404, "Workspace not found");
  const name = cleanText(payload.name, 100, "Project name");
  if (name.length < 2) throw new ApiError(400, "Project name must be at least 2 characters");
  const createdBy = payload.createdBy ? validId(payload.createdBy, "creator") : (workspace.createdBy || actorId);
  if (!(await User.exists({ _id: createdBy }))) throw new ApiError(404, "Project creator not found");
  const project = await Project.create({
    organizationId: workspace.organizationId, workspaceId, name,
    description: cleanText(payload.description, 2000, "Description"),
    status: ["active", "completed", "archived"].includes(payload.status) ? payload.status : "active",
    startDate: payload.startDate || null, dueDate: payload.dueDate || null,
    createdBy,
  });
  await log(actorId, "project_created", "project", project._id, project.organizationId, { name });
  return project;
};
const updateProject = async (projectId, payload, actorId) => {
  const id = validId(projectId, "project");
  const project = await Project.findById(id);
  if (!project) throw new ApiError(404, "Project not found");
  if (payload.name !== undefined) project.name = cleanText(payload.name, 100, "Project name");
  if (payload.description !== undefined) project.description = cleanText(payload.description, 2000, "Description");
  if (payload.status !== undefined) {
    if (!["active", "completed", "archived"].includes(payload.status)) throw new ApiError(400, "Invalid project status");
    project.status = payload.status;
  }
  if (payload.startDate !== undefined) project.startDate = payload.startDate || null;
  if (payload.dueDate !== undefined) project.dueDate = payload.dueDate || null;
  await project.save();
  await log(actorId, "project_updated", "project", id, project.organizationId, { fields: Object.keys(payload) });
  return project;
};
const deleteProject = async (projectId, actorId) => {
  const id = validId(projectId, "project");
  const project = await Project.findById(id);
  if (!project) throw new ApiError(404, "Project not found");
  const taskIds = await Todo.find({ projectId: id }).distinct("_id");
  await removeTaskRecords(taskIds);
  await Project.deleteOne({ _id: id });
  await log(actorId, "project_deleted", "project", id, project.organizationId, { name: project.name, taskCount: taskIds.length });
  return { deleted: true, tasksDeleted: taskIds.length };
};
const createAdminConversation = async (payload, actorId) => {
  const organizationId = validId(payload.organizationId, "organization");
  const organization = await Organization.findById(organizationId).select("ownerId members");
  if (!organization) throw new ApiError(404, "Organization not found");
  if (!Array.isArray(payload.participantIds) || payload.participantIds.length < 2 || payload.participantIds.length > 50) {
    throw new ApiError(400, "Select between 2 and 50 participants");
  }
  const participants = [...new Set(payload.participantIds.filter(mongoose.isValidObjectId).map(String))];
  if (participants.length !== payload.participantIds.length) throw new ApiError(400, "One or more participant IDs are invalid");
  const type = payload.type === "group" ? "group" : "direct";
  if ((type === "direct" && participants.length !== 2) || (type === "group" && participants.length < 3)) {
    throw new ApiError(400, "Direct conversations require 2 participants and group conversations require at least 3");
  }
  const count = await User.countDocuments({ _id: { $in: participants } });
  const memberIds = new Set([String(organization.ownerId), ...(organization.members || []).map((member) => String(member.userId))]);
  if (count !== participants.length || participants.some((participant) => !memberIds.has(participant))) {
    throw new ApiError(400, "All conversation participants must be members of this organization");
  }
  const conversation = await Conversation.create({
    organizationId, type, name: cleanText(payload.name, 80, "Conversation name"),
    participantIds: participants, createdBy: actorId,
  });
  await log(actorId, "chat_conversation_created", "chatMessage", conversation._id, organizationId, { participantCount: participants.length });
  return conversation.populate("participantIds", "fname lname username image");
};
const createAdminChatMessage = async (conversationId, payload, actorId) => {
  const id = validId(conversationId, "conversation");
  const conversation = await Conversation.findById(id);
  if (!conversation) throw new ApiError(404, "Conversation not found");
  const text = cleanText(payload.text, 4000, "Message");
  if (!text) throw new ApiError(400, "Message text is required");
  const message = await Message.create({ conversationId: id, senderId: actorId, text, readBy: [actorId] });
  conversation.lastMessage = text;
  conversation.lastMessageAt = new Date();
  conversation.lastMessageBy = actorId;
  await conversation.save();
  await log(actorId, "chat_message_created", "chatMessage", message._id, conversation.organizationId, { conversationId: String(id) });
  return message.populate("senderId", "fname lname username image");
};
const updateAdminConversation = async (conversationId, payload, actorId) => {
  const id = validId(conversationId, "conversation");
  const conversation = await Conversation.findById(id);
  if (!conversation) throw new ApiError(404, "Conversation not found");
  if (payload.name !== undefined) conversation.name = cleanText(payload.name, 80, "Conversation name");
  if (payload.participantIds !== undefined) {
    if (!Array.isArray(payload.participantIds)) throw new ApiError(400, "Participants must be an array");
    const participants = [...new Set(payload.participantIds.filter(mongoose.isValidObjectId).map(String))];
    if (participants.length !== payload.participantIds.length) throw new ApiError(400, "One or more participant IDs are invalid");
    const organization = await Organization.findById(conversation.organizationId).select("ownerId members");
    if (!organization) throw new ApiError(404, "Conversation organization not found");
    const memberIds = new Set([String(organization.ownerId), ...(organization.members || []).map((member) => String(member.userId))]);
    const count = await User.countDocuments({ _id: { $in: participants } });
    if (count !== participants.length || participants.some((participant) => !memberIds.has(participant))) {
      throw new ApiError(400, "All conversation participants must belong to this organization");
    }
    const type = payload.type === "group" ? "group" : (payload.type === "direct" ? "direct" : conversation.type);
    if ((type === "direct" && participants.length !== 2) || (type === "group" && participants.length < 3)) {
      throw new ApiError(400, "Direct conversations require 2 participants and group conversations require at least 3");
    }
    conversation.participantIds = participants;
    conversation.type = type;
  } else if (payload.type !== undefined) {
    if (!["direct", "group"].includes(payload.type)) throw new ApiError(400, "Invalid conversation type");
    const count = conversation.participantIds.length;
    if ((payload.type === "direct" && count !== 2) || (payload.type === "group" && count < 3)) throw new ApiError(400, "Conversation type does not match participant count");
    conversation.type = payload.type;
  }
  await conversation.save();
  await log(actorId, "chat_conversation_updated", "chatMessage", id, conversation.organizationId, { fields: Object.keys(payload) });
  return conversation.populate("participantIds", "fname lname username image");
};

const deleteAdminConversation = async (conversationId, actorId) => {
  const id = validId(conversationId, "conversation");
  const conversation = await Conversation.findById(id);
  if (!conversation) throw new ApiError(404, "Conversation not found");
  const messages = await Message.find({ conversationId: id }).select("attachments").lean();
  await deleteCloudinaryAssets(messages.flatMap((message) => message.attachments || []));
  await Message.deleteMany({ conversationId: id });
  await Notification.deleteMany({ conversationId: id });
  await Conversation.deleteOne({ _id: id });
  await log(actorId, "chat_conversation_deleted", "chatMessage", id, conversation.organizationId, { name: conversation.name });
  return { deleted: true, messageCount: messages.length };
};

module.exports = {
  getOrganizationInspector, listAllWorkspaces, listAllTasks, listAllProjects, listAllConversations, getAdminWorkspace,
  listAllTemplates, createTemplate, updateTemplate, deleteTemplate,
  listAllWorkflowRules, createWorkflowRuleAdmin, updateWorkflowRuleAdmin, deleteWorkflowRuleAdmin,
  listAllTimeEntries, createTimeEntry, updateTimeEntry, deleteTimeEntry,
  createUser, updateUser, removeUserPhoto, deleteUser,
  createOrganization, updateOrganization, deleteOrganization,
  createWorkspace, updateWorkspace, deleteWorkspace,
  createTask, updateTask, deleteTask, createAdminTaskComment, updateAdminTaskComment, deleteAdminTaskComment, getConversationMessages, editChatMessage, deleteChatMessage,
  getAdminProject, createProject, updateProject, deleteProject, createAdminConversation, updateAdminConversation, createAdminChatMessage, deleteAdminConversation,
};
