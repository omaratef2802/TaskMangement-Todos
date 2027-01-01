const mongoose = require("mongoose");
const Organization = require("../modules/dbOrganization");
const OrganizationInvitation = require("../modules/dbOrganizationInvitation");
const Workspace = require("../modules/dbWorkspace");
const Project = require("../modules/dbProject");
const User = require("../modules/dbUser");
const Todo = require("../modules/dbTodos");
const Presence = require("../modules/dbOrganizationPresence");
const ApiError = require("../utils/ApiError");
const { logActivity } = require("./platform");
const { notifyUsers } = require("./notifications");

const validId = (id, label = "ID") => {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, `Invalid ${label}`);
};
const slugify = (value) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const membership = (org, userId) => org.members.find((item) => String(item.userId?._id || item.userId) === String(userId));
const isSuperAdmin = async (userId) => {
  const user = await User.findById(userId).select("platformRole role");
  return user?.platformRole === "superAdmin";
};

const requireOrg = async (organizationId, userId, adminOnly = false) => {
  validId(organizationId, "organization ID");
  const org = await Organization.findById(organizationId);
  if (!org) throw new ApiError(404, "Organization not found");
  const superAdmin = await isSuperAdmin(userId);
  if (org.status === "suspended" && !superAdmin) throw new ApiError(403, "This organization is suspended");
  const member = membership(org, userId);
  if (!member && !superAdmin) throw new ApiError(403, "You are not a member of this organization");
  if (adminOnly && !superAdmin && !["owner", "admin"].includes(member?.role)) {
    throw new ApiError(403, "Organization admin permission required");
  }
  return { org, member, superAdmin };
};

const requireWorkspace = async (workspaceId, userId, adminOnly = false) => {
  validId(workspaceId, "workspace ID");
  const workspace = await Workspace.findOne({ _id: workspaceId, archivedAt: null });
  if (!workspace) throw new ApiError(404, "Workspace not found");
  const access = await requireOrg(workspace.organizationId, userId, false);
  const workspaceMember = (workspace.members || []).find((item) => String(item.userId) === String(userId));
  if (workspace.visibility === "restricted" && !access.superAdmin && !["owner", "admin"].includes(access.member?.role) && !workspaceMember) {
    throw new ApiError(403, "You do not have access to this restricted workspace");
  }
  if (adminOnly && !access.superAdmin && !["owner", "admin"].includes(access.member?.role) && workspaceMember?.role !== "manager") {
    throw new ApiError(403, "Workspace manager permission required");
  }
  return { workspace, workspaceMember, ...access };
};

const assertWorkspaceAccess = async (workspaceId, userId) => requireWorkspace(workspaceId, userId);
const assertProjectAccess = async (projectId, userId) => {
  validId(projectId, "project ID");
  const project = await Project.findById(projectId);
  if (!project) throw new ApiError(404, "Project not found");
  const access = await requireWorkspace(project.workspaceId, userId);
  return { project, ...access };
};

const listOrganizations = async (userId) => {
  const filter = await isSuperAdmin(userId) ? {} : { "members.userId": userId };
  return Organization.find(filter)
    .populate("ownerId", "fname lname username image mail")
    .populate("members.userId", "fname lname username mail image")
    .sort({ createdAt: -1 });
};

const createOrganization = async (payload, userId) => {
  const name = String(payload.name || "").trim();
  if (name.length < 2 || name.length > 80) throw new ApiError(400, "Organization name must be between 2 and 80 characters");
  const slug = `${slugify(name) || "organization"}-${new mongoose.Types.ObjectId().toString().slice(-6)}`;
  const org = await Organization.create({
    name, slug, description: String(payload.description || "").trim(),
    ownerId: userId, members: [{ userId, role: "owner" }],
  });
  await logActivity(userId, "organization_created", "organization", org._id, org._id, { name });
  return org;
};

const getOrganization = async (id, userId) => {
  const { org } = await requireOrg(id, userId);
  return Organization.populate(org, { path: "members.userId ownerId", select: "fname lname username mail image" });
};

