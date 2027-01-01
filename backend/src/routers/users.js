const express = require("express");
const router = express.Router();
const upload = require("../config/multer");
const { authResetPassword } = require("../middlewares/authResetPassword");
const passport = require("../config/passport");
const {
  getUserById,
  getUsers,
  register,
  login,
  updateUser,
  deleteUser,
  ForgetPassword,
  VerifyOTP,
  ResetPassword,
  updatePassword,
  uploadImageUser,
  removeImageUser,
  googleAuthCallback,
} = require("../controllers/user");

const { auth, relasedTo, requireSuperAdmin } = require("../middlewares/auth");

const getFrontendLoginUrl = (errorCode) => {
  const configuredOrigin = (process.env.CLIENT_URL || "https://taskflow-hub-app.vercel.app")
    .split(",")
    .map((origin) => origin.trim())
    .find(Boolean);
  const origin = (configuredOrigin || "https://taskflow-hub-app.vercel.app").replace(/\/+$/, "");
  return `${origin}/login#google_error=${encodeURIComponent(errorCode)}`;
};

const googleAuthConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID &&
  process.env.GOOGLE_CLIENT_SECRET &&
  process.env.GOOGLE_CALLBACK_URL,
);

router.get("/google", (req, res, next) => {
  if (!googleAuthConfigured) {
    return res.redirect(303, getFrontendLoginUrl("google_not_configured"));
  }

  return passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false,
  })(req, res, next);
});

router.get("/google/callback", (req, res, next) => {
  if (!googleAuthConfigured) {
    return res.redirect(303, getFrontendLoginUrl("google_not_configured"));
  }

  return passport.authenticate("google", {
    session: false,
    failureRedirect: getFrontendLoginUrl("google_login_failed"),
  })(req, res, next);
}, googleAuthCallback);

router.get("/MyUsers", auth, relasedTo("Admin"), getUsers);
router.get("/MyProfile", auth, getUserById);
router.post("/signin", register);
router.post("/login", login);
router.patch("/updateProfile", auth, updateUser);
router.patch("/updatePassword", auth, updatePassword);
router.delete("/deleteUsers/:id", auth, requireSuperAdmin, deleteUser);
router.patch("/uploadImage", auth, upload.single("image"), uploadImageUser);
router.delete("/removeImage", auth, removeImageUser);
router.post("/forgetPassword", ForgetPassword);
router.post("/verifyOTP", authResetPassword("verify"), VerifyOTP);
router.patch("/resetPassword", authResetPassword("reset"), ResetPassword);

module.exports = router;
