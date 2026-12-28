const resolvePlatformRole = (user) => {
  if (user?.platformRole === "superAdmin") return "superAdmin";
  if (user?.platformRole === "platformAdmin" || user?.role === "Admin") return "platformAdmin";
  return "user";
};

const hasPlatformWideAccess = (platformRole) => platformRole === "superAdmin";

module.exports = { resolvePlatformRole, hasPlatformWideAccess };
