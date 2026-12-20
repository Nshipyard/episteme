import { strict as assert } from "node:assert";
import test from "node:test";
import { begin, checkAudit } from "../server/audits.js";
import { hash } from "../server/archive.js";
import { paperTasks } from "../server/papers.js";

const commit = "a".repeat(40);
const original = Buffer.from("Theorem: sample witness");
const files = new Map();
function save(data) {
  const bytes = Buffer.from(data);
  files.set(hash(bytes), bytes);
  return hash(bytes);
}
save(original);
const read = (h) => files.get(h);
function sample(left = false) {
  const pin =
    "https://github.com/" +
    (left
      ? "lefttosolve2/open-math-agents/blob/" + commit + "/proofs/test.lean"
      : "1337isnot1337/solved-conjectures/blob/" +
        commit +
        "/results/test/README.md");
  const row = begin(left ? "left" : "davis", pin, original);
  row.problem = {
    name: "test",
    source: "https://example.org/p",
    quote: "Can this happen?",
  };
  row.checker.model = "test";
  row.prior = {
    verdict: "None found",
    searches: [{ source: "index", query: "test" }],
    note: "Limited search",
    cutoff: "2020-01-01",
    cutoffBasis: "First indexed date",
  };
  row.statement = {
    verdict: left ? "Different" : "Matches",
    lines: "Changed hypothesis at line 2",
  };
  row.overall = {
    verdict: left ? "Proves a different statement" : "Fully holds",
    reason: "Finite example",
  };
  if (left) {
    row.definitions = "definition text";
    row.platform.status = "accepted";
    row.pin.result = "https://lefttosolve.com/p/test";
    row.pin.upstream =
      "https://github.com/examples/example/blob/" + commit + "/file.lean";
    row.check = {
      kind: "lean",
      compiled: true,
      toolchain: "4.33.1",
      output: "pass",
      axioms: ["propext"],
      evidence: {
        "compile.log": save("exit=0"),
        "audit.log": save("depends on axioms: [propext]\nexit=0"),
      },
    };
  } else {
    row.claim = "sample witness";
    row.check = {
      kind: "witness",
      coverage: "quoted claim",
      passed: true,
      output: "value 7",
      evidence: {
        "check.py": save("print(7)"),
        "witness-output.txt": save("value 7\n"),
      },
    };
  }
  return row;
}
test("Davis workflow rejects changed pins, unsupported credit and overbroad verdicts", () => {
  const row = sample();
  assert.equal(checkAudit(row, read).source, hash(original));
  for (const mutate of [
    (r) => (r.pin.commit = "b".repeat(40)),
    (r) => (r.claim = "not quoted"),
    (r) => (r.prior.searches = []),
    (r) => (r.problem.source = r.pin.url),
    (r) => (r.check.coverage = "partial"),
    (r) => (r.check.kind = "rederivation"),
    (r) => (r.check.output = "value 8"),
    (r) => (r.check.passed = false),
  ]) {
    const copy = structuredClone(row);
    mutate(copy);
    assert.throws(() => checkAudit(copy, read));
  }
});
test("A formal proof needs separate fidelity, prior art and axiom evidence", () => {
  const row = sample(true);
  assert.equal(checkAudit(row, read).verdict, "Proves a different statement");
  for (const mutate of [
    (r) => (r.definitions = ""),
    (r) => (r.check.axioms = ["sorryAx"]),
    (r) => (r.check.compiled = false),
    (r) => (r.prior.cutoff = ""),
    (r) => (r.check.evidence = {}),
    (r) => (r.overall.verdict = "Faithful and new"),
    (r) => (r.checker.model = ""),
  ]) {
    const copy = structuredClone(row);
    mutate(copy);
    assert.throws(() => checkAudit(copy, read));
  }
  row.overall = { verdict: "Cannot decide", reason: "No environment" };
  row.check = {
    kind: "lean",
    compiled: null,
    axioms: [],
    output: "No environment",
  };
  assert.equal(checkAudit(row, read).verdict, "Cannot decide");
});
test("Subsequent assignments preserve scope and never include archived bytes", async () => {
  const body = {
    archive: { sha256: "a".repeat(64) },
    theorem: "demo",
    omissions: "other sections",
    sourceText: "passage",
  };
  const [task] = await paperTasks({ community: true }, async () => [
    { id: "p", body, board: { steps: [{ location: "line 1" }] } },
  ]);
  assert.deepEqual(task.target.archive, body.archive);
  assert.equal(task.target.theorem, "demo");
  assert.equal(task.target.omissions, body.omissions);
  assert(!("sourceText" in task.target));
});
