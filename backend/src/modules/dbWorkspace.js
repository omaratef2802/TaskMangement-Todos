const mongoose = require("mongoose");

const workspaceSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "organizations", required: true, index: true },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  description: { type: String, default: "", maxlength: 500 },
  key: { type: String, required: true, uppercase: true, trim: true, minlength: 2, maxlength: 8 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
  visibility: { type: String, enum: ["organization", "restricted"], default: "organization", index: true },
  members: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
    role: { type: String, enum: ["manager", "member"], default: "member" },
    joinedAt: { type: Date, default: Date.now },
  }],
  archivedAt: { type: Date, default: null },
}, { timestamps: true });

workspaceSchema.index({ organizationId: 1, key: 1 }, { unique: true });
workspaceSchema.index({ organizationId: 1, visibility: 1, archivedAt: 1 });
workspaceSchema.index({ "members.userId": 1 });
module.exports = mongoose.model("workspaces", workspaceSchema);
