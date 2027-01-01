const dbNotification = require("../modules/dbNotification");
const dbTodo = require("../modules/dbTodos");
const { emitToUser } = require("../config/socket");

const createNotification = async ({ userId, actorId = null, todoId = null, conversationId = null, messageId = null, organizationId = null, organizationInvitationId = null, type, title, message }) => {
  if (!userId || (actorId && String(userId) === String(actorId))) return null;
  const notification = await dbNotification.create({ userId, actorId, todoId, conversationId, messageId, organizationId, organizationInvitationId, type, title, message });
  const populated = await notification.populate([
    { path: "actorId", select: "fname lname username image" },
    { path: "todoId", select: "title" },
    { path: "conversationId", select: "name type organizationId" },
    { path: "messageId", select: "text senderId" },
    { path: "organizationId", select: "name slug" },
    { path: "organizationInvitationId", select: "role status" },
  ]);
  emitToUser(userId, "notification:new", populated);
  return populated;
};

const notifyUsers = async (userIds, payload) => {
  const uniqueIds = [...new Set((userIds || []).filter(Boolean).map(String))];
  const results = await Promise.allSettled(uniqueIds.map((userId) => createNotification({ ...payload, userId })));
  results.filter((result) => result.status === "rejected")
    .forEach((result) => console.error("Notification creation failed:", result.reason?.message));
};

const emitTodoChanged = async (todoId, actorId = null, action = "updated") => {
  const todo = await dbTodo.findOne({ _id: todoId }).select("userId assignedTo");
  if (!todo) return;
  const userIds = [...new Set([todo.userId, ...(todo.assignedTo || [])].filter(Boolean).map(String))];
  userIds.forEach((userId) => emitToUser(userId, "todo:changed", { todoId: String(todoId), actorId: actorId ? String(actorId) : null, action }));
};

const notifyTodoParticipants = async (todoId, actorId, payload) => {
  const todo = await dbTodo.findOne({ _id: todoId }).select("userId assignedTo");
  if (!todo) return;
  await emitTodoChanged(todoId, actorId, payload.type || "updated");
  await notifyUsers([todo.userId, ...todo.assignedTo], { ...payload, actorId, todoId });
};

module.exports = { createNotification, notifyUsers, notifyTodoParticipants, emitTodoChanged };
