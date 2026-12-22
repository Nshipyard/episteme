import { reviewPin } from "./repairs.js";
import { superseded } from "../public/obligations.js";
import { datedCitation, validPriorArt } from "../public/protocol.js";
import { validateCheck } from "./check.js";
import { appointed } from "./editorial.js";

function requireCredit(ok, status, message) {
  if (!ok) throw Object.assign(Error(message), { status });
}
export async function credits(id, many) {
  const history = await many(
    `SELECT e.event,e.amount,e.paper,e.review,e.created,e.reason,r.model,r.kind
    FROM credit_events e LEFT JOIN review_log r ON r.id=e.review WHERE e.member=$1 ORDER BY seq DESC`,
    id,
  );
  const total = (event) =>
    history
      .filter((e) => !event || e.event === event)
      .reduce((n, e) => n + e.amount, 0);
  return {
    balance: total(),
    granted: total("grant"),
    earned: total("earned"),
    spent: Math.abs(total("submission")),
    history,
  };
}
// manage() serializes all account and device submissions with the paper advisory lock.
export async function debit(member, paper, one) {
  const entry = await one(
    `INSERT INTO credit_events(member,event,amount,paper)
    SELECT $1,'submission',-1,$2 WHERE (SELECT sum(amount) FROM credit_events WHERE member=$1)>=1 RETURNING seq`,
    member,
    paper,
  );
  requireCredit(
    entry,
    409,
    "One credit is required. Complete an independent review to earn a credit.",
  );
}
export async function recordReview(job, result, many) {
  if (
    !job.paper ||
    !["challenge", "rederive", "followup", "human"].includes(job.role) ||
    job.task.includes("/project/")
  )
    return;
  await many(
    `INSERT INTO review_log(id,paper,author,reviewer,digest,received,model,kind,eligible)
    SELECT a.id,p.id,p.owner,a.member,a.digest,a.received,$2,CASE WHEN a.role='human' THEN 'human' ELSE 'agent' END,
      a.member<>p.owner AND a.team<>p.team AND a.operator_github IS NOT NULL
      AND a.operator_github IS DISTINCT FROM p.author_github AND a.operator_github IS DISTINCT FROM c.github_id
      AND NOT EXISTS(SELECT 1 FROM review_log r WHERE r.author=a.member AND r.reviewer=p.owner AND r.received>now()-interval '90 days')
    FROM assignments a JOIN papers p ON a.paper=p.id JOIN contributors c ON c.id=p.owner WHERE a.id=$1`,
    job.id,
    result.model,
  );
}
// During the pilot every eligible review waits for an independent quality decision.
export async function spotCheck(b, me, one) {
  requireCredit(
    appointed(me) && me.team,
    403,
    "An appointed editor with a registered group is required.",
  );
  requireCredit(
    typeof b.pass === "boolean" &&
      typeof b.reason === "string" &&
      b.reason.trim().length >= 12 &&
      b.reason.length <= 500,
    422,
    "Record the quality check and reason.",
  );
  const row = await one(
    `SELECT r.* FROM review_log r JOIN assignments a ON a.id=r.id
    JOIN papers p ON p.id=r.paper JOIN contributors c ON c.id=p.owner
    WHERE r.id::text=$1 AND r.digest=$2 AND r.eligible AND a.state='submitted' AND a.digest=r.digest
    AND p.owner<>$3 AND a.member<>$3 AND p.team<>$4 AND a.team<>$4
    AND $5 IS DISTINCT FROM a.operator_github AND $5 IS DISTINCT FROM p.author_github AND $5 IS DISTINCT FROM c.github_id
    AND NOT EXISTS(SELECT 1 FROM assignments x WHERE x.paper=p.id AND (x.member=$3 OR x.team=$4 OR x.operator_github=$5))
    FOR UPDATE OF r`,
    b.id,
    b.digest,
    me.id,
    me.team,
    me.github_id,
  );
  requireCredit(row, 403, "Unavailable, conflicted or unpinned review.");
  const event = await one(
    `INSERT INTO credit_events(member,event,amount,paper,review,checker,reason)
    VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(review) DO NOTHING RETURNING event,amount`,
    row.reviewer,
    b.pass ? "earned" : "failed",
    b.pass ? 1 : 0,
    row.paper,
    row.id,
    me.id,
    b.reason.trim(),
  );
  requireCredit(event, 409, "Already checked.");
  return event;
}

