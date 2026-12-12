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
  googleAuthCallback,
} = require("../controllers/user");

const { auth, relasedTo } = require("../middlewares/auth");

const googleOAuthEnabled = Boolean(
  process.env.GOOGLE_CLIENT_ID &&
  process.env.GOOGLE_CLIENT_SECRET &&
  process.env.GOOGLE_CALLBACK_URL
);

if (googleOAuthEnabled) {
  router.get(
    "/google",
    passport.authenticate("google", {
      scope: ["profile", "email"],
      session: false,
    }),
  );

  router.get(
    "/google/callback",
    passport.authenticate("google", {
      session: false,
    }),
    googleAuthCallback,
  );
} else {
  const googleNotConfigured = (req, res) => res.status(503).json({
    message: "Google sign-in is not configured",
  });

  router.get("/google", googleNotConfigured);
  router.get("/google/callback", googleNotConfigured);
}

router.get("/MyUsers", auth, relasedTo("Admin"), getUsers);
router.get("/MyProfile", auth, getUserById);
router.post("/signin", register);
router.post("/login", login);
router.patch("/updateProfile", auth, updateUser);
router.patch("/updatePassword", auth, updatePassword);
router.delete("/deleteUsers/:id", auth, relasedTo("Admin"), deleteUser);
router.patch("/uploadImage", auth, upload.single("image"), uploadImageUser);
router.post("/forgetPassword", ForgetPassword);
router.post("/verifyOTP", authResetPassword("verify"), VerifyOTP);
router.patch("/resetPassword", authResetPassword("reset"), ResetPassword);

module.exports = router;
