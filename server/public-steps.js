import { briefs, anchors } from "../data/briefs.js";
import { claims } from "../data/claims.js";
import { canonical, hash } from "./archive.js";

// Keep the archive's original order, including additional questions.
const questionIds = {
  spectral: [null, "spectral-1", null],
  riemann: ["erh-1", "rh-1", "gain-1"],
};

export function curatedSteps(group) {
  const body = briefs[group];
  const steps = body.steps.map((s, i) => ({ ...s, source: anchors[group]?.[i] ?? body.url }));
  for (const c of claims.filter((c) => c.group === group)) {
    let step = steps[questionIds[group].indexOf(c.id)];
    if (!step) {
      step = {
        question: c.question,
        location: c.url.split("/").pop().replace("#L", " · lines ").replace("-L", "–"),
        argument: c.statement,
        assumptions: c.scope,
        importance: c.context,
        source: c.url,
        archiveOnly: true,
      };
      steps.push(step);
    }
    step.claim = c;
  }
  return steps;
}

export function stepPin(version, step) {
  return hash(canonical([version, step.location, step.question, step.assumptions, step.argument]));
}

export function curatedTasks(group) {
  if (!Object.hasOwn(briefs, group)) return [];
  const body = briefs[group];
  return curatedSteps(group).map(({ claim, source, archiveOnly, ...step }, i) => {
    const pin = stepPin(body.version, step);
    const id = `curated/${group}/${i}/${pin}`;
    return {
      id, group, pin, related: claim?.id,
      target: { id, source: body.title, url: source, version: body.version,
        claim: body.claim, ...step, manifest: pin },
    };
  });
}
