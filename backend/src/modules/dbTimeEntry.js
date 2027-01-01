const mongoose = require("mongoose");

const timeEntrySchema = new mongoose.Schema({
  taskId: { type: mongoose.Schema.Types.ObjectId, ref: "todos", required: true, index: true },
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "organizations", required: true, index: true },
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "workspaces", required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "users", default: null, index: true },
  deletedUserName: { type: String, default: "" },
  startedAt: { type: Date, required: true, default: Date.now },
  endedAt: { type: Date, default: null },
  durationSeconds: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ["running", "stopped"], default: "running", index: true },
  note: { type: String, trim: true, maxlength: 500, default: "" },
}, { timestamps: true });

timeEntrySchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { status: "running" } },
);
timeEntrySchema.index({ workspaceId: 1, startedAt: -1 });
timeEntrySchema.index({ taskId: 1, startedAt: -1 });

module.exports = mongoose.model("timeEntries", timeEntrySchema);
