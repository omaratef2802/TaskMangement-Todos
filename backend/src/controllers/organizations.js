const service = require("../services/organizations");

const wrap =
  (handler, status = 200) =>
  async (req, res, next) => {
    try {
      const data = await handler(req);
      res.status(status).json({ message: "success", data });
    } catch (error) {
      next(error);
    }
  };

module.exports = {
  listOrganizations: wrap((req) => service.listOrganizations(req.id)),
  createOrganization: wrap(
    (req) => service.createOrganization(req.body, req.id),
    201,
  ),
  getOrganization: wrap((req) =>
    service.getOrganization(req.params.organizationId, req.id),
  ),
  updateOrganization: wrap((req) =>
    service.updateOrganization(req.params.organizationId, req.id, req.body),
  ),
  addOrganizationMember: wrap((req) =>
    service.addOrganizationMember(req.params.organizationId, req.id, req.body.email, req.body.role),
  ),
  listMyOrganizationInvitations: wrap((req) => service.listMyOrganizationInvitations(req.id)),
  listOrganizationInvitations: wrap((req) => service.listOrganizationInvitations(req.params.organizationId, req.id)),
  acceptOrganizationInvitation: wrap((req) => service.acceptOrganizationInvitation(req.params.invitationId, req.id)),
  declineOrganizationInvitation: wrap((req) => service.declineOrganizationInvitation(req.params.invitationId, req.id)),
  cancelOrganizationInvitation: wrap((req) => service.cancelOrganizationInvitation(req.params.organizationId, req.params.invitationId, req.id)),
  changeOrganizationMemberRole: wrap((req) =>
    service.changeOrganizationMemberRole(req.params.organizationId, req.id, req.params.userId, req.body.role),
  ),
  transferOrganizationOwnership: wrap((req) =>
    service.transferOrganizationOwnership(req.params.organizationId, req.id, req.body.newOwnerId),
  ),
  removeOrganizationMember: wrap((req) =>
    service.removeOrganizationMember(req.params.organizationId, req.id, req.params.userId),
  ),
  addWorkspaceMember: wrap((req) =>
    service.addWorkspaceMember(req.params.workspaceId, req.id, req.body.userId, req.body.role),
  ),
  removeWorkspaceMember: wrap((req) =>
    service.removeWorkspaceMember(req.params.workspaceId, req.id, req.params.userId),
  ),
  changeWorkspaceMemberRole: wrap((req) =>
    service.changeWorkspaceMemberRole(req.params.workspaceId, req.id, req.params.userId, req.body.role),
  ),
  listWorkspaces: wrap((req) =>
    service.listWorkspaces(req.params.organizationId, req.id),
  ),
  getWorkspaceWorkload: wrap((req) =>
    service.getWorkspaceWorkload(req.params.workspaceId, req.id),
  ),
  getOrganizationPresence: wrap((req) =>
    service.getOrganizationPresence(req.params.organizationId, req.id),
  ),
  createWorkspace: wrap(
    (req) =>
      service.createWorkspace(req.params.organizationId, req.id, req.body),
    201,
  ),
  updateWorkspace: wrap((req) =>
    service.updateWorkspace(req.params.workspaceId, req.id, req.body),
  ),
  archiveWorkspace: wrap((req) =>
    service.archiveWorkspace(req.params.workspaceId, req.id),
  ),
  listProjects: wrap((req) =>
    service.listProjects(req.params.workspaceId, req.id),
  ),
  createProject: wrap(
    (req) => service.createProject(req.params.workspaceId, req.id, req.body),
    201,
  ),
  updateProject: wrap((req) =>
    service.updateProject(req.params.projectId, req.id, req.body),
  ),
  deleteProject: wrap((req) =>
    service.deleteProject(req.params.projectId, req.id),
  ),
};
