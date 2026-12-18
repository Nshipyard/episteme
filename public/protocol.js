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
  return {
    type: "object",
    additionalProperties: false,
    required: Object.keys(properties),
    properties,
  };
}
export function validate(b, r) {
  const s = schema(b);
  if (
    !r ||
    typeof r !== "object" ||
    Object.keys(r).length !== s.required.length
  )
    return "Unexpected or missing fields";
  for (const [k, p] of Object.entries(s.properties)) {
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
  return "";
}
