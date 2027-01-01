const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: "users", default: null, index: true },
  deletedActorName: { type: String, default: "" },
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "organizations", default: null, index: true },
  action: { type: String, required: true, trim: true, maxlength: 100 },
  entityType: { type: String, enum: ["organization", "user", "workspace", "membership", "platform", "project", "task", "chatMessage", "taskComment"], required: true },
  entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });
schema.index({ createdAt: -1 });
module.exports = mongoose.model("platformActivities", schema);
