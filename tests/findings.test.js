import { test } from "node:test";
import assert from "node:assert/strict";
import { finding, tally } from "../public/findings.js";
test("A returned report alone cannot support a step", () => {
  assert.equal(finding([]), "open");
  for (const kind of [
    "explanation",
    "alternative argument",
    "reproduction",
    "uploaded",
    "unrecognized",
  ])
    assert.equal(finding([kind]), "comment");
  assert.equal(finding(["checked implication"]), "supported");
  assert.equal(finding(["missing assumption"]), "gap");
});
test("Count one result per step and surface contrary evidence in either order", () => {
  const cases = ["counterexample", "gap", "uncertain", "supported"];
  for (const k of cases)
    for (const values of [
      [k, "supported"],
      ["supported", k],
    ])
      assert.equal(finding(values), k);
  const html = tally([
    finding(["supported", "supported"]),
    finding(["gap", "counterexample"]),
    finding([]),
  ]);
  assert.match(html, /1 supported/);
  assert.match(html, /1 counterexample/);
  assert.match(html, /1 awaiting review/);
});

import { combinePaper, summarize } from "../public/paper-review.js";
test("Combine only identical proof maps and keep disagreements visible without changing public records", () => {
  const step = { checks: [], recorded: [{ result: { outcome: "supported" } }] };
  const paper = { group: "demo", fingerprint: "original", steps: [step] };
  const live = {
    fingerprint: "original",
    steps: [{ checks: [{ result: { outcome: "counterexample" } }] }],
  };
  const revised = { ...live, fingerprint: "revised" };
  assert.equal(combinePaper(revised, paper), revised);
  const result = summarize(combinePaper(live, paper).steps[0]);
  assert.equal(result.result, "counterexample");
  assert.equal(result.mixed, true);
  assert.equal(summarize(step).result, "supported");
  assert.equal(
    summarize({ checks: [], project: [{ result: { outcome: "gap" } }] }).result,
    "gap",
  );
});
