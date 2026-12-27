const mongoose = require("mongoose");

const organizationPresenceSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "organizations", required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
  connections: { type: [String], default: [] },
  lastSeenAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
}, { versionKey: false });

organizationPresenceSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
organizationPresenceSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model("organizationPresence", organizationPresenceSchema);
