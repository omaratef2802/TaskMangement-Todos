const express = require("express");
const router = express.Router();
const { auth } = require("../middlewares/auth");
const controller = require("../controllers/chat");
const upload = require("../config/multerChat");

router.use(auth);
router.get("/people", controller.listPeople);
router.get("/conversations", controller.listConversations);
router.post("/conversations/direct", controller.createDirect);
router.post("/conversations/group", controller.createGroup);
router.get("/conversations/:conversationId/messages", controller.getMessages);
router.post("/conversations/:conversationId/messages", upload.array("attachments", 5), controller.sendMessage);
router.post("/conversations/:conversationId/read", controller.markRead);
router.patch("/conversations/:conversationId/messages/:messageId", controller.editMessage);
router.delete("/conversations/:conversationId/messages/:messageId", controller.deleteMessage);

module.exports = router;
