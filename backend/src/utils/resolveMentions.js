const User = require("../modules/dbUser");

const extractUsernames = (text) => {
  const matches = String(text || "").match(/@([a-zA-Z0-9_.-]{3,100})/g) || [];
  return [...new Set(matches.map((value) => value.slice(1).toLowerCase()))].slice(0, 20);
};

const resolveMentions = async (text, allowedUserIds = [], actorId = null) => {
  const usernames = extractUsernames(text);
  if (!usernames.length || !allowedUserIds.length) return [];
  const allowed = new Set(allowedUserIds.map(String));
  const users = await User.find({
    username: { $in: usernames },
    _id: { $in: [...allowed] },
    isActive: { $ne: false },
  }).select("_id username fname lname");
  return users.filter((user) => !actorId || String(user._id) !== String(actorId));
};

module.exports = { extractUsernames, resolveMentions };
