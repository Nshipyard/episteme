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
    await pool.query(fs.readFileSync("server/network.sql", "utf8"));
    const sid = key();
    const { hash } = await import("../server/archive.js");
    await pool.query(
      "WITH c AS (INSERT INTO contributors(identity_hash,github_id) VALUES('fixture',123) RETURNING id) INSERT INTO network_sessions(sid,member,proof) SELECT $1,id,'fixture' FROM c",
      [hash(sid)],
    );
    const call = (data, k) => links(pool, data, k, "local", sid);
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
    const grant = { op: "invite", mode: "challenge", token, consent: true };
    const inviteKey = key();
    const ticket = await call(grant, inviteKey);
    assert.deepEqual(ticket, await call(grant, inviteKey));
    const brief = { op: "brief", token: ticket.code };
    const target = await call(brief);
    assert.deepEqual(target.target, data.payload);
    assert.ok(!JSON.stringify(target).includes("Check -1"));
    await assert.rejects(call({ op: "read", token: ticket.code }), {
      status: 404,
    });
    const result = {
      method: "substitute",
      reasoning: "x=-1",
      model: "test",
      limits: "real domain",
      relationship: "test",
      outcome: "counterexample",
      exposure: "prior",
    };
    const answer = {
      ...brief,
      op: "assess",
      consent: true,
      digest: target.digest,
      result,
    };
    await assert.rejects(call({ ...answer, digest: "wrong" }, key()), {
      status: 422,
    });
    await assert.rejects(call({ ...answer, consent: false }, key()), {
      status: 422,
    });
    const k2 = key();
    const [a, b] = await Promise.all([call(answer, k2), call(answer, k2)]);
    assert.deepEqual(a, b);
    await assert.rejects(call(answer, key()), { status: 409 });
    await assert.rejects(call(brief), { status: 410 });
    assert.equal((await call({ op: "read", token })).checks.length, 1);
    const unused = await call({ ...grant, mode: "rederive" }, key());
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
    await assert.rejects(links(pool, report, key(), "local"), { status: 403 });
    assert.equal((await call(report, key())).status, "awaiting moderation");
    const reportRoom = await call(report, key());
    const grant2 = await call(
      { ...grant, token: reportRoom.url.split("#")[1] },
      key(),
    );
    const hidden = await call({ op: "brief", token: grant2.code });
    assert.equal(hidden.target.question, claims[0].question);
    assert.ok(!("evidence" in hidden.target));
    assert.ok((await call({ op: "remove" }, k)).removed);
    await assert.rejects(call({ op: "read", token }), { status: 404 });
    await assert.rejects(call({ op: "brief", token: unused.code }), {
      status: 404,
    });
    await assert.rejects(call(data, k), { status: 410 });
    const exp = (await call(data, key())).url.split("#")[1];
    await pool.query("UPDATE links SET expires=now()");
    await assert.rejects(call({ op: "read", token: exp }), { status: 404 });
  },
);
