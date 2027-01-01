const mongoose = require("mongoose");

const attachmentSchema = new mongoose.Schema({
  publicId: { type: String, required: true },
  url: { type: String, required: true },
  name: { type: String, required: true, maxlength: 255 },
  mimeType: { type: String, required: true, maxlength: 120 },
  size: { type: Number, required: true, min: 0 },
  resourceType: { type: String, enum: ["image", "raw"], required: true },
}, { _id: true });

const chatMessageSchema = new mongoose.Schema({
  conversationId: { type: mongoose.Schema.Types.ObjectId, ref: "chatConversations", required: true, index: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: "users", default: null },
  deletedSenderName: { type: String, default: "" },
  text: { type: String, trim: true, maxlength: 4000, default: "" },
  attachments: { type: [attachmentSchema], default: [] },
  mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: "users" }],
  replyTo: { type: mongoose.Schema.Types.ObjectId, ref: "chatMessages", default: null },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "users" }],
  editedAt: { type: Date, default: null },
  deletedAt: { type: Date, default: null },
}, { timestamps: true });

chatMessageSchema.index({ conversationId: 1, createdAt: -1 });
chatMessageSchema.index({ conversationId: 1, readBy: 1, senderId: 1 });
module.exports = mongoose.model("chatMessages", chatMessageSchema);
