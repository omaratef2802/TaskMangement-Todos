const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeContactPayload, escapeHtml } = require("../src/services/contact");

test("contact payload is normalized before storage", () => {
  const result = normalizeContactPayload({
    name: "  Omar Atef ",
    email: "  Omar@example.com ",
    subject: "  Hello TaskFlow ",
    message: "  I would like to share feedback.  ",
  });

  assert.deepEqual(result, {
    name: "Omar Atef",
    email: "omar@example.com",
    subject: "Hello TaskFlow",
    message: "I would like to share feedback.",
  });
});

test("contact payload rejects invalid email and out-of-range fields", () => {
  assert.throws(() => normalizeContactPayload({
    name: "A",
    email: "not-an-email",
    subject: "Hi",
    message: "Too short",
  }), { status: 400 });
});

test("contact email HTML is escaped before it is sent", () => {
  assert.equal(escapeHtml("<script>alert('x')</script>"), "&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;");
});
