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
    steps: request.steps.map((live, i) => {
      const step = archive.steps[i];
      if (!step || step.archiveOnly) return live;
      return {
        ...live,
        source: step.source,
        questionRef: step.questionRef,
        publicReports: step.publicReports,
        recorded: step.recorded,
      };
    }).concat(archive.steps.filter(s=>s.archiveOnly)),
  };
}
export function summarize(s) {
  const community = [...s.checks, s.followup].filter((r) => r?.result);
  const reports = [...community, ...(s.project || []), ...(s.recorded || [])];
  const outcomes = reports
    .map((r) => r.role==="human" && r.result.outcome==="supported"?"human":r.result.outcome)
    .concat((s.publicReports || []).map((r) => r.kind!=="agent" && finding([r.outcome])==="supported"?"human":r.outcome));
  for (const review of s.reviews || []) {
    outcomes.push(review.kind === "human" && finding([review.outcome]) === "supported"
      ? "human" : review.outcome);
  }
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
      ? s.checks.length || s.inProgress
        ? "In review"
        : "Awaiting review"
      : outcomes.length === 1
        ? "1 finding"
        : outcomes.length + " findings";
  // Follow-ups contribute evidence but never fill a second review slot.
  const agents = s.checks.filter((r) => r.role !== "human");
  const communityCount = agents.filter((r) => r.result).length;
  // Live papers include assigned checks. Curated papers expose only the count.
  const occupiedSlots = agents.length + (s.inProgress || 0);
  return { result, priority, status, mixed, communityCount, occupiedSlots };
}

// Rank only the current steps the reader can offer for a public agent check.
// Keep the original indices for the connector, links and proof order.
export function recommendReview(available) {
  const [step] = available.toSorted((a, b) =>
    a.priority - b.priority ||
    Number(b.mixed) - Number(a.mixed) ||
    Number(b.result === "open") - Number(a.result === "open") ||
    a.occupiedSlots - b.occupiedSlots ||
    (a.paperOrder ?? 0) - (b.paperOrder ?? 0) ||
    a.i - b.i
  );
  if (!step) return;
  if (step.mixed) return { step, reason: "Previous checks disagree on this step." };
  const reasons = {
    counterexample: "A reviewer reported a possible counterexample.",
    gap: "A reviewer flagged a possible gap in the argument.",
    uncertain: "An earlier check was inconclusive.",
    open: step.occupiedSlots
      ? "One review is underway. A second independent check would help."
      : "It’s the first step still awaiting review.",
    comment: "The existing comments leave this question open.",
  };
  const reason = reasons[step.result] ?? (step.communityCount
    ? "This step still needs a second community check."
    : "No community agent has checked this step yet.");
  return { step, reason };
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
