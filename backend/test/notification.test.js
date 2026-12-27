const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

const ALICE = "aaaaaaaaaaaaaaaaaaaaaaaa";
const BOB = "bbbbbbbbbbbbbbbbbbbbbbbb";
const ID_1 = "111111111111111111111111";
const ID_2 = "222222222222222222222222";
const ID_3 = "333333333333333333333333";
const ID_4 = "444444444444444444444444";

const records = [];
const matches = (record, filter) =>
  Object.entries(filter).every(([key, value]) => String(record[key]) === String(value));

const dbNotification = {
  find(filter) {
    let skip = 0;
    let limit = 20;
    const query = {
      populate() { return this; },
      sort() { return this; },
      skip(value) { skip = value; return this; },
      limit(value) {
        limit = value;
        const result = records.filter((record) => matches(record, filter))
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .slice(skip, skip + limit);
        return Promise.resolve(result);
      },
    };
    return query;
  },
  countDocuments(filter) {
    return Promise.resolve(records.filter((record) => matches(record, filter)).length);
  },
  findOneAndUpdate(filter, update) {
    const record = records.find((item) => matches(item, filter));
    if (!record) return Promise.resolve(null);
    Object.assign(record, update.$set || {});
    return Promise.resolve(record);
  },
  updateMany(filter, update) {
    let modifiedCount = 0;
    records.filter((record) => matches(record, filter)).forEach((record) => {
      Object.assign(record, update.$set || {});
      modifiedCount += 1;
    });
    return Promise.resolve({ modifiedCount });
  },
  deleteOne(filter) {
    const index = records.findIndex((record) => matches(record, filter));
    if (index < 0) return Promise.resolve({ deletedCount: 0 });
    records.splice(index, 1);
    return Promise.resolve({ deletedCount: 1 });
  },
  deleteMany(filter) {
    const before = records.length;
    for (let index = records.length - 1; index >= 0; index -= 1) {
      if (matches(records[index], filter)) records.splice(index, 1);
    }
    return Promise.resolve({ deletedCount: before - records.length });
  },
};

class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const controllerPath = require.resolve("../src/controllers/notification");
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (parent && parent.filename === controllerPath) {
    if (request === "mongoose") return { isValidObjectId: (value) => /^[a-f\d]{24}$/i.test(String(value)) };
    if (request === "../modules/dbNotification") return dbNotification;
    if (request === "../utils/ApiError") return ApiError;
  }
  return originalLoad.call(this, request, parent, isMain);
};
const controller = require("../src/controllers/notification");
Module._load = originalLoad;

const schemaPath = require.resolve("../src/modules/dbNotification");
class FakeSchema {
  constructor(definition) { this.definition = definition; }
  index() {}
}
FakeSchema.Types = { ObjectId: function ObjectId() {} };
const fakeMongoose = { Schema: FakeSchema, model: (name, schema) => ({ modelName: name, schema }) };
Module._load = function (request, parent, isMain) {
  if (parent && parent.filename === schemaPath && request === "mongoose") return fakeMongoose;
  return originalLoad.call(this, request, parent, isMain);
};
const notificationModel = require("../src/modules/dbNotification");
Module._load = originalLoad;

const makeRecord = (id, userId, isRead, createdAt) => ({
  _id: id, userId, isRead, readAt: isRead ? new Date("2026-01-01T00:00:00.000Z") : null,
  createdAt: new Date(createdAt), title: "Notification " + id.slice(0, 2),
  message: "Test notification", type: "todo_assigned",
});
const seed = () => {
  records.length = 0;
  records.push(
    makeRecord(ID_1, ALICE, false, "2026-12-26T10:00:00.000Z"),
    makeRecord(ID_2, ALICE, true, "2026-12-26T09:00:00.000Z"),
    makeRecord(ID_3, ALICE, false, "2026-12-26T08:00:00.000Z"),
    makeRecord(ID_4, BOB, false, "2026-12-26T11:00:00.000Z"),
  );
};
const invoke = async (handler, req) => {
  const response = {
    statusCode: 0, body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let error;
  await handler(req, response, (value) => { error = value; });
  return { response, error };
};

test.beforeEach(seed);

test("notification list is paginated and scoped to the signed-in user", async () => {
  const { response, error } = await invoke(controller.getNotifications, {
    id: ALICE, query: { page: "1", limit: "2" }, params: {},
  });
  assert.equal(error, undefined);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.length, 2);
  assert.equal(response.body.pagination.total, 3);
  assert.equal(response.body.pagination.totalPages, 2);
  assert.equal(response.body.unreadCount, 2);
  assert.ok(response.body.data.every((item) => item.userId === ALICE));
});