const updateOrganization = async (id, userId, payload) => {
  const { org } = await requireOrg(id, userId, true);
  const update = {};
  if (payload.name !== undefined) update.name = String(payload.name).trim();
  if (payload.description !== undefined) update.description = String(payload.description).trim();
  if (Object.keys(update).length === 0) throw new ApiError(400, "No organization fields provided");
  const updated = await Organization.findByIdAndUpdate(org._id, { $set: update }, { new: true, runValidators: true });
  await logActivity(userId, "organization_updated", "organization", org._id, org._id, { fields: Object.keys(update) });
  return updated.populate("members.userId ownerId", "fname lname username mail image");
};

const addOrganizationMember = async (id, userId, email, role = "member") => {
  const { org, member, superAdmin } = await requireOrg(id, userId, true);
  if (!["admin", "member"].includes(role)) throw new ApiError(400, "Invalid organization role");
  if (role === "admin" && !superAdmin && member?.role !== "owner") {
    throw new ApiError(403, "Only the organization owner can invite an organization admin");
  }

  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!normalizedEmail) throw new ApiError(400, "Enter the email address of the person you want to invite");

  const target = await User.findOne({ mail: normalizedEmail, isActive: { $ne: false } })
    .select("_id fname lname mail username image");
  if (!target) throw new ApiError(404, "No active registered user found with this email");
  if (String(target._id) === String(userId)) throw new ApiError(400, "You cannot invite yourself");
  if (membership(org, target._id)) throw new ApiError(409, "This person is already an organization member");

  const existing = await OrganizationInvitation.findOne({
    organizationId: org._id, inviteeId: target._id, status: "pending",
  });
  if (existing) throw new ApiError(409, "An invitation is already waiting for this person");

  const invitation = await OrganizationInvitation.create({
    organizationId: org._id, inviteeId: target._id, invitedBy: userId, role,
  });
  const inviter = await User.findById(userId).select("fname lname username");
  const inviterName = inviter ? `${inviter.fname} ${inviter.lname}`.trim() : "A teammate";

  await logActivity(userId, "organization_invitation_sent", "membership", target._id, org._id, {
    role, invitationId: String(invitation._id),
  });
  await notifyUsers([target._id], {
    actorId: userId,
    type: "organization_invitation",
    title: "Organization invitation",
    message: `${inviterName} invited you to join "${org.name}" as ${role}.`,
    organizationId: org._id,
    organizationInvitationId: invitation._id,
  });

  return invitation.populate([
    { path: "organizationId", select: "name slug" },
    { path: "inviteeId", select: "fname lname username mail image" },
    { path: "invitedBy", select: "fname lname username image" },
  ]);
};

const listMyOrganizationInvitations = async (userId) => {
  return OrganizationInvitation.find({ inviteeId: userId, status: "pending" })
    .populate("organizationId", "name slug description")
    .populate("invitedBy", "fname lname username image")
    .sort({ createdAt: -1 });
};

const listOrganizationInvitations = async (organizationId, actorId) => {
  await requireOrg(organizationId, actorId, true);
  return OrganizationInvitation.find({ organizationId, status: "pending" })
    .populate("inviteeId", "fname lname username mail image")
    .populate("invitedBy", "fname lname username image")
    .sort({ createdAt: -1 });
};

const acceptOrganizationInvitation = async (invitationId, userId) => {
  validId(invitationId, "invitation ID");
  const invitation = await OrganizationInvitation.findOneAndUpdate(
    { _id: invitationId, inviteeId: userId, status: "pending" },
    { $set: { status: "accepted", respondedAt: new Date() } },
    { new: true },
  );
  if (!invitation) {
    const existing = await OrganizationInvitation.findOne({ _id: invitationId, inviteeId: userId });
    if (!existing) throw new ApiError(404, "Invitation not found");
    throw new ApiError(409, "This invitation is no longer pending");
  }

  try {
    const org = await Organization.findById(invitation.organizationId);
    if (!org || org.status === "suspended") throw new ApiError(404, "This organization is no longer available");

    if (!membership(org, userId)) {
      await Organization.updateOne(
        { _id: org._id, "members.userId": { $ne: userId } },
        { $push: { members: { userId, role: invitation.role, joinedAt: new Date() } } },
      );
    }

    const updatedOrg = await Organization.findById(org._id)
      .populate("members.userId ownerId", "fname lname username mail image");
    await logActivity(userId, "organization_invitation_accepted", "membership", userId, org._id, {
      role: invitation.role, invitationId: String(invitation._id),
    });
    await notifyUsers([invitation.invitedBy], {
      actorId: userId,
      type: "organization_invitation_accepted",
      title: "Organization invitation accepted",
      message: `Your invitation to join "${org.name}" was accepted.`,
      organizationId: org._id,
    });
    return updatedOrg;
  } catch (error) {
    await OrganizationInvitation.updateOne(
      { _id: invitation._id, status: "accepted" },
      { $set: { status: "pending", respondedAt: null } },
    );
    throw error;
  }
};

