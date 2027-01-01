const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, index: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: "users", default: null },
  todoId: { type: mongoose.Schema.Types.ObjectId, ref: "todos", default: null },
  conversationId: { type: mongoose.Schema.Types.ObjectId, ref: "chatConversations", default: null },
  messageId: { type: mongoose.Schema.Types.ObjectId, ref: "chatMessages", default: null },
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "organizations", default: null },
  organizationInvitationId: { type: mongoose.Schema.Types.ObjectId, ref: "organizationInvitations", default: null },
  type: {
    type: String,
    enum: ["todo_created", "todo_updated", "todo_assigned", "todo_unassigned", "status_updated", "comment_added", "comment_updated", "comment_deleted", "workflow_triggered", "deadline_reminder", "todo_deleted", "todo_restored", "todo_submitted_for_review", "todo_review_approved", "todo_changes_requested", "todo_invitation_accepted", "attachment_added", "attachment_deleted", "organization_member_added", "organization_admin_added", "organization_ownership_transferred", "organization_invitation", "organization_invitation_accepted", "organization_invitation_declined", "workspace_member_added", "chat_message", "chat_mention", "task_mention"],
    required: true,
  },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  message: { type: String, required: true, trim: true, maxlength: 500 },
  isRead: { type: Boolean, default: false },
  readAt: { type: Date, default: null },
}, { timestamps: true });

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("notifications", notificationSchema);
