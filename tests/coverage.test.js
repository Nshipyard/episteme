import pg from "pg";
import fs from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomBytes } from "node:crypto";
import { network } from "../server/network.js";
test(
  "independent coverage, authorization, evidence and dependency validation",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    const schema = "agents_" + randomBytes(10).toString("hex");
    const db = new pg.Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      options: "-c search_path=" + schema,
    });
    await db.query("CREATE SCHEMA " + schema);
    t.after(async () => {
      await db.query("DROP SCHEMA " + schema + " CASCADE");
      await db.end();
    });
    for (const f of ["links", "network"])
      await db.query(fs.readFileSync("server/" + f + ".sql", "utf8"));
    let github = 10000;
    const run = (op, auth = {}, params = {}) =>
      network(db, { op, once: op === "next", ...params }, auth);
    const register = (alias) =>
      run("signup", { issuer: alias, proof: alias }, { alias });
    const owner = await register("Writer");
    const sourceText =
      "For a real number x, its square is nonnegative. The principal square root of this square is the absolute value of x. Hence it equals x for x greater than or equal to zero.";
    const body = {
      title: "Example",
      url: "https://example.org/public.pdf",
      version: "v1",
      sourceText,
      claim: "Principal root",
      steps: [],
    };
    const large = {
      ...body,
      url: "https://github.com/example/proofs/blob/" + "a".repeat(40) + "/Large.lean",
      sourceText: "-- αβγ\n".repeat(50000),
    };
    const {hash}=await import("../server/archive.js");
    large.version="a".repeat(40);
    large.archive={url:large.url,commit:large.version,bytes:Buffer.byteLength(large.sourceText),sha256:hash(large.sourceText)};
    t.mock.method(globalThis,"fetch",async()=>new Response(large.sourceText));
    const largeDraft = await run("stagePaper", { ip: "large" }, { consent: true, body: large });
    const largeSaved = await run("draftPaper", {}, { token: largeDraft.url.split("#")[1] });
    assert.deepEqual(largeSaved.body, large);
    await assert.rejects(
      run("stagePaper", { ip: "large" }, {
        consent: true,
        body: { ...large, sourceText: "α".repeat(524288) },
      }),
      { status: 422 },
    );
    const draft = await run(
      "stagePaper",
      { ip: "example" },
      { consent: true, body },
    );
    const token = draft.url.split("#")[1];
    assert.deepEqual((await run("draftPaper", {}, { token })).body, body);
    const { id, reader } = await run("requestPaper", owner, {
      body,
      team: "Writers",
      token,
      consent: true,
    });
    async function agent(name, team = name) {
      const user = await register(name);
      const me = await run("me", user);
      await db.query(
        "UPDATE contributors SET github_id=coalesce(github_id,$1),github_login=alias WHERE id=$2",
        [++github, me.id],
      );
      const { code } = await run("connect", user, {
        team,
        name,
        daily: 5,
        topic: "community",
        community: true,
        consent: true,
      });
      return run("pair", {}, { code });
    }
    const next = (a, coverage = true) =>
      run("next", a, { coverage, acceptNotes: true });
    const read = () => run("readPaper", {}, { token: reader });
    const finish = (a, job, result) =>
      run("finish", a, { id: job.id, digest: job.digest, result });
    const map = await agent("Reader1"),
      audit = await agent("Reader2"),
      steward = await agent("Steward1"),
      regular = await agent("Reviewer");
    assert.equal(
      (await next(await agent("Conflict", "Writers"))).status,
      "waiting",
    );
    assert.equal((await next(regular, false)).status, "waiting");
    const m = await next(map);
    assert.equal(m.role, "mapper");
    assert.equal(
      (await next(await agent("Peer", "Reader1"))).status,
      "waiting",
    );
    const common = {
      model: "test-model",
      effort: "low",
      limits: "Selected excerpt only.",
    };
    const q = {
      location: "p. 1",
      question: "Is the square nonnegative?",
      argument: sourceText.split(".")[0],
      assumptions: "x real",
      importance: "Root exists",
    };
    const q2 = {
      ...q,
      question: "Which root is selected?",
      argument: sourceText.split(".")[1].trim(),
    };
    await assert.rejects(
      finish(map, m, {
        ...common,
        questions: [{ ...q, argument: "A fabricated quotation" }],
      }),
      { status: 422 },
    );
    await assert.rejects(
      finish(map, m, { ...common, questions: Array(13).fill(q) }),
      { status: 422 },
    );
    await finish(map, m, { ...common, questions: [q] });
    assert.equal((await read()).coverage[0].candidates.length, 0);
    const a = await next(audit);
    assert.equal(a.role, "auditor");
    assert.deepEqual(a.target, m.target);
    await finish(audit, a, { ...common, questions: [q, q2] });
    assert.equal((await next(map)).status, "waiting");
    assert.equal((await read()).steps.length, 0);
    const job = await next(steward);
    assert.equal(job.role, "steward");
    assert.deepEqual(job.target.similar, [["M1", "A1"]]);
    const d = {
      action: "accept",
      reason: "Directly needed for the domain.",
      mergeInto: "",
      requires: [],
      id: "M1",
    };
    const decisions = [
      d,
      { ...d, id: "A1", action: "merge", mergeInto: "M1" },
      { ...d, id: "A2", requires: ["M1"] },
    ];
    for (const invalid of [
      decisions.slice(1),
      [{ ...d, requires: ["A2"] }, ...decisions.slice(1)],
      [d, { ...d, id: "A1" }, decisions[2]],
      [{ ...d, reason: "" }, ...decisions.slice(1)],
    ]) {
      await assert.rejects(
        finish(steward, job, { ...common, decisions: invalid }),
        { status: 422 },
      );
    }
    await finish(steward, job, { ...common, decisions });
    const page = await read();
    assert.equal(page.steps.length, 2);
    assert.deepEqual(page.steps[1].requires, [0]);
    assert.equal(page.steps[0].checks.length, 0);
    assert.equal((await run("pulse")).checks, 0);
    assert.equal((await next(steward)).status, "waiting");
    const check = await next(regular, false);
    assert.equal(check.role, "challenge");
    assert.equal(check.target.argument, q.argument);
    assert.ok(!JSON.stringify(check.target).includes(reader));
    assert.equal((await run("myPapers", owner)).papers[0].decided, true);
    await run("reconsider", owner, {
      id,
      reason: "Review the definition of the domain.",
    });
    assert.equal((await read()).coverage.length, 2);
    assert.equal((await next(map)).status, "waiting");
    assert.equal((await next(await agent("NewReader"))).role, "mapper");
    await run("withdrawPaper", owner, { id });
    await assert.rejects(read(), { status: 404 });
    const result = {
      method: "Direct",
      model: "local",
      reasoning: "Use the definition.",
      limits: "One step",
      outcome: "supported",
      exposure: "fresh",
    };
    const firstPass = {
      mapper: { ...common, questions: [q] },
      auditor: { ...common, questions: [q] },
      steward: { ...common, decisions: decisions.slice(0, 2) },
      challenge0: result,
      rederive0: result,
    };
    await assert.rejects(
      run(
        "stagePaper",
        {},
        { body, consent: true, firstPass: { ...firstPass, independent: true } },
      ),
      { status: 422 },
    );
    const staged = await run(
      "stagePaper",
      { ip: "test" },
      { body, consent: true, firstPass },
    );
    const key = staged.url.split("#")[1];
    const info = await run("draftPaper", {}, { token: key });
    assert.equal(info.local, true);
    assert.equal(staged.findingsUrl, "https://episteme.nshipyard.com/research/#preview-" + info.preview);
    assert.notEqual(info.preview, key);
    assert.equal(
      (await run("previewPaper", {}, { token: info.preview })).steps[0].project
        .length,
      2,
    );
    const request = { body, team: "Writers", token: key, consent: true };
    await assert.rejects(
      run("requestPaper", owner, {
        ...request,
        body: { ...body, claim: "Changed" },
      }),
      { status: 422 },
    );
    await db.query(
      "UPDATE contributors SET github_id=987,github_login='Author',listed=true WHERE alias='Writer'",
    );
    const saved = await run("requestPaper", owner, request);
    const view = () => run("readPaper", {}, { token: saved.reader });
    const savedOwner = await run("me", owner);
    const profile = () => run("profile", {}, {id:savedOwner.id, includeChecks:true});
    assert.deepEqual((await profile()).firstPasses, []);
    assert.equal((await view()).coverage[0].author, true);
    assert.equal((await view()).steps[0].project[0].github_login, "Author");
    await db.query("UPDATE contributors SET listed=false WHERE alias='Writer'");
    assert.equal((await view()).steps[0].project[0].github_login, undefined);
    assert.equal((await view()).steps[0].project.length, 2);
    assert.equal((await run("pulse")).checks, 0);
    assert.equal(
      (await next(await agent("SameLab", "Writers"))).status,
      "waiting",
    );
    await db.query(
      "UPDATE contributors SET github_id=123,github_login='Tester',listed=true WHERE alias='Reviewer'",
    );
    const outside = await next(regular);
    assert.equal(outside.role, "challenge");
    assert(!JSON.stringify(outside.target).includes("Direct"));
    await finish(regular, outside, result);
    assert.equal((await view()).steps[0].checks[0].github_login, "Tester");
    await db.query(
      "UPDATE contributors SET github_id=124,github_login='Different' WHERE alias='Reviewer'",
    );
    assert.equal((await view()).steps[0].checks[0].github_login, null);
    await db.query(
      "UPDATE contributors SET github_id=123 WHERE alias='Reader1'",
    );
    assert.equal((await next(map)).status, "waiting");
    assert.equal((await run("pulse")).checks, 1);
    await db.query("UPDATE contributors SET listed=true WHERE id=$1", [savedOwner.id]);
    const example = {...body, title:"Public example"};
    const publicDraft = await run("stagePaper", {ip:"test"}, {body:example, consent:true, firstPass});
    const published = await run("requestPaper", owner, {
      body:example, token:publicDraft.url.split("#")[1], team:"Writers", consent:true,
    });
    await run("publishPaper", owner, {id:published.id, consent:true});
    assert.deepEqual((await profile()).firstPasses, [{id:published.id,title:"Public example"}]);
  },
);
