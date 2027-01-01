const service = require("../services/platform");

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
};
