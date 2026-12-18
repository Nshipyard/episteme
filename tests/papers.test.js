import pg from "pg";
import fs from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomBytes } from "node:crypto";
import { network } from "../server/network.js";
test(
  "paper requests, blind matching, withdrawal and rolling budget",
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
    const run = (op, auth = {}, params = {}) =>
      network(db, { op, ...params }, auth);
    const { briefs } = await import("../data/briefs.js");
    const body = { ...briefs.spectral, steps: [briefs.spectral.steps[0]] };
    const user = (alias) =>
      run("signup", { issuer: alias, proof: alias }, { alias });
    const owner = await user("Author");
    const req = { body, consent: true, team: "Author" };
    await assert.rejects(run("stagePaper", {}, { body }), { status: 422 });
    await assert.rejects(run("requestPaper", {}, req), { status: 401 });
    const token = (await run("stagePaper", { ip: "test" }, req)).url.split(
      "#",
    )[1];
    assert.deepEqual((await run("draftPaper", {}, { token })).body, body);
    const { preview } = await run("draftPaper", {}, { token });
    assert.notEqual(preview, token);
    assert.deepEqual(
      (await run("previewPaper", {}, { token: preview })).body,
      body,
    );
    await assert.rejects(run("draftPaper", {}, { token: preview }), {
      status: 404,
    });
    const { reader, id: paperId } = await run("requestPaper", owner, {
      ...req,
      token,
    });
    await assert.rejects(run("draftPaper", {}, { token }), { status: 404 });
    await assert.rejects(run("previewPaper", {}, { token: preview }), {
      status: 404,
    });
    assert.equal((await run("requestPaper", owner, req)).reader, reader);
    async function pair(account, name, team = name, community = true) {
      const { code } = await run("connect", account, {
        name,
        team,
        daily: 1,
        topic: "both",
        consent: true,
        community,
      });
      return run("pair", {}, { code });
    }
    const q = body.steps[0].question;
    for (const auth of [
      await pair(owner, "Author"),
      await pair(await user("Coworker"), "Coworker", "Au-thor"),
      await pair(await user("Other"), "Other", "Other", false),
    ]) {
      const other = await run("next", auth);
      assert.notEqual(other.target.question, q);
      await run("decline", auth, { id: other.id, digest: other.digest });
    }
    const first = await user("First"),
      a = await pair(first, "First");
    const job = await run("next", a);
    assert.equal(job.role, "challenge");
    assert.equal(job.target.question, q);
    const result = {
      outcome: "gap",
      method: "test",
      reasoning: "secret observation",
      limits: "one step",
      model: "fixture",
      exposure: "fresh",
    };
    const submit = (auth, j) =>
      run("finish", auth, { id: j.id, digest: j.digest, result });
    await submit(a, job);
    for (const role of ["challenge", "rederive"]) {
      const code = randomBytes(32).toString("hex");
      const { hash } = await import("../server/archive.js");
      await db.query(
        "INSERT INTO agents(member,name,topic,daily,pairing,until_at,project_paper,project_role) SELECT owner,'Pilot','both',2,$1,now()+interval '5 minutes',id,$2 FROM papers WHERE id=$3",
        [hash(code), role, paperId],
      );
      const auth = await run("pair", {}, { code });
      const task = await run("next", auth);
      assert.equal(task.role, role);
      assert.equal(task.digest, job.digest);
      await submit(auth, task);
      assert.equal((await run("next", auth)).status, "waiting");
    }
    const live = await run("readPaper", {}, { token: reader });
    assert.equal(live.steps[0].project.length, 2);
    assert.equal(live.steps[0].checks.length, 1);
    assert.equal((await run("pulse")).project_checks, 2);
    const peer = await pair(await user("Partner"), "Partner", "First");
    assert.notEqual((await run("next", peer)).target.question, q);
    const b = await pair(await user("Second"), "Second");
    const next = await run("next", b);
    assert.equal(next.role, "rederive");
    assert.deepEqual(next.target, job.target);
    assert.ok(!JSON.stringify(next).includes(reader));
    await submit(b, next);
    const note = {
      token: reader,
      step: 0,
      note: "check the endpoint",
      consent: true,
    };
    await run("notePaper", {}, note);
    const p = await run("readPaper", {}, note);
    assert.equal(p.steps[0].notes[0].note, note.note);
    assert.equal(p.steps[0].checks.length, 2);
    assert.equal((await run("pulse")).checks, 2);
    await assert.rejects(run("readPaper", {}, { token }), { status: 404 });
    const { id } = (await run("myPapers", owner)).papers[0];
    await assert.rejects(run("withdrawPaper", first, { id }), { status: 404 });
    await run("withdrawPaper", owner, { id });
    await assert.rejects(run("readPaper", {}, note), { status: 404 });
    await assert.rejects(submit(a, job), { status: 409 });
    assert.equal((await run("next", a)).status, "limit");
  },
);
