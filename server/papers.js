import { openReviews, publishReview } from "./open-reviews.js";
import { stepPin } from "./public-steps.js";
import { repairPaper, reviewPin } from "./repairs.js";
import { inputsFor, superseded } from "../public/obligations.js";
import {validPriorArt} from "../public/protocol.js";
import {debit} from "./credits.js";
import { erdosRecord } from "../public/erdos.js";
import { issueStatus } from "./submission-issues.js";
import { people } from "../public/bibliography.js";
import { decisions } from "./editorial.js";
import { sourceBytes, sourceChunk } from "./sources.js";
import { archiveLimit, checkExcerpt, sourceScope } from "../public/source-pin.js";
import { draftLimit, requestLimit } from "../public/proof-source.js";
import { finding } from "../public/findings.js";
import { validateCheck } from "./check.js";
import { boardRoles, recordRole } from "./coverage.js";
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
  ...(paper.published_at ? {publicId:paper.id,expires:null} : {}),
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
  sourceText: { ...str(draftLimit), minLength: 80 },
});
Object.assign(sourceSchema.properties,{
  archive:record({url:str(1000),commit:str(64),sha256:{type:"string",pattern:"^[a-f0-9]{64}$"},bytes:{type:"integer",minimum:1,maximum:archiveLimit}}),
  theorem:str(500),omissions:str(8192),
});
// Optional for drafts and published records created before bylines.
for (const schema of [paperSchema, sourceSchema])
  Object.assign(schema.properties, {
    priorArt:str(4000), authors:str(2000), abstract:str(5000), pdf:str(1000),
    publicationDate:{...str(10),pattern:"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"},
    previous:{...str(36),pattern:"^[a-f0-9-]{36}$"},
  });
