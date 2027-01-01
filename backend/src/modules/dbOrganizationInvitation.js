const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "organizations", required: true, index: true },
  inviteeId: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, index: true },
  invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
  role: { type: String, enum: ["member", "admin"], default: "member" },
  status: { type: String, enum: ["pending", "accepted", "declined", "cancelled"], default: "pending", index: true },
  respondedAt: { type: Date, default: null },
}, { timestamps: true });

schema.index(
  { organizationId: 1, inviteeId: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } },
);
schema.index({ inviteeId: 1, status: 1, createdAt: -1 });
schema.index({ organizationId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model("organizationInvitations", schema);
