const dbUser = require("../modules/dbUser");
const ApiError = require("../utils/ApiError");

const LOCK_COLLECTION = "platform_bootstrap_locks";
const LOCK_ID = "single-platform-super-admin";

const verifySetupKey = (setupKey) => {
  const configuredKey = process.env.SUPER_ADMIN_SETUP_KEY;
  if (!configuredKey) throw new ApiError(503, "SUPER_ADMIN_SETUP_KEY is not configured on the server");
  if (typeof setupKey !== "string" || setupKey.length < 16 || setupKey !== configuredKey) {
    throw new ApiError(403, "Invalid Super Admin setup key");
  }
};

const createSuperAdminAccount = async (data) => {
  const { fname, lname, username, mail, password } = data;
  const existing = await dbUser.findOne({
    $or: [{ mail: mail.trim().toLowerCase() }, { username: username.trim() }],
  });
  if (existing) throw new ApiError(409, "Email or username already exists");
  return dbUser.create({
    fname: fname.trim(), lname: lname.trim(), username: username.trim(),
    mail: mail.trim().toLowerCase(), password, role: "Admin",
    platformRole: "superAdmin", isActive: true,
  });
};

const createSingleSuperAdmin = async (data, requireEmptyPlatform) => {
  verifySetupKey(data.setupKey);
  if (await dbUser.exists({ platformRole: "superAdmin" })) {
    throw new ApiError(409, "A Platform Super Admin already exists");
  }
  if (requireEmptyPlatform && await dbUser.exists({ role: "Admin" })) {
    throw new ApiError(403, "An administrator already exists. Use the protected Super Admin recovery setup instead.");
  }

  // Both public bootstrap routes share this unique lock, preventing concurrent setup races.
  const lockCollection = dbUser.db.collection(LOCK_COLLECTION);
  try {
    await lockCollection.insertOne({ _id: LOCK_ID, createdAt: new Date() });
  } catch (error) {
    if (error.code === 11000) throw new ApiError(403, "Super Admin setup has already been used");
    throw error;
  }

  try {
    if (await dbUser.exists({ platformRole: "superAdmin" })) {
      throw new ApiError(409, "A Platform Super Admin already exists");
    }
    if (requireEmptyPlatform && await dbUser.exists({ role: "Admin" })) {
      throw new ApiError(403, "An administrator already exists. Sign in instead.");
    }
    return await createSuperAdminAccount(data);
  } catch (error) {
    await lockCollection.deleteOne({ _id: LOCK_ID });
    if (error.code === 11000) {
      throw new ApiError(409, "A Platform Super Admin already exists or these account details are already in use");
    }
    throw error;
  }
};

// First account on a new database.
const setupFirstAdmin = async (data) => createSingleSuperAdmin(data, true);

// Protected recovery path when legacy Admin accounts exist but no Super Admin exists.
const setupSuperAdmin = async (data) => createSingleSuperAdmin(data, false);

const getAdmins = async () =>
  dbUser.find({ platformRole: "superAdmin" })
    .select("fname lname username mail image role platformRole isActive createdAt")
    .sort({ createdAt: -1 })
    .limit(1);

module.exports = { setupFirstAdmin, setupSuperAdmin, getAdmins };
