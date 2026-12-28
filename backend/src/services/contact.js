const { createHash } = require("node:crypto");
const ContactMessage = require("../modules/dbContactMessage");
const ApiError = require("../utils/ApiError");
const transport = require("../config/nodemailer");

const CONTACT_RECIPIENT = process.env.CONTACT_EMAIL || "allamomaratef@gmail.com";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const escapeHtml = (value) => String(value)
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

const normalizeContactPayload = (payload = {}) => {
  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const subject = typeof payload.subject === "string" ? payload.subject.trim() : "";
  const message = typeof payload.message === "string" ? payload.message.trim() : "";

  if (name.length < 2 || name.length > 80) {
    throw new ApiError(400, "Name must be between 2 and 80 characters");
  }
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new ApiError(400, "Please provide a valid email address");
  }
  if (subject.length < 3 || subject.length > 120) {
    throw new ApiError(400, "Subject must be between 3 and 120 characters");
  }
  if (message.length < 10 || message.length > 5000) {
    throw new ApiError(400, "Message must be between 10 and 5000 characters");
  }

  return { name, email, subject, message };
};

const hashIp = (ip) => createHash("sha256")
  .update(String(ip || "unknown") + "|" + (process.env.SECRET || "taskflow-contact-rate-limit"))
  .digest("hex");

const sendContactNotification = async (message) => {
  const safeName = escapeHtml(message.name);
  const safeEmail = escapeHtml(message.email);
  const safeSubject = escapeHtml(message.subject);
  const safeMessage = escapeHtml(message.message).replace(/\r?\n/g, "<br>");

  await transport.sendMail({
    from: process.env.Email_User,
    to: CONTACT_RECIPIENT,
    replyTo: message.email,
    subject: "[TaskFlow Contact] " + message.subject,
    text: [
      "New TaskFlow contact message",
      "From: " + message.name,
      "Email: " + message.email,
      "Subject: " + message.subject,
      "",
      message.message,
    ].join("\n"),
    html: [
      "<h2>New TaskFlow contact message</h2>",
      "<p><strong>From:</strong> " + safeName + "</p>",
      "<p><strong>Email:</strong> " + safeEmail + "</p>",
      "<p><strong>Subject:</strong> " + safeSubject + "</p>",
      "<p>" + safeMessage + "</p>",
    ].join(""),
  });
};

const submitContactMessage = async (payload = {}, requestInfo = {}) => {
  // Silently accept honeypot submissions without storing or emailing them.
  if (typeof payload.website === "string" && payload.website.trim()) {
    return { spam: true, emailSent: false };
  }

  const data = normalizeContactPayload(payload);
  const now = Date.now();
  const ipHash = hashIp(requestInfo.ip);
  const ipSince = new Date(now - 15 * 60 * 1000);
  const emailSince = new Date(now - 60 * 60 * 1000);

  const [ipCount, emailCount] = await Promise.all([
    ContactMessage.countDocuments({ sourceIpHash: ipHash, createdAt: { $gte: ipSince } }),
    ContactMessage.countDocuments({ email: data.email, createdAt: { $gte: emailSince } }),
  ]);

  if (ipCount >= 5 || emailCount >= 3) {
    throw new ApiError(429, "Too many messages were sent recently. Please try again later.");
  }

  const savedMessage = await ContactMessage.create({
    ...data,
    sourceIpHash: ipHash,
    status: "new",
    emailStatus: "pending",
  });

  let emailSent = false;
  try {
    await sendContactNotification(savedMessage);
    savedMessage.emailStatus = "sent";
    savedMessage.emailDeliveryError = "";
    emailSent = true;
  } catch (error) {
    // Keep the original message even when the email provider is temporarily unavailable.
    savedMessage.emailStatus = "failed";
    savedMessage.emailDeliveryError = "Email notification could not be delivered.";
    console.error("TaskFlow contact notification failed:", error.message);
  }
  await savedMessage.save();

  return {
    id: String(savedMessage._id),
    emailSent,
    emailStatus: savedMessage.emailStatus,
  };
};

const getContactMessageStats = async () => {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [totalMessages, uniqueEmails, unreadMessages, messagesThisWeek, topSenders] = await Promise.all([
    ContactMessage.countDocuments(),
    ContactMessage.distinct("email"),
    ContactMessage.countDocuments({ status: "new" }),
    ContactMessage.countDocuments({ createdAt: { $gte: weekAgo } }),
    ContactMessage.aggregate([
      { $sort: { createdAt: 1 } },
      {
        $group: {
          _id: "$email",
          name: { $last: "$name" },
          messageCount: { $sum: 1 },
          lastMessageAt: { $max: "$createdAt" },
        },
      },
      { $sort: { messageCount: -1, lastMessageAt: -1 } },
      { $limit: 10 },
      { $project: { _id: 0, email: "$_id", name: 1, messageCount: 1, lastMessageAt: 1 } },
    ]),
  ]);

  return {
    totalMessages,
    uniqueSenders: uniqueEmails.length,
    unreadMessages,
    messagesThisWeek,
    topSenders,
  };
};

const escapeRegex = (value) => {
  let result = "";
  for (const character of String(value)) {
    if ("\\^$.*+?()[]{}|".includes(character)) result += "\\";
    result += character;
  }
  return result;
};

const listContactMessages = async (query = {}) => {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 20);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new ApiError(400, "Invalid pagination values");
  }

  const filter = {};
  if (["new", "read", "replied", "archived"].includes(query.status)) {
    filter.status = query.status;
  }
  if (query.search) {
    const search = escapeRegex(String(query.search).slice(0, 80));
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
      { subject: { $regex: search, $options: "i" } },
      { message: { $regex: search, $options: "i" } },
    ];
  }

  const skip = (page - 1) * limit;
  const [items, total, senderCounts] = await Promise.all([
    ContactMessage.find(filter)
      .select("name email subject message status emailStatus createdAt updatedAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ContactMessage.countDocuments(filter),
    ContactMessage.aggregate([
      { $group: { _id: "$email", count: { $sum: 1 } } },
    ]),
  ]);

  const countByEmail = new Map(senderCounts.map((item) => [item._id, item.count]));
  const withSenderCounts = items.map((item) => ({
    ...item,
    senderMessageCount: countByEmail.get(item.email) || 1,
  }));

  return {
    items: withSenderCounts,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

const updateContactMessageStatus = async (id, status) => {
  const mongoose = require("mongoose");
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, "Invalid contact message ID");
  if (!["new", "read", "replied", "archived"].includes(status)) {
    throw new ApiError(400, "Invalid contact message status");
  }

  const message = await ContactMessage.findByIdAndUpdate(
    id,
    { $set: { status } },
    { new: true, runValidators: true },
  ).select("name email subject status emailStatus createdAt updatedAt");
  if (!message) throw new ApiError(404, "Contact message not found");
  return message;
};

module.exports = {
  escapeHtml,
  normalizeContactPayload,
  submitContactMessage,
  getContactMessageStats,
  listContactMessages,
  updateContactMessageStatus,
};
