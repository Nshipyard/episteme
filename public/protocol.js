export const fields = [
  "method",
  "evidence",
  "limitations",
  "conflicts",
  "assistance",
  "model",
  "harness",
  "toolchain",
  "sharedInputs",
  "executor",
  "citation",
];
export const outcomes = [
  "inconclusive",
  "checked implication",
  "objection",
  "counterexample",
  "missing assumption",
  "explanation",
  "reproduction",
  "alternative argument",
  "already known",
];
export const pin = (b) => ({
  protocol: "scientific-review/1",
  task: b.id,
  manifest: b.digest,
  target: b.argument,
  source: b.occurrence,
  proposition: b.proposition,
  scope: b.scope,
  prompt: b.prompt,
});
export function template(b) {
  return {
    ...pin(b),
    kind: "agent",
    outcome: "inconclusive",
    exposure: "unknown",
    ...Object.fromEntries(fields.map((k) => [k, "unknown"])),
    method: "",
    evidence: "",
    limitations: "",
    citation: b.url,
    artifacts: [],
  };
}
export function schema(b) {
  let properties = {
    ...Object.fromEntries(
      Object.entries(pin(b)).map(([k, v]) => [k, { const: v }]),
    ),
    kind: { enum: ["human", "assisted", "agent"] },
    outcome: { enum: outcomes },
    exposure: { enum: ["unknown", "first pass", "prior results seen"] },
    ...Object.fromEntries(
      fields.map((k) => [
        k,
        { type: "string", pattern: "\\S", maxLength: 4000 },
      ]),
    ),
    artifacts: { type: "array", maxItems: 0 },
  };
  const required = Object.keys(properties);
  for (const name of ["priorArt", "witness", "artifact"])
    properties[name] = { type: "string", minLength: 1, maxLength: 4000 };
  properties.artifact.pattern = "^https://[^\\s]+$";
  return {
    type: "object",
    additionalProperties: false,
    required,
    allOf: Object.entries({
      "already known": "priorArt",
      counterexample: "witness",
      "checked implication": "artifact",
      reproduction: "artifact",
    }).map(([outcome, key]) => ({
      if: { properties: { outcome: { const: outcome } } },
      then: { required: [key] },
    })),
    properties,
  };
}
export function validate(b, r, archived = false) {
  const s = schema(b);
  if (
    !r ||
    typeof r !== "object" ||
    Object.keys(r).some((k) => !Object.hasOwn(s.properties, k))
  )
    return "Unexpected or missing fields";
  for (const [k, p] of Object.entries(s.properties)) {
    if (!Object.hasOwn(r, k) && !s.required.includes(k)) continue;
    let v = r[k];
    if (
      "const" in p
        ? v !== p.const
        : p.enum
          ? !p.enum.includes(v)
          : p.type === "array"
            ? !Array.isArray(v) || v.length
            : typeof v !== "string" || !v.trim() || [...v].length > 4000
    )
      return "Check " + k;
  }
  if (!archived && r.outcome === "counterexample" && !r.witness)
    return "Include a witness";
  if (
    !archived &&
    ["checked implication", "reproduction"].includes(r.outcome) &&
    !r.artifact
  )
    return "Include an artifact link";
  if (
    r.artifact &&
    (!URL.canParse(r.artifact) || !/^https:\/\/\S+$/.test(r.artifact))
  )
    return "Use an HTTPS artifact link";
  if (r.priorArt && !validPriorArt(r.priorArt))
    return "Include a dated citation or each source and exact query";
  if (r.outcome === "already known" && !datedCitation(r.priorArt))
    return "Include a dated citation";
  return "";
}

export function datedCitation(value) {
  return (
    typeof value === "string" &&
    /\b[12]\d{3}\b/.test(value) &&
    /[a-z]{3}/i.test(value) &&
    !/none found/i.test(value)
  );
}

export function validPriorArt(value) {
  if (datedCitation(value)) return true;
  if (typeof value !== "string") return false;
  const [header, ...entries] = value.trim().split(/\r?\n/);
  return (
    /^searched, none found$/i.test(header.trim()) &&
    entries.length > 0 &&
    entries.every((entry) => /^\s*[^|\s][^|]*\|\s*\S.+/.test(entry))
  );
}
