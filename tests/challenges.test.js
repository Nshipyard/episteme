import test from "node:test";
import assert from "node:assert/strict";
import { challengeProgress, challengePanel } from "../public/challenges.js";

test("only acceptance of every required challenge completes a suite", () => {
  const required = { a: "First", b: "Second" };
  assert.deepEqual(challengeProgress(required, { a: "log", extra: "log" }),
    { count: 1, total: 2, complete: false });
  assert.equal(challengeProgress(required, { a: "log", b: "log" }).complete, true);
  assert.equal(challengeProgress({}, {}).complete, false);
});

test("a revised manuscript cannot inherit the suite", () => {
  assert.equal(challengePanel({group: "bsd", body: {version: "v2"}}), undefined);
});
