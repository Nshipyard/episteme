import { finding } from "./findings.js";

export const readerPath = ({ group, reader }) =>
  "/research/" + (group ? group + "/" : "") + "#" + reader;

// A public paper can enrich an unlisted request only for identical versioned
// inputs. The merge is one-way, inside the reader's browser.
export function combinePaper(request, archive) {
  if (
    !archive ||
    !request.fingerprint ||
    request.fingerprint !== archive.fingerprint
  )
    return request;
  return {
    ...request,
    group: archive.group,
    steps: archive.steps.map((step, i) => {
      const live = request.steps[i];
      if (!live) return step;
      return {
        ...live,
        source: step.source,
        questionRef: step.questionRef,
        publicReports: step.publicReports,
        recorded: step.recorded,
      };
    }),
  };
}
export function summarize(s) {
  const community = [...s.checks, s.followup].filter((r) => r?.result);
  const reports = [...community, ...(s.project || []), ...(s.recorded || [])];
  const outcomes = reports
    .map((r) => r.result.outcome)
    .concat((s.publicReports || []).map((r) => r.outcome));
  if (s.witness) outcomes.push("counterexample");
  const result = finding(outcomes);
  const supported = outcomes.some((o) => finding([o]) === "supported");
  const mixed = supported && result !== "supported";
  const priority =
    { counterexample: 0, gap: 1, uncertain: 2, comment: 3, open: 3 }[result] ??
    4;
  const status = mixed
    ? "Checks differ"
    : !outcomes.length
      ? s.checks.length
        ? "In review"
        : "Awaiting review"
      : outcomes.length === 1
        ? "1 finding"
        : outcomes.length + " findings";
  return { result, priority, status, mixed, communityCount: community.length };
}
