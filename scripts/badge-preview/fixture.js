// Synthetic evidence for the local simulator and tests only.
import pairs from "../../data/records-v2.json" with { type: "json" };
export function checked(entry) {
  const pair = structuredClone(pairs.find((p) => p.proof.id === entry.file));
  for (const record of [pair.proof, pair.problem]) {
    for (const f of Object.values(record.fields))
      Object.assign(f, {
        value: f.value || "fixture",
        date: "2025-01-01",
        status: "verified",
        checker: "Independent reader",
        group: "Other group",
      });
  }
  const f = pair.proof.fields;
  for (const [k, value] of [
    ["C6", "passed"],
    ["C7", "audited"],
    ["C8", "matched"],
  ])
    Object.assign(f[k], {
      value,
      digest: f.C4.value,
      source: "https://example.org/evidence",
    });
  f.D4.disputed = false;
  f.E1.value = "none found";
  f.E3 = { ...f.E1, value: [{ source: "index", query: "exact question" }] };
  pair.proof.publicBadge = {
    approved: true,
    scope: entry.id,
    evidence: "https://example.org/report",
  };
  return pair;
}
