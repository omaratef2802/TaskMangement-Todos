const mongoose = require("mongoose");
const User = require("../modules/dbUser");
const Organization = require("../modules/dbOrganization");
const Workspace = require("../modules/dbWorkspace");
const Todo = require("../modules/dbTodos");
const Activity = require("../modules/dbPlatformActivity");
const ApiError = require("../utils/ApiError");
const { disconnectUser } = require("../config/socket");

const logActivity = (actorId, action, entityType, entityId = null, organizationId = null, details = {}) =>
  Activity.create({ actorId, action, entityType, entityId, organizationId, details });

const pageOptions = (query = {}) => {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 20);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new ApiError(400, "Invalid pagination values");
  }
  return { page, limit, skip: (page - 1) * limit };
};

const getOverview = async () => {
  const [users, activeUsers, organizations, activeOrganizations, workspaces, tasks, admins] = await Promise.all([
    User.countDocuments(), User.countDocuments({ isActive: { $ne: false } }),
    Organization.countDocuments(), Organization.countDocuments({ status: { $ne: "suspended" } }),
    Workspace.countDocuments({ archivedAt: null }), Todo.countDocuments({ deletedAt: null }),
    User.countDocuments({ $or: [{ platformRole: "platformAdmin" }, { role: "Admin", platformRole: { $exists: false } }] }),
  ]);
  return { users, activeUsers, suspendedUsers: users - activeUsers, organizations, activeOrganizations, suspendedOrganizations: organizations - activeOrganizations, workspaces, tasks, platformAdmins: admins };
};

const listOrganizations = async (query = {}) => {
  const { page, limit, skip } = pageOptions(query);
  const filter = {};
  if (query.status && ["active", "suspended"].includes(query.status)) filter.status = query.status;
  if (query.search) filter.name = { $regex: String(query.search).slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  const [items, total] = await Promise.all([
    Organization.find(filter).populate("ownerId", "fname lname username mail image").populate("members.userId", "fname lname username mail image").sort({ createdAt: -1 }).skip(skip).limit(limit),
    Organization.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

const listUsers = async (query = {}) => {
  const { page, limit, skip } = pageOptions(query);
  const filter = {};
  if (query.status === "active") filter.isActive = { $ne: false };
  if (query.status === "suspended") filter.isActive = false;
  if (query.platformRole === "platformAdmin") {
    filter.$and = [{ $or: [{ platformRole: "platformAdmin" }, { role: "Admin", platformRole: { $exists: false } }] }];
  } else if (query.platformRole && ["user", "superAdmin"].includes(query.platformRole)) {
    filter.platformRole = query.platformRole;
  }
  if (query.search) {
    const search = String(query.search).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const searchFilter = { $or: ["fname", "lname", "username", "mail"].map((field) => ({ [field]: { $regex: search, $options: "i" } })) };
    filter.$and = [...(filter.$and || []), searchFilter];
  }
  const [items, total] = await Promise.all([
    User.find(filter).select("fname lname username mail image role platformRole isActive createdAt").sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

const setOrganizationStatus = async (organizationId, actorId, status) => {
  if (!mongoose.isValidObjectId(organizationId)) throw new ApiError(400, "Invalid organization ID");
  if (!["active", "suspended"].includes(status)) throw new ApiError(400, "Invalid organization status");
  const org = await Organization.findByIdAndUpdate(organizationId, { $set: { status } }, { new: true, runValidators: true }).populate("ownerId", "fname lname username mail image");
  if (!org) throw new ApiError(404, "Organization not found");
  await logActivity(actorId, status === "suspended" ? "organization_suspended" : "organization_reactivated", "organization", org._id, org._id, { name: org.name });
  return org;
};

const setUserStatus = async (userId, actorId, active) => {
  if (!mongoose.isValidObjectId(userId)) throw new ApiError(400, "Invalid user ID");
  if (typeof active !== "boolean") throw new ApiError(400, "isActive must be a boolean");
  if (String(userId) === String(actorId)) throw new ApiError(400, "You cannot suspend your own account");
  const target = await User.findById(userId).select("platformRole role fname lname mail");
  if (!target) throw new ApiError(404, "User not found");
  if (target.platformRole === "superAdmin") throw new ApiError(403, "A Platform Super Admin cannot be suspended from this screen");
  const user = await User.findByIdAndUpdate(userId, { $set: { isActive: Boolean(active) } }, { new: true }).select("fname lname username mail image role platformRole isActive createdAt");
  await logActivity(actorId, active ? "user_reactivated" : "user_suspended", "user", user._id, null, { email: user.mail });
  if (!active) disconnectUser(user._id);
  return user;
};

const createPlatformAdmin = async (data, actorId) => {
  const { fname, lname, username, mail, password } = data;
  const email = String(mail || "").trim().toLowerCase();
  const cleanUsername = String(username || "").trim();
  const existing = await User.findOne({ $or: [{ mail: email }, { username: cleanUsername }] });
  if (existing) throw new ApiError(409, "Email or username already exists");
  const user = await User.create({
    fname: String(fname).trim(), lname: String(lname).trim(), username: cleanUsername,
    mail: email, password, role: "Admin", platformRole: "platformAdmin", isActive: true,
  });
  await logActivity(actorId, "platform_admin_created", "user", user._id, null, { email });
  return user;
};

const listActivity = async (query = {}) => {
  const { page, limit, skip } = pageOptions(query);
  const [items, total] = await Promise.all([
    Activity.find().populate("actorId", "fname lname username mail image").populate("organizationId", "name").sort({ createdAt: -1 }).skip(skip).limit(limit),
    Activity.countDocuments(),
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

module.exports = { getOverview, listOrganizations, listUsers, setOrganizationStatus, setUserStatus, createPlatformAdmin, listActivity, logActivity };
