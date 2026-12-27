const express = require("express");
const router = express.Router();
const { auth } = require("../middlewares/auth");
const controller = require("../controllers/workflows");

router.use(auth);
router.get("/workspaces/:workspaceId", controller.list);
router.post("/workspaces/:workspaceId", controller.create);
router.patch("/:ruleId", controller.update);
router.delete("/:ruleId", controller.remove);

module.exports = router;
