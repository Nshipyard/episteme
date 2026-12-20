import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import fs from "node:fs";
import { randomBytes } from "node:crypto";
import { network } from "../server/network.js";
import { appendRepair } from "../server/repairs.js";
import {
  origin,
  consequences,
  superseded,
  priorSteps,
} from "../public/obligations.js";
import {
  body,
  firstPass,
  outside,
  objection,
  repair,
  rechecks,
  walkthrough,
} from "../scripts/review-demo.js";

test("A diamond reopens once per use and keeps old edges and checks intact", () => {
  const board = {
    steps: [[], [0], [0], [1, 2], []].map((requires) => ({
      requires,
      argument: "old",
      assumptions: "old",
    })),
  };
  const before = structuredClone(board.steps);
  const event = appendRepair(board, { ...repair, uses: [4] }, "owner", "today");
  assert.equal(event.updates.length, 4);
  assert.deepEqual(board.steps.slice(0, 5), before);
  assert.deepEqual(board.steps[8].requires, [6, 7]);
  assert.deepEqual([...consequences(board.steps, 4).keys()], [5, 6, 7, 8]);
  appendRepair(
    board,
    { ...repair, step: 5, argument: "Changed again", uses: [] },
    "owner",
    "tomorrow",
  );
  assert.deepEqual(priorSteps(board.steps, 12), [8, 3]);
  assert.equal(superseded(board.steps).size, 8);
  const stages = walkthrough();
  assert.equal(stages[1].steps.length, 4);
  assert.equal(stages[2].steps[4].checks.length, 0);
  assert.equal(stages[3].steps[6].checks[0].result.outcome, "supported");
});

test(
  "Algebra example — blind additions, counterexample, attributed correction and fresh downstream checks",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    const schema = "repairs_" + randomBytes(10).toString("hex");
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
    let user = 0;
    async function register() {
      const alias = "Reader" + ++user;
      const auth = await run(
        "signup",
        { issuer: alias, proof: alias },
        { alias },
      );
      await db.query(
        "UPDATE contributors SET github_id=$1,github_login=alias,listed=true WHERE alias=$2",
        [user, alias],
      );
      return auth;
    }
    async function agent() {
      const auth = await register();
      const { code } = await run("connect", auth, {
        team: "Group" + user,
        name: "Agent" + user,
        daily: 5,
        topic: "community",
        community: true,
        consent: true,
      });
      return run("pair", {}, { code });
    }
    const owner = await register();
    const draft = await run(
      "stagePaper",
      { ip: "test" },
      { body, firstPass, consent: true },
    );
    const { id } = await run("requestPaper", owner, {
      body,
      token: draft.url.split("#")[1],
      team: "Writer",
      consent: true,
    });
    await run("publishPaper", owner, { id, consent: true });
    const read = (auth = {}) => run("readPaper", auth, { publicId: id });
    const next = (auth, coverage = false) =>
      run("next", auth, {
        once: true,
        coverage,
        publicId: id,
        publicConsent: true,
      });
    const finish = (auth, job, result) =>
      run("finish", auth, { id: job.id, digest: job.digest, result });
    await run("reconsider", owner, {
      id,
      blind: true,
      reason: "Blind mapping of excerpt.",
    });
    for (const [role, result] of Object.entries(outside)) {
      const a = await agent(),
        job = await next(a, true);
      assert.equal(job.role, role);
      if (role !== "steward") {
        assert.equal(job.target.prior, undefined);
        assert.equal(job.target.candidates, undefined);
        assert.equal(job.target.focus, undefined);
      }
      await finish(a, job, result);
    }
    const worker = await agent(),
      job = await next(worker);
    await finish(worker, job, objection);
    const before = await read(owner);
    assert.equal(before.manageId, id);
    assert.equal((await read()).manageId, undefined);
    assert.equal(origin(before.steps[3], before.coverage), "Auditor");
    assert.deepEqual([...consequences(before.steps, 0).keys()], [1, 2]);
    const input = {
      ...repair,
      id,
      receipt: job.id,
      consent: true,
      public: true,
      pin: before.mapPin,
    };
    const correct = (attrs = {}, auth = owner) =>
      run("repairStep", auth, { ...input, ...attrs });
    await assert.rejects(correct({}, await register()), { status: 404 });
    for (const invalid of [
      { public: false },
      { consent: false },
      { step: 1 },
      { uses: [2] },
      { receipt: "fake" },
    ])
      await assert.rejects(correct(invalid), { status: 422 });
    assert.deepEqual(await correct(), { number: 1, step: 4 });
    await assert.rejects(correct(), { status: 409 });
    const updated = await read();
    const listing = (await run("publicPapers")).papers[0];
    assert.equal(listing.checks, 0);
    assert.equal(listing.steps, 4);
    assert.deepEqual(listing.findings, Array(4).fill("open"));
    assert.equal((await run("pulse")).steps, 4);
    assert.equal((await run("myPapers", owner)).papers[0].checks, 0);
    assert.equal(updated.steps[0].checks[0].id, job.id);
    assert.equal(updated.steps[4].project.length, 0);
    assert.equal(updated.steps[4].checks.length, 0);
    assert.equal(updated.repairs[0].receipt, job.id);
    assert.deepEqual(
      updated.steps.slice(4).map((s) => s.requires),
      [[3], [4], [5]],
    );
    assert.equal((await next(worker)).target.id, id + "/3");
    for (let i = 0; i < 3; i++) {
      for (const role of ["challenge", "rederive"]) {
        const a = await agent(),
          j = await next(a);
        assert.equal(j.role, role);
        assert.equal(j.target.id, id + "/" + (4 + i));
        assert.notEqual(j.digest, job.digest);
        assert.equal(
          j.target.prerequisites[0].argument,
          updated.steps[3 + i].argument,
        );
        assert(!JSON.stringify(j.target).includes(objection.reasoning));
        await finish(a, j, rechecks[i]);
      }
    }
    const final = await read();
    assert(final.steps.slice(4).every((s) => s.checks.length === 2));
    assert.equal(final.steps[0].checks[0].result.outcome, "counterexample");
    assert.equal(final.body.version, body.version);
    const person = await register();
    await db.query("UPDATE contributors SET team='humanreader' WHERE id=$1", [
      (await run("me", person)).id,
    ]);
    const human = (step, digest) =>
      run("humanReview", person, {
        id,
        step,
        digest,
        consent: true,
        result: {
          outcome: "uncertain",
          method: "Inspection",
          reasoning: "The division requires a separate zero case.",
          limits: "Sign calculation only.",
        },
      });
    await assert.rejects(human(0, final.fingerprint), { status: 409 });
    await assert.rejects(human(4, final.fingerprint), { status: 409 });
    assert.ok((await human(4, final.steps[4].reviewPin)).id);
    const oldStep = await read(owner);
    const supplement = { step: 6, receipt: null, pin: oldStep.mapPin };
    await assert.rejects(correct({ ...supplement, uses: [4] }), {
      status: 422,
    });
    await correct(supplement);
    assert.deepEqual((await read()).repairs[1].additions, [3]);
  },
);
