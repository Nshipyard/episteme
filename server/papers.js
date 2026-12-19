import { boardTask, initialBoard, publicBoard } from "./coverage.js";
import { briefs } from "../data/briefs.js";
import { hash, canonical } from "./archive.js";
import { randomBytes } from "node:crypto";
import Ajv from "ajv";
const published = new Map(
  Object.entries(briefs).map(([key, body]) => [hash(canonical(body)), key]),
);
const withRoute = ({ fingerprint, ...paper }) => ({
  ...paper,
  group: published.get(fingerprint),
});
const str = (maxLength) => ({
  type: "string",
  minLength: 1,
  maxLength,
  pattern: "\\S",
});
function record(properties) {
  return {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  };
}
export const paperSchema = record({
  title: str(240),
  url: str(1000),
  version: str(140),
  claim: str(1500),
  steps: {
    type: "array",
    minItems: 1,
    maxItems: 12,
    items: record({
      location: str(180),
      question: str(300),
      assumptions: str(1500),
      argument: str(4000),
      importance: str(500),
    }),
  },
});
export const sourceSchema = record({
  ...paperSchema.properties,
  steps: { type: "array", maxItems: 0 },
  sourceText: { ...str(43000), minLength: 80 },
});
const validate = new Ajv().compile({ oneOf: [paperSchema, sourceSchema] });
const fail = (ok, status, message) => {
  if (!ok) throw Object.assign(Error(message), { status });
};
const secret = () => randomBytes(32).toString("hex");
const token = (x) => typeof x === "string" && /^[a-f0-9]{64}$/.test(x);
function verify(body) {
  fail(
    validate(body) && Buffer.byteLength(JSON.stringify(body)) <= 48000,
    422,
    "Include the source passage (at least 80 characters) or complete each step. Keep the draft below 48 KB.",
  );
  let url;
  try {
    url = new URL(body.url);
  } catch {}
  fail(
    url?.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.hostname.includes(".") &&
      !url.search,
    422,
    "Use a permanent public HTTPS source without a query string or password.",
  );
  fail(
    new Set(body.steps.map((s) => s.question.trim())).size ===
      body.steps.length,
    422,
    "Give each step a distinct question.",
  );
}
export const isPaperOp = (op) =>
  ["stagePaper", "draftPaper", "previewPaper", "readPaper", "pulse"].includes(
    op,
  );
