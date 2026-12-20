import test from "node:test";
import assert from "node:assert/strict";
import { gates, launch, pairPin } from "../server/records.js";
import rows from "../data/records-v2.json" with { type: "json" };
import named from "../data/named-drafts.json" with { type: "json" };
import queue from "../data/queue-slice1.json" with { type: "json" };
test("Frozen collection stays draft until both records have independent checks", () => {
  assert.equal(queue.count, queue.queue.length);
  assert.equal(rows.length, 10);
  assert.equal(named.length, 10);
  for (const { problem, proof } of named)
    assert.equal(gates(problem, proof).status, "draft");
  for (const { problem, proof } of rows) {
    const result = gates(problem, proof);
    assert.equal(result.status, "draft");
    assert.ok(!result.missing.includes("quotation hash"));
  }
  assert.equal(launch(rows, []).launch, false);
});
test("Reject stale text, conflicts, disputed scope and conditional evidence gaps", () => {
  const { problem, proof } = fixture(rows[0]);
  const { D4, E1 } = proof.fields;
  const state = () => gates(problem, proof).status;
  assert.equal(state(), "draft");
  proof.fields.E3 = { ...E1, value: [{ source: "index", query: "" }] };
  assert.equal(state(), "draft");
  proof.fields.E3.value[0].query = "literal search";
  assert.equal(state(), "ready");
  E1.value = "earlier result";
  assert.equal(state(), "draft");
  proof.fields.E2 = { ...E1, value: "Smith (2020) result 5" };
  assert.equal(state(), "ready");
  D4.disputed = true;
  assert.equal(state(), "draft");
  D4.disputed = false;
  problem.fields.B4.group = "EPIS-TEME";
  assert.equal(state(), "draft");
  problem.fields.B4.group = "External";
  problem.fields.A3.value += ".";
  assert.equal(state(), "draft");
});

import pg from "pg";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

test(
  "Record import is idempotent, revision preserves pins, and slice 3 stays closed",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    const schema = "records_" + randomUUID().replaceAll("-", "");
    const connectionString = process.env.TEST_DATABASE_URL;
    const db = new pg.Client({ connectionString });
    await db.connect();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "episteme-records-"));
    t.after(async () => {
      await db.query("DROP SCHEMA " + schema + " CASCADE");
      await db.end();
      fs.rmSync(dir, { recursive: true, force: true });
    });
    await db.query("CREATE SCHEMA " + schema);
    const run = (op, pairs) => {
      const file = path.join(dir, "input.json");
      fs.writeFileSync(file, JSON.stringify(pairs));
      return JSON.parse(
        execFileSync(process.execPath, ["scripts/records.js", op, file], {
          env: {
            ...process.env,
            DATABASE_URL: connectionString,
            PGOPTIONS: "-c search_path=" + schema,
          },
          stdio: "pipe",
        }),
      );
    };
    const seed = [...rows, ...named];
    const first = run("import", seed);
    assert.equal(first.records.length, 20);
    assert.deepEqual(run("import", seed), first);
    const pair = structuredClone(rows[0]);
    pair.proof.revision = 2;
    pair.proof.fields.D4.disputed = true;
    run("revise", [pair]);
    assert.equal(
      (await db.query("SELECT * FROM " + schema + ".record_history")).rowCount,
      1,
    );
    pair.proof.revision = 3;
    pair.proof.fields.C2.source += "changed";
    assert.throws(() => run("revise", [pair]), /changed source pin/);
    pair.proof.id = "new";
    pair.proof.slice = 3;
    assert.throws(() => run("revise", [pair]), /existing linked pair/);
    assert.throws(() => run("import", [pair]), /closed until launch/);
  },
);

function fixture(seed) {
  const { problem, proof } = structuredClone(seed);
  for (const r of [problem, proof])
    for (const f of Object.values(r.fields))
      Object.assign(f, {
        value: f.value || "test observation",
        checker: "Checker",
        group: "Outside",
        status: "verified",
      });
  const { D4, E1 } = proof.fields;
  for (const [k, value] of [
    ["C6", "passed"],
    ["C7", "audited"],
    ["C8", "matched"],
  ])
    Object.assign(proof.fields[k], { value, digest: proof.fields.C4.value });
  D4.disputed = false;
  E1.value = "none found";
  return { problem, proof };
}

test("The launch sample must cover current pins, all slices and at most one failure", () => {
  const generated = Array.from({ length: 100 }, (_, i) => {
    const pair = fixture(rows[i % 10]);
    pair.proof.fields.E3 = {
      ...pair.proof.fields.E1,
      value: [{ source: "fixture", query: "exact question" }],
    };
    if (i >= 10) {
      pair.problem.id =
        pair.problem.fields.A1.value =
        pair.proof.problem =
          "fixture-" + i;
      pair.proof.id = "proof-" + i;
      pair.proof.slice = i < 90 ? 1 : 2;
    }
    return pair;
  });
  const sample = generated
    .slice(-50)
    .map((pair) => ({
      proof: pair.proof.id,
      human: "Inspector",
      date: "2026-12-19",
      pin: pairPin(pair),
      pass: true,
    }));
  assert.equal(launch(generated, sample).launch, true);
  sample[0].pass = false;
  assert.equal(launch(generated, sample).launch, true);
  sample[1].pass = false;
  assert.equal(launch(generated, sample).launch, false);
  sample[1].pass = true;
  assert.equal(launch(generated.slice(1), sample).launch, false);
  sample[3].pin = "stale";
  assert.equal(launch(generated, sample).launch, false);
});
