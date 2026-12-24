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
    const common = { model: "test", limits: "Excerpt only", effort: "low" };
    const q = { location: "p. 1", assumptions: "x ≥ 0", question: "Is the root nonnegative?",
      importance: "Checks the domain", argument: body.sourceText };
    const check = { model: "test", exposure: "fresh", method: "Definition",
      reasoning: "Use the principal root.", limits: "Real numbers", outcome: "supported" };
    const attach = { op: "attachFirstPass", reader, source_digest: one.source_digest, consent: true,
      assessment: {summary: "Initial reading", sections: [{title: "Scope", text: "One step"}]},
      firstPass: {
        mapper: {...common, questions: [q]}, auditor: {...common, questions: []},
        steward: {...common, decisions: [{id: "M1", action: "accept", mergeInto: "", requires: [], reason: "Relevant"}]},
        challenge0: check, rederive0: check,
      } };
    const balance = (await run({op: "status"})).balance;
    await assert.rejects(run(attach, {}), {status: 401});
    await assert.rejects(run({...attach, reader: key()}), {status: 404});
    await assert.rejects(run({...attach, source_digest: key()}), {status: 409});
    await assert.rejects(run({...attach, consent: false}), {status: 422});
    await assert.rejects(run({...attach, assessment: {}}), {status: 422});
    const results = await Promise.allSettled([run(attach), run(attach)]);
    assert.equal(results.filter(r => r.value?.questions === 1).length, 1);
    assert.equal(results.filter(r => r.reason?.status === 409).length, 1);
    const after = await run({op: "review", reader});
    assert.equal(after.steps[0].authorChecks, 2);
    assert.equal(after.steps[0].communityChecks, 0);
    assert.equal(after.expires.toISOString(), one.expires.toISOString());
    assert.equal((await run({op: "status"})).balance, balance);
    const {rows: [paper]} = await db.query("SELECT board,body,published_at FROM papers WHERE reader=$1",[reader]);
    assert.deepEqual(paper.board.assessment, attach.assessment);
    assert.deepEqual(paper.body, body);
    assert.equal(paper.published_at, null);
    const grant = (amount) => db.query(
      "INSERT INTO credit_events(member,event,amount,reason) SELECT id,'grant',$1,'Pilot allocation' FROM contributors", [amount]);
    await assert.rejects(grant(-1), {code: "23514"});
    await grant(100);
    await assert.rejects(grant(100), {code: "23505"});
    assert.equal((await run({op: "status"})).balance, balance + 100);
    await assert.rejects(run({...b,publicConsent:true,firstPass:attach.firstPass,body:{...body,url:"https://example.org/second"}}),{status:403});
    await db.query("UPDATE contributors SET github_id=123,github_login='reader' WHERE identity_hash='owner'");
    const publicWork = await run({...b, publicConsent:true, firstPass:attach.firstPass, body:{...body,url:"https://example.org/second"}});
    const publicId = new URL(publicWork.review_url).pathname.split("/")[3];
    const publicPage = await run({op:"review",publicId});
    assert.equal(publicPage.openReviews.length,1);
    assert.equal(publicPage.openReviews[0].report.results.length,2);
    assert.equal(publicPage.expires,null);
    await run({ op: "revoke" }, { sid });
    await assert.rejects(run(b), { status: 401 });
  },
);
