const express = require("express");
const router = express.Router();
const { auth, requireSuperAdmin } = require("../middlewares/auth");
const controller = require("../controllers/contact");

// Public contact submission. The write is stored before the email notification is attempted.
router.post("/", controller.submit);

// All message management endpoints are restricted to the single platform Super Admin.
router.use(auth, requireSuperAdmin);
router.get("/messages/stats", controller.stats);
router.get("/messages", controller.list);
router.patch("/messages/:id/status", controller.updateStatus);

module.exports = router;
