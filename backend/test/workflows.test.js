const test = require("node:test");
const assert = require("node:assert/strict");
const { matchesWorkflowRule } = require("../src/services/workflows");

test("workflow conditions match task status and priority", () => {
  const rule = { conditions: { status: "done", priority: "high" } };
  assert.equal(matchesWorkflowRule(rule, { status: "done", priority: "high" }), true);
  assert.equal(matchesWorkflowRule(rule, { status: "done", priority: "medium" }), false);
  assert.equal(matchesWorkflowRule(rule, { status: "in-progress", priority: "high" }), false);
});

test("workflow rule without conditions matches any status and priority", () => {
  assert.equal(matchesWorkflowRule({ conditions: {} }, { status: "not-started", priority: "low" }), true);
  assert.equal(matchesWorkflowRule({}, { status: "done", priority: "high" }), true);
});

test("assignee progress events use the changed member status for conditions", () => {
  const rule = { conditions: { status: "done", priority: "high" } };
  const todo = { status: "in-progress", priority: "high" };
  assert.equal(matchesWorkflowRule(rule, todo, { status: "done", assigneeId: "user-1" }), true);
  assert.equal(matchesWorkflowRule(rule, todo, { status: "in-progress", assigneeId: "user-1" }), false);
  assert.equal(matchesWorkflowRule(rule, todo), false);
});

test("event status does not bypass priority conditions", () => {
  const rule = { conditions: { status: "done", priority: "high" } };
  assert.equal(matchesWorkflowRule(rule, { status: "not-started", priority: "low" }, { status: "done" }), false);
});