const declineOrganizationInvitation = async (invitationId, userId) => {
  validId(invitationId, "invitation ID");
  const invitation = await OrganizationInvitation.findOneAndUpdate(
    { _id: invitationId, inviteeId: userId, status: "pending" },
    { $set: { status: "declined", respondedAt: new Date() } },
    { new: true },
  ).populate("organizationId", "name");
  if (!invitation) throw new ApiError(404, "Pending invitation not found");

  await logActivity(userId, "organization_invitation_declined", "membership", userId, invitation.organizationId._id, {
    invitationId: String(invitation._id),
  });
  await notifyUsers([invitation.invitedBy], {
    actorId: userId,
    type: "organization_invitation_declined",
    title: "Organization invitation declined",
    message: `Your invitation to join "${invitation.organizationId.name}" was declined.`,
    organizationId: invitation.organizationId._id,
  });
  return { declined: true };
};

const cancelOrganizationInvitation = async (organizationId, invitationId, actorId) => {
  await requireOrg(organizationId, actorId, true);
  validId(invitationId, "invitation ID");
  const invitation = await OrganizationInvitation.findOneAndUpdate(
    { _id: invitationId, organizationId, status: "pending" },
    { $set: { status: "cancelled", respondedAt: new Date() } },
    { new: true },
  );
  if (!invitation) throw new ApiError(404, "Pending invitation not found");
  return { cancelled: true };
};

const changeOrganizationMemberRole = async (id, actorId, memberId, role) => {
  const { org, superAdmin } = await requireOrg(id, actorId, true);
  if (!superAdmin && String(org.ownerId) !== String(actorId)) throw new ApiError(403, "Only the organization owner can change administrator roles");
  validId(memberId, "member ID");
  if (!["admin", "member"].includes(role)) throw new ApiError(400, "Role must be admin or member");
  if (String(org.ownerId) === String(memberId)) throw new ApiError(400, "Transfer ownership to change the owner's role");
  const target = membership(org, memberId);
  if (!target) throw new ApiError(404, "Organization member not found");
  const previousRole = target.role;
  target.role = role;
  await org.save();
  await logActivity(actorId, "organization_member_role_changed", "membership", memberId, org._id, { from: previousRole, to: role });
  return Organization.populate(org, { path: "members.userId ownerId", select: "fname lname username mail image" });
};

const transferOrganizationOwnership = async (id, actorId, newOwnerId) => {
  const { org, superAdmin } = await requireOrg(id, actorId, true);
  if (!superAdmin && String(org.ownerId) !== String(actorId)) throw new ApiError(403, "Only the current owner can transfer ownership");
  validId(newOwnerId, "new owner ID");
  if (String(org.ownerId) === String(newOwnerId)) throw new ApiError(400, "This user is already the owner");
  const nextOwner = membership(org, newOwnerId);
  if (!nextOwner) throw new ApiError(400, "The new owner must already be an organization member");
  const previousOwnerId = org.ownerId;
  org.members.forEach((item) => {
    if (String(item.userId) === String(previousOwnerId)) item.role = "admin";
    if (String(item.userId) === String(newOwnerId)) item.role = "owner";
  });
  org.ownerId = newOwnerId;
  await org.save();
  await logActivity(actorId, "organization_ownership_transferred", "organization", org._id, org._id, { previousOwnerId: String(previousOwnerId), newOwnerId: String(newOwnerId) });
  await notifyUsers([newOwnerId], {
    actorId,
    type: "organization_ownership_transferred",
    title: "You are now the organization owner",
    message: `Ownership of "${org.name}" was transferred to you.`,
  });
  return Organization.populate(org, { path: "members.userId ownerId", select: "fname lname username mail image" });
};

