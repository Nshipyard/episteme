// Step indices are permanent. Edges point from a consumer to its inputs.
export function superseded(steps) {
  const next = new Map();
  steps.forEach((s, i) => {
    if (Number.isInteger(s.replaces)) next.set(s.replaces, i);
  });
  return next;
}

// Shortest downstream paths, including diamonds only once.
export function consequences(steps, root, retired = superseded(steps)) {
  const paths = new Map([[root, [root]]]);
  for (const [input, path] of paths)
    steps.forEach((s, i) => {
      if (!retired.has(i) && !paths.has(i) && s.requires?.includes(input))
        paths.set(i, [...path, i]);
    });
  paths.delete(root);
  return paths;
}

export function priorSteps(steps, i) {
  const ids = [];
  while (Number.isInteger(steps[i]?.replaces))
    ids.push((i = steps[i].replaces));
  return ids;
}

export function origin(step, coverage) {
  const round = coverage?.[step.round - 1];
  if (!round || round.author) return "Author";
  const sources = [
    step.candidate,
    ...round.decisions
      .filter((d) => d.mergeInto === step.candidate)
      .map((d) => d.id),
  ];
  return new Set(sources.map((id) => id[0])).size > 1
    ? "Both readers"
    : step.candidate.startsWith("A")
      ? "Auditor"
      : "Mapper";
}

// Include the actual reasoning behind changed prerequisites in downstream
// briefs, without giving fresh reviewers any earlier reports or conclusions.
export function inputsFor(steps, s) {
  const ids = new Set(s.requires || []);
  for (const i of ids) for (const k of steps[i].requires || []) ids.add(k);
  return [...ids].map((i) => {
    const { question, assumptions, argument, requires = [] } = steps[i];
    return { step: i, question, assumptions, argument, requires };
  });
}
