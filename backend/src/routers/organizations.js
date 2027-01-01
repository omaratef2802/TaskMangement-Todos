const express = require("express");
const router = express.Router();
const { auth } = require("../middlewares/auth");
const controller = require("../controllers/organizations");

router.use(auth);
router.get("/invitations", controller.listMyOrganizationInvitations);
router.post("/invitations/:invitationId/accept", controller.acceptOrganizationInvitation);
router.post("/invitations/:invitationId/decline", controller.declineOrganizationInvitation);
router.get("/", controller.listOrganizations);
router.post("/", controller.createOrganization);
router.get("/:organizationId", controller.getOrganization);
router.get("/:organizationId/presence", controller.getOrganizationPresence);
router.patch("/:organizationId", controller.updateOrganization);
router.get("/:organizationId/invitations", controller.listOrganizationInvitations);
router.delete("/:organizationId/invitations/:invitationId", controller.cancelOrganizationInvitation);
router.post("/:organizationId/members", controller.addOrganizationMember);
router.patch("/:organizationId/members/:userId/role", controller.changeOrganizationMemberRole);
router.post("/:organizationId/transfer-ownership", controller.transferOrganizationOwnership);
router.delete(
  "/:organizationId/members/:userId",
  controller.removeOrganizationMember,
);
router.get("/:organizationId/workspaces", controller.listWorkspaces);
router.post("/:organizationId/workspaces", controller.createWorkspace);
router.patch("/workspaces/:workspaceId", controller.updateWorkspace);
router.post("/workspaces/:workspaceId/members", controller.addWorkspaceMember);
router.patch("/workspaces/:workspaceId/members/:userId/role", controller.changeWorkspaceMemberRole);
router.delete("/workspaces/:workspaceId/members/:userId", controller.removeWorkspaceMember);
router.delete("/workspaces/:workspaceId", controller.archiveWorkspace);
router.get("/workspaces/:workspaceId/workload", controller.getWorkspaceWorkload);
router.get("/workspaces/:workspaceId/projects", controller.listProjects);
router.post("/workspaces/:workspaceId/projects", controller.createProject);
router.patch("/projects/:projectId", controller.updateProject);
router.delete("/projects/:projectId", controller.deleteProject);

module.exports = router;
