const mongoose = require("mongoose");
const WorkflowRule = require("../modules/dbWorkflowRule");
const Todo = require("../modules/dbTodos");
const ApiError = require("../utils/ApiError");
const { assertWorkspaceAccess } = require("./organizations");
const { notifyUsers, emitTodoChanged } = require("./notifications");

const triggers = ["task_created", "task_status_changed", "task_assigned"];
const actions = ["notify_creator", "notify_assignees", "set_priority"];
const statuses = ["not-started", "in-progress", "done"];
const priorities = ["low", "medium", "high"];

const requireWorkspaceManager = async (workspaceId, userId) => {
  const access = await assertWorkspaceAccess(workspaceId, userId);
  if (!access.superAdmin && !["owner", "admin"].includes(access.member?.role) && access.workspaceMember?.role !== "manager") {
    throw new ApiError(403, "Workspace manager permission required");
  }
  return access;
};

const normalizeConditions = (value = {}) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiError(400, "Invalid workflow conditions");
  const conditions = {};
  if (value.status !== undefined && value.status !== "") {
    if (!statuses.includes(value.status)) throw new ApiError(400, "Invalid workflow status condition");
    conditions.status = value.status;
  }
  if (value.priority !== undefined && value.priority !== "") {
    if (!priorities.includes(value.priority)) throw new ApiError(400, "Invalid workflow priority condition");
    conditions.priority = value.priority;
  }
  return conditions;
};

const normalizeAction = (value = {}) => {
  if (!value || typeof value !== "object" || !actions.includes(value.type)) throw new ApiError(400, "Invalid workflow action");
  if (value.type === "set_priority") {
    if (!priorities.includes(value.priority)) throw new ApiError(400, "Choose a priority for this action");
    return { type: value.type, priority: value.priority };
  }
  return { type: value.type };
};

const validateName = (value) => {
  const name = String(value || "").trim();
  if (name.length < 2 || name.length > 80) throw new ApiError(400, "Workflow name must be between 2 and 80 characters");
  return name;
};

const listWorkflowRules = async (workspaceId, userId) => {
  await assertWorkspaceAccess(workspaceId, userId);
  return WorkflowRule.find({ workspaceId }).populate("createdBy", "fname lname username image").sort({ createdAt: -1 });
};

const createWorkflowRule = async (workspaceId, userId, payload = {}) => {
  const { workspace } = await requireWorkspaceManager(workspaceId, userId);
  if (!triggers.includes(payload.trigger)) throw new ApiError(400, "Invalid workflow trigger");
  if (payload.enabled !== undefined && typeof payload.enabled !== "boolean") {
    throw new ApiError(400, "Workflow enabled must be a boolean");
  }
  const rule = await WorkflowRule.create({
    organizationId: workspace.organizationId,
    workspaceId: workspace._id,
    name: validateName(payload.name),
    trigger: payload.trigger,
    conditions: normalizeConditions(payload.conditions || {}),
    action: normalizeAction(payload.action),
    enabled: payload.enabled !== false,
    createdBy: userId,
  });
  return rule.populate("createdBy", "fname lname username image");
};

const updateWorkflowRule = async (ruleId, userId, payload = {}) => {
  if (!mongoose.isValidObjectId(ruleId)) throw new ApiError(400, "Invalid workflow ID");
  const current = await WorkflowRule.findById(ruleId);
  if (!current) throw new ApiError(404, "Workflow not found");
  await requireWorkspaceManager(current.workspaceId, userId);
  const update = {};
  if (payload.name !== undefined) update.name = validateName(payload.name);
  if (payload.trigger !== undefined) {
    if (!triggers.includes(payload.trigger)) throw new ApiError(400, "Invalid workflow trigger");
    update.trigger = payload.trigger;
  }
  if (payload.conditions !== undefined) update.conditions = normalizeConditions(payload.conditions);
  if (payload.action !== undefined) update.action = normalizeAction(payload.action);
  if (payload.enabled !== undefined) {
    if (typeof payload.enabled !== "boolean") throw new ApiError(400, "Workflow enabled must be a boolean");
    update.enabled = payload.enabled;
  }
  if (!Object.keys(update).length) throw new ApiError(400, "No workflow fields provided");
  return WorkflowRule.findByIdAndUpdate(ruleId, { $set: update }, { new: true, runValidators: true })
    .populate("createdBy", "fname lname username image");
};

const deleteWorkflowRule = async (ruleId, userId) => {
  if (!mongoose.isValidObjectId(ruleId)) throw new ApiError(400, "Invalid workflow ID");
  const current = await WorkflowRule.findById(ruleId).select("workspaceId");
  if (!current) throw new ApiError(404, "Workflow not found");
  await requireWorkspaceManager(current.workspaceId, userId);
  await WorkflowRule.deleteOne({ _id: ruleId });
  return { deleted: true };
};

const matchesWorkflowRule = (rule, todo, eventContext = {}) => {
  const conditions = rule.conditions || {};
  const eventStatus = eventContext.status || todo.status;
  if (conditions.status && conditions.status !== eventStatus) return false;
  if (conditions.priority && conditions.priority !== todo.priority) return false;
  return true;
};

const runWorkflowRules = async (todo, actorId, trigger, eventContext = {}) => {
  try {
    if (!todo?.workspaceId || !triggers.includes(trigger)) return { matched: 0 };
    const rules = await WorkflowRule.find({ workspaceId: todo.workspaceId, trigger, enabled: true })
      .sort({ createdAt: 1, _id: 1 }).lean();
    const matched = rules.filter((rule) => matchesWorkflowRule(rule, todo, eventContext));
    for (const rule of matched) {
      const action = rule.action || {};
      if (action.type === "set_priority" && priorities.includes(action.priority) && todo.priority !== action.priority) {
        const result = await Todo.updateOne(
          { _id: todo._id, workspaceId: todo.workspaceId, deletedAt: null },
          { $set: { priority: action.priority } },
        );
        if (result.modifiedCount) {
          todo.priority = action.priority;
          await emitTodoChanged(todo._id, actorId, "workflow_priority_updated");
        }
        continue;
      }
      const recipients = action.type === "notify_creator" ? [todo.userId] : action.type === "notify_assignees" ? (eventContext.assigneeIds?.length ? eventContext.assigneeIds : (todo.assignedTo || [])) : [];
      if (recipients.length) {
        await notifyUsers(recipients, {
          actorId, todoId: todo._id, type: "workflow_triggered",
          title: "Workflow: " + rule.name,
          message: rule.name + " was triggered for \"" + todo.title + "\".",
        });
      }
    }
    return { matched: matched.length };
  } catch (error) {
    console.error("Workflow execution failed:", error.message);
    return { matched: 0, error: error.message };
  }
};

module.exports = {
  listWorkflowRules, createWorkflowRule, updateWorkflowRule, deleteWorkflowRule,
  matchesWorkflowRule, runWorkflowRules,
};
