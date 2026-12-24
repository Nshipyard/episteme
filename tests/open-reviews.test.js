import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import fs from "node:fs";
import { randomBytes } from "node:crypto";
import { network } from "../server/network.js";
import { sourceKey } from "../server/open-reviews.js";
import { curatedTasks } from "../server/public-steps.js";
import { briefs } from "../data/briefs.js";

const url =
  "https://github.com/sample/math/blob/" + "a".repeat(40) + "/proof.pdf";
const step = {
  location: "Lemma 1",
  question: "Does the bound hold?",
  assumptions: "Real x",
  argument: "Square the difference",
  importance: "Used in the conclusion",
};
const body = {
  title: "Example",
  authors: "Source Author",
  url,
  version: "v1",
  claim: "A bound",
  steps: [step],
};
const result = {
  model: "Example agent",
  method: "Algebra",
  reasoning: "A real square is nonnegative.",
  outcome: "supported",
  limits: "Only lemma 1",
  exposure: "fresh",
};
const submission = {
  op: "publishReview",
  body,
  publicConsent: true,
  results: [result],
};
test("work identity uses source and revision, never the review text", () => {
  assert.equal(
    sourceKey(body),
    sourceKey({
      url:
        url
          .replace("github.com", "raw.githubusercontent.com")
          .replace("/blob", "") + "#L4",
      version: "abc",
    }),
  );
  assert.equal(
    sourceKey({ url: "https://arxiv.org/abs/1234.12345v1" }),
    sourceKey({ url: "https://arxiv.org/pdf/1234.12345v1.pdf" }),
  );
  assert.notEqual(
    sourceKey(body),
    sourceKey({ ...body, url: url.replace("proof", "other") }),
  );
});
test(
  "public reports converge by source, keep separate evidence, and respect private records",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    const schema = "open_" + randomBytes(8).toString("hex");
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
    const raw = (b, auth = {}) => network(db, b, auth);
    const auth = await raw(
      { op: "signup", alias: "Reader" },
      { issuer: "Reader", proof: "Reader" },
    );
    const issue = (scope = "paper") => raw({ op: "reviewCode", scope }, auth);
    const run = async (b, session = {}) => {
      if (b.op !== "publishReview") return raw(b, session);
      const scope = b.stepPin
        ? "step:" + b.stepPin
        : b.taskReport
          ? "task:" + b.taskReport.task
          : "paper";
      return raw({ ...b, reviewCode: (await issue(scope)).code });
    };
    // Simulate simultaneous first reads on the previous production schema.
    await db.query(
      "DROP TABLE open_reviews; ALTER TABLE papers DROP COLUMN public_source_key",
    );
    await Promise.all([
      run({ op: "publicPapers" }),
      run({ op: "publicPapers" }),
    ]);
    await assert.rejects(raw(submission), { status: 401 });
    await assert.rejects(raw({ op: "reviewCode", scope: "paper" }), {
      status: 401,
    });
    await assert.rejects(issue(), { status: 403 });
    await db.query(
      "UPDATE contributors SET github_login='reader', github_id=123 WHERE alias='Reader'",
    );
    assert.deepEqual(await raw({ op: "reviewCode", checkOnly: true }, auth), {
      login: "reader",
    });
    const taskReport = JSON.parse(fs.readFileSync("dist/valid.json", "utf8"));
    const task = { op: "publishReview", publicConsent: true, taskReport };
    await assert.rejects(run({ ...task, publicConsent: false }), {
      status: 403,
    });
    await assert.rejects(
      run({ ...task, taskReport: { ...taskReport, manifest: "invalid" } }),
      { status: 422 },
    );
    const reviewCode = (await issue("task:sqrt-1")).code;
    const request = { ...task, reviewCode };
    await assert.rejects(raw({ ...request, reviewer: "@someone" }), {
      status: 422,
    });
    await assert.rejects(raw({ ...submission, reviewCode }), { status: 403 });
    const receipt = await raw(request);
    assert.equal((await raw(request)).reviewId, receipt.reviewId);
    await assert.rejects(
      raw({ ...request, taskReport: { ...taskReport, method: "other" } }),
      { status: 409 },
    );
    assert.equal((await run(task)).reviewId, receipt.reviewId);
    const example = await run({ op: "curatedChecks", group: "example" });
    assert.equal(example.openReviews.length, 1);
    assert.deepEqual(example.openReviews[0].report.github, {
      github_id: "123",
      github_login: "reader",
    });
    assert.ok(!JSON.stringify(example).includes(reviewCode));
    assert.deepEqual(example.openReviews[0].report.taskReport, taskReport);
    const pinned = {
      op: "publishReview",
      publicConsent: true,
      group: "riemann",
      stepPin: curatedTasks("riemann")[3].pin,
      results: [result],
    };
    await assert.rejects(run({ ...pinned, stepPin: "invalid" }), {
      status: 422,
    });
    await assert.rejects(
      run({
        ...submission,
        body: { ...body, steps: [{ ...step, argument: "" }] },
      }),
      /steps\/0\/argument/,
    );
    const published = await run(pinned);
    assert.equal(
      published.reviewUrl,
      published.url + "#review-" + published.reviewId,
    );
    const check = await run({ op: "curatedChecks", group: "riemann" });
    assert.equal(check.openReviews[0].report.stepPin, pinned.stepPin);
    const privatePaper = await run(
      { op: "requestPaper", consent: true, body },
      auth,
    );
    await assert.rejects(run({ ...submission, publicConsent: false }), {
      status: 403,
    });
    await assert.rejects(run({ ...submission, results: [] }), { status: 422 });
    await assert.rejects(
      run({
        ...submission,
        body: { ...body, url: "https://github.com/sample/math" },
      }),
      { status: 422 },
    );
    const second = {
      ...submission,
      body: { ...body, claim: "Different scope", url: url + "#page=2" },
      results: [
        { ...result, outcome: "uncertain", reasoning: "Domain unclear." },
      ],
    };
    const [a, b, retry] = await Promise.all([
      run(submission),
      run(second),
      run(submission),
    ]);
    assert.equal(a.url, b.url);
    assert.equal(a.reviewId, retry.reviewId);
    assert.notEqual(a.reviewId, b.reviewId);
    assert.notEqual(a.publicId, privatePaper.id);
    const page = await run({ op: "readPaper", publicId: a.publicId });
    assert.equal(page.openReviews.length, 2);
    assert.equal(page.body.authors, body.authors);
    assert.deepEqual(page.steps[0].checks, []);
    assert.equal(page.reader, undefined);
    assert.ok(!JSON.stringify(page).includes(privatePaper.reader));
    assert.equal((await run({ op: "publicPapers" })).papers.length, 1);
    assert.equal(
      (await run({ op: "readPaper", token: privatePaper.reader })).published_at,
      null,
    );
    const signed = await run(
      { op: "requestPaper", body, consent: true, publicConsent: true },
      auth,
    );
    assert.equal(signed.publicId, a.publicId);
    assert.equal(signed.reused, true);
    const other = await run(
      {
        op: "requestPaper",
        body: { ...body, url: "https://example.org/work.pdf" },
        consent: true,
        publicConsent: true,
      },
      auth,
    );
    const manual = await run({ op: "readPaper", publicId: other.publicId });
    assert.equal(manual.expires, null);
    assert.deepEqual(manual.openReviews, []);
    const next = await run({
      ...submission,
      body: { ...body, url: url.replace("a".repeat(40), "b".repeat(40)) },
    });
    assert.notEqual(next.url, a.url);
    const known = await run({
      ...submission,
      body: {
        ...body,
        url: briefs.spectral.url,
        version: briefs.spectral.version,
      },
    });
    assert.equal(known.group, "spectral");
    assert.equal(
      (await run({ op: "curatedChecks", group: "spectral" })).openReviews
        .length,
      1,
    );
    await db.query("UPDATE papers SET delisted_at=now() WHERE id=$1", [
      a.publicId,
    ]);
    await assert.rejects(run(submission), { status: 409 });
    const stale = await issue();
    await raw({ op: "logout" }, auth);
    await assert.rejects(raw({ ...submission, reviewCode: stale.code }), {
      status: 401,
    });
  },
);

test("the built site offers public review prompts on every task", () => {
  const agent = JSON.parse(fs.readFileSync("dist/agent.json", "utf8"));
  assert.equal(agent.publicTaskReport.body.op, "publishReview");
  assert.equal(agent.publicTaskReport.body.publicConsent, true);
  assert.equal(agent.publicTaskReport.endpoint, agent.endpoint);
  const files = fs.readdirSync("dist", { recursive: true });
  const tasks = files.filter((f) => /^tasks\/[^/]+\/agent\.txt$/.test(f));
  assert.ok(tasks.length);
  for (const task of tasks) {
    const text = fs.readFileSync("dist/" + task, "utf8");
    assert.match(text, /"op":"publishReview","publicConsent":true/);
    assert.doesNotMatch(text, /api\/intake/);
  }
  for (const path of files.filter((f) => /\.(html|js)$/.test(f))) {
    const text = fs.readFileSync("dist/" + path, "utf8");
    assert.doesNotMatch(
      text,
      /\b(private review|review privately|submit unlisted report|share an unlisted review link)\b/i,
      path,
    );
  }
});
