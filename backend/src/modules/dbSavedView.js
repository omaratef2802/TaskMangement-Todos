const mongoose = require("mongoose");

const savedViewSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, index: true },
  name: { type: String, required: true, trim: true, minlength: 1, maxlength: 60 },
  filters: {
    q: { type: String, default: "" },
    status: { type: String, default: "" },
    priority: { type: String, default: "" },
    dueFrom: { type: String, default: "" },
    dueTo: { type: String, default: "" },
    sortBy: { type: String, default: "updatedAt" },
    order: { type: String, default: "desc" },
    assigneeId: { type: String, default: "" },
  },
}, { timestamps: true });

savedViewSchema.index({ userId: 1, name: 1 }, { unique: true });
module.exports = mongoose.model("taskSavedViews", savedViewSchema);
