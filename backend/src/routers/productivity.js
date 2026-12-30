const express = require("express");
const router = express.Router();
const { auth } = require("../middlewares/auth");
const controller = require("../controllers/productivity");

router.use(auth);
router.get("/search", controller.searchTasks);
router.get("/activity", controller.activityFeed);
router.patch("/bulk", controller.bulkUpdate);
router.post("/import", controller.importTasks);

module.exports = router;