const removeOrganizationMember = async (id, userId, memberId) => {
  const { org, member, superAdmin } = await requireOrg(id, userId, true);
  validId(memberId, "member ID");
  if (String(org.ownerId) === String(memberId)) throw new ApiError(400, "Transfer ownership before removing the organization owner");
  const target = membership(org, memberId);
  if (!target) throw new ApiError(404, "Organization member not found");
  if (target.role === "admin" && !superAdmin && member?.role !== "owner") {
    throw new ApiError(403, "Only the organization owner can remove another administrator");
  }
  org.members = org.members.filter((item) => String(item.userId) !== String(memberId));
  await org.save();
  await Workspace.updateMany({ organizationId: org._id }, { $pull: { members: { userId: memberId } } });
  await Todo.updateMany(
    { organizationId: org._id, assignedTo: memberId },
    { $pull: { assignedTo: memberId, assignedStatuses: { userId: memberId } } },
  );
  await require("../config/socket").removeUserFromOrganization(org._id, memberId);
  await logActivity(userId, "organization_member_removed", "membership", memberId, org._id, { role: target.role });
  return org.populate("members.userId ownerId", "fname lname username mail image");
};

const listWorkspaces = async (organizationId, userId) => {
  const { org, member, superAdmin } = await requireOrg(organizationId, userId);
  const filter = { organizationId, archivedAt: null };
  if (!superAdmin && !["owner", "admin"].includes(member?.role)) {
    filter.$or = [{ visibility: { $ne: "restricted" } }, { "members.userId": userId }];
  }
  return Workspace.find(filter).populate("members.userId", "fname lname username mail image").sort({ createdAt: -1 });
};

const createWorkspace = async (organizationId, userId, payload) => {
  const { org } = await requireOrg(organizationId, userId, true);
  const name = String(payload.name || "").trim();
  const key = String(payload.key || name.replace(/[^a-z0-9]/gi, "").slice(0, 5)).toUpperCase();
  const visibility = payload.visibility || "organization";
  if (name.length < 2 || name.length > 80) throw new ApiError(400, "Workspace name must be between 2 and 80 characters");
  if (!/^[A-Z0-9]{2,8}$/.test(key)) throw new ApiError(400, "Workspace key must be 2–8 letters or numbers");
  if (!["organization", "restricted"].includes(visibility)) throw new ApiError(400, "Invalid workspace visibility");
  const workspace = await Workspace.create({
    organizationId: org._id, name, key, visibility,
    description: String(payload.description || "").trim(), createdBy: userId,
  });
  await logActivity(userId, "workspace_created", "workspace", workspace._id, org._id, { name, visibility });
  return workspace;
};

const updateWorkspace = async (id, userId, payload) => {
  const { workspace, org } = await requireWorkspace(id, userId, true);
  const update = {};
  if (payload.name !== undefined) update.name = String(payload.name).trim();
  if (payload.description !== undefined) update.description = String(payload.description).trim();
  if (payload.key !== undefined) update.key = String(payload.key).trim().toUpperCase();
  if (payload.visibility !== undefined) {
    if (!["organization", "restricted"].includes(payload.visibility)) throw new ApiError(400, "Invalid workspace visibility");
    update.visibility = payload.visibility;
  }
  if (!Object.keys(update).length) throw new ApiError(400, "No workspace fields provided");
  const result = await Workspace.findByIdAndUpdate(workspace._id, { $set: update }, { new: true, runValidators: true });
  await logActivity(userId, "workspace_updated", "workspace", workspace._id, org._id, { fields: Object.keys(update) });
  return result;
};

const addWorkspaceMember = async (workspaceId, actorId, memberId, role = "member") => {
  const { workspace, org } = await requireWorkspace(workspaceId, actorId, true);
  validId(memberId, "member ID");
  if (!["member", "manager"].includes(role)) throw new ApiError(400, "Invalid workspace role");
  if (!membership(org, memberId)) throw new ApiError(400, "Workspace members must belong to the organization");
  if (workspace.members.some((item) => String(item.userId) === String(memberId))) throw new ApiError(409, "User is already a workspace member");
  workspace.members.push({ userId: memberId, role });
  if (workspace.visibility !== "restricted") workspace.visibility = "restricted";
  await workspace.save();
  await logActivity(actorId, "workspace_member_added", "workspace", workspace._id, org._id, { memberId: String(memberId), role });
  await notifyUsers([memberId], {
    actorId,
    type: "workspace_member_added",
    title: "You were added to a workspace",
    message: `You now have access to "${workspace.name}".`,
  });
  return workspace.populate("members.userId", "fname lname username mail image");
};

