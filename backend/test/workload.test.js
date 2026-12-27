const test = require("node:test");
const assert = require("node:assert/strict");
const { buildMemberWorkload } = require("../src/services/organizations");

const USER = "aaaaaaaaaaaaaaaaaaaaaaaa";
const OTHER = "bbbbbbbbbbbbbbbbbbbbbbbb";
const NOW = new Date("2026-12-28T12:00:00.000Z");

test("workload counts each member using their own assignment status", () => {
  const result = buildMemberWorkload({ _id: USER, fname: "Atef", lname: "Omar" }, [
    { assignedTo: [USER], assignedStatuses: [{ userId: USER, status: "in-progress" }], status: "in-progress", priority: "high", deadline: "2026-12-27T12:00:00.000Z" },
    { assignedTo: [USER, OTHER], assignedStatuses: [{ userId: USER, status: "done" }, { userId: OTHER, status: "in-progress" }], status: "in-progress", priority: "medium", deadline: "2026-12-27T12:00:00.000Z" },
    { assignedTo: [OTHER], assignedStatuses: [], status: "not-started", priority: "high", deadline: null },
  ], NOW);
  assert.equal(result.assignedCount, 2);
  assert.equal(result.inProgress, 1);
  assert.equal(result.completed, 1);
  assert.equal(result.notStarted, 0);
  assert.equal(result.overdue, 1);
  assert.equal(result.highPriority, 1);
  assert.equal(result.activeCount, 1);
  assert.equal(result.completionRate, 50);
});

test("workload does not count tasks assigned to someone else", () => {
  const result = buildMemberWorkload({ _id: USER }, [
    { assignedTo: [OTHER], assignedStatuses: [], status: "done", priority: "high" },
  ], NOW);
  assert.equal(result.assignedCount, 0);
  assert.equal(result.completionRate, 0);
  assert.equal(result.overdue, 0);
});
