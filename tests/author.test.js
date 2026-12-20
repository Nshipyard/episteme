import test from "node:test";
import assert from "node:assert/strict";
import { author } from "../server/author.js";
import { hash } from "../server/archive.js";
import { randomBytes } from "node:crypto";
import pg from "pg";
import fs from "node:fs";
const key = () => randomBytes(32).toString("hex");
test(
  "MCP author device is scoped, idempotent and revocable",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    const schema = "author_" + key().slice(0, 18);
    const db = new pg.Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      options: "-c search_path=" + schema,
    });
    await db.query("create schema " + schema);
    t.after(async () => {
      await db.query("drop schema " + schema + " cascade");
      await db.end();
    });
    for (const n of ["network", "author"])
      await db.query(fs.readFileSync("server/" + n + ".sql", "utf8"));
    const sid = key(),
      token = key(),
      auth = { token };
    await db.query(
      "WITH c AS (INSERT INTO contributors(identity_hash) VALUES('owner') RETURNING id) INSERT INTO network_sessions(sid,member,proof) SELECT $1,id,'proof' FROM c",
      [hash(sid)],
    );
    await db.query("INSERT INTO credit_events(member,event,amount) SELECT id,'starter',3 FROM contributors");
    const run = (b, a = auth) => author(db, b, a);
    const approve = {
      op: "approve",
      digest: hash(token),
      team: "Math",
      consent: true,
    };
    await assert.rejects(run(approve), { status: 401 });
    await run(approve, { sid });
    assert.equal((await run({ op: "status" })).connected, true);
    await assert.rejects(run({ op: "myPapers" }), { status: 422 });
    const body = {
      title: "Paper",
      version: "v1",
      url: "https://example.org/paper",
      claim: "One step",
      sourceText:
        "Consider a nonnegative variable. Its square root is defined and nonnegative by definition.",
      steps: [],
    };
    const b = { op: "submit", body, consent: true };
    await assert.rejects(run({ ...b, consent: false }), { status: 422 });
    const [one, two] = await Promise.all([run(b), run(b)]);
    assert.equal(one.review_url, two.review_url);
    assert.notEqual(one.reused, two.reused);
    const reader = one.review_url.split("#")[1];
    assert.deepEqual((await run({ op: "review", reader })).steps, []);
    await assert.rejects(run({ op: "review", reader: key() }), { status: 404 });
    await run({ op: "revoke" }, { sid });
    await assert.rejects(run(b), { status: 401 });
  },
);
