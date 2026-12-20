import { fields, outcomes, pin, template, validate } from "./protocol.js";

// Private paste-back reports stay local unless the reader shares an unlisted link.
export async function reportContext(s, source, version, unlisted) {
  const task = s.questionRef?.target;
  const bytes = new TextEncoder().encode(
    JSON.stringify([
      version,
      source,
      s.i,
      s.question,
      s.assumptions,
      s.argument,
      s.merged,
      s.reviewPin,
      task?.digest,
    ]),
  );
  const digest = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  const key = "step-report/1/" + digest;
  const target = task || { id: "step-" + (s.i + 1), digest, url: source };
  const store = () => (unlisted ? sessionStorage : localStorage);
  const blank = template(target);
  if (!task) {
    for (const k of Object.keys(pin(target))) delete blank[k];
    blank.step = digest;
  }
  const instructions = [
    task &&
      "Address this linked question explicitly as part of the step: " +
        s.questionRef.title +
        " " +
        task.statement +
        " Scope: " +
        task.scope,
    "Return a short conclusion followed by ONE fenced json block for Episteme. Do not submit anything or execute source code. Complete the template below. Preserve all identifiers, scope, prompt, kind and artifacts. Never include secrets or private material.",
    "Choose outcome from: " +
      outcomes.join(", ") +
      ". Set exposure to first pass, prior results seen, or unknown. Fill method, evidence (full derivation and boundary cases), limitations and disclosures truthfully. Use unknown for unavailable details. Use $...$ for math and escape backslashes in JSON. Keep each field under 4000 characters.",
    "For checked implication or reproduction add artifact (a relevant HTTPS proof or evidence URL). For counterexample add witness. For already known add priorArt (dated citation). If you cannot verify the step, use inconclusive and explain why.",
    JSON.stringify(blank, null, 2),
  ]
    .filter(Boolean)
    .join("\n\n");
  function parse(text) {
    return parseReport(text, task, digest);
  }
  function load() {
    try {
      const value = store().getItem(key);
      if (value) return parse(value);
    } catch {
      /* Unavailable storage or invalid data cannot establish a finding. */
    }
  }
  return {
    task,
    instructions,
    parse,
    load,
    place: unlisted ? "this tab" : "this browser",
    save: (report) => store().setItem(key, JSON.stringify(report)),
    remove: () => store().removeItem(key),
  };
}

export function parseReport(text, task, digest) {
  if (new TextEncoder().encode(text).length > 65536)
    throw Error("Keep the report under 64 KiB.");
  const blocks = [
    ...text.matchAll(/^```(?:json)?[ \t]*\r?\n([\s\S]*?)^```[ \t]*\r?$/gim),
  ];
  if (blocks.length > 1) throw Error("Paste just one report.");
  let r;
  try {
    r = JSON.parse(blocks[0]?.[1] ?? text);
  } catch {
    throw Error(
      "Paste the JSON block from your AI’s reply. If it’s missing, ask for the completed template.",
    );
  }
  if (r?.kind !== "agent")
    throw Error("Use the AI report template from this step.");
  let issue;
  if (task) {
    if (Object.entries(pin(task)).some(([k, v]) => r[k] !== v))
      throw Error(
        "This report doesn’t match this question version. Copy a fresh prompt from this step.",
      );
    issue = validate(task, r);
  } else {
    if (!digest || r.step !== digest)
      throw Error("This report belongs to a different step.");
    const { step, ...rest } = r;
    const local = { id: step, digest: step };
    if (Object.keys(pin(local)).some((k) => k in rest))
      throw Error("Unexpected task identifiers.");
    issue = validate(local, { ...pin(local), ...rest });
  }
  if (issue)
    throw Error(
      issue + ". Ask your AI to correct the report and paste it again.",
    );
  if (
    ["method", "evidence", "limitations"].some(
      (k) => r[k].trim().toLowerCase() === "unknown",
    )
  )
    throw Error("Ask your AI to explain the method, evidence and limitations.");
  return r;
}

export const disclosures = [
  "exposure",
  ...fields.filter((k) => k !== "evidence"),
  "artifact",
  "priorArt",
  "witness",
  "scope",
];
