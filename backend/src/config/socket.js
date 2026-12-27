const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const User = require("../modules/dbUser");
const Presence = require("../modules/dbOrganizationPresence");

let io;

const PRESENCE_TTL_MS = 45000;

const publishOrganizationPresence = async (organizationId) => {
  if (!io) return;
  const now = new Date();
  const records = await Presence.find({ organizationId, expiresAt: { $gt: now } }).select("userId").lean();
  const onlineUserIds = [...new Set(records.map((record) => String(record.userId)))];
  io.to(`organization:${String(organizationId)}`).emit("organization:presence", {
    organizationId: String(organizationId),
    onlineUserIds,
  });
};

const leaveOrganizationPresence = async (socket, organizationId) => {
  const key = String(organizationId);
  socket.data.organizations?.delete(key);
  socket.leave(`organization:${key}`);
  const filter = { organizationId: key, userId: socket.userId };
  const updated = await Presence.findOneAndUpdate(
    filter,
    { $pull: { connections: socket.id } },
    { new: true },
  );
  if (updated && updated.connections.length === 0) {
    await Presence.deleteOne({ ...filter, connections: { $size: 0 } });
  }
  await publishOrganizationPresence(key);
};


const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(",") : "*",
      methods: ["GET", "POST"],
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Authentication required"));
      const decoded = jwt.verify(token, process.env.SECRET);
      if (!decoded.userId) return next(new Error("Invalid token"));
      const user = await User.findById(decoded.userId).select("isActive");
      if (!user || user.isActive === false) return next(new Error("Account is inactive"));
      socket.userId = String(user._id);
      next();
    } catch (error) {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.userId}`);
    socket.data.organizations = new Set();
    socket.emit("socket:connected", { userId: socket.userId });

    socket.on("organization:join", async (payload = {}) => {
      const organizationId = String(payload.organizationId || "");
      try {
        const { assertOrganizationAccess } = require("../services/organizations");
        const { org } = await assertOrganizationAccess(organizationId, socket.userId);
        const key = String(org._id);
        const now = new Date();
        await Presence.findOneAndUpdate(
          { organizationId: key, userId: socket.userId },
          {
            $set: { lastSeenAt: now, expiresAt: new Date(now.getTime() + PRESENCE_TTL_MS) },
            $addToSet: { connections: socket.id },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        );
        socket.data.organizations.add(key);
        socket.join(`organization:${key}`);
        await publishOrganizationPresence(key);
      } catch (error) {
        socket.emit("organization:presence:error", { organizationId, message: "You do not have access to this organization." });
      }
    });

    socket.on("organization:leave", (payload = {}) => {
      const key = String(payload.organizationId || "");
      if (socket.data.organizations.has(key)) {
        leaveOrganizationPresence(socket, key).catch((error) => console.error("Presence cleanup failed:", error.message));
      }
    });

    socket.on("presence:heartbeat", async () => {
      const now = new Date();
      for (const organizationId of socket.data.organizations) {
        await Presence.updateOne(
          { organizationId, userId: socket.userId, connections: socket.id },
          { $set: { lastSeenAt: now, expiresAt: new Date(now.getTime() + PRESENCE_TTL_MS) } },
        );
      }
    });

    socket.on("disconnect", () => {
      for (const organizationId of [...socket.data.organizations]) {
        leaveOrganizationPresence(socket, organizationId).catch((error) => console.error("Presence cleanup failed:", error.message));
      }
    });
  });

  return io;
};


const removeUserFromOrganization = async (organizationId, userId) => {
  const organizationKey = String(organizationId);
  const userKey = String(userId);
  if (io) {
    const sockets = await io.in(`user:${userKey}`).fetchSockets();
    for (const socket of sockets) {
      if (socket.data.organizations?.has(organizationKey)) {
        socket.data.organizations.delete(organizationKey);
        socket.leave(`organization:${organizationKey}`);
      }
    }
  }
  await Presence.deleteOne({ organizationId: organizationKey, userId: userKey });
  await publishOrganizationPresence(organizationKey);
};

const getIO = () => io;

const emitToUser = (userId, event, payload) => {
  if (io && userId) io.to(`user:${String(userId)}`).emit(event, payload);
};

const emitToAll = (event, payload) => { if (io) io.emit(event, payload); };
const disconnectUser = (userId) => {
  if (io && userId) io.in(`user:${String(userId)}`).disconnectSockets(true);
};

module.exports = { initSocket, getIO, emitToUser, emitToAll, disconnectUser, removeUserFromOrganization };
