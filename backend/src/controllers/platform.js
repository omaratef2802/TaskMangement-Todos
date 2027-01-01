const service = require("../services/platform");
const control = require("../services/platformControl");

const wrap = (handler, status = 200) => async (req, res, next) => {
  try { res.status(status).json({ message: "success", data: await handler(req) }); }
  catch (error) { next(error); }
};

module.exports = {
  overview: wrap(() => service.getOverview()),
  organizations: wrap((req) => service.listOrganizations(req.query)),
  users: wrap((req) => service.listUsers(req.query)),
  userDetails: wrap((req) => service.getUserDetails(req.params.userId)),
  updateOrganizationStatus: wrap((req) => service.setOrganizationStatus(req.params.organizationId, req.id, req.body.status)),
  updateUserStatus: wrap((req) => service.setUserStatus(req.params.userId, req.id, req.body.isActive)),
  activity: wrap((req) => service.listActivity(req.query)),
  organizationInspector: wrap((req) => control.getOrganizationInspector(req.params.organizationId)),
  createUser: wrap((req) => control.createUser(req.body, req.id), 201),
  updateUser: wrap((req) => control.updateUser(req.params.userId, req.body, req.id)),
  removeUserPhoto: wrap((req) => control.removeUserPhoto(req.params.userId, req.id)),
  deleteUser: wrap((req) => control.deleteUser(req.params.userId, req.id)),
  createOrganization: wrap((req) => control.createOrganization(req.body, req.id), 201),
  updateOrganization: wrap((req) => control.updateOrganization(req.params.organizationId, req.body, req.id)),
  deleteOrganization: wrap((req) => control.deleteOrganization(req.params.organizationId, req.id)),
  workspaces: wrap((req) => control.listAllWorkspaces(req.query)),
  workspaceDetails: wrap((req) => control.getAdminWorkspace(req.params.workspaceId)),
  createWorkspace: wrap((req) => control.createWorkspace(req.body, req.id), 201),
  updateWorkspace: wrap((req) => control.updateWorkspace(req.params.workspaceId, req.body, req.id)),
  deleteWorkspace: wrap((req) => control.deleteWorkspace(req.params.workspaceId, req.id)),
  projects: wrap((req) => control.listAllProjects(req.query)),
  projectDetails: wrap((req) => control.getAdminProject(req.params.projectId)),
  createProject: wrap((req) => control.createProject(req.body, req.id), 201),
  updateProject: wrap((req) => control.updateProject(req.params.projectId, req.body, req.id)),
  deleteProject: wrap((req) => control.deleteProject(req.params.projectId, req.id)),
  tasks: wrap((req) => control.listAllTasks(req.query)),
  createTask: wrap((req) => control.createTask(req.body, req.id), 201),
  createTaskComment: wrap((req) => control.createAdminTaskComment(req.params.taskId, req.body.text, req.id), 201),
  updateTaskComment: wrap((req) => control.updateAdminTaskComment(req.params.commentId, req.body.text, req.id)),
  deleteTaskComment: wrap((req) => control.deleteAdminTaskComment(req.params.commentId, req.id)),
  updateTask: wrap((req) => control.updateTask(req.params.taskId, req.body, req.id)),
  deleteTask: wrap((req) => control.deleteTask(req.params.taskId, req.id)),
  conversationList: wrap((req) => control.listAllConversations(req.query)),
  conversations: wrap((req) => control.getConversationMessages(req.params.conversationId, req.query)),
  createConversation: wrap((req) => control.createAdminConversation(req.body, req.id), 201),
  sendConversationMessage: wrap((req) => control.createAdminChatMessage(req.params.conversationId, req.body, req.id), 201),
  updateConversation: wrap((req) => control.updateAdminConversation(req.params.conversationId, req.body, req.id)),
  deleteConversation: wrap((req) => control.deleteAdminConversation(req.params.conversationId, req.id)),
  editChatMessage: wrap((req) => control.editChatMessage(req.params.conversationId, req.params.messageId, req.body.text, req.id)),
  deleteChatMessage: wrap((req) => control.deleteChatMessage(req.params.conversationId, req.params.messageId, req.id)),
};
