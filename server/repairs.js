import { consequences, inputsFor, superseded } from "../public/obligations.js";
import { hash, canonical } from "./archive.js";

const requireValue = (ok, message, status = 422) => {
  if (!ok) throw Object.assign(Error(message), { status });
};
export function reviewPin(fingerprint, steps, index) {
  const step = steps[index];
  return step.repair
    ? hash(canonical([fingerprint, index, step, inputsFor(steps, step)]))
    : fingerprint;
}

export function appendRepair(board, input, by, date) {
  const { steps } = board;
  const { step, argument, assumptions, reason, receipt, uses = [] } = input;
  const retired = superseded(steps);
  requireValue(
    Number.isInteger(step) && steps[step] && !retired.has(step),
    "Select a current step.",
    409,
  );
  requireValue(
    [
      [argument, 4000],
      [assumptions, 1500],
      [reason, 600],
    ].every(([s, max]) => typeof s === "string" && s.trim() && s.length <= max),
    "Supply the revised argument, assumptions and reason.",
  );
  const old = steps[step];
  const depends = [...(old.requires || [])];
  requireValue(
    Array.isArray(uses) &&
      uses.length <= 12 &&
      new Set(uses).size === uses.length &&
      uses.every(
        (i) =>
          Number.isInteger(i) &&
          steps[i] &&
          !retired.has(i) &&
          !depends.includes(i),
      ),
    "Choose distinct current prerequisites.",
  );
  const affected = [step, ...consequences(steps, step).keys()];
  requireValue(!uses.some((i) => affected.includes(i)), "Circular dependency.");
  requireValue(
    uses.length ||
      argument.trim() !== old.argument.trim() ||
      assumptions.trim() !== old.assumptions.trim(),
    "Change the argument, assumptions or prerequisites.",
  );
  const number = (board.repairs?.length || 0) + 1;

  const updated = new Map(
    affected.map((id, index) => [id, steps.length + index]),
  );
  for (const i of affected) {
    const s = steps[i];
    steps.push({
      ...s,
      ...(step === i ? { argument, assumptions } : {}),
      requires: (step === i ? [...depends, ...uses] : s.requires).map(
        (k) => updated.get(k) ?? k,
      ),
      replaces: i,
      repair: number,
    });
  }
  const event = {
    number,
    step,
    reason,
    receipt,
    by,
    date,
    updates: [...updated],
  };
  (board.repairs ??= []).push(event);
  return event;
}

export async function repairPaper(b, me, one, many) {
  const p = await one(
    "SELECT id,board,body,fingerprint,published_at FROM papers WHERE owner=$1 AND id::text=$2 AND expires>now() AND delisted_at IS NULL FOR UPDATE",
    me.id,
    b.id,
  );
  requireValue(p, "No active paper for this account.", 404);
  requireValue(
    b.consent === true && b.public === !!p.published_at,
    "Confirm the current visibility of the correction.",
  );
  const board = p.board ?? {
    rounds: [],
    steps: p.body.steps.map((s) => ({ ...s, requires: [] })),
  };
  requireValue(
    !board.rounds.length || board.rounds.at(-1).steward,
    "Wait for question selection.",
    409,
  );
  requireValue(
    b.pin === hash(canonical([p.fingerprint, board.steps])),
    "Map changed. Reload before revising.",
    409,
  );
  requireValue(Number.isInteger(b.step), "Choose an existing step.");
  const task = p.id + "/" + b.step;
  const review =
    typeof b.receipt === "string" &&
    (await one(
      "SELECT id FROM assignments WHERE id::text=$1 AND paper=$2 AND task=$3 AND state='submitted' AND result->>'outcome' IN ('counterexample','gap','uncertain')",
      b.receipt,
      p.id,
      task,
    ));
  // An outside map can reveal an omitted premise before anyone files an objection.
  // Keep the coverage link distinct from a mathematical assessment.
  const additions =
    b.receipt === null && Array.isArray(b.uses)
      ? b.uses.filter((i) => {
          const candidate = board.steps[i];
          const round = board.rounds[candidate?.round - 1];
          return (
            round &&
            !round.author &&
            round.steward.decisions.some(
              (d) => d.id === candidate.candidate && d.action === "accept",
            )
          );
        })
      : [];
  requireValue(
    review || additions.length,
    "Choose an objection on this step or add an outside prerequisite.",
  );
  const event = appendRepair(board, b, me.id, new Date().toISOString());
  if (additions.length) event.additions = additions;
  await many("UPDATE papers SET board=$1 WHERE id=$2", board, p.id);
  return { step: event.updates[0][1], number: event.number };
}
