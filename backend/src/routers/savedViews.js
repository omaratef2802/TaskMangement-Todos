const express = require("express");
const router = express.Router();
const { auth } = require("../middlewares/auth");
const controller = require("../controllers/savedViews");
router.use(auth);
router.get("/", controller.list);
router.post("/", controller.create);
router.delete("/:id", controller.remove);
module.exports = router;
