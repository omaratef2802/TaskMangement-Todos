const ApiError = require("../utils/ApiError");
const jwt = require("jsonwebtoken");
const User = require("../modules/dbUser");

const auth = async (req, res, next) => {
  try {
    const token = req.headers.authorization;
    if (!token) return next(new ApiError(401, "You must login first"));
    const decoded = jwt.verify(token, process.env.SECRET);
    if (!decoded.userId) return next(new ApiError(401, "Invalid token"));

    const user = await User.findById(decoded.userId).select("role platformRole isActive");
    if (!user || user.isActive === false) return next(new ApiError(401, "Your account is inactive or no longer exists"));

    req.id = String(user._id);
    req.role = user.role || "user";
    req.platformRole = user.role === "Admin" && user.platformRole === "user"
      ? "platformAdmin"
      : (user.platformRole || (user.role === "Admin" ? "platformAdmin" : "user"));
    next();
  } catch (error) {
    if (error instanceof ApiError) return next(error);
    return next(new ApiError(401, "Invalid token or expired"));
  }
};

const relasedTo = (...roles) => (req, res, next) => {
  if (!roles.includes(req.role)) return next(new ApiError(403, "You do not have permission"));
  next();
};

const requireSuperAdmin = (req, res, next) => {
  if (req.platformRole !== "superAdmin") return next(new ApiError(403, "Platform Super Admin permission required"));
  next();
};

module.exports = { auth, relasedTo, requireSuperAdmin };
