const mongoose = require("mongoose");

const contactMessageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    maxlength: 254,
    match: /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/,
  },
  subject: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
  message: { type: String, required: true, trim: true, minlength: 10, maxlength: 5000 },
  status: {
    type: String,
    enum: ["new", "read", "replied", "archived"],
    default: "new",
    index: true,
  },
  emailStatus: {
    type: String,
    enum: ["pending", "sent", "failed"],
    default: "pending",
    index: true,
  },
  emailDeliveryError: { type: String, default: "", select: false },
  sourceIpHash: { type: String, default: "", select: false },
}, { timestamps: true });

contactMessageSchema.index({ createdAt: -1 });
contactMessageSchema.index({ email: 1, createdAt: -1 });
contactMessageSchema.index({ sourceIpHash: 1, createdAt: -1 });

module.exports = mongoose.model("contactMessages", contactMessageSchema);
