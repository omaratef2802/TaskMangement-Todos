const express = require("express");
const router = express.Router();
const { auth, requireSuperAdmin } = require("../middlewares/auth");
const controller = require("../controllers/platform");

router.use(auth, requireSuperAdmin);
router.get("/overview", controller.overview);
router.get("/organizations", controller.organizations);
router.patch("/organizations/:organizationId/status", controller.updateOrganizationStatus);
router.get("/users", controller.users);
router.patch("/users/:userId/status", controller.updateUserStatus);
router.post("/admins", controller.createPlatformAdmin);
router.get("/activity", controller.activity);

module.exports = router;
