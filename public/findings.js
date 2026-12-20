// The order is for triage. Never infer a result from a receipt or report count.
const labels = {
  counterexample: "Counterexample",
  gap: "Gap flagged",
  uncertain: "Inconclusive",
  known: "Already known",
  supported: "AI found no issue",
  human: "Reviewer found no issue",
  comment: "Comment only",
  open: "Awaiting review",
};
const explanations = {
  known:"The reviewer cites an earlier result.", human:"No expert verification recorded.",
  supported: "A contributor’s AI found that this step follows from its assumptions. This does not certify the proof.",
  counterexample: "The reviewer reported an example where the assumptions hold but the conclusion fails.",
  gap: "The reviewer flagged a missing assumption or a step that needs more justification.",
  uncertain: "The reviewer could not determine whether this step follows.",
  comment: "The reviewer left a comment without giving a verdict.",
  open: "No finding has been recorded for this step yet.",
};
const paths = {
  supported: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M7 12l3.3 3.4L17 9",
  counterexample:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M8.5 8.5l7 7m0-7-7 7",
  gap: "M12 2 1.5 21h21Z M12 9v4m0 4v.2",
  uncertain:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4.5 2.6Q12 12.3 12 14 M12 17v.2",
  open: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2",
  comment: "M3 4h18v13H9l-6 4Z M7 9h10M7 13h6",
};
export function finding(values) {
  const kinds = new Set(
    values.filter(Boolean).map((v) => {
      switch (v) {
        case "human": return "human";
        case "already known": return "known";
        case "supported":
        case "checked implication":
          return "supported";
        case "objection":
        case "missing assumption":
        case "gap":
          return "gap";
        case "counterexample":
          return v;
        case "uncertain":
        case "inconclusive":
          return "uncertain";
        default:
          return "comment";
      }
    }),
  );
  return Object.keys(labels).find((k) => kinds.has(k)) || "open";
}
export function iconPath(k) {
  return `<path d="${paths[k] || paths.comment}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
}
export function label(k) {
  return labels[k];
}
export function badge(k, count) {
  return `<span class="finding f-${k}" tabindex="0" role="group" aria-description="${explanations[k]}"><svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17">${iconPath(k)}</svg>${count ? count + " " + (k === "supported" || k === "human" ? (count === 1 ? "step" : "steps") + " · " + labels[k] : labels[k].toLowerCase()) : labels[k]}</span>`;
}
export function tally(keys) {
  return `<div class="findings">${Object.keys(labels)
    .map((k) => {
      const n = keys.filter((x) => x === k).length;
      return n ? badge(k, n) : "";
    })
    .join("")}</div>`;
}
// Only fixed labels and internally calculated counts enter this markup.
export function findingNode(keys) {
  const t = document.createElement("template");
  t.innerHTML = Array.isArray(keys) ? tally(keys) : badge(keys);
  return t.content.firstElementChild;
}
