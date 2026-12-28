const mongoose = require("mongoose");

const workflowRuleSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "organizations", required: true, index: true },
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "workspaces", required: true, index: true },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  trigger: { type: String, enum: ["task_created", "task_status_changed", "task_assigned"], required: true },
  conditions: {
    status: { type: String, enum: ["not-started", "in-progress", "done"], default: null },
    priority: { type: String, enum: ["low", "medium", "high"], default: null },
  },
  action: {
    type: { type: String, enum: ["notify_creator", "notify_assignees", "set_priority"], required: true },
    priority: { type: String, enum: ["low", "medium", "high"], default: null },
  },
  enabled: { type: Boolean, default: true, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
}, { timestamps: true });

workflowRuleSchema.index({ workspaceId: 1, enabled: 1, trigger: 1 });
module.exports = mongoose.model("workflowRules", workflowRuleSchema);
