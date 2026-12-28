const test = require("node:test");
const assert = require("node:assert/strict");
const { resolvePlatformRole, hasPlatformWideAccess } = require("../src/utils/platformRole");

test("only the explicit superAdmin role grants platform-wide access", () => {
  assert.equal(hasPlatformWideAccess("superAdmin"), true);
  assert.equal(hasPlatformWideAccess("platformAdmin"), false);
  assert.equal(hasPlatformWideAccess("user"), false);
  assert.equal(hasPlatformWideAccess(undefined), false);
});

test("legacy Admin accounts are not silently promoted to Super Admin", () => {
  assert.equal(resolvePlatformRole({ role: "Admin" }), "platformAdmin");
  assert.equal(resolvePlatformRole({ role: "Admin", platformRole: "platformAdmin" }), "platformAdmin");
  assert.equal(resolvePlatformRole({ role: "Admin", platformRole: "superAdmin" }), "superAdmin");
  assert.equal(resolvePlatformRole({ role: "user", platformRole: "user" }), "user");
});
