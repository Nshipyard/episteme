import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import { links } from "../server/links.js";
import { claims, bundle } from "../data/claims.js";
import { template } from "../public/protocol.js";
const key = () => randomBytes(32).toString("hex");
test(
  "unlisted review links, moderation opt-in and scoped replies",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    const id = "epilinks_" + key().slice(0, 16);
    const pool = new pg.Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      options: "-c search_path=" + id,
    });
    await pool.query("create schema " + id);
    t.after(async () => {
      await pool.query("drop schema " + id + " cascade");
      await pool.end();
    });
    await pool.query(fs.readFileSync("server/links.sql", "utf8"));
    const call = (data, k) => links(pool, data, k, "local");
    const k = key();
    const data = {
      op: "create",
      kind: "packet",
      consent: true,
      payload: {
        question: "Does sign matter?",
        source: "",
        argument: "sqrt(x²) = x",
        assumptions: "real",
        step: "cancellation",
        conclusion: "equal",
        version: 1,
        status: "No review yet",
      },
    };
    await assert.rejects(call({ ...data, consent: false }, k), { status: 422 });
    const [first, retry] = await Promise.all([call(data, k), call(data, k)]);
    assert.deepEqual(first, retry);
    const token = first.url.split("#")[1];
    await assert.rejects(call({ op: "read", token: k }), { status: 404 });
    const reply = { op: "reply", token, consent: true, message: "Check -1" };
    const nonce = key();
    assert.deepEqual(await call(reply, nonce), await call(reply, nonce));
    assert.equal((await call({ op: "read", token })).replies.length, 1);
    const report = {
      op: "create",
      kind: "report",
      offer: true,
      consent: true,
      payload: {
        ...template(bundle(claims[0])),
        method: "test",
        evidence: "-1",
        limitations: "one example",
      },
    };
    await assert.rejects(call(report, k), { status: 409 });
    await assert.rejects(
      call(
        { ...report, payload: { ...report.payload, scope: "wrong" } },
        key(),
      ),
      { status: 422 },
    );
    assert.equal((await call(report, key())).status, "awaiting moderation");
    assert.ok((await call({ op: "remove" }, k)).removed);
    await assert.rejects(call({ op: "read", token }), { status: 404 });
    await assert.rejects(call(data, k), { status: 410 });
    const exp = (await call(data, key())).url.split("#")[1];
    await pool.query("UPDATE links SET expires=now()");
    await assert.rejects(call({ op: "read", token: exp }), { status: 404 });
  },
);
