import { test } from "node:test";
import assert from "node:assert/strict";
import { claims, bundle } from "../data/claims.js";
import { template, validate } from "../public/protocol.js";
import { parseReport, reportContext } from "../public/step-report.js";

const task = bundle(claims.find((c) => c.id === "gain-1"));
const evidence = {
  method: "Synthetic test",
  evidence: "A test case",
  limitations: "No review performed",
};
const sample = { ...template(task), ...evidence };

test("AI replies stay bound to one version and the intake schema", () => {
  const reply = "Conclusion\n```json\n" + JSON.stringify(sample) + "\n```";
  assert.deepEqual(parseReport(reply, task), sample);
  assert.equal(validate(task, parseReport(JSON.stringify(sample), task)), "");
  assert.throws(() => parseReport(reply + "\n" + reply, task), /one report/);
  for (const change of [
    { manifest: "old" },
    { task: "rh-1" },
    { kind: "human" },
    { evidence: " " },
    { outcome: "checked implication" },
    { outcome: "counterexample" },
    { outcome: "already known" },
    { extra: true },
  ])
    assert.throws(() =>
      parseReport(JSON.stringify({ ...sample, ...change }), task),
    );
  const gap = {
    ...sample,
    outcome: "counterexample",
    witness: "Synthetic witness",
  };
  assert.deepEqual(parseReport(JSON.stringify(gap), task), gap);
});

test("local AI reports cannot cross revisions or impersonate a curated task", async () => {
  const step = { question: "Test?", i: 1, argument: "A" };
  const context = (s) => reportContext(s, "https://example.org", "v1", true);
  const a = await context(step),
    b = await context({ ...step, argument: "B" });
  const report = {
    ...JSON.parse(a.instructions.split("\n\n").at(-1)),
    ...evidence,
  };
  const text = JSON.stringify(report);
  assert.deepEqual(a.parse(text), report);
  assert.throws(() => b.parse(text));
  assert.throws(() => parseReport(text, task));
  assert.throws(() => a.parse(JSON.stringify({ ...report, task: task.id })));
});
