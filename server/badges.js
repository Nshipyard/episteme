import { readFileSync } from "node:fs";
import { labels } from "../public/badge-status.js";
import { hash, canonical } from "./archive.js";
import { gates } from "./records.js";
import { superseded } from "../public/obligations.js";
import { reviewPin } from "./repairs.js";
import { curatedTasks } from "./public-steps.js";
import { finding } from "../public/findings.js";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const objection = (value) =>
  ["gap", "counterexample"].includes(finding([value]));
const result = (state, evidence) => ({
  state,
  label: labels[state],
  ...(evidence ? { evidence } : {}),
});
function publicSource(value) {
  if (typeof value !== "string" || !URL.canParse(value)) return;
  const u = new URL(value);
  if (u.protocol === "https:" && !u.username && !u.password && !u.search)
    return u.href;
}

// Only the trusted record importer can release a comparison. Never publish draft
// fields, identities, or a verdict supplied by the publisher.
export function statementStatus(entry, pair) {
  if (!pair) return result("open");
  const { problem, proof } = pair;
  const release = proof.publicBadge;
  if (release?.scope !== entry.id || release.approved !== true)
    return result("open");
  const a = problem.fields,
    c = proof.fields;
  if (
    proof.id !== entry.file ||
    c.C1.value !== entry.source ||
    c.C4.value !== entry.proofHash ||
    a.A3.source !== entry.problem ||
    hash(a.A3.value) !== entry.quoteHash ||
    a.B1.value !== entry.formal ||
    a.B3.value !== entry.formalHash ||
    hash(a.B2.value) !== entry.referenceDeclaration ||
    hash(c.C2.value) !== entry.declaration
  )
    return result("unavailable");
  const evidence = publicSource(release.evidence);
  const revision = publicSource(release.revision);
  if (c.D4?.disputed === true && revision)
    return { ...result("disputedNewer", evidence), revision };
  if (c.D4?.disputed === true) return result("disputed", evidence);
  if (revision) return result("newer", revision);
  if (evidence && gates(problem, proof).status === "ready")
    return result("reviewed", evidence);
  return result("open");
}

export function paperStatus(paper) {
  if (!paper) return result("unavailable");
  const steps = paper.steps,
    retired = superseded(steps);
  const checks = (paper.checks || []).filter(
    (c) => steps[c.i] && !retired.has(c.i),
  );
  const activeLocal = (paper.local || []).flatMap((rows, i) =>
    retired.has(i) ? [] : rows || [],
  );
  if (
    paper.flagged ||
    checks.some((c) => objection(c.outcome)) ||
    activeLocal.some((c) => objection(c.result?.outcome))
  ) {
    if (paper.successor)
      return {
        ...result("disputedNewer"),
        revision: "/research/p/" + paper.successor + "/",
      };
    return result("disputed");
  }
  if (paper.successor)
    return result("newer", "/research/p/" + paper.successor + "/");
  const independent = new Set(
    checks
      .filter(
        (c) =>
          c.independent &&
          c.digest === reviewPin(paper.fingerprint, steps, c.i),
      )
      .map((c) => c.i),
  );
  if (steps.some((s, i) => s.repair && !retired.has(i) && !independent.has(i)))
    return result("revised");
  if (independent.size) return result("step");
  if (checks.length) return result("reported");
  return result(paper.previous ? "revised" : "open");
}

// Read all facts in a single snapshot. A quality check is evidence of a
// reviewed step, never a scientific judgment about the paper.
async function paperRecord(db, key) {
  const { rows } = await db.query(
    `SELECT p.fingerprint,coalesce(p.board->'steps',p.body->'steps') steps,
    p.board->'local' AS local,p.body->>'previous' previous,
    (SELECT n.id FROM papers n WHERE n.body->>'previous'=p.id::text AND n.owner=p.owner
      AND n.published_at IS NOT NULL AND n.delisted_at IS NULL AND n.expires>now()
      ORDER BY n.published_at DESC,n.id LIMIT 1) successor,
    EXISTS(SELECT 1 FROM submission_issues i WHERE i.paper=p.id AND i.state IN ('open','disputed')) flagged,
    (SELECT jsonb_agg(jsonb_build_object('i',split_part(a.task,'/',2)::integer,
      'outcome',a.result->>'outcome','digest',a.digest,'independent',
      a.role='human' AND r.kind='human' AND r.eligible AND r.digest=a.digest AND r.reviewer=a.member
      AND r.author=p.owner AND r.paper=p.id AND a.member<>p.owner AND a.team<>p.team
      AND a.operator_github IS NOT NULL AND a.operator_github IS DISTINCT FROM p.author_github
      AND e.event='earned' AND e.checker<>p.owner AND e.checker<>a.member
      AND length(trim(a.result->>'reasoning'))>0))
      FROM assignments a LEFT JOIN review_log r ON r.id=a.id
      LEFT JOIN credit_events e ON e.review=a.id AND e.paper=p.id
      WHERE a.paper=p.id AND a.state='submitted' AND a.result IS NOT NULL
      AND a.role IN ('human','challenge','rederive','followup')
      AND a.task ~ ('^'||p.id::text||'/[0-9]+$')) checks
    FROM papers p WHERE p.id=$1 AND p.published_at IS NOT NULL AND p.delisted_at IS NULL AND p.expires>now()`,
    [key],
  );
  return paperStatus(rows[0]);
}

