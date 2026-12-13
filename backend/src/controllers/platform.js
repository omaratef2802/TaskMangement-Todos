const ApiError = require("../utils/ApiError");
const service = require("../services/platform");

const wrap = (handler, status = 200) => async (req, res, next) => {
  try { res.status(status).json({ message: "success", data: await handler(req) }); }
  catch (error) { next(error); }
};

const validateAdmin = ({ fname, lname, username, mail, password }) => {
  if (![fname, lname, username, mail, password].every((value) => typeof value === "string" && value.trim())) {
    throw new ApiError(400, "Please provide first name, last name, username, email and password");
  }
  if (password.length < 8) throw new ApiError(400, "Password must be at least 8 characters");
};

module.exports = {
  overview: wrap(() => service.getOverview()),
  organizations: wrap((req) => service.listOrganizations(req.query)),
  users: wrap((req) => service.listUsers(req.query)),
  updateOrganizationStatus: wrap((req) => service.setOrganizationStatus(req.params.organizationId, req.id, req.body.status)),
  updateUserStatus: wrap((req) => service.setUserStatus(req.params.userId, req.id, req.body.isActive)),
  activity: wrap((req) => service.listActivity(req.query)),
  createPlatformAdmin: async (req, res, next) => {
    try {
      validateAdmin(req.body);
      const data = await service.createPlatformAdmin(req.body, req.id);
      res.status(201).json({ message: "Platform Admin created successfully", data });
    } catch (error) { next(error); }
  },
};