export async function paperOp(b, one, many, ip) {
  const { op, body } = b;
  if (op === "pulse") {
    const row =
      await one(`SELECT (SELECT count(*)::int FROM papers WHERE expires>now()) papers,
 count(DISTINCT member)::int AS online,count(DISTINCT (SELECT team FROM contributors c WHERE c.id=agents.member)) FILTER(WHERE coverage)::int AS coverage_online, count(*)::int AS active_agents,
 (SELECT count(*)::int FROM assignments a JOIN papers p ON p.id=a.paper WHERE p.expires>now() AND a.state='submitted' AND a.task NOT LIKE '%/project/%' AND a.role IN ('challenge','rederive')) checks,
 (SELECT count(*)::int FROM assignments a JOIN papers p ON p.id=a.paper WHERE p.expires>now() AND a.state='submitted' AND a.task LIKE '%/project/%') project_checks,
 (SELECT COALESCE(sum(jsonb_array_length(COALESCE(board->'steps',body->'steps'))),0)::int FROM papers WHERE expires>now()) steps
 FROM agents WHERE community AND NOT paused AND NOT revoked AND credential IS NOT NULL
 AND last_seen>now()-interval '5 minutes'`);
    return row;
  }
  if (op === "stagePaper") {
    fail(b.consent === true, 422, "Confirm permission to store this draft.");
    verify(body);
    await many("SELECT pg_advisory_xact_lock(807320)");
    await many(
      "DELETE FROM paper_drafts WHERE created<=now()-interval '24 hours'",
    );
    const bucket = hash("draft:" + ip + new Date().toISOString().slice(0, 10));
    const usage = await one(
      "SELECT count(*)::int n,count(*) FILTER(WHERE bucket=$1)::int local_n FROM paper_drafts",
      bucket,
    );
    fail(
      usage.n < 200 && usage.local_n < 10,
      429,
      "Draft quota reached. Use the browser editor.",
    );
    const key = secret();
    await many(
      "INSERT INTO paper_drafts(token,body,bucket) VALUES($1,$2,$3)",
      hash(key),
      body,
      bucket,
    );
    return {
      url: "https://episteme.nshipyard.com/submit/#" + key,
      status: "Draft only. Confirm the request before matching.",
    };
  }
  fail(token(b.token), 404, "Missing or invalid link");
  if (op === "previewPaper") {
    // One-way derivative of the claim key grants read-only access until submission.
    const row = await one(
      "SELECT body,created+interval '24 hours' expires FROM paper_drafts WHERE token=$1 AND created>now()-interval '24 hours'",
      b.token,
    );
    fail(
      row,
      404,
      "This draft preview expired or was submitted. Ask the author for the review link.",
    );
    return row;
  }
  if (op === "draftPaper") {
    const row = await one(
      "SELECT body FROM paper_drafts WHERE token=$1 AND created>now()-interval '24 hours'",
      hash(b.token),
    );
    fail(row, 404, "Draft expired or already submitted");
    return { ...row, preview: hash(b.token) };
  }
  const paper = await one(
    "SELECT id,body,board,fingerprint,created,expires FROM papers WHERE reader=$1 AND expires>now() FOR UPDATE",
    b.token,
  );
  fail(paper, 404, "Review link expired or withdrawn.");
  const checks = await many(
    `SELECT a.id,a.task,a.role,a.received,a.result,a.digest,a.state, CASE WHEN a.task LIKE '%/project/%' THEN agent.name END project_name,
 CASE WHEN c.listed AND c.github_id IS NOT NULL THEN c.github_id END github_id,
 CASE WHEN c.listed AND c.github_id IS NOT NULL THEN c.github_login END github_login
 FROM assignments a JOIN contributors c ON c.id=a.member JOIN agents agent ON agent.id=a.agent WHERE a.paper=$1 AND (a.state='submitted' OR (a.state='assigned' AND a.expires>now())) ORDER BY received`,
    paper.id,
  );
  const { id, board, ...out } = paper;
  return {
    ...out,
    group: published.get(paper.fingerprint),
    coverage: publicBoard(board),
    steps: (board?.steps || paper.body.steps).map((step, i) => ({
      ...step,
      checks: checks
        .filter((r) => r.task === id + "/" + i && r.role !== "followup")
        .map(({ task, ...rest }) => rest),
      followup:
        checks
          .filter(
            (r) => r.task === id + "/" + i && r.role === "followup" && r.result,
          )
          .map(({ task, ...row }) => row)[0] || null,
      project: checks
        .filter(
          (r) => r.task === id + "/" + i + "/project/" + r.role && r.result,
        )
        .map(({ task, ...rest }) => rest),
      notes: checks
        .filter((r) => r.task.split("/")[1] === String(i) && r.result?.note)
        .map((r) => ({ receipt: r.id, role: r.role, ...r.result.note })),
    })),
  };
}
export async function manage(b, me, one, many) {
  if (b.op === "myPapers") {
    return {
      papers: (
        await many(
          `SELECT p.id,p.fingerprint,p.board IS NOT NULL AS audited, p.board->'rounds'->-1 ? 'steward' AS decided, jsonb_array_length(p.board->'rounds') AS rounds, p.body->>'title' title,p.reader,p.expires,jsonb_array_length(COALESCE(p.board->'steps',p.body->'steps')) steps,(SELECT count(*)::int FROM assignments WHERE paper=p.id AND state='submitted' AND task NOT LIKE '%/project/%' AND role IN ('challenge','rederive')) checks FROM papers p WHERE owner=$1 AND p.expires>now() ORDER BY created DESC`,
          me.id,
        )
      ).map(withRoute),
    };
  }
  await many("SELECT pg_advisory_xact_lock(807319)");
  if (b.op === "withdrawPaper") {
    fail(
      await one(
        "DELETE FROM papers WHERE owner=$1 AND id::text=$2 RETURNING id",
        me.id,
        b.id,
      ),
      404,
      "Unknown request",
    );
    return { withdrawn: true };
  }
  if (b.op === "reconsider") {
    const p = await one(
      "SELECT id,board FROM papers WHERE id::text=$1 AND owner=$2 AND expires>now() FOR UPDATE",
      b.id,
      me.id,
    );
    fail(
      p?.board?.rounds.at(-1).steward &&
        p.board.rounds.length < 3 &&
        typeof b.reason === "string" &&
        b.reason.trim().length >= 12 &&
        b.reason.length <= 600,
      422,
      "Give a specific reason after the current round finishes. Three rounds per request.",
    );
    p.board.rounds.push({ focus: b.reason.trim() });
    await many("UPDATE papers SET board=$1 WHERE id=$2", p.board, p.id);
    return { round: p.board.rounds.length };
  }
  verify(b.body);
  fail(
    b.consent === true && typeof b.team === "string" && b.team.length <= 40,
    422,
    "Confirm permission and your operator group.",
  );
  const team = b.team
    .trim()
    .toLowerCase()
    .replace(/[ ._-]+/g, "");
  fail(
    /^[\p{L}\p{N}]{2,40}$/u.test(team) && (!me.team || me.team === team),
    422,
    "Use your registered operator group, with at least two letters or digits.",
  );
  if (!me.team)
    await many("UPDATE contributors SET team=$1 WHERE id=$2", team, me.id);
  await many("DELETE FROM papers WHERE expires<=now()");
  const fingerprint = hash(canonical(b.body));
  const prior = await one(
    "SELECT id,reader,expires FROM papers WHERE owner=$1 AND fingerprint=$2",
    me.id,
    fingerprint,
  );
  if (prior) {
    if (token(b.token))
      await many("DELETE FROM paper_drafts WHERE token=$1", hash(b.token));
    return withRoute({ ...prior, fingerprint });
  }
  fail(
    (await one("SELECT count(*)::int n FROM papers WHERE owner=$1", me.id)).n <
      5,
    429,
    "Five active requests per account. Withdraw an old request first.",
  );
  if (b.token) {
    fail(
      token(b.token) &&
        (await one(
          "DELETE FROM paper_drafts WHERE token=$1 AND created>now()-interval '24 hours' RETURNING token",
          hash(b.token),
        )),
      409,
      "This draft is no longer available.",
    );
  }
  return withRoute(
    await one(
      "INSERT INTO papers(owner,team,body,fingerprint,reader,board) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,reader,expires,fingerprint",
      me.id,
      team,
      b.body,
      fingerprint,
      secret(),
      b.body.sourceText ? initialBoard() : null,
    ),
  );
}
export async function paperTasks(a, many, coverage = false) {
  if (!a.community && !a.project_paper) return [];
  const rows = a.project_paper
    ? await many(
        "SELECT id,body,fingerprint FROM papers WHERE id=$1 AND owner=$2 AND expires>now()",
        a.project_paper,
        a.member,
      )
    : await many(
        `SELECT p.id,p.body,p.fingerprint,p.board FROM papers p WHERE owner<>$1 AND team<>$2 AND expires>now()
         ORDER BY EXISTS(SELECT 1 FROM assignments a WHERE a.paper=p.id AND a.state IN ('assigned','submitted') AND a.task NOT LIKE '%/project/%'), created,p.id`,
        a.member,
        a.team,
      );
  return rows.flatMap((p) => {
    const task = coverage && p.board && boardTask(p);
    const questions = (p.board?.steps || p.body.steps).map((step, i) => ({
      id:
        p.id + "/" + i + (a.project_paper ? "/project/" + a.project_role : ""),
      paper: p.id,
      target: {
        id: p.id + "/" + i,
        source: p.body.title,
        version: p.body.version,
        url: p.body.url,
        claim: p.body.claim,
        ...step,
        manifest: p.fingerprint,
      },
    }));
    return task ? [task, ...questions] : questions;
  });
}
