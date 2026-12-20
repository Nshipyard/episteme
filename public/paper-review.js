import { finding } from "./findings.js";

export const readerPath = ({ group, reader, publicId }) =>
  publicId ? "/research/p/" + publicId + "/" :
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
    .map((r) => r.role==="human" && r.result.outcome==="supported"?"human":r.result.outcome)
    .concat((s.publicReports || []).map((r) => r.kind!=="agent" && finding([r.outcome])==="supported"?"human":r.outcome));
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
  // Follow-ups contribute evidence but never fill a second review slot.
  const communityCount = s.checks.filter((r) => r.result && r.role !== "human").length;
  return { result, priority, status, mixed, communityCount };
}

export function nextAction(s) {
  if (s.mixed) return "Compare the conflicting checks";
  if (s.warning) return "Check the prerequisite";
  return {
    counterexample: "Test the counterexample against the assumptions",
    gap: "Identify the missing justification",
    uncertain: "Clarify the unresolved question",
    comment: "Check the inference independently",
    open: "Check the reasoning",
    known:"Compare the earlier publication with this claim",
    human:"Inspect the human review",
    supported: "Inspect the supporting argument",
  }[s.result];
}

// One focused request. Keep unlisted URLs out of public citations.
export function professorRequest(body, step, url, unlisted) {
  const clean = (value) => value.replace(/\s+/gu, " ").trim();
  const title = clean(body.title);
  const prose = (text) =>
    clean(text).replace(/\$([a-zA-Z0-9 =+.,()<>-]+)\$/gu, "$1");
  if (!step)
    return `Subject: A first question about ${title}

Dear Professor,

I’m looking for the step in “${title}” that most needs scrutiny. If you have a moment, could you point me to one inference you would want justified? A section number by email would help.

${url}

Thank you for considering it.`;
  const version = clean(body.version).replace(/(?:^| · )[a-f0-9]{7,40}$/i, "");
  const source = version ? ` (${version})` : "";
  const ask = step.mixed
    ? "The checks reached different verdicts. A sentence on what the assumptions allow would help me revise the statement."
    : step.result === "counterexample"
      ? "A check flagged a possible counterexample. I’d value your judgment on whether it meets the assumptions."
      : step.result === "gap"
        ? "A check flagged a possible gap. One sentence on the missing justification would help me revise this step."
        : "Could you tell me whether this step follows as written? If it needs another assumption, could you please point it out?";
  return `Subject: ${title}${source} — ${clean(step.location)}

Dear Professor,

Could you help me settle one question in “${title}”${source}?

${prose(step.question)}

${ask}

${url}${unlisted ? "\nThis unlisted link also opens the rest of the review. Please keep it private." : ""}

I’ll credit any contribution I use in the revision with your permission.

Thank you for considering it.`;
}

// Printed page numbers and PDF indices can differ. Only use explicit PDF indices.
export function passageSource(body, step) {
  const src = step.source || body.url;
  const page = /^PDF page ([1-9]\d*)\b/i.exec(step.location)?.[1];
  if (!page || src.includes("#")) return { src };
  const url = new URL(src, body.url);
  if (!/\.pdf$/i.test(url.pathname) &&
      !(url.hostname === "arxiv.org" && url.pathname.startsWith("/pdf/")))
    return { src };
  url.hash = "page=" + page;
  return { src: url.href, page };
}