test("unread filter returns only unread items and the full unread count", async () => {
  const { response, error } = await invoke(controller.getNotifications, {
    id: ALICE, query: { page: "1", limit: "20", isRead: "false" }, params: {},
  });
  assert.equal(error, undefined);
  assert.equal(response.body.data.length, 2);
  assert.ok(response.body.data.every((item) => item.isRead === false));
  assert.equal(response.body.pagination.total, 2);
  assert.equal(response.body.unreadCount, 2);
});

test("invalid filters and pagination are rejected", async () => {
  const badFilter = await invoke(controller.getNotifications, {
    id: ALICE, query: { isRead: "maybe" }, params: {},
  });
  assert.equal(badFilter.error.status, 400);
  const badLimit = await invoke(controller.getNotifications, {
    id: ALICE, query: { limit: "101" }, params: {},
  });
  assert.equal(badLimit.error.status, 400);
});

test("unread count is scoped to the signed-in user", async () => {
  const { response, error } = await invoke(controller.getUnreadCount, { id: ALICE, query: {}, params: {} });
  assert.equal(error, undefined);
  assert.equal(response.body.data.unreadCount, 2);
});

test("mark one notification as read updates its persistent read state", async () => {
  const { response, error } = await invoke(controller.markNotificationRead, {
    id: ALICE, query: {}, params: { id: ID_1 },
  });
  assert.equal(error, undefined);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.isRead, true);
  assert.ok(response.body.data.readAt instanceof Date);
  assert.equal(records.filter((item) => item.userId === ALICE && !item.isRead).length, 1);
});

test("mark read rejects malformed IDs and records owned by another user", async () => {
  const malformed = await invoke(controller.markNotificationRead, {
    id: ALICE, query: {}, params: { id: "not-an-object-id" },
  });
  assert.equal(malformed.error.status, 400);
  const foreign = await invoke(controller.markNotificationRead, {
    id: BOB, query: {}, params: { id: ID_1 },
  });
  assert.equal(foreign.error.status, 404);
});

test("mark all as read affects only the signed-in user's unread records", async () => {
  const { response, error } = await invoke(controller.markAllNotificationsRead, { id: ALICE, query: {}, params: {} });
  assert.equal(error, undefined);
  assert.equal(response.body.modifiedCount, 2);
  assert.equal(records.filter((item) => item.userId === ALICE && !item.isRead).length, 0);
  assert.equal(records.find((item) => item.userId === BOB).isRead, false);
});

test("delete one notification only deletes a record owned by the signed-in user", async () => {
  const { response, error } = await invoke(controller.deleteNotification, {
    id: ALICE, query: {}, params: { id: ID_1 },
  });
  assert.equal(error, undefined);
  assert.equal(response.statusCode, 200);
  assert.equal(records.some((item) => item._id === ID_1), false);
  assert.equal(records.some((item) => item._id === ID_4), true);
});

test("delete unknown notification returns 404", async () => {
  const { error } = await invoke(controller.deleteNotification, {
    id: ALICE, query: {}, params: { id: "999999999999999999999999" },
  });
  assert.equal(error.status, 404);
});

test("clear all removes only the signed-in user's notifications", async () => {
  const { response, error } = await invoke(controller.clearNotifications, { id: ALICE, query: {}, params: {} });
  assert.equal(error, undefined);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.deletedCount, 3);
  assert.equal(records.length, 1);
  assert.equal(records[0].userId, BOB);
});

test("notification schema accepts comment update and delete types", () => {
  const allowed = notificationModel.schema.definition.type.enum;
  for (const type of ["comment_added", "comment_updated", "comment_deleted"]) {
    assert.ok(allowed.includes(type), type + " must be accepted by the notification schema");
  }
});