export async function humanReview(b, me, one, many) {
  requireCredit(
    me.github_id && me.team && b.consent === true,
    403,
    "Sign in, link GitHub, register a group and confirm publication.",
  );
  await many("SELECT pg_advisory_xact_lock(807319)");
  const paper = await one(
    `SELECT p.id,p.fingerprint,coalesce(p.board->'steps',p.body->'steps') steps FROM papers p
    JOIN contributors c ON c.id=p.owner WHERE p.id::text=$1 AND p.published_at IS NOT NULL AND p.delisted_at IS NULL
    AND p.owner<>$2 AND p.team<>$3 AND p.author_github IS DISTINCT FROM $4 AND c.github_id IS DISTINCT FROM $4
    AND NOT EXISTS(SELECT 1 FROM submission_issues i WHERE i.paper=p.id AND
        (i.reporter=$2 OR i.team=$3 OR i.github=$4 OR EXISTS(SELECT 1 FROM submission_issue_reviews v WHERE v.issue=i.id AND (v.member=$2 OR v.team=$3 OR v.github=$4))))
    AND NOT EXISTS(SELECT 1 FROM review_log r WHERE r.author=$2 AND r.reviewer=p.owner AND r.received>now()-interval '90 days')
    AND NOT EXISTS(SELECT 1 FROM papers other WHERE other.body->>'url'=p.body->>'url'
      AND (other.owner=$2 OR other.team=$3 OR other.author_github=$4))
    AND NOT EXISTS(SELECT 1 FROM assignments a WHERE a.paper=p.id AND (a.member=$2 OR a.team=$3 OR a.operator_github=$4))
    FOR UPDATE OF p`,
    b.id,
    me.id,
    me.team,
    me.github_id,
  );
  requireCredit(paper, 403, "Unavailable paper or reviewer conflict.");
  requireCredit(
    Number.isInteger(b.step) &&
      paper.steps[b.step] && !superseded(paper.steps).has(b.step) &&
      b.digest === reviewPin(paper.fingerprint,paper.steps,b.step),
    409,
    "Check the paper pin and step.",
  );
  const {
    witness,
    artifact,
    priorArt,
    exposure = "unknown",
    ...base
  } = b.result || {};
  const result = { ...base, model: "Human", exposure: "informed" };
  requireCredit(
    ["unknown", "fresh", "prior", "informed"].includes(exposure),
    422,
    "Choose your previous exposure.",
  );
  const evidence = { witness, artifact, priorArt };
  for (const value of Object.values(evidence)) {
    requireCredit(
      value === undefined ||
        (typeof value === "string" && value.trim() && value.length <= 4000),
      422,
      "Check the evidence fields.",
    );
  }
  requireCredit(
    result.outcome !== "counterexample" || witness,
    422,
    "Include the counterexample witness.",
  );
  requireCredit(
    result.outcome !== "supported" || artifact,
    422,
    "Provide the supporting artifact.",
  );
  requireCredit(
    !artifact || (URL.canParse(artifact) && /^https:\/\/\S+$/.test(artifact)),
    422,
    "Use an HTTPS artifact link.",
  );
  requireCredit(
    !priorArt || validPriorArt(priorArt),
    422,
    "Include the dated citation or a search log.",
  );
  requireCredit(
    result.outcome !== "already known" || datedCitation(priorArt),
    422,
    "Cite the earlier publication and date.",
  );
  validateCheck(result, true, true, priorArt);
  Object.assign(result, evidence, { exposure });
  const job = await one(
    `INSERT INTO assignments(member,team,task,digest,role,paper,operator_github,show_credit,state,result,received)
    VALUES($1,$2,$3,$4,'human',$5,$6,$7,'submitted',$8,now()) ON CONFLICT DO NOTHING RETURNING *`,
    me.id,
    me.team,
    paper.id + "/" + b.step,
    b.digest,
    paper.id,
    me.github_id,
    me.listed,
    result,
  );
  requireCredit(job, 409, "A human review is already recorded for this step.");
  await recordReview(job, result, many);
  return { id: job.id };
}
