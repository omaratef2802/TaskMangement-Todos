const service = require("../services/savedViews");
const wrap = (handler, status = 200) => async (req, res, next) => {
  try { res.status(status).json({ message: "success", data: await handler(req) }); }
  catch (error) { next(error); }
};
module.exports = {
  list: wrap((req) => service.listSavedViews(req.id)),
  create: wrap((req) => service.createSavedView(req.id, req.body), 201),
  remove: wrap((req) => service.deleteSavedView(req.id, req.params.id)),
};
