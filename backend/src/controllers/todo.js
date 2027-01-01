const {
  createTodos,
  getTodoByTitleService,
  getTodoByStatusService,
  getTodoByIdService,
  getTodosService,
  getAllTodosService,
  getTodoStatsService,
  getTodoCategoriesService,
  assignTodoService,
  unassignTodoService,
  getAssignedToMeService,
  getAssignedByMeService,
  getAssignableUsersService,
  getReviewQueueService,
  updateAssignedTodoStatusService,
  submitTodoForReviewService,
  reviewTodoService,
  deleteTodoService,
  clearTodosService,
  updateTodoService,
  rescheduleTodoDeadlineService,
  getDeletedTodosService,
  restoreTodoService,
  permanentlyDeleteTodoService,
} = require("../services/todos");
const collaboration = require("../services/todoCollaboration");
const workflows = require("../services/workflows");
const { notifyUsers, notifyTodoParticipants, emitTodoChanged } = require("../services/notifications");
const dbTodo = require("../modules/dbTodos");
const { resolveMentions } = require("../utils/resolveMentions");

const createTodo = async (req, res, next) => {
  try {
    const inviteEmails = Array.isArray(req.body.inviteEmails) ? [...new Set(req.body.inviteEmails.map((email) => String(email).trim().toLowerCase()).filter(Boolean))] : [];
    if (inviteEmails.length > 20) throw new (require("../utils/ApiError"))(400, "You can invite a maximum of 20 people");
    const todo = await createTodos(req.body, req.id);

    // Persistence is the primary operation. Realtime events and workflows are
    // best-effort side effects and must not make an already-saved task look failed.
    try {
      await emitTodoChanged(todo._id, req.id, "created");
    } catch (error) {
      console.error("Task was saved, but its realtime event could not be sent:", error.message);
    }

    try {
      await workflows.runWorkflowRules(todo, req.id, "task_created");
    } catch (error) {
      console.error("Task was saved, but its creation workflow failed:", error.message);
    }

    if (todo.assignedTo?.length) {
      try {
        await workflows.runWorkflowRules(todo, req.id, "task_assigned", { status: "not-started", assigneeIds: todo.assignedTo.map(String) });
      } catch (error) {
        console.error("Task was saved, but its assignment workflow failed:", error.message);
      }
      await notifyUsers(todo.assignedTo, {
        actorId: req.id,
        todoId: todo._id,
        type: "todo_assigned",
        title: "New task assigned",
        message: `You were assigned to "${todo.title}".`,
      });
    }
    const invitationResults = [];
    if (inviteEmails.length) {
      const { inviteToTodoService } = require("../services/todoInvitations");
      for (const email of inviteEmails) {
        try {
          const result = await inviteToTodoService(String(todo._id), req.id, email);
          invitationResults.push({ email, status: result.status });
        } catch (error) {
          invitationResults.push({ email, status: "failed", message: error.message });
        }
      }
    }
    res.status(201).json({ message: "success", data: todo, invitations: invitationResults });
  } catch (err) {
    next(err);
  }
};

const getTodoByTitle = async (req, res, next) => {
  try {
    res.status(200).json({
      message: "success",
      data: await getTodoByTitleService(req.query.title, req.id),
    });
  } catch (err) {
    next(err);
  }
};

const getTodoByStatus = async (req, res, next) => {
  try {
    res.status(200).json({
      message: "success",
      data: await getTodoByStatusService(req.query.status, req.id),
    });
  } catch (err) {
    next(err);
  }
};

const getTodoById = async (req, res, next) => {
  try {
    res.status(200).json({
      message: "success",
      data: await getTodoByIdService(req.params.id, req.id, req.role === "Admin"),
    });
  } catch (err) {
    next(err);
  }
};

