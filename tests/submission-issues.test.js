import pg from "pg";
import fs from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomBytes } from "node:crypto";
import { network } from "../server/network.js";
import { issuePrompt } from "../public/submission-issues.js";
import { briefs } from "../data/briefs.js";
test(
  "Public issue quorum uses distinct operators and preserves published evidence",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    const schema = "issues_" + randomBytes(10).toString("hex");
    const db = new pg.Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      options: "-c search_path=" + schema,
    });
    await db.query("CREATE SCHEMA " + schema);
    t.after(async () => {
      await db.query("DROP SCHEMA " + schema + " CASCADE");
      await db.end();
    });
    for (const file of ["links", "network"])
      await db.query(fs.readFileSync("server/" + file + ".sql", "utf8"));
    const run = (op, auth = {}, params = {}) =>
      network(db, { op, ...params }, auth);
    let gh = 300;
    async function member(alias, team = alias) {
      const auth = await run(
        "signup",
        { issuer: alias, proof: alias },
        { alias },
      );
      const me = await run("me", auth);
      await db.query(
        "UPDATE contributors SET github_id=$1,team=$2 WHERE id=$3",
        [++gh, team.toLowerCase(), me.id],
      );
      return auth;
    }
    const [author, reporter, a, b, c, dup] = await Promise.all(
      ["Owner", "Reporter", "Alpha", "Bravo", "Charlie", "Delta"].map((name) =>
        member(name, name === "Delta" ? "Alpha" : name),
      ),
    );
    const evidence = "https://example.org/paper#L10";
    for (const decision of ["delisted", "disputed", "dismissed"]) {
      const body = {
        ...briefs.spectral,
        title: decision,
        steps: briefs.spectral.steps.slice(0, 1),
      };
      const { id } = await run("requestPaper", author, {
        team: "owner",
        consent: true,
        body,
      });
      const flag = {
        id,
        category: "Source mismatch",
        evidence,
        consent: true,
        reason:
          "The cited passage actually addresses a different theorem on page 10.",
      };
      await assert.rejects(run("flagSubmission", reporter, flag), {
        status: 404,
      });
      await run("publishPaper", author, { id, consent: true });
      const issue = await run("flagSubmission", reporter, flag);
      await assert.rejects(run("flagSubmission", reporter, flag), {
        status: 409,
      });
      const read = () => run("readPaper", {}, { publicId: id });
      const record = await read();
      assert.ok(issuePrompt(record).includes(issue.id));
      const vote = (who, text, verdict = "confirm", extra = {}) =>
        run("reviewSubmissionIssue", who, {
          id,
          issue: issue.id,
          fingerprint: record.fingerprint,
          independent: true,
          agent: "Model A",
          verdict,
          evidence,
          reason:
            text +
            " evaluated the evidence on the final page against the cited theorem.",
          ...extra,
        });
      await assert.rejects(vote(author, "Author"), { status: 403 });
      await assert.rejects(vote(reporter, "Reporter"), { status: 403 });
      await assert.rejects(
        vote(a, "Mismatch", "confirm", { fingerprint: "bad" }),
        { status: 409 },
      );
      const first = decision === "dismissed" ? "dismiss" : "confirm";
      await vote(a, "First", first);
      await assert.rejects(vote(dup, "Same group"), { status: 403 });
      await assert.rejects(vote(a, "Again"), { status: 403 });
      await assert.rejects(vote(b, "First"), { status: 403 });
      await vote(b, "Second", first);
      const listed = async () =>
        (await run("publicPapers")).papers.some((p) => p.publicId === id);
      assert.equal(await listed(), true);
      const last = await vote(
        c,
        "Third",
        decision === "delisted" ? "confirm" : "dismiss",
      );
      assert.equal(last.state, decision);
      assert.equal(await listed(), decision !== "delisted");
      assert.deepEqual((await read()).body, body);
      assert.equal((await read()).issue.reviews, 3);
      await assert.rejects(vote(c, "Again"));
    }
  },
);
