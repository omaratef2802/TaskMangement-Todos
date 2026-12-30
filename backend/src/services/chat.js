const mongoose = require("mongoose");
const cloudinary = require("../config/cloudinary");
const Conversation = require("../modules/dbConversation");
const Message = require("../modules/dbChatMessage");
const Organization = require("../modules/dbOrganization");
const Presence = require("../modules/dbOrganizationPresence");
const ApiError = require("../utils/ApiError");
const uploadChatAttachment = require("../utils/uploadChatAttachment");
const { assertOrganizationAccess } = require("./organizations");
const { resolveMentions } = require("../utils/resolveMentions");
const { notifyUsers } = require("./notifications");

const pagination = (query = {}) => {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 30);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new ApiError(400, "Invalid chat pagination");
  }
  return { page, limit, skip: (page - 1) * limit };
};

const requireOrganizationMembers = async (organizationId, actorId, userIds) => {
  const { org } = await assertOrganizationAccess(organizationId, actorId);
  const members = new Set((org.members || []).map((item) => String(item.userId?._id || item.userId)));
  const invalid = userIds.filter((id) => !members.has(String(id)));
  if (invalid.length) throw new ApiError(403, "All chat participants must belong to this organization");
  return org;
};

const assertConversationAccess = async (conversationId, userId) => {
  if (!mongoose.isValidObjectId(conversationId)) throw new ApiError(400, "Invalid conversation ID");
  const conversation = await Conversation.findOne({
    _id: conversationId,
    participantIds: userId,
  });
  if (!conversation) throw new ApiError(404, "Conversation not found");
  await assertOrganizationAccess(conversation.organizationId, userId);
  return conversation;
};

const populateMessage = (message) => message.populate([
  { path: "senderId", select: "fname lname username image" },
  { path: "mentions", select: "fname lname username image" },
  { path: "replyTo", select: "text senderId deletedAt" },
]);

const listPeople = async (organizationId, userId) => {
  const { org } = await assertOrganizationAccess(organizationId, userId);
  const ids = (org.members || []).map((item) => item.userId?._id || item.userId);
  const [populated, presences] = await Promise.all([
    Organization.populate(org, { path: "members.userId", select: "fname lname username image mail" }),
    Presence.find({ organizationId: org._id, userId: { $in: ids }, expiresAt: { $gt: new Date() } }).select("userId lastSeenAt").lean(),
  ]);
  const online = new Map(presences.map((item) => [String(item.userId), item.lastSeenAt]));
  return (populated.members || [])
    .map((member) => {
      const user = member.userId;
      if (!user || !user._id) return null;
      return {
        _id: String(user._id), fname: user.fname, lname: user.lname,
        username: user.username, image: user.image || "",
        isOnline: online.has(String(user._id)),
        lastSeenAt: online.get(String(user._id)) || member.lastSeenAt || null,
      };
    })
    .filter(Boolean)
    .sort((a, b) => Number(b.isOnline) - Number(a.isOnline) || a.fname.localeCompare(b.fname));
};

const listConversations = async (organizationId, userId) => {
  await assertOrganizationAccess(organizationId, userId);
  const conversations = await Conversation.find({ organizationId, participantIds: userId })
    .populate("participantIds", "fname lname username image")
    .populate("lastMessageBy", "fname lname username")
    .sort({ lastMessageAt: -1 })
    .limit(100);
  return Promise.all(conversations.map(async (conversation) => {
    const unreadCount = await Message.countDocuments({
      conversationId: conversation._id,
      senderId: { $ne: userId },
      readBy: { $ne: userId },
      deletedAt: null,
    });
    return { ...conversation.toObject(), unreadCount };
  }));
};

