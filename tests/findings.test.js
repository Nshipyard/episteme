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
