import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { randomUUID, generateKeyPairSync } from "node:crypto";
import {
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { claims, bundle } from "../data/claims.js";
import { template, validate, schema } from "../public/protocol.js";
import { run, migrate, invite } from "../server/service.js";
import { drain } from "../server/worker.js";
import { restore, publish } from "../server/archive.js";
import Ajv from "ajv";
const b = bundle(claims[0]),
  task = b.id;
const report = {
  ...template(b),
  method: "substitution",
  evidence: "x = -1",
  limitations: "one example",
  outcome: "counterexample",
  witness:"x = -1",
};
test("strict schema and browser agree", () => {
  const ok = new Ajv().compile(schema(b));
  for (const c of claims)
    assert.equal(validate(bundle(c), report) === "", c.id === task);
  assert.ok(ok(report));
  for (const key of [
    "owner",
    "proposition",
    "manifest",
    "source",
    "target",
    "scope",
    "prompt",
    "verdict",
    "artifacts",
    "task",
    "model",
  ]) {
    const bad = { ...report, [key]: key === "model" ? " " : "forged" };
    assert.ok(validate(b, bad));
    assert.ok(!ok(bad));
  }
});
const { privateKey, publicKey } = generateKeyPairSync("ed25519");
test("loss, tampering, missing payload, duplicate and fork", (t) => {
  const dir = mkdtempSync(tmpdir() + "/epi-");
  t.after(() => rmSync(dir, { recursive: true }));
  const row = { id: "1", subject: "a" };
  let head = publish(dir, [row, row], privateKey, publicKey);
  assert.equal(restore(dir, publicKey, head).events.length, 1);
  assert.throws(() =>
    publish(dir, [{ ...row, subject: "b" }], privateKey, publicKey),
  );
  assert.throws(() => publish(dir, [{ id: "2" }], null, publicKey));
  const file = dir + "/batch-1.json",
    bytes = readFileSync(file);
  writeFileSync(dir + "/batch-2.json", bytes);
  assert.throws(() => restore(dir, publicKey));
  unlinkSync(dir + "/batch-2.json");
  const object = dir + "/" + JSON.parse(bytes).manifest.objects[0] + ".json";
  writeFileSync(object, "{}");
  assert.throws(() => restore(dir, publicKey));
  unlinkSync(object);
  assert.throws(() => restore(dir, publicKey));
  unlinkSync(file);
  assert.throws(() => restore(dir, publicKey, head));
});
test(
  "pilot transactions",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    const id = "epi_" + randomUUID().replaceAll("-", "");
    const pool = new pg.Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      options: "-c search_path=" + id,
    });
    await pool.query("create schema " + id);
    const dir = mkdtempSync(tmpdir() + "/epi-db-");
    t.after(async () => {
      await pool.query("drop schema " + id + " cascade");
      await pool.end();
      rmSync(dir, { recursive: true });
    });
    await migrate(pool);
    const [alice, bob, mod] = await Promise.all(
      ["alice", "bob", "mod"].map((n) => invite(pool, n, n === "mod")),
    );
    const call = (token, action, input, key = randomUUID(), cap) =>
      run(pool, token, action, input, key, cap);
    const grant = await call(alice, "grant", { task });
    const g = grant.token,
      l = { task, digest: b.digest },
      key = randomUUID();
    const [a, a2] = await Promise.all([
      call(g, "lease", l, key),
      call(g, "lease", l, key),
    ]);
    assert.equal(a.id, a2.id);
    await assert.rejects(call(g, "lease", { ...l, digest: "x" }, key), {
      status: 409,
    });
    await assert.rejects(call(alice, "lease", l), { status: 429 });
    await call(bob, "lease", l);
    await assert.rejects(call(mod, "lease", l), { status: 429 });
    const input = { task, report, consent: true, lease: a.id };
    await pool.query("update leases set expires=now()-interval '1 second'");
    await assert.rejects(call(g, "reports", input), { status: 409 });
    await call(alice, "revoke", { id: grant.id });
    await assert.rejects(call(g, "lease", l), { status: 401 });
    delete input.lease;
    await assert.rejects(call(alice, "reports", { ...input, consent: false }), {
      status: 422,
    });
    const received = await call(alice, "reports", input, key);
    assert.deepEqual(await call(alice, "lookup", { key }), received);
    await assert.rejects(call(bob, "receipt", received), { status: 404 });
    await assert.rejects(call(bob, "reports", input), { status: 409 });
    await assert.rejects(call(bob, "reports", input, randomUUID(), 1), {
      status: 429,
    });
    const decision = {
      id: received.id,
      decision: "accept",
      reason: "rights checked",
      rightsReviewed: true,
      redactionReviewed: true,
    };
    await assert.rejects(call(alice, "moderate", decision), { status: 403 });
    await call(mod, "moderate", decision);
    for (const point of ["payload", "manifest"]) {
      await assert.rejects(
        drain(pool, dir, privateKey, publicKey, (x) => {
          if (x === point) throw Error("crash");
        }),
        /crash/,
      );
      assert.equal((await call(alice, "receipt", received)).state, "accepted");
    }
    const head = await drain(pool, dir, privateKey, publicKey);
    assert.equal(await drain(pool, dir, privateKey, publicKey), head);
    assert.equal(restore(dir, publicKey, head).events[0].alias, "alice");
    const change = {
      ...input,
      report: { ...report, outcome: "explanation" },
      target: received.id,
    };
    await assert.rejects(
      call(alice, "reports", { ...change, type: "reopen" }),
      { status: 409 },
    );
    for (const type of ["resolve", "reopen"]) {
      const next = await call(alice, "reports", { ...change, type });
      await call(mod, "moderate", { ...decision, id: next.id });
      await drain(pool, dir, privateKey, publicKey);
      change.target = next.id;
      await assert.rejects(call(alice, "reports", { ...change, type }), {
        status: 409,
      });
    }
    const withdrawal = { ...change, type: "withdraw" };
    await assert.rejects(call(bob, "reports", withdrawal), { status: 403 });
    const rev = await call(alice, "reports", withdrawal);
    await call(mod, "moderate", { ...decision, id: rev.id });
    await drain(pool, dir, privateKey, publicKey);
    assert.equal(restore(dir, publicKey).events.length, 4);
    unlinkSync(dir + "/batch-4.json");
    await assert.rejects(drain(pool, dir, privateKey, publicKey), /divergence/);
    assert.equal(restore(dir, publicKey).events.length, 3);
  },
);