const createDirectConversation = async (organizationId, userId, otherUserId) => {
  if (!mongoose.isValidObjectId(otherUserId) || String(userId) === String(otherUserId)) {
    throw new ApiError(400, "Choose another valid organization member");
  }
  await requireOrganizationMembers(organizationId, userId, [userId, otherUserId]);
  const directKey = [String(userId), String(otherUserId)].sort().join(":");
  let conversation = await Conversation.findOne({ organizationId, type: "direct", directKey });
  if (!conversation) {
    try {
      conversation = await Conversation.create({
        organizationId, type: "direct", directKey,
        participantIds: [userId, otherUserId], createdBy: userId,
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      conversation = await Conversation.findOne({ organizationId, type: "direct", directKey });
    }
  }
  return conversation.populate("participantIds", "fname lname username image");
};

const createGroupConversation = async (organizationId, userId, name, participantIds) => {
  const cleanName = String(name || "").trim();
  if (cleanName.length < 2 || cleanName.length > 80) throw new ApiError(400, "Group name must be between 2 and 80 characters");
  if (!Array.isArray(participantIds)) throw new ApiError(400, "Participants must be an array");
  const ids = [...new Set([String(userId), ...participantIds.map(String)])];
  if (ids.length < 3 || ids.length > 25) throw new ApiError(400, "A group chat must have 3 to 25 participants including you");
  if (ids.some((id) => !mongoose.isValidObjectId(id))) throw new ApiError(400, "One or more participant IDs are invalid");
  await requireOrganizationMembers(organizationId, userId, ids);
  const conversation = await Conversation.create({
    organizationId, type: "group", name: cleanName, participantIds: ids, createdBy: userId,
  });
  return conversation.populate("participantIds", "fname lname username image");
};

const getMessages = async (conversationId, userId, query = {}) => {
  const conversation = await assertConversationAccess(conversationId, userId);
  const p = pagination(query);
  const [messages, total] = await Promise.all([
    Message.find({ conversationId: conversation._id, deletedAt: null })
      .populate("senderId", "fname lname username image")
      .populate("mentions", "fname lname username image")
      .populate({ path: "replyTo", select: "text senderId deletedAt", populate: { path: "senderId", select: "fname lname username" } })
      .sort({ createdAt: -1 }).skip(p.skip).limit(p.limit),
    Message.countDocuments({ conversationId: conversation._id, deletedAt: null }),
  ]);
  return {
    messages: messages.reverse(),
    pagination: { page: p.page, limit: p.limit, total, totalPages: Math.ceil(total / p.limit) },
  };
};

const sendMessage = async (conversationId, userId, { text = "", replyTo = null } = {}, files = []) => {
  const conversation = await assertConversationAccess(conversationId, userId);
  const cleanText = typeof text === "string" ? text.trim() : "";
  if (cleanText.length > 4000) throw new ApiError(400, "Message must be 4000 characters or less");
  if (!cleanText && !files.length) throw new ApiError(400, "Write a message or attach a file");
  if (files.length > 5) throw new ApiError(400, "You can attach up to 5 files");
  if (replyTo && !mongoose.isValidObjectId(replyTo)) throw new ApiError(400, "Invalid reply target");
  if (replyTo && !(await Message.exists({ _id: replyTo, conversationId, deletedAt: null }))) {
    throw new ApiError(404, "The message you are replying to was not found");
  }

  const uploaded = [];
  try {
    for (const file of files) uploaded.push(await uploadChatAttachment(file, conversationId));
  } catch (error) {
    await Promise.allSettled(uploaded.map((item) => cloudinary.uploader.destroy(item.publicId, { resource_type: item.resourceType })));
    throw new ApiError(502, "Could not upload chat attachments");
  }

  const mentionedUsers = await resolveMentions(cleanText, conversation.participantIds, userId);
  let message;
  try {
    message = await Message.create({
      conversationId, senderId: userId, text: cleanText,
      attachments: uploaded, mentions: mentionedUsers.map((user) => user._id),
      replyTo: replyTo || null, readBy: [userId],
    });
    await Conversation.updateOne(
      { _id: conversationId },
      { $set: {
        lastMessage: cleanText || (uploaded.length === 1 ? uploaded[0].name : `${uploaded.length} attachments`),
        lastMessageAt: new Date(), lastMessageBy: userId,
      } },
    );
  } catch (error) {
    await Promise.allSettled(uploaded.map((item) => cloudinary.uploader.destroy(item.publicId, { resource_type: item.resourceType })));
    throw error;
  }

  const populated = await populateMessage(message);
  const { getIO } = require("../config/socket");
  const io = getIO();
  if (io) {
    io.to(`conversation:${String(conversationId)}`).emit("chat:message:new", populated);
    io.to(`organization:${String(conversation.organizationId)}`).emit("chat:conversation:updated", { conversationId: String(conversationId) });
  }

  const mentionIds = new Set(mentionedUsers.map((user) => String(user._id)));
  const otherParticipants = conversation.participantIds.map(String).filter((id) => id !== String(userId));
  const ordinaryRecipients = otherParticipants.filter((id) => !mentionIds.has(id));
  const { notifyUsers } = require("./notifications");
  await Promise.allSettled([
    notifyUsers(ordinaryRecipients, {
      actorId: userId, type: "chat_message", title: "New chat message",
      message: cleanText.slice(0, 160) || "You received a file.",
      conversationId, messageId: message._id,
    }),
    notifyUsers([...mentionIds], {
      actorId: userId, type: "chat_mention", title: "You were mentioned in chat",
      message: cleanText.slice(0, 160) || "You were mentioned in a chat message.",
      conversationId, messageId: message._id,
    }),
  ]);
  return populated;
};

const editMessage = async (conversationId, messageId, userId, text) => {
  await assertConversationAccess(conversationId, userId);
  if (!mongoose.isValidObjectId(messageId)) throw new ApiError(400, "Invalid message ID");
  if (typeof text !== "string" || !text.trim() || text.trim().length > 4000) throw new ApiError(400, "Message must be between 1 and 4000 characters");
  const message = await Message.findOneAndUpdate(
    { _id: messageId, conversationId, senderId: userId, deletedAt: null },
    { $set: { text: text.trim(), editedAt: new Date() } },
    { new: true, runValidators: true },
  );
  if (!message) throw new ApiError(404, "Message not found or you cannot edit it");
  const populated = await populateMessage(message);
  const io = require("../config/socket").getIO();
  if (io) io.to(`conversation:${String(conversationId)}`).emit("chat:message:updated", populated);
  return populated;
};

const deleteMessage = async (conversationId, messageId, userId) => {
  await assertConversationAccess(conversationId, userId);
  if (!mongoose.isValidObjectId(messageId)) throw new ApiError(400, "Invalid message ID");
  const message = await Message.findOneAndUpdate(
    { _id: messageId, conversationId, senderId: userId, deletedAt: null },
    { $set: { deletedAt: new Date(), text: "This message was deleted." } },
    { new: true },
  );
  if (!message) throw new ApiError(404, "Message not found or you cannot delete it");
  const io = require("../config/socket").getIO();
  if (io) io.to(`conversation:${String(conversationId)}`).emit("chat:message:deleted", { conversationId, messageId });
  return { deleted: true };
};

const markRead = async (conversationId, userId) => {
  const conversation = await assertConversationAccess(conversationId, userId);
  const readAt = new Date();
  await Message.updateMany(
    { conversationId: conversation._id, senderId: { $ne: userId }, readBy: { $ne: userId }, deletedAt: null },
    { $addToSet: { readBy: userId } },
  );
  const io = require("../config/socket").getIO();
  if (io) io.to(`conversation:${String(conversationId)}`).emit("chat:read", { conversationId: String(conversationId), userId: String(userId), readAt });
  return { readAt };
};

const canAccessConversation = async (conversationId, userId) => {
  try { await assertConversationAccess(conversationId, userId); return true; }
  catch { return false; }
};

module.exports = {
  listPeople, listConversations, createDirectConversation, createGroupConversation,
  getMessages, sendMessage, editMessage, deleteMessage, markRead, canAccessConversation,
};