const removeWorkspaceMember = async (workspaceId, actorId, memberId) => {
  const { workspace, org } = await requireWorkspace(workspaceId, actorId, true);
  validId(memberId, "member ID");
  const exists = workspace.members.some((item) => String(item.userId) === String(memberId));
  if (!exists) throw new ApiError(404, "Workspace member not found");
  workspace.members = workspace.members.filter((item) => String(item.userId) !== String(memberId));
  await workspace.save();
  await logActivity(actorId, "workspace_member_removed", "workspace", workspace._id, org._id, { memberId: String(memberId) });
  return workspace.populate("members.userId", "fname lname username mail image");
};

const changeWorkspaceMemberRole = async (workspaceId, actorId, memberId, role) => {
  const { workspace, org } = await requireWorkspace(workspaceId, actorId, true);
  validId(memberId, "member ID");
  if (!["member", "manager"].includes(role)) throw new ApiError(400, "Invalid workspace role");
  const target = workspace.members.find((item) => String(item.userId) === String(memberId));
  if (!target) throw new ApiError(404, "Workspace member not found");
  const previousRole = target.role;
  target.role = role;
  await workspace.save();
  await logActivity(actorId, "workspace_member_role_changed", "workspace", workspace._id, org._id, { memberId: String(memberId), from: previousRole, to: role });
  return workspace.populate("members.userId", "fname lname username mail image");
};

const archiveWorkspace = async (id, userId) => {
  const { workspace, org } = await requireWorkspace(id, userId, true);
  await Workspace.updateOne({ _id: workspace._id }, { $set: { archivedAt: new Date() } });
  await logActivity(userId, "workspace_archived", "workspace", workspace._id, org._id);
  return { archived: true };
};

const listProjects = async (workspaceId, userId) => {
  await requireWorkspace(workspaceId, userId);
  return Project.find({ workspaceId }).sort({ createdAt: -1 });
};

const createProject = async (workspaceId, userId, payload) => {
  const { workspace } = await requireWorkspace(workspaceId, userId);
  const name = String(payload.name || "").trim();
  if (name.length < 2 || name.length > 100) throw new ApiError(400, "Project name must be between 2 and 100 characters");
  const data = {
    organizationId: workspace.organizationId, workspaceId: workspace._id, name,
    description: String(payload.description || "").trim(), createdBy: userId,
  };
  if (payload.dueDate) {
    if (Number.isNaN(new Date(payload.dueDate).getTime())) throw new ApiError(400, "Invalid project due date");
    data.dueDate = new Date(payload.dueDate);
  }
  const project = await Project.create(data);
  await logActivity(userId, "project_created", "workspace", workspace._id, workspace.organizationId, { projectId: String(project._id), name });
  return project;
};

const updateProject = async (id, userId, payload) => {
  const { project, org, member, superAdmin, workspaceMember } = await assertProjectAccess(id, userId);
  if (!superAdmin && !["owner", "admin"].includes(member?.role) && workspaceMember?.role !== "manager" && String(project.createdBy) !== String(userId)) {
    throw new ApiError(403, "Only the project creator, workspace manager or organization admin can update this project");
  }
  const update = {};
  for (const field of ["name", "description", "status"]) if (payload[field] !== undefined) update[field] = payload[field];
  if (payload.dueDate !== undefined) {
    if (payload.dueDate && Number.isNaN(new Date(payload.dueDate).getTime())) throw new ApiError(400, "Invalid project due date");
    update.dueDate = payload.dueDate ? new Date(payload.dueDate) : null;
  }
  const result = await Project.findByIdAndUpdate(project._id, { $set: update }, { new: true, runValidators: true });
  await logActivity(userId, "project_updated", "workspace", project.workspaceId, org._id, { projectId: String(project._id), fields: Object.keys(update) });
  return result;
};

const deleteProject = async (id, userId) => {
  const { project, org, member, superAdmin, workspaceMember } = await assertProjectAccess(id, userId);
  if (!superAdmin && !["owner", "admin"].includes(member?.role) && workspaceMember?.role !== "manager" && String(project.createdBy) !== String(userId)) {
    throw new ApiError(403, "Only the project creator, workspace manager or organization admin can archive this project");
  }
  const result = await Project.findByIdAndUpdate(project._id, { $set: { status: "archived" } }, { new: true });
  await logActivity(userId, "project_archived", "workspace", project.workspaceId, org._id, { projectId: String(project._id) });
  return result;
};

