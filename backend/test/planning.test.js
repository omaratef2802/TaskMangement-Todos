const test = require("node:test");
const assert = require("node:assert/strict");
const { addFrequency, shiftOccurrenceDate, wouldCreateDependencyCycle } = require("../src/services/planning");

test("monthly recurrence clamps to the last valid day of shorter months", () => {
  const next = addFrequency(new Date("2027-01-31T09:00:00.000Z"), "monthly", 1);
  assert.equal(next.toISOString(), "2027-02-28T09:00:00.000Z");
});

test("daily and weekly recurrence preserve the time of day", () => {
  assert.equal(addFrequency(new Date("2027-01-01T10:30:00.000Z"), "daily", 2).toISOString(), "2027-01-03T10:30:00.000Z");
  assert.equal(addFrequency(new Date("2027-01-01T10:30:00.000Z"), "weekly", 1).toISOString(), "2027-01-08T10:30:00.000Z");
});

test("dependency cycle detector rejects direct and indirect cycles", () => {
  const graph = new Map([
    ["task-a", ["task-b"]],
    ["task-b", ["task-c"]],
    ["task-c", []],
  ]);
  assert.equal(wouldCreateDependencyCycle("task-c", ["task-a"], graph), true);
  assert.equal(wouldCreateDependencyCycle("task-a", ["task-c"], graph), false);
  assert.equal(wouldCreateDependencyCycle("task-a", ["task-a"], graph), true);
});

test("recurring occurrences preserve the task's planned duration", () => {
  const anchor = new Date("2027-01-10T17:00:00.000Z");
  const next = new Date("2027-01-17T17:00:00.000Z");
  const start = shiftOccurrenceDate(new Date("2027-01-10T09:00:00.000Z"), anchor, next);
  const deadline = shiftOccurrenceDate(anchor, anchor, next);
  assert.equal(start.toISOString(), "2027-01-17T09:00:00.000Z");
  assert.equal(deadline.toISOString(), "2027-01-17T17:00:00.000Z");
});

test("missing optional schedule dates remain null on recurring occurrences", () => {
  assert.equal(shiftOccurrenceDate(null, new Date(), new Date()), null);
});
