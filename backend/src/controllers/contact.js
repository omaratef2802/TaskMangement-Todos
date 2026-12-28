const service = require("../services/contact");

const wrap = (handler, status = 200) => async (req, res, next) => {
  try {
    res.status(status).json({ message: "success", data: await handler(req) });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  submit: wrap((req) => service.submitContactMessage(req.body, { ip: req.ip }), 201),
  stats: wrap(() => service.getContactMessageStats()),
  list: wrap((req) => service.listContactMessages(req.query)),
  updateStatus: wrap((req) => service.updateContactMessageStatus(req.params.id, req.body.status)),
};
