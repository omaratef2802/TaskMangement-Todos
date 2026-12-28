const express = require("express");
const router = express.Router();
const { auth, requireSuperAdmin } = require("../middlewares/auth");
const {
  setupFirstAdminAccount,
  setupSuperAdminAccount,
  listAdmins,
} = require("../controllers/admin");

// Both bootstrap routes require the private server-side setup key and share one atomic lock.
router.post("/setup", setupFirstAdminAccount);
router.post("/setup-super-admin", setupSuperAdminAccount);
router.get("/admins", auth, requireSuperAdmin, listAdmins);

module.exports = router;
