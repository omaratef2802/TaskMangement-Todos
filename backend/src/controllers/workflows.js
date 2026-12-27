const service = require("../services/workflows");

const wrap = (handler, status = 200) => async (req, res, next) => {
  try {
    const data = await handler(req);
    res.status(status).json({ message: "success", data });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  list: wrap((req) => service.listWorkflowRules(req.params.workspaceId, req.id)),
  create: wrap((req) => service.createWorkflowRule(req.params.workspaceId, req.id, req.body), 201),
  update: wrap((req) => service.updateWorkflowRule(req.params.ruleId, req.id, req.body)),
  remove: wrap((req) => service.deleteWorkflowRule(req.params.ruleId, req.id)),
};