const buildMemberWorkload = (user, todos, now = new Date()) => {
  const userId = String(user._id || user.id);
  const assigned = todos.filter((todo) =>
    (todo.assignedTo || []).some((assignee) => String(assignee?._id || assignee) === userId),
  );
  const counts = { notStarted: 0, inProgress: 0, completed: 0, overdue: 0, highPriority: 0 };
  for (const todo of assigned) {
    const assignment = (todo.assignedStatuses || []).find(
      (item) => String(item.userId?._id || item.userId) === userId,
    );
    const status = assignment?.status || ((todo.assignedTo || []).length === 1 ? todo.status : "not-started");
    if (status === "done") counts.completed += 1;
    else if (status === "in-progress") counts.inProgress += 1;
    else counts.notStarted += 1;
    if (todo.priority === "high") counts.highPriority += 1;
    if (status !== "done" && todo.deadline && new Date(todo.deadline).getTime() < now.getTime()) counts.overdue += 1;
  }
  const assignedCount = assigned.length;
  return {
    user: { _id: userId, fname: user.fname || "", lname: user.lname || "", username: user.username || "", image: user.image || "" },
    assignedCount, ...counts, activeCount: assignedCount - counts.completed,
    completionRate: assignedCount ? Math.round((counts.completed / assignedCount) * 100) : 0,
  };
};

const getWorkspaceWorkload = async (workspaceId, userId) => {
  const { workspace, org, member, superAdmin } = await requireWorkspace(workspaceId, userId);
  const memberIds = new Set();
  const canSeeOrganizationRoster = superAdmin || ["owner", "admin"].includes(member?.role);
  if (workspace.visibility === "restricted" && !canSeeOrganizationRoster) {
    (org.members || []).filter((item) => ["owner", "admin"].includes(item.role))
      .forEach((item) => memberIds.add(String(item.userId?._id || item.userId)));
    (workspace.members || []).forEach((item) => memberIds.add(String(item.userId?._id || item.userId)));
  } else {
    (org.members || []).forEach((item) => memberIds.add(String(item.userId?._id || item.userId)));
  }
  const [users, todos] = await Promise.all([
    User.find({ _id: { $in: [...memberIds] }, isActive: { $ne: false } })
      .select("_id fname lname username image").sort({ fname: 1, lname: 1 }).lean(),
    Todo.find({ workspaceId: workspace._id, deletedAt: null })
      .select("status priority deadline assignedTo assignedStatuses").lean(),
  ]);
  const members = users.map((user) => buildMemberWorkload(user, todos));
  return {
    workspace: { _id: String(workspace._id), name: workspace.name, key: workspace.key },
    totals: {
      tasks: todos.length,
      assignments: members.reduce((sum, item) => sum + item.assignedCount, 0),
      activeAssignments: members.reduce((sum, item) => sum + item.activeCount, 0),
      completedAssignments: members.reduce((sum, item) => sum + item.completed, 0),
      overdueAssignments: members.reduce((sum, item) => sum + item.overdue, 0),
    },
    members,
  };
};

const assertOrganizationAccess = async (organizationId, userId) => requireOrg(organizationId, userId);
const getOrganizationPresence = async (organizationId, userId) => {
  const { org } = await requireOrg(organizationId, userId);
  const presence = await Presence.find({
    organizationId: org._id,
    expiresAt: { $gt: new Date() },
  }).select("userId").lean();
  return { organizationId: String(org._id), onlineUserIds: presence.map((item) => String(item.userId)) };
};
module.exports = {
  listOrganizations, createOrganization, getOrganization, updateOrganization,
  addOrganizationMember, listMyOrganizationInvitations, listOrganizationInvitations,
  acceptOrganizationInvitation, declineOrganizationInvitation, cancelOrganizationInvitation,
  changeOrganizationMemberRole, transferOrganizationOwnership,
  removeOrganizationMember, listWorkspaces, createWorkspace, updateWorkspace,
  addWorkspaceMember, removeWorkspaceMember, changeWorkspaceMemberRole, archiveWorkspace, listProjects,
  createProject, updateProject, deleteProject, assertProjectAccess, assertWorkspaceAccess,
  assertOrganizationAccess, getWorkspaceWorkload, buildMemberWorkload, getOrganizationPresence,
};