const getTodos = async (req, res, next) => {
  try {
    const result = await getTodosService(req.id, req.query);
    res.status(200).json({
      message: "success",
      data: result.todos,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
};

const getAllTodos = async (req, res, next) => {
  try {
    const result = await getAllTodosService(req.query);
    res.status(200).json({
      message: "success",
      data: result.todos,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
};

const getReviewQueue = async (req, res, next) => {
  try {
    const result = await getReviewQueueService(req.id, req.query, req.role === "Admin");
    res.status(200).json({
      message: "success",
      data: result.todos,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
};

const getTodoCategories = async (req, res, next) => {
  try {
    res.status(200).json({ message: "success", data: await getTodoCategoriesService(req.id) });
  } catch (err) {
    next(err);
  }
};

const getTodoStats = async (req, res, next) => {
  try {
    res.status(200).json({
      message: "success",
      data: await getTodoStatsService(req.id),
    });
  } catch (err) {
    next(err);
  }
};

const assignTodo = async (req, res, next) => {
  try {
    const todo = await assignTodoService(
      req.params.id,
      req.id,
      req.body.userIds,
    );
    const newlyAssignedIds = todo.$locals?.newlyAssignedUserIds || [];
    await emitTodoChanged(todo._id, req.id, "assigned");
    if (newlyAssignedIds.length) {
      await notifyUsers(newlyAssignedIds, {
        actorId: req.id, todoId: todo._id, type: "todo_assigned",
        title: "New task assigned", message: `You were assigned to "${todo.title}".`,
      });
      await workflows.runWorkflowRules(todo, req.id, "task_assigned", {
        status: "not-started",
        assigneeIds: newlyAssignedIds,
      });
    }
    res.status(200).json({ message: "Users assigned successfully", data: todo });
  } catch (err) {
    next(err);
  }
};

const unassignTodo = async (req, res, next) => {
  try {
    const todo = await unassignTodoService(
      req.params.id,
      req.id,
      req.body.userId,
    );
    await emitTodoChanged(todo._id, req.id, "unassigned");
    await notifyUsers([req.body.userId], {
      actorId: req.id, todoId: todo._id, type: "todo_unassigned",
      title: "Task assignment removed", message: `You were removed from "${todo.title}".`,
    });
    res.status(200).json({ message: "User unassigned successfully", data: todo });
  } catch (err) {
    next(err);
  }
};

const getAssignedToMe = async (req, res, next) => {
  try {
    const result = await getAssignedToMeService(req.id, req.query);
    res.status(200).json({
      message: "success",
      data: result.todos,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
};

const getAssignedByMe = async (req, res, next) => {
  try {
    const result = await getAssignedByMeService(req.id, req.query);
    res.status(200).json({
      message: "success",
      data: result.todos,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
};

const getAssignableUsers = async (req, res, next) => {
  try {
    const result = await getAssignableUsersService(req.id, req.query);
    res.status(200).json({
      message: "success",
      data: result.users,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
};

const updateAssignedTodoStatus = async (req, res, next) => {
  try {
    const todo = await updateAssignedTodoStatusService(
      req.params.id,
      req.id,
      req.body.status,
    );
    await workflows.runWorkflowRules(todo, req.id, "task_status_changed", {
      status: req.body.status,
      assigneeId: req.id,
    });
    await notifyTodoParticipants(todo._id, req.id, {
      type: "status_updated",
      title: "Task progress updated",
      message: `An assignee changed "${todo.title}" to ${req.body.status}.`,
    });
    res.status(200).json({ message: "Todo status updated successfully", data: todo });
  } catch (err) {
    next(err);
  }
};

const submitTodoForReview = async (req, res, next) => {
  try {
    const todo = await submitTodoForReviewService(req.params.id, req.id);
    await emitTodoChanged(todo._id, req.id, "submitted_for_review");
    await notifyUsers([todo.userId?._id || todo.userId], {
      actorId: req.id, todoId: todo._id, type: "todo_submitted_for_review",
      title: "Task submitted for review", message: `"${todo.title}" is ready for your review.`,
    });
    res.status(200).json({ message: "Task submitted for review", data: todo });
  } catch (err) { next(err); }
};

const reviewTodo = async (req, res, next) => {
  try {
    const todo = await reviewTodoService(req.params.id, req.id, req.body.decision, req.body.note, req.role === "Admin");
    await notifyTodoParticipants(todo._id, req.id, {
      type: todo.reviewStatus === "approved" ? "todo_review_approved" : "todo_changes_requested",
      title: todo.reviewStatus === "approved" ? "Task approved" : "Changes requested",
      message: todo.reviewStatus === "approved" ? `"${todo.title}" was approved.` : `Changes were requested for "${todo.title}".`,
    });
    res.status(200).json({ message: "Task review saved", data: todo });
  } catch (err) { next(err); }
};

const getDeletedTodos = async (req, res, next) => {
  try { const result = await getDeletedTodosService(req.id, req.query); res.status(200).json({ message: "success", data: result.todos, pagination: result.pagination }); }
  catch (err) { next(err); }
};
const restoreTodo = async (req, res, next) => {
  try {
    const todo = await restoreTodoService(req.params.id, req.id);
    await emitTodoChanged(todo._id, req.id, "restored");
    await notifyUsers(todo.assignedTo, {
      actorId: req.id, todoId: todo._id, type: "todo_restored",
      title: "Task restored", message: `"${todo.title}" was restored by its owner.`,
    });
    res.status(200).json({ message: "Todo restored successfully", data: todo });
  } catch (err) { next(err); }
};
const permanentlyDeleteTodo = async (req, res, next) => {
  try { res.status(200).json(await permanentlyDeleteTodoService(req.params.id, req.id)); }
  catch (err) { next(err); }
};
const getTodoActivity = async (req, res, next) => {
  try { const result = await collaboration.getTodoActivityService(req.params.id, req.id, req.query); res.status(200).json({ message: "success", data: result.activities, pagination: result.pagination }); }
  catch (err) { next(err); }
};
const getTodoComments = async (req, res, next) => {
  try { const result = await collaboration.getTodoCommentsService(req.params.todoId, req.id, req.query); res.status(200).json({ message: "success", data: result.comments, pagination: result.pagination }); }
  catch (err) { next(err); }
};
const addTodoComment = async (req, res, next) => {
  try {
    const comment = await collaboration.addTodoCommentService(req.params.todoId, req.id, req.body.text);
    await notifyTodoParticipants(req.params.todoId, req.id, {
      type: "comment_added", title: "New task comment",
      message: "A new comment was added to a task you participate in.",
    });
    const todoForMentions = await dbTodo.findById(req.params.todoId).select("userId assignedTo");
    if (todoForMentions) {
      const participants = [todoForMentions.userId, ...(todoForMentions.assignedTo || [])];
      const mentioned = await resolveMentions(req.body.text, participants, req.id);
      await notifyUsers(mentioned.map((user) => user._id), {
        actorId: req.id, todoId: req.params.todoId, type: "task_mention",
        title: "You were mentioned in a task comment",
        message: String(req.body.text).trim().slice(0, 160),
      });
    }
    res.status(201).json({ message: "Comment added successfully", data: comment });
  } catch (err) { next(err); }
};
const updateTodoComment = async (req, res, next) => {
  try { const comment = await collaboration.updateTodoCommentService(req.params.todoId, req.params.commentId, req.id, req.body.text); await notifyTodoParticipants(req.params.todoId, req.id, { type: "comment_updated", title: "Task comment updated", message: "A comment was updated on a task you participate in." }); res.status(200).json({ message: "Comment updated successfully", data: comment }); }
  catch (err) { next(err); }
};
const deleteTodoComment = async (req, res, next) => {
  try { await collaboration.deleteTodoCommentService(req.params.todoId, req.params.commentId, req.id); await notifyTodoParticipants(req.params.todoId, req.id, { type: "comment_deleted", title: "Task comment deleted", message: "A comment was deleted from a task you participate in." }); res.status(200).json({ message: "Comment deleted successfully" }); }
  catch (err) { next(err); }
};

const deleteTodo = async (req, res, next) => {
  try {
    const todo = await deleteTodoService(req.params.id, req.id);
    await emitTodoChanged(todo._id, req.id, "deleted");
    await notifyUsers(todo.assignedTo, {
      actorId: req.id, todoId: todo._id, type: "todo_deleted",
      title: "Task moved to trash", message: `"${todo.title}" was moved to trash by its owner.`,
    });
    res.status(200).json({ message: "Todo moved to trash successfully" });
  } catch (err) {
    next(err);
  }
};

const clearTodo = async (req, res, next) => {
  try {
    const result = await clearTodosService(req.id);
    res.status(200).json({
      message: "Todos moved to trash successfully",
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    next(err);
  }
};

const updateTodoDeadline = async (req, res, next) => {
  try {
    const todo = await rescheduleTodoDeadlineService(
      req.params.id,
      req.id,
      req.body.deadline,
      req.platformRole === "superAdmin",
    );
    await emitTodoChanged(todo._id, req.id, "deadline_rescheduled");
    await notifyTodoParticipants(todo._id, req.id, {
      type: "todo_updated",
      title: "Task deadline updated",
      message: `The deadline for "${todo.title}" was rescheduled.`,
    });
    res.status(200).json({ message: "Task deadline updated successfully", data: todo });
  } catch (err) {
    next(err);
  }
};

const updateTodo = async (req, res, next) => {
  try {
    let previousStatus;
    if (req.body.status !== undefined) {
      const current = await require("../modules/dbTodos").findOne({
        _id: req.params.id,
        ...(req.role === "Admin" ? {} : { userId: req.id }),
        deletedAt: null,
      }).select("status");
      previousStatus = current?.status;
    }
    const todo = await updateTodoService(req.params.id, req.id, req.body, req.role === "Admin");
    if (previousStatus !== undefined && previousStatus !== todo.status) {
      await workflows.runWorkflowRules(todo, req.id, "task_status_changed", { status: todo.status });
    }
    await emitTodoChanged(todo._id, req.id, "updated");
    await notifyUsers(todo.assignedTo, {
      actorId: req.id, todoId: todo._id, type: "todo_updated",
      title: "Assigned task updated", message: `"${todo.title}" was updated by its owner.`,
    });
    res.status(200).json({ message: "Todo updated successfully", data: todo });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createTodo,
  getTodoByTitle,
  getTodoByStatus,
  getTodoById,
  getTodos,
  getAllTodos,
  getReviewQueue,
  getTodoStats,
  getTodoCategories,
  assignTodo,
  unassignTodo,
  getAssignedToMe,
  getAssignedByMe,
  getAssignableUsers,
  updateAssignedTodoStatus,
  submitTodoForReview,
  reviewTodo,
  deleteTodo,
  clearTodo,
  updateTodo,
  updateTodoDeadline,
  getDeletedTodos,
  restoreTodo,
  permanentlyDeleteTodo,
  getTodoActivity,
  getTodoComments,
  addTodoComment,
  updateTodoComment,
  deleteTodoComment,
};