const validatePaper = new Ajv().compile(paperSchema);
const validateSource = new Ajv().compile(sourceSchema);
const fail = (ok, status, message) => {
  if (!ok) throw Object.assign(Error(message), { status });
};
const secret = () => randomBytes(32).toString("hex");
const token = (x) => typeof x === "string" && /^[a-f0-9]{64}$/.test(x);
function verify(body) {
  const validate = body && Object.hasOwn(body, "sourceText") ? validateSource : validatePaper;
  if (!validate(body)) {
    const {instancePath, params, message} = validate.errors[0];
    const field = params.missingProperty || params.additionalProperty;
    fail(false, 422, "body" + instancePath + (field ? "/" + field : "") + " " + message);
  }
  fail(Buffer.byteLength(JSON.stringify(body)) <= (body.sourceText ? requestLimit : 48000),
    422, "Excerpts allow 512 KiB of UTF-8 and manual steps allow 48 KB.");
  try { checkExcerpt(body); } catch(e) { fail(false,422,e.message); }
  fail(!body.priorArt||validPriorArt(body.priorArt),422,"Prior art requires a dated citation or searched, none found followed by source | exact query on each line.");
  const proof = erdosRecord(body.url);
  if (proof && body.sourceText && hash(body.sourceText) === proof.digest) {
    fail(body.version === proof.version && body.authors === proof.credit &&
      !body.title.includes(proof.file.slice(0,-5)),422,
      "Check the pinned commit, credited contributors and descriptive title against " + proof.result);
  }
  try { people(body.authors); } catch(e) { fail(false,422,e.message); }
  if(body.publicationDate) {
    const d=new Date(body.publicationDate);
    fail(Number.isFinite(+d)&&d.toISOString().startsWith(body.publicationDate),422,"Invalid publication date.");
  }
  if(body.pdf) {
    let pdf;
    try { pdf=new URL(body.pdf); } catch {}
    fail(pdf?.protocol==="https:" && !pdf.username && !pdf.password && !pdf.search && pdf.hostname.includes("."),422,"Use a permanent public HTTPS manuscript link.");
  }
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
// A local pass can seed questions, but cannot write to the community ledger.
export function authorBoard(body, results) {
  fail(
    body.sourceText && results && typeof results === "object",
    422,
    "Supply the original source and first pass.",
  );
  const board = initialBoard(),
    p = { board, body, id: "author", fingerprint: hash(canonical(body)) };
  board.rounds[0].author = true;
  for (const role of boardRoles)
    recordRole(p, { task: "author/board/1", role }, results[role]);
  fail(
    board.steps.length > 0 &&
      board.steps.length <= 12 &&
      Object.keys(results).length === 3 + 2 * board.steps.length,
    422,
    "Include both checks for every admitted step.",
  );
  board.local = board.steps.map((_, i) =>
    ["challenge", "rederive"].map((role) => {
      const result = results[role + i];
      validateCheck(result, true);
      return { role, project_name: "Initial review agent", result };
    }),
  );
  return board;
}
// Current totals exclude every superseded target while keeping the original
// indices for reports, agent leases and permanent step links.
const retiredIndices = `ARRAY(SELECT (s->>'replaces')::int FROM jsonb_array_elements(p.board->'steps') s WHERE s ? 'replaces')`;
const currentCheck = `split_part(a.task,'/',2) <> ALL((${retiredIndices})::text[])`;
const currentCount = `jsonb_array_length(COALESCE(p.board->'steps',p.body->'steps')) - cardinality(${retiredIndices})`;
export const isPaperOp = (op) =>
  ["publishReview", "sourceChunk", "stagePaper", "draftPaper", "previewPaper", "readPaper", "publicPapers", "pulse"].includes(
    op,
  );
export async function paperOp(b, one, many, ip, sid, identity) {
  const { op, body } = b;
  if (op === "publishReview") return publishReview(b,one,many,ip,verify,null,identity);
  if (op === "sourceChunk") return sourceChunk(b,one);
  if (op === "publicPapers") {
    const papers = await many(`SELECT id AS "publicId", (SELECT count(*)::int FROM open_reviews WHERE paper=p.id) AS "reviewCount", body->>'title' title, body->>'version' version, body->>'authors' authors, body->>'url' url, body->>'previous' previous, published_at,
      ${retiredIndices} AS retired,jsonb_array_length(COALESCE(board->'steps',body->'steps')) steps,
      (SELECT count(*)::int FROM assignments a WHERE a.paper=p.id AND ${currentCheck} AND state='submitted' AND role IN ('challenge','rederive') AND task NOT LIKE '%/project/%') checks
      ,ARRAY(SELECT jsonb_path_query_array(pair,'$[*].result.outcome') FROM jsonb_array_elements(board->'local') pair) AS local,
      (SELECT jsonb_agg(jsonb_build_array(split_part(a.task,'/',2),CASE WHEN a.role='human' AND a.result->>'outcome'='supported' THEN 'human' ELSE a.result->>'outcome' END)) FROM assignments a WHERE a.paper=p.id AND state='submitted' AND role IN ('challenge','rederive','followup','human')) AS reports
      FROM papers p WHERE published_at IS NOT NULL AND delisted_at IS NULL ORDER BY published_at DESC`);
    return {papers:papers.map(({local,reports,retired,...p})=>({...p,steps:p.steps-retired.length,findings:Array.from({length:p.steps},(_,i)=>finding([...(local[i]||[]),...(reports||[]).filter(([step])=>Number(step)===i).map(([,outcome])=>outcome)])).filter((_,i)=>!retired.includes(i))}))};
  }
  if (op === "pulse") {
    const row =
      await one(`SELECT (SELECT count(*)::int FROM papers WHERE expires>now()) papers,
 count(DISTINCT member)::int AS online,count(DISTINCT (SELECT team FROM contributors c WHERE c.id=agents.member)) FILTER(WHERE coverage)::int AS coverage_online, count(*)::int AS active_agents,
 (SELECT count(*)::int FROM assignments a JOIN papers p ON p.id=a.paper WHERE p.expires>now() AND ${currentCheck} AND a.state='submitted' AND a.task NOT LIKE '%/project/%' AND a.role IN ('challenge','rederive')) checks,
 (SELECT count(*)::int FROM assignments a JOIN papers p ON p.id=a.paper WHERE p.expires>now() AND a.state='submitted' AND a.task LIKE '%/project/%') project_checks,
 (SELECT COALESCE(sum(${currentCount}),0)::int FROM papers p WHERE expires>now()) steps
 FROM agents WHERE community AND EXISTS(SELECT 1 FROM contributors c WHERE c.id=agents.member AND c.github_id IS NOT NULL) AND NOT paused AND NOT revoked AND credential IS NOT NULL
 AND last_seen>now()-interval '5 minutes'`);
    return row;
  }
  if (op === "stagePaper") {
    fail(b.consent === true, 422, "Confirm permission to store this draft.");
    verify(body);
    const local =
      b.firstPass === undefined ? null : authorBoard(body, b.firstPass);
    const content=await sourceBytes(body);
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
      "INSERT INTO paper_drafts(token,body,bucket,local_board) VALUES($1,$2,$3,$4)",
      hash(key),
      body,
      bucket,
      local,
    );
    if(content) await many("INSERT INTO paper_sources(draft,digest,content) VALUES($1,$2,$3)",hash(key),body.archive.sha256,content);
    return {
      url: "https://episteme.nshipyard.com/submit/#" + key,
      ...(local ? { findingsUrl: "https://episteme.nshipyard.com/research/#preview-" + hash(key) } : {}),
      status: "Draft only. Confirm the request before matching.",
    };
  }
  const publicRead = op === "readPaper" && typeof b.publicId === "string" && /^[0-9a-f-]{36}$/.test(b.publicId);
  fail(publicRead || token(b.token), 404, "Missing or invalid link");
  if (op === "previewPaper") {
    // One-way derivative of the claim key grants read-only access until submission.
    const row = await one(
      "SELECT body,local_board,created+interval '24 hours' expires FROM paper_drafts WHERE token=$1 AND created>now()-interval '24 hours'",
      b.token,
    );
    fail(
      row,
      404,
      "This draft preview expired or was submitted. Ask the uploader for the review link.",
    );
    const { local_board, ...draft } = row;
    if (local_board)
      return {
        ...draft,
        coverage: publicBoard(local_board),
        steps: local_board.steps.map((q, i) => ({
          ...q,
          checks: [],
          project: local_board.local[i].map(x => ({ ...x, project_name: "Initial review agent" })),
        })),
      };
    return draft;
  }
  if (op === "draftPaper") {
    const row = await one(
      "SELECT body,local_board IS NOT NULL AS local FROM paper_drafts WHERE token=$1 AND created>now()-interval '24 hours'",
      hash(b.token),
    );
    fail(row, 404, "Draft expired or already submitted");
    return { ...row, preview: hash(b.token) };
  }
  const paper = await one(
    `SELECT id,body,board,fingerprint,created,published_at,CASE WHEN published_at IS NULL THEN expires END expires FROM papers WHERE ${publicRead ? "id::text=$1 AND published_at IS NOT NULL" : "reader=$1"} AND expires>now() FOR UPDATE`,
    publicRead ? b.publicId : b.token,
  );
  fail(paper, 404, "Review link expired or withdrawn.");
  const checks = await many(
    `SELECT a.id,a.task,a.role,a.received,a.result,a.digest,a.state, CASE WHEN a.task LIKE '%/project/%' THEN agent.name END project_name,
 CASE WHEN a.show_credit AND c.listed AND c.github_id=a.operator_github THEN c.id END profile_id,
 CASE WHEN a.show_credit AND c.listed AND c.github_id=a.operator_github THEN c.github_id END github_id,
 CASE WHEN a.show_credit AND c.listed AND c.github_id=a.operator_github THEN c.github_login END github_login
 FROM assignments a JOIN contributors c ON c.id=a.member LEFT JOIN agents agent ON agent.id=a.agent WHERE a.paper=$1 AND (a.state='submitted' OR (a.state='assigned' AND a.expires>now())) ORDER BY received`,
    paper.id,
  );
  const { id, board, ...out } = paper;
  const credit =
    // Older attachments omitted the flag. The matching, currently listed
    // account is still required, and explicit opt-outs always win.
    board?.local && (board.credit ?? board.attached)
      ? await one(
          "SELECT c.id AS profile_id,c.github_id,c.github_login FROM papers p JOIN contributors c ON c.id=p.owner WHERE p.id=$1 AND c.github_id=p.author_github AND c.listed",
          id,
        )
      : null;
  const coverage = publicBoard(board);
  for (const [i, r] of (coverage || []).entries()) {
    for (const t of r.receipts) {
      const receipt = checks.find(
        (c) =>
          c.task === id + "/board/" + (i + 1) && c.role === t.role && c.result,
      );
      if (r.author && credit) Object.assign(t, credit);
      if (receipt)
        Object.assign(t, {
          profile_id: receipt.profile_id,
          github_id: receipt.github_id,
          github_login: receipt.github_login,
          received: receipt.received,
          id: receipt.id,
        });
    }
  }
  return {
    ...out,
    ...(!paper.published_at && board?.attached ? {
      firstPassAttached: board.attached, assessment: board.assessment,
    } : {}),
    ...(token(sid) && await one("SELECT 1 FROM network_sessions s JOIN papers p ON p.owner=s.member WHERE p.id=$1 AND s.sid=$2 AND s.expires>now() AND p.delisted_at IS NULL",id,hash(sid)) ?
       {manageId:id,mapPin:hash(canonical([paper.fingerprint,board?.steps || paper.body.steps.map(s=>({...s,requires:[]}))]))}:{}),
    repairs: (board?.repairs||[]).map(({by,...r})=>r),
    activity:await many(`SELECT created,event,amount,NULL AS reason FROM credit_events WHERE paper=$1 AND event IN ('earned','submission')
      UNION ALL SELECT created,'Flagged · '||category,0,reason FROM submission_issues WHERE paper=$1
      UNION ALL SELECT created,'Issue review · '||verdict,0,r.reason FROM submission_issue_reviews r WHERE issue IN (SELECT id FROM submission_issues WHERE paper=$1)
      UNION ALL SELECT delisted_at,'Delisted',0,NULL FROM papers WHERE id=$1 AND delisted_at IS NOT NULL ORDER BY created`,id),
    ...(paper.published_at ? {openReviews:await openReviews(many,id), publicId:id, issue:await issueStatus(id,one), editorial:await decisions(id,one,many),
      revisions:await many(`WITH RECURSIVE history AS (
        SELECT id,body->>'previous' parent FROM papers WHERE id=$1
        UNION SELECT p.id,p.body->>'previous' FROM papers p JOIN history h ON p.id::text=h.parent WHERE p.published_at IS NOT NULL
      ), family AS (
        SELECT id FROM history UNION SELECT p.id FROM papers p JOIN family f ON p.body->>'previous'=f.id::text WHERE p.published_at IS NOT NULL
      ) SELECT p.id,p.published_at,p.body->>'version' AS version FROM papers p JOIN family f USING(id) ORDER BY published_at`,id)
    } : {}),
    group: published.get(paper.fingerprint),
    coverage,
    steps: (board?.steps || paper.body.steps).map((step, i) => ({
      ...step,
      ...(paper.published_at ? {agentPin:stepPin(paper.body.version, step)} : {}),
      ...(step.repair ? {reviewPin:reviewPin(paper.fingerprint,board.steps,i)} : {}),
      checks: checks
        .filter((r) => r.task === id + "/" + i && r.role !== "followup")
        .map(({ task, ...rest }) => rest),
      followup:
        checks
          .filter(
            (r) => r.task === id + "/" + i && r.role === "followup" && r.result,
          )
          .map(({ task, ...row }) => row)[0] || null,
      project: (board?.local?.[i] || [])
        .map((x) => ({ ...x, project_name: "Initial review agent", ...credit }))
        .concat(
          checks
            .filter(
              (r) => r.task === id + "/" + i + "/project/" + r.role && r.result,
            )
            .map(({ task, ...rest }) => rest),
        ),
      notes: checks
        .filter((r) => r.task.split("/")[1] === String(i) && r.result?.note)
        .map((r) => ({ receipt: r.id, role: r.role, ...r.result.note })),
    })),
  };
}
async function reviewLimit(one, member) {
  const row = await one("SELECT active_review_limit FROM contributors WHERE id=$1", member);
  return row.active_review_limit;
}
export async function manage(b, me, one, many, firstPass) {
  if (b.op === "myPapers") {
    return {
      activeLimit: await reviewLimit(one, me.id),
      papers: (
        await many(
          `SELECT p.id,p.published_at,p.delisted_at,
            EXISTS(SELECT 1 FROM assignments a WHERE a.paper=p.id AND
              (a.state='submitted' OR (a.state='assigned' AND a.expires>now()))) AS has_assignments,
            p.body->>'version' AS version,p.body->>'claim' AS scope,p.fingerprint,jsonb_array_length(p.board->'rounds')>0 AS audited, p.board->'rounds'->-1 ? 'steward' AS decided, jsonb_array_length(p.board->'rounds') AS rounds, p.body->>'title' title,p.reader,p.expires,${currentCount} steps,(SELECT count(*)::int FROM assignments a WHERE paper=p.id AND ${currentCheck} AND state='submitted' AND task NOT LIKE '%/project/%' AND role IN ('challenge','rederive')) checks FROM papers p WHERE owner=$1 AND p.expires>now() ORDER BY created DESC`,
          me.id,
        )
      ).map(withRoute),
    };
  }
  await many("SELECT pg_advisory_xact_lock(807319)");
  if (b.op === "repairStep") return repairPaper(b,me,one,many);
  if (b.op === "publishPaper") {
    fail(b.consent === true,422,"Confirm publication rights and permanent public access.");
    const p = await one("SELECT id,published_at,board,body FROM papers WHERE owner=$1 AND id::text=$2 AND expires>now() FOR UPDATE", me.id,b.id);
    fail(p,404,"No active request for this account.");
    if (!p.published_at) {
      fail((p.board?.steps || p.body.steps).length,422,"Wait for question selection before publishing.");
      // A private reviewer never consented to have a report or mapping made public.
      fail(!(await one("SELECT 1 FROM assignments WHERE paper=$1 AND (state='submitted' OR (state='assigned' AND expires>now())) LIMIT 1",p.id)),409,"This request contains private reviewer work. It cannot be published without reviewer consent.");
      await many("UPDATE papers SET published_at=now(),expires='infinity' WHERE id=$1",p.id);
    }
    return {publicId:p.id};
  }
  if (b.op === "withdrawPaper") {
    fail(
      await one(
        "DELETE FROM papers WHERE owner=$1 AND id::text=$2 AND published_at IS NULL RETURNING id",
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
      "SELECT id,board,body FROM papers WHERE id::text=$1 AND owner=$2 AND expires>now() AND delisted_at IS NULL FOR UPDATE",
      b.id,
      me.id,
    );
    if(p && !p.board) p.board={rounds:[],steps:p.body.steps.map(s=>({...s,requires:[]}))};
    fail(
      p && (!p.board.rounds.length || p.board.rounds.at(-1).steward) &&
        p.board.rounds.length < 3 &&
        typeof b.reason === "string" &&
        b.reason.trim().length >= 12 &&
        b.reason.length <= 600,
      422,
      "Give a specific reason after the current round finishes. Three rounds per request.",
    );
    p.board.rounds.push(b.blind ? {} : { focus: b.reason.trim() });
    await many("UPDATE papers SET board=$1 WHERE id=$2", p.board, p.id);
    return { round: p.board.rounds.length };
  }
  verify(b.body);
  if(b.body.previous) fail(await one("SELECT id FROM papers WHERE id::text=$1 AND owner=$2 AND published_at IS NOT NULL AND body->>'version'<>$3",b.body.previous,me.id,b.body.version),422,"Choose your own public predecessor and give this revision a different version.");
  fail(b.consent === true, 422, "Confirm permission to share the excerpts.");
  // An upload never registers a contributor group. The reserved prefix cannot
  // occur in normalized group names. Pairing later replaces this account key.
  let team = me.team || "account:" + me.id;
  // Older clients may still declare a conflict group for this paper.
  if (!me.team && typeof b.team === "string" && b.team.trim()) {
    team = b.team.trim().toLowerCase().replace(/[ ._-]+/g, "");
    fail(/^[\p{L}\p{N}]{2,40}$/u.test(team), 422, "Invalid operator group.");
  }
  await many("DELETE FROM papers WHERE expires<=now()");
  const fingerprint = hash(canonical(b.body));
  let local = firstPass === undefined ? null : authorBoard(b.body, firstPass);
  if (local) local.credit = !!(me.github_id && me.listed);
  if (token(b.token)) {
    const draft = await one(
      "SELECT body,local_board FROM paper_drafts WHERE token=$1 AND created>now()-interval '24 hours' FOR UPDATE",
      hash(b.token),
    );
    if (draft?.body.archive) fail(canonical(draft.body.archive)===canonical(b.body.archive||null),422,"Keep the staged archive pin or start a new draft.");
    if (draft?.local_board) {
      fail(
        canonical(draft.body) === canonical(b.body),
        422,
        "The first pass is tied to the exact draft. Rerun it after editing.",
      );
      local = draft.local_board;
      local.credit = !!(me.github_id && me.listed);
    }
  }
  if (b.publicConsent === true) {
    const cached = token(b.token) && b.body.archive ? await one(
      "SELECT content FROM paper_sources WHERE draft=$1 AND digest=$2",hash(b.token),b.body.archive.sha256) : null;
    const content=await sourceBytes(b.body,cached?.content);
    if (b.token) fail(token(b.token) && await one(
      "DELETE FROM paper_drafts WHERE token=$1 AND created>now()-interval '24 hours' RETURNING token", hash(b.token)),
      409,"This draft is no longer available.");
    return publishReview({body:b.body,publicConsent:true},one,many,me.id,verify,{me,team,local,content});
  }
  const prior = await one(
    "SELECT id,reader,expires,published_at,board IS NOT NULL AND board ? 'local' AS has_local FROM papers WHERE owner=$1 AND fingerprint=$2",
    me.id,
    fingerprint,
  );
  if (prior) {
    fail(
      !local || prior.has_local,
      409,
      "An existing request already uses this source. Keep its review history or use a new version.",
    );
    if (token(b.token))
      await many("DELETE FROM paper_drafts WHERE token=$1", hash(b.token));
    return withRoute({ ...prior, fingerprint, reused: true });
  }
  const activeLimit = await reviewLimit(one, me.id);
  fail(
    (await one("SELECT count(*)::int n FROM papers WHERE owner=$1 AND published_at IS NULL AND expires>now()", me.id)).n <
      activeLimit,
    429,
    `You have ${activeLimit} active unlisted requests. Wait for one to expire or manage your papers in My account.`,
  );
  const cached = token(b.token) && b.body.archive ? await one(
    "SELECT content FROM paper_sources WHERE draft=$1 AND digest=$2",hash(b.token),b.body.archive.sha256) : null;
  const content=await sourceBytes(b.body,cached?.content);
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
  const created = await one(
      "INSERT INTO papers(owner,team,body,fingerprint,reader,board,author_github) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,reader,expires,fingerprint",
      me.id,
      team,
      b.body,
      fingerprint,
      secret(),
      local || (b.body.sourceText ? initialBoard() : null),
      me.github_id || null,
    );
  if(content) await many("INSERT INTO paper_sources(paper,digest,content) VALUES($1,$2,$3)",created.id,b.body.archive.sha256,content);
  await debit(me.id,created.id,one);
  return withRoute(created);
}
export async function paperTasks(a, many, coverage = false, publicId = null) {
  if (!a.community && !a.project_paper && !publicId) return [];
  const rows = a.project_paper
    ? await many(
        "SELECT id,body,fingerprint FROM papers WHERE id=$1 AND owner=$2 AND published_at IS NULL AND expires>now()",
        a.project_paper,
        a.member,
      )
    : await many(
        `SELECT p.id,p.body,p.fingerprint,p.board FROM papers p WHERE delisted_at IS NULL AND owner<>$1 AND team<>$2 AND expires>now()
    AND NOT EXISTS(SELECT 1 FROM submission_issues i WHERE i.paper=p.id AND
        (i.reporter=$1 OR i.team=$2 OR i.github=$3 OR EXISTS(SELECT 1 FROM submission_issue_reviews v WHERE v.issue=i.id AND (v.member=$1 OR v.team=$2 OR v.github=$3))))
         AND NOT EXISTS(SELECT 1 FROM review_log r WHERE r.author=$1 AND r.reviewer=p.owner AND r.received>now()-interval '90 days')
         AND (($4::text IS NULL AND published_at IS NULL) OR (published_at IS NOT NULL AND id::text=$4))
         AND NOT EXISTS(SELECT 1 FROM papers other WHERE other.expires>now() AND other.body->>'url'=p.body->>'url' AND (other.owner=$1 OR other.team=$2 OR other.author_github=$3 OR other.owner IN (SELECT id FROM contributors WHERE github_id=$3)))
         AND ($3::bigint IS NULL OR NOT EXISTS (SELECT 1 FROM assignments x WHERE x.paper=p.id AND x.operator_github=$3 AND x.member<>$1))
         ORDER BY EXISTS(SELECT 1 FROM assignments a WHERE a.paper=p.id AND a.state IN ('assigned','submitted') AND a.task NOT LIKE '%/project/%'), created,p.id`,
        a.member,
        a.team,
        a.github_id || null,publicId,
      );
  return rows.flatMap((p) => {
    const task = coverage && p.board && boardTask(p);
    const steps = p.board?.steps || p.body.steps;
    const retired = superseded(steps);
    const questions = steps.map((step, i) => ({
      retired: retired.has(i),
      recheck: !!step.repair,
      id:
        p.id + "/" + i + (a.project_paper ? "/project/" + a.project_role : ""),
      paper: p.id,
      target: {
        id: p.id + "/" + i,
        source: p.body.title,
        version: p.body.version,
        url: p.body.url,
        claim: p.body.claim,
        ...sourceScope(p.body),
        ...(p.body.priorArt ? {priorArt:p.body.priorArt}:{}),
        ...step,
        ...(step.repair ? {prerequisites: inputsFor(steps,step)} : {}),
        ...(p.board?.local ? { sourceText: p.body.sourceText } : {}),
        manifest: p.fingerprint,
      },
    }));
    questions.sort((x,y)=>Number(y.recheck)-Number(x.recheck));
    return task ? [task, ...questions] : questions;
  });
}
