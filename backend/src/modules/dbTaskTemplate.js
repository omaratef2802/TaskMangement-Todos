const mongoose = require("mongoose");

const taskTemplateSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "organizations", required: true, index: true },
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "workspaces", required: true, index: true },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  title: { type: String, required: true, trim: true, minlength: 4, maxlength: 100 },
  description: { type: String, default: "", maxlength: 5000 },
  category: { type: String, default: "general", trim: true, maxlength: 60 },
  priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
  estimateMinutes: { type: Number, min: 1, max: 100000, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
}, { timestamps: true });

taskTemplateSchema.index({ workspaceId: 1, createdAt: -1 });
module.exports = mongoose.model("taskTemplates", taskTemplateSchema);
