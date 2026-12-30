const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "organizations", required: true, index: true },
  type: { type: String, enum: ["direct", "group"], required: true },
  name: { type: String, trim: true, maxlength: 80, default: "" },
  directKey: { type: String, default: null },
  participantIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "users", required: true }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
  lastMessage: { type: String, default: "" },
  lastMessageAt: { type: Date, default: Date.now },
  lastMessageBy: { type: mongoose.Schema.Types.ObjectId, ref: "users", default: null },
}, { timestamps: true });

conversationSchema.index({ organizationId: 1, participantIds: 1, lastMessageAt: -1 });
conversationSchema.index({ organizationId: 1, directKey: 1 }, { unique: true, partialFilterExpression: { directKey: { $type: "string" } } });
module.exports = mongoose.model("chatConversations", conversationSchema);