export async function resolveBadge(db, key, entries) {
  if (typeof key !== "string") return result("unavailable");
  if (uuid.test(key)) return db ? paperRecord(db, key) : result("unavailable");
  if (key.startsWith("curated-")) {
    const group = key.slice(8);
    const tasks = curatedTasks(group);
    if (!tasks.length) return result("unavailable");
    if (!db) return result("open");
    const pins = new Map(tasks.map((t) => [t.id, hash(canonical(t.target))]));
    const { rows } = await db.query(
      "SELECT task,digest,result->>'outcome' outcome FROM assignments WHERE task=ANY($1::text[]) AND state='submitted' AND result IS NOT NULL",
      [[...pins.keys()]],
    );
    const reports = rows.filter((r) => pins.get(r.task) === r.digest);
    return result(
      reports.some((r) => objection(r.outcome))
        ? "disputed"
        : reports.length
          ? "reported"
          : "open",
    );
  }
  if (!/^[a-f0-9]{64}$/.test(key)) return result("unavailable");
  const entry = (
    entries ?? JSON.parse(readFileSync("dist/badges/v1.json", "utf8")).entries
  ).find((e) => e.id === key);
  if (!entry) return result("unavailable");
  if (!db) return result("open");
  const { rows } = await db.query(
    "SELECT p.record AS problem,r.record AS proof FROM proof_records r JOIN problem_records p ON p.id=r.problem WHERE r.id=$1",
    [entry.file],
  );
  return statementStatus(entry, rows[0]);
}

const colors = {
  reviewed: "#11633d",
  step: "#11633d",
  disputed: "#9a3716",
  disputedNewer: "#9a3716",
  newer: "#775100",
  revised: "#775100",
  unavailable: "#485566",
};
export function liveSvg(state, { demo = false } = {}) {
  const label = labels[state] || labels.unavailable;
  const color = colors[state] || "#154976";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="286" height="30" viewBox="0 0 286 30" role="img" aria-label="${demo ? "Demo · " : ""}Episteme · ${label}">
  <title>${demo ? "Demo · " : ""}Episteme · ${label}</title>
  <rect x=".5" y=".5" width="285" height="29" rx="7" fill="#fff" stroke="${color}"/>
  <path fill="#143f6b" d="M7 0H104V30H7Q0 30 0 23V7Q0 0 7 0"/>
  <g transform="translate(8 5) scale(.47)" fill="none" stroke="#fff" stroke-width="3"><path d="M15 4H6v34h9M10 21h10L32 9M20 21l12 12"/><circle cx="33" cy="8" r="4"/><circle cx="33" cy="34" r="4"/><circle cx="20" cy="21" r="3" fill="#fff"/></g>
  <g font-family="Arial,sans-serif" font-size="13" font-weight="bold"><text x="32" y="${demo ? 14 : 19.5}" fill="white">Episteme</text>
  ${demo ? '<text x="33" y="25" font-size="9" letter-spacing="2" fill="#daedff">DEMO</text>' : ""}
  <circle cx="117" cy="15" r="4" fill="${color}"/><text x="128" y="19.5" fill="${color}">${label}</text></g></svg>`;
}

export async function serveBadge(db, key, json, res) {
  let status;
  try {
    status = await resolveBadge(db, key);
  } catch {
    status = result("unavailable");
  }
  res.setHeader("Cache-Control", "no-store, max-age=0, must-revalidate");
  res.setHeader("CDN-Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Type",
    json ? "application/json" : "image/svg+xml; charset=utf-8",
  );
  res.end(json ? JSON.stringify(status) : liveSvg(status.state));
}
