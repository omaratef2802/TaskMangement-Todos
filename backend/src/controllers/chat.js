const service = require("../services/chat");

const wrap = (handler, status = 200) => async (req, res, next) => {
  try {
    const data = await handler(req);
    res.status(status).json({ message: "success", data });
  } catch (error) { next(error); }
};

module.exports = {
  listPeople: wrap((req) => service.listPeople(req.query.organizationId, req.id)),
  listConversations: wrap((req) => service.listConversations(req.query.organizationId, req.id)),
  createDirect: wrap((req) => service.createDirectConversation(req.body.organizationId, req.id, req.body.userId), 201),
  createGroup: wrap((req) => service.createGroupConversation(req.body.organizationId, req.id, req.body.name, req.body.participantIds), 201),
  getMessages: async (req, res, next) => {
    try {
      const result = await service.getMessages(req.params.conversationId, req.id, req.query);
      res.status(200).json({ message: "success", data: result.messages, pagination: result.pagination });
    } catch (error) { next(error); }
  },
  sendMessage: wrap((req) => service.sendMessage(req.params.conversationId, req.id, req.body, req.files), 201),
  editMessage: wrap((req) => service.editMessage(req.params.conversationId, req.params.messageId, req.id, req.body.text)),
  deleteMessage: wrap((req) => service.deleteMessage(req.params.conversationId, req.params.messageId, req.id)),
  markRead: wrap((req) => service.markRead(req.params.conversationId, req.id)),
};
