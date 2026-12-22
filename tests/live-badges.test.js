import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { scopeFor } from "../scripts/badges.js";
import pairs from "../data/records-v2.json" with { type: "json" };
import {
  statementStatus,
  resolveBadge,
  paperStatus,
  liveSvg,
  serveBadge,
} from "../server/badges.js";
import { embed } from "../public/badge-embed.js";

const { entry } = scopeFor(pairs[0]);
import { checked } from "../scripts/badge-preview/fixture.js";
test("Exact public comparisons change without changing the embed", () => {
  const pair = checked(entry),
    release = pair.proof.publicBadge;
  const status = () => statementStatus(entry, pair).state;
  assert.equal(status(), "reviewed");
  release.approved = false;
  assert.equal(status(), "open");
  release.approved = true;
  pair.proof.fields.C8.group = pair.proof.authorGroup;
  assert.equal(status(), "open");
  pair.proof.fields.C8.group = "Other group";
  pair.proof.fields.D4.disputed = true;
  assert.equal(status(), "disputed");
  pair.proof.fields.D4.disputed = false;
  release.revision = "https://example.org/v2";
  assert.equal(status(), "newer");
  pair.proof.fields.D4.disputed = true;
  assert.equal(status(), "disputedNewer");
  assert.equal(statementStatus(entry, pair).revision, release.revision);
  pair.proof.fields.C2.value += "changed";
  assert.equal(status(), "unavailable");
  const snippet = embed(
    "https://example.org",
    "/s/" + entry.id + "/",
    entry.id,
    true,
  );
  assert.ok(snippet.HTML.includes("badge-refresh.js"));
  assert.ok(snippet.Markdown.includes("/api/badge?key=" + entry.id));
  assert.doesNotMatch(snippet.HTML, /reviewed|disputed|verified/i);
});
test("Repairs retire old objections and require a new review", () => {
  const paper = {
    fingerprint: "p",
    steps: [{}],
    checks: [{ i: 0, outcome: "gap" }],
  };
  assert.equal(paperStatus(paper).state, "disputed");
  paper.steps.push({
    replaces: 0,
    repair: 1,
    requires: [],
    argument: "updated",
  });
  assert.equal(paperStatus(paper).state, "revised");
  paper.checks.push({
    i: 1,
    outcome: "supported",
    independent: true,
    digest: "p",
  });
  assert.equal(paperStatus(paper).state, "revised");
});
test("No cache and neutral fallback on failure", async () => {
  const headers = {};
  let body;
  await serveBadge(
    {
      query() {
        throw Error("private");
      },
    },
    randomUUID(),
    false,
    { setHeader: (k, v) => (headers[k] = v), end: (x) => (body = x) },
  );
  assert.match(headers["Cache-Control"], /no-store/);
  assert.equal(body, liveSvg("unavailable"));
  assert.doesNotMatch(body, /private/);
});
test(
  "One ID reflects database changes and stops reporting delisted records",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    const db = new pg.Client({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    await db.connect();
    await db.query("BEGIN");
    t.after(async () => {
      await db.query("ROLLBACK");
      await db.end();
    });
    const schema = "badge_" + randomUUID().replaceAll("-", "");
    await db.query(
      "CREATE SCHEMA " + schema + "; SET LOCAL search_path=" + schema,
    );
    for (const name of ["links", "network", "records"])
      await db.query(readFileSync("server/" + name + ".sql", "utf8"));
    const pair = checked(entry);
    const state = async (key) => (await resolveBadge(db, key, [entry])).state;
    assert.equal(await state(entry.id), "open");
    await db.query("INSERT INTO problem_records VALUES($1,$2)", [
      pair.problem.id,
      pair.problem,
    ]);
    await db.query("INSERT INTO proof_records VALUES($1,$2,$3)", [
      pair.proof.id,
      pair.problem.id,
      pair.proof,
    ]);
    assert.equal(await state(entry.id), "reviewed");
    pair.proof.fields.D4.disputed = true;
    await db.query("UPDATE proof_records SET record=$1", [pair.proof]);
    assert.equal(await state(entry.id), "disputed");
    const [owner, reviewer, editor] = [
      randomUUID(),
      randomUUID(),
      randomUUID(),
    ];
    for (const user of [owner, reviewer, editor])
      await db.query(
        "INSERT INTO contributors(id,identity_hash) VALUES($1,$2)",
        [user, user],
      );
    const id = randomUUID(),
      check = randomUUID();
    await db.query(
      "INSERT INTO papers(id,owner,team,body,fingerprint,reader) VALUES($1,$2,'author',$3,'pin','private')",
      [id, owner, { steps: [{}, {}] }],
    );
    assert.equal(await state(id), "unavailable");
    await db.query("UPDATE papers SET published_at=now()");
    assert.equal(await state(id), "open");
    await db.query(
      "INSERT INTO assignments(id,member,team,task,digest,role,paper,operator_github,state,result) VALUES($1,$2,'other',$3,'pin','human',$4,22,'submitted',$5)",
      [
        check,
        reviewer,
        id + "/0",
        id,
        {
          outcome: "supported",
          reasoning: "Reasoning",
          artifact: "https://example.org/artifact",
        },
      ],
    );
    assert.equal(await state(id), "reported");
    await db.query(
      "INSERT INTO review_log(id,paper,author,reviewer,digest,received,kind,eligible) VALUES($1,$2,$3,$4,'pin',now(),'human',true)",
      [check, id, owner, reviewer],
    );
    await db.query(
      "INSERT INTO credit_events(member,event,amount,paper,review,checker) VALUES($1,'earned',1,$2,$3,$4)",
      [reviewer, id, check, editor],
    );
    assert.equal(await state(id), "step");
    await db.query(
      "INSERT INTO submission_issues(paper,reporter,github,team,category,reason,evidence) VALUES($1,$2,1,'test','test','test','test')",
      [id, editor],
    );
    assert.equal(await state(id), "disputed");
    await db.query("UPDATE submission_issues SET state='dismissed'");
    await db.query(
      "INSERT INTO papers(owner,team,body,fingerprint,reader,published_at) VALUES($1,'author',$2,'pin2','secret',now())",
      [owner, { steps: [{}], previous: id }],
    );
    assert.equal(await state(id), "newer");
    await db.query("UPDATE papers SET delisted_at=now()");
    assert.equal(await state(id), "unavailable");
  },
);
