import { superseded } from "../public/obligations.js";
import { sourceScope } from "../public/source-pin.js";
import { leanLink, leanSections } from "../public/proof-source.js";
// A board has an append-only list of rounds. Its source stays in papers.body.
// Only admitted steps are visible to the ordinary blind review queue.
import Ajv from "ajv";
function sourcePassage(body) {
  return body.sourceText ?? body.steps.map(s=>s.argument).join("\n\n");
}
export const boardRoles = ["mapper", "auditor", "steward"];
const check = (ok, message) => {
  if (!ok) throw Object.assign(Error(message), { status: 422 });
};
const str = (maxLength) => ({
  type: "string",
  minLength: 1,
  maxLength,
  pattern: "\\S",
});
const obj = (properties) => ({
  type: "object",
  properties,
  additionalProperties: false,
  required: Object.keys(properties),
});
const array = (items, maxItems, minItems = 0) => ({
  type: "array",
  items,
  minItems,
  maxItems,
});
const common = { model: str(150), effort: str(32), limits: str(800) };
const proposal = obj({
  location: str(180),
  question: str(300),
  assumptions: str(1500),
  argument: str(4000),
  importance: str(500),
});
const decision = obj({
  id: str(10),
  action: { enum: ["accept", "reject", "merge", "revise", "escalate"] },
  reason: str(600),
  mergeInto: { type: "string", maxLength: 10 },
  requires: array(str(10), 12),
});
const ajv = new Ajv();
const validMap = ajv.compile(
  obj({ ...common, questions: array(proposal, 12) }),
);
const validDecision = ajv.compile(
  obj({ ...common, decisions: array(decision, 24) }),
);
const norm = (s) => s.normalize("NFKC").replace(/\s+/gu, " ").trim();
const key = (q) => norm(q.question).replace(/[?.。？]+$/u, "");
export const initialBoard = () => ({ rounds: [{}], steps: [] });
function proposals(round) {
  return ["mapper", "auditor"].flatMap((role) =>
    round[role].questions.map((q, i) => ({
      ...q,
      id: role[0].toUpperCase() + (i + 1),
    })),
  );
}
export function publicBoard(board) {
  if (!board) return undefined;
  return board.rounds.map((r) => {
    const ready = !!(r.mapper && r.auditor);
    const candidates = ready ? proposals(r) : [];
    return {
      author: !!r.author,
      focus: r.focus,
      mapper: !!r.mapper,
      auditor: !!r.auditor,
      candidates,
      decisions: r.steward?.decisions,
      receipts: boardRoles
        .filter((role) => r[role] && ready)
        .map((role) => {
          const { model, effort, limits } = r[role];
          return { role, model, effort, limits };
        }),
    };
  });
}
export function boardTask(p) {
  const board = p.board,
    r = board.rounds.at(-1);
  if (!r || r.steward) return null;
  const id = p.id + "/board/" + board.rounds.length;
  const { title, url, version, claim } = p.body;
  const sourceText=sourcePassage(p.body);
  const target = {
    id,
    title,
    url,
    version,
    claim,
    ...(p.body.priorArt?{priorArt:p.body.priorArt}:{}),
    ...sourceScope(p.body),
    sourceText,
    ...(leanLink(url) ? { sourceSections: leanSections(sourceText) } : {}),
    manifest: p.fingerprint,
    ...(r.focus ? { focus: r.focus } : {}),
  };
  if (!r.mapper || !r.auditor)
    return { id, paper: p.id, target, roles: ["mapper", "auditor"] };
  const retired=superseded(board.steps);
  const candidates = proposals(r);
  // Matching text is only a duplicate hint. A steward resolves semantic overlap.
  const similar = candidates.flatMap((q, i) =>
    candidates
      .slice(i + 1)
      .filter((x) => key(x) === key(q) || norm(x.argument) === norm(q.argument))
      .map((x) => [q.id, x.id]),
  );
  return {
    id,
    paper: p.id,
    roles: ["steward"],
    target: {
      ...target,
      candidates,
      similar,
      prior: board.steps.map((q, i) => ({
        id: "S" + (i + 1),
        question: q.question,
      })).filter((_,i)=>!retired.has(i)),
      focus: r.focus || "",
    },
  };
}
export async function finishBoard(job, result, one, many) {
  const p = await one(
    "SELECT id,board,body,fingerprint FROM papers WHERE id=$1 FOR UPDATE",
    job.paper,
  );
  recordRole(p, job, result);
  await many("UPDATE papers SET board=$1 WHERE id=$2", p.board, p.id);
}
export function recordRole(p, job, result) {
  const task = p?.board && boardTask(p);
  check(
    task && task.id === job.task && task.roles.includes(job.role),
    "Coverage round closed",
  );
  const board = p.board,
    r = board.rounds.at(-1);
  check(!r[job.role], "Already returned");
  if (job.role !== "steward") {
    check(
      validMap(result),
      "Supply up to 12 grounded questions and disclose model, effort and limits.",
    );
    const source = norm(sourcePassage(p.body));
    const seen = new Set();
    for (const q of result.questions) {
      check(
        norm(q.argument).length >= 12 && source.includes(norm(q.argument)),
        "Quote the supplied source exactly.",
      );
      check(!seen.has(key(q)), "Duplicate proposal");
      seen.add(key(q));
    }
  } else {
    const proposalsById = new Map(task.target.candidates.map((q) => [q.id, q]));
    check(
      validDecision(result) && result.decisions.length === proposalsById.size,
      "Explain a decision for every proposal.",
    );
    const decisions = new Map(result.decisions.map((d) => [d.id, d]));
    check(
      decisions.size === proposalsById.size &&
        [...decisions.keys()].every((id) => proposalsById.has(id)),
      "Invalid candidate IDs",
    );
    const added = result.decisions.filter((d) => d.action === "accept");
    check(added.length <= 12, "Admit at most twelve questions per round.");
    const accepted = new Map(board.steps.map((_, i) => ["S" + (i + 1), i]));
    for (const i of superseded(board.steps).keys()) accepted.delete("S"+(i+1));
    const seen = new Set(board.steps.map(key));
    for (const d of added) {
      const { id, ...q } = proposalsById.get(d.id);
      check(!seen.has(key(q)), "Merge duplicate questions.");
      seen.add(key(q));
      accepted.set(id, board.steps.length);
      board.steps.push({
        ...q,
        requires: [],
        round: board.rounds.length,
        candidate: id,
        merged: result.decisions
          .filter(
            (d) =>
              d.action === "merge" &&
              d.mergeInto === id &&
              proposalsById.has(d.id),
          )
          .map((d) => proposalsById.get(d.id).question),
      });
    }
    for (const d of decisions.values()) {
      check(
        d.action === "merge" ? accepted.has(d.mergeInto) : !d.mergeInto,
        "Merge only into an admitted question.",
      );
      check(
        !d.requires.length || d.action === "accept",
        "Only admitted questions have dependencies",
      );
      if (d.action === "accept") {
        check(
          new Set(d.requires).size === d.requires.length &&
            d.requires.every((id) => accepted.has(id)),
          "Unknown or duplicate prerequisite",
        );
        board.steps[accepted.get(d.id)].requires = d.requires.map((id) =>
          accepted.get(id),
        );
      }
    }
    const done = new Set(),
      active = new Set();
    function visit(i) {
      if (done.has(i)) return;
      check(!active.has(i), "Circular dependency");
      active.add(i);
      board.steps[i].requires.forEach(visit);
      active.delete(i);
      done.add(i);
    }
    board.steps.forEach((_, i) => visit(i));
  }
  r[job.role] = result;
}
