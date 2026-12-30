const service = require("../services/productivity");

const wrap = (handler) => async (req, res, next) => {
  try { res.status(200).json({ message: "success", data: await handler(req) }); }
  catch (error) { next(error); }
};

module.exports = {
  searchTasks: wrap((req) => service.searchTasks(req.id, req.query)),
  activityFeed: wrap((req) => service.getActivityFeed(req.id, req.query)),
  bulkUpdate: wrap((req) => service.bulkUpdate(req.id, req.body)),
  importTasks: wrap((req) => service.importTasks(req.id, req.body.tasks)),
};
