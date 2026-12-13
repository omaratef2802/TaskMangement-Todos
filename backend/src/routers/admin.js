const express = require("express");
const router = express.Router();
const { auth, relasedTo, requireSuperAdmin } = require("../middlewares/auth");
const {
  createAdminAccount,
  setupFirstAdminAccount,
  setupSuperAdminAccount,
  listAdmins,
} = require("../controllers/admin");

// One-time bootstrap endpoint. It is permanently locked after the first Admin is created.
router.post("/setup", setupFirstAdminAccount);
router.post("/setup-super-admin", setupSuperAdminAccount);

router.use(auth, relasedTo("Admin"));
router.post("/create-admin", requireSuperAdmin, createAdminAccount);
router.get("/admins", listAdmins);

module.exports = router;
