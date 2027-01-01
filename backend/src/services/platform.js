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
  const [users, activeUsers, organizations, activeOrganizations, workspaces, tasks, superAdmins] = await Promise.all([
    User.countDocuments(), User.countDocuments({ isActive: { $ne: false } }),
    Organization.countDocuments(), Organization.countDocuments({ status: { $ne: "suspended" } }),
    Workspace.countDocuments({ archivedAt: null }), Todo.countDocuments({ deletedAt: null }),
    User.countDocuments({ platformRole: "superAdmin" }),
  ]);
  return { users, activeUsers, suspendedUsers: users - activeUsers, organizations, activeOrganizations, suspendedOrganizations: organizations - activeOrganizations, workspaces, tasks, superAdmins };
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

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("fname lname username mail image role platformRole isActive authProvider googleId password createdAt lastLoginAt lastLoginMethod lastActivityAt lastActivityAction")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  const items = users.map((user) => ({
    _id: String(user._id),
    fname: user.fname,
    lname: user.lname,
    username: user.username,
    mail: user.mail,
    image: user.image || "",
    role: user.role || "user",
    platformRole: user.role === "Admin" && user.platformRole === "user" ? "platformAdmin" : (user.platformRole || "user"),
    isActive: user.isActive !== false,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt || null,
    lastLoginMethod: user.lastLoginMethod || null,
    lastActivityAt: user.lastActivityAt || null,
    lastActivityAction: user.lastActivityAction || "",
    authMethods: {
      local: Boolean(user.password),
      google: Boolean(user.googleId) || user.authProvider === "google",
    },
  }));

  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

const getUserDetails = async (userId) => {
  if (!mongoose.isValidObjectId(userId)) throw new ApiError(400, "Invalid user ID");

  const user = await User.findById(userId)
    .select("fname lname username mail image role platformRole isActive authProvider googleId password createdAt updatedAt lastLoginAt lastLoginMethod lastActivityAt lastActivityAction");
  if (!user) throw new ApiError(404, "User not found");

  const id = String(user._id);
  const [createdTasks, assignedTasks, completedTasks, organizations, workspaces, recentTasks, platformHistory] = await Promise.all([
    Todo.countDocuments({ userId: user._id }),
    Todo.countDocuments({ assignedTo: user._id }),
    Todo.countDocuments({ userId: user._id, status: "done" }),
    Organization.find({ $or: [{ ownerId: user._id }, { "members.userId": user._id }] })
      .select("name slug description ownerId members status createdAt")
      .sort({ createdAt: -1 }),
    Workspace.find({ $or: [{ createdBy: user._id }, { "members.userId": user._id }] })
      .populate("organizationId", "name slug")
      .select("name key description organizationId createdBy members visibility archivedAt createdAt")
      .sort({ createdAt: -1 }),
    Todo.find({ $or: [{ userId: user._id }, { assignedTo: user._id }] })
      .select("title status priority deadline updatedAt userId assignedTo")
      .sort({ updatedAt: -1 })
      .limit(8)
      .lean(),
    Activity.find({ entityType: "user", entityId: user._id })
      .populate("actorId", "fname lname username")
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
  ]);

  const safeUser = {
    _id: id,
    fname: user.fname,
    lname: user.lname,
    username: user.username,
    mail: user.mail,
    image: user.image || "",
    role: user.role || "user",
    platformRole: user.role === "Admin" && user.platformRole === "user" ? "platformAdmin" : (user.platformRole || "user"),
    isActive: user.isActive !== false,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lastLoginAt: user.lastLoginAt || null,
    lastLoginMethod: user.lastLoginMethod || null,
    lastActivityAt: user.lastActivityAt || null,
    lastActivityAction: user.lastActivityAction || "",
  };

  const authMethods = {
    local: Boolean(user.password),
    google: Boolean(user.googleId) || user.authProvider === "google",
  };

  return {
    user: safeUser,
    authMethods,
    statistics: {
      createdTasks,
      assignedTasks,
      completedTasks,
      organizations: organizations.length,
      workspaces: workspaces.length,
    },
    organizations: organizations.map((organization) => {
      const membership = organization.members.find((member) => String(member.userId) === id);
      return {
        _id: String(organization._id),
        name: organization.name,
        slug: organization.slug,
        description: organization.description,
        status: organization.status,
        role: String(organization.ownerId) === id ? "Owner" : (membership?.role || "Member"),
        membersCount: organization.members.length,
        createdAt: organization.createdAt,
      };
    }),
    workspaces: workspaces.map((workspace) => {
      const membership = workspace.members.find((member) => String(member.userId) === id);
      const organization = workspace.organizationId && typeof workspace.organizationId === "object"
        ? workspace.organizationId
        : null;
      return {
        _id: String(workspace._id),
        name: workspace.name,
        key: workspace.key,
        description: workspace.description,
        organizationName: organization?.name || "Organization",
        role: String(workspace.createdBy) === id ? "Creator" : (membership?.role || "Member"),
        visibility: workspace.visibility,
        archived: Boolean(workspace.archivedAt),
        createdAt: workspace.createdAt,
      };
    }),
    recentTasks: recentTasks.map((task) => {
      const createdByUser = String(task.userId) === id;
      const assignedToUser = (task.assignedTo || []).some((assignedId) => String(assignedId) === id);
      return {
        _id: String(task._id),
        title: task.title,
        status: task.status,
        priority: task.priority,
        deadline: task.deadline || null,
        updatedAt: task.updatedAt,
        relation: createdByUser && assignedToUser ? "created-and-assigned" : (createdByUser ? "created" : "assigned"),
      };
    }),
    platformHistory: platformHistory.map((item) => ({
      _id: String(item._id),
      action: item.action,
      createdAt: item.createdAt,
      actor: item.actorId ? [item.actorId.fname, item.actorId.lname].filter(Boolean).join(" ") : "System",
      details: item.details || {},
    })),
  };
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

const listActivity = async (query = {}) => {
  const { page, limit, skip } = pageOptions(query);
  const [items, total] = await Promise.all([
    Activity.find().populate("actorId", "fname lname username mail image").populate("organizationId", "name").sort({ createdAt: -1 }).skip(skip).limit(limit),
    Activity.countDocuments(),
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

module.exports = { getOverview, listOrganizations, listUsers, getUserDetails, setOrganizationStatus, setUserStatus, listActivity, logActivity };
