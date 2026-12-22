import { stepId } from "../public/step-links.js";
// Reading guides for the public briefs. These are questions, never verdicts.
const guides = {
  bsd: ["Number theory", "Rank comparison", "r ≥ m", "s ≥ m", "r = s?"],
  sha: [
    "Algebra",
    "Restriction map",
    "Infinite group",
    "Finite kernel",
    "Image size?",
  ],
  symmetric: [
    "Analysis",
    "Change of variable",
    "s − m/2",
    "m = 1",
    "Shifted line?",
  ],
  tate: [
    "Algebraic geometry",
    "Order of vanishing",
    "s → 1",
    "Leading term",
    "Order r?",
  ],
  beal: [
    "Number theory",
    "Divisibility",
    "p divides two",
    "Reduce mod p",
    "Third term?",
  ],
  powerful: [
    "Number theory",
    "Consecutive integers",
    "8 = 2³",
    "9 = 3²",
    "Third term?",
  ],
  adelic: [
    "Algebraic geometry",
    "Rescaling",
    "Sample once",
    "Multiply by λ",
    "Same law?",
  ],
  heights: [
    "Algebraic geometry",
    "Orbit weights",
    "Conjugates",
    "Equal shares",
    "Mass ≤ ½?",
  ],
  abc: [
    "Number theory",
    "Uniform bound",
    "Two bounds",
    "Divide by R¹⁺ε",
    "One constant?",
  ],
  vojta: [
    "Algebraic geometry",
    "Divisor degree",
    "0, 1, ∞",
    "Add degrees",
    "Coefficient?",
  ],
  schanuel: [
    "Algebra",
    "Basis selection",
    "Full tuple",
    "Select basis",
    "Field bound?",
  ],
  dedekind: [
    "Analysis",
    "Series comparison",
    "Ideals in ℤ",
    "Generators",
    "Same series?",
  ],
  tensors: [
    "Algebra",
    "Asymptotic cost",
    "Direct sum",
    "Cost per copy",
    "Overhead?",
  ],
  hodge: [
    "Algebraic geometry",
    "Matrix reduction",
    "diag(1, p)",
    "Reduce mod p",
    "Same rank?",
  ],
  periods: [
    "Analysis",
    "Subsequence",
    "Eventual bound",
    "Select scales",
    "Still valid?",
  ],
  mumford: [
    "Algebraic geometry",
    "Group inclusion",
    "Subgroup",
    "Equal dimension",
    "Equality?",
  ],
  oddzeta: [
    "Number theory",
    "Word recurrence",
    "Weight w",
    "First symbol",
    "Recurrence?",
  ],
  leopoldt: [
    "Algebra",
    "Polynomial relations",
    "Logarithms",
    "Substitute basis",
    "Relations?",
  ],
  padic: [
    "Number theory",
    "Domain restriction",
    "Open disk",
    "Select basis",
    "Inside disk?",
  ],
  zilber: [
    "Algebraic geometry",
    "Degree bound",
    "Degree ≥ 1",
    "Sum degrees",
    "Count bound?",
  ],
  abcformal: [
    "Formal statements",
    "Exponent selection",
    "ε > 0",
    "Choose n",
    "εₙ ≤ ε?",
  ],
  valiant: [
    "Complexity",
    "Class separation",
    "In VNP",
    "Outside VP",
    "Strict inclusion?",
  ],
  matrix: [
    "Complexity",
    "Exponent bound",
    "s < 9/4",
    "Compare costs",
    "Infimum?",
  ],
  alpoge: [
    "Formal statements",
    "Critical strip",
    "0 < Re(s) < 1",
    "Exclusions",
    "Applicable?",
  ],
  jacobian: [
    "Algebra",
    "Lift a collision",
    "Same image",
    "Add coordinates",
    "Still equal?",
  ],
  eth: [
    "Complexity",
    "Quantifier scope",
    "Fixed k ≥ 2",
    "Set k = 3",
    "Covered?",
  ],
  geometric: [
    "Geometry",
    "Ratio selection",
    "0 < r < 1",
    "Set r = ½",
    "Same copies?",
  ],
  dyadic: [
    "Geometry",
    "Interval test",
    "Interval",
    "Scale sequence",
    "Fits inside?",
  ],
  distances: [
    "Geometry",
    "Lattice distances",
    "m per axis",
    "Square gaps",
    "Count bound?",
  ],
  erdossos: [
    "Combinatorics",
    "Component size",
    "Cliques",
    "Degree t − 2",
    "Tree fits?",
  ],
  navier: [
    "Analysis",
    "Smooth extension",
    "Compact support",
    "Time → 1",
    "Bounded?",
  ],
  sphere: [
    "Geometry",
    "Quotient sets",
    "Equal sets",
    "Apply power",
    "Equal roots?",
  ],
  spectral: [
    "Analysis",
    "Equality cases",
    "Lower bound",
    "Equality",
    "Support?",
  ],
  riemann: [
    "Analysis",
    "Parameter order",
    "Choose C",
    "Fix B(C)",
    "Then R > B?",
  ],
  example: ["Algebra", "Domain check", "x = −1", "√(x²) = 1", "1 ≠ −1"],
};
const extra = {
  riemann: [
    null,
    ["Zero transfer", "Strip", "Transfer to g", "Critical line?"],
    ["Compare bounds", "Lower estimate", "Check units", "Upper bound?"],
    ["Uniformity", "Configuration", "Choose cap", "Uniform?"],
    ["Limit order", "Fix parameters", "Increase R", "What varies?"],
  ],
  spectral: [
    null,
    ["Moment equations", "Four nodes", "Solve weights", "Signs?"],
    ["Error intervals", "Two moments", "Midpoint", "Shared value?"],
    ["Index range", "Moment zero", "Error model", "Included?"],
  ],
  example: [null, ["Revised domain", "x ≥ 0", "Square x", "Unique root?"]],
};
export function statusFor(step) {
  const outcomes = [
    ...(step.recorded || []).map((c) => c.result.outcome),
    ...(step.publicReports || []).map((r) => r.outcome),
  ];
  if (step.witness || outcomes.includes("counterexample"))
    return ["counter", "× Counterexample"];
  if (!outcomes.length) return ["open", "○ Awaiting review"];
  if (outcomes.every((o) => ["supported", "checked implication"].includes(o)))
    return ["support", "✓ Checks support step"];
  return ["mixed", "◇ Inspect reports"];
}
function drawing(key) {
  const circles = (points) =>
    points
      .map(
        ([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="currentColor"/>`,
      )
      .join("");
  if (key === "hodge")
    return '<path d="M82 9h-7v46h7m44-46h7v46h-7m65-46h-7v46h7m44-46h7v46h-7M144 32h26l-6-6m6 6-6 6"/><g stroke="none" fill="currentColor" font-size="16"><text x="85" y="26">1　0</text><text x="85" y="47">0　p</text><text x="194" y="26">1　0</text><text x="194" y="47">0　0</text></g>';
  if (key === "erdossos")
    return [72, 160, 248]
      .map(
        (x) =>
          `<path d="M${x} 9l-24 43h48z"/>` +
          circles([
            [x, 9],
            [x - 24, 52],
            [x + 24, 52],
          ]),
      )
      .join("");
  if (["geometric", "dyadic"].includes(key))
    return (
      '<path d="M24 32H296"/>' +
      circles([0, 1, 2, 3, 4, 5].map((i) => [30 + 252 / 2 ** i, 32]))
    );
  if (key === "distances")
    return (
      '<path d="M104 52L216 12"/>' +
      circles(
        Array.from({ length: 15 }, (_, i) => [
          104 + (i % 5) * 28,
          12 + 20 * Math.floor(i / 5),
        ]),
      )
    );
  if (["navier", "alpoge"].includes(key))
    return (
      '<path d="M36 52H284M54 6V56M244 6V56" stroke-dasharray="4 4"/><rect x="54" y="10" width="190" height="42" fill="currentColor" fill-opacity=".09" stroke="none"/>' +
      (key === "navier"
        ? '<path d="M54 48Q222 48 238 6"/><text x="252" y="27" fill="currentColor" stroke="none">t = 1</text>'
        : '<path d="M149 6V56"/>' +
          circles([
            [149, 26],
            [149, 44],
          ]))
    );
  if (key === "valiant")
    return (
      '<ellipse cx="160" cy="32" rx="92" ry="28"/><ellipse cx="130" cy="32" rx="44" ry="19"/>' +
      circles([
        [130, 32],
        [221, 32],
      ])
    );
  return "";
}
export function researchGallery(catalog, esc) {
  const items = Object.values(catalog).flatMap(({ group, body, steps }) =>
    steps.map((step, i) => {
      const [field, ...guide] = guides[group] || [
        "Other",
        "Argument map",
        "Assumptions",
        "Argument",
        "Conclusion?",
      ];
      const [label, ...nodes] =
        extra[group]?.[i] ||
        (i
          ? ["Argument map", "Assumptions", "Argument", "Conclusion?"]
          : guide);
      const [state, status] = statusFor(step);
      const svg = i ? "" : drawing(group);
      const id = group + "-" + (i + 1);
      const link = "/research/" + group + "/#" + stepId(i);
      const html = `<article class="proofCard ${state}" data-field="${esc(field)}" data-state="${state}" id="guide-${id}">
 <header><span>${esc(field)}</span><b>${status}</b></header>
 <a class="guidePaper" href="${link}">${esc(body.title)}</a>
 <h3>${esc(step.question)}</h3>
 <figure><figcaption>${esc(label)} · Step ${i + 1}</figcaption>
 ${svg ? `<svg viewBox="0 0 320 64" aria-hidden="true" stroke="currentColor" stroke-width="1.6" fill="none">${svg}</svg>` : ""}
 <div>${nodes.map((n) => `<span>${esc(n)}</span>`).join('<i aria-hidden="true">→</i>')}</div></figure>
 <details><summary>Inspect reasoning</summary>
 ${[
   ["Assumptions", step.assumptions],
   ["What to check", step.argument],
   ["Why it matters", step.importance],
   ["Counterexample", step.witness],
   ...(step.recorded || []).map((c) => [
     c.group + " · " + c.result.outcome,
     c.result.method,
   ]),
   ...(step.publicReports || []).map((r) => [
     r.byline + " · " + r.outcome,
     r.method,
   ]),
 ]
   .filter(([, v]) => v)
   .map(([k, v]) => `<p><b>${esc(k)}</b>${esc(v)}</p>`)
   .join("")}
 <a href="${link}">Read the full step →</a></details></article>`;
      return { group, field, html, id };
    }),
  );
  const fields = [...new Set(items.map((x) => x.field))].sort();
  const sample = ["navier-1", "hodge-1", "riemann-1"]
    .map((id) => items.find((x) => x.id === id)?.html)
    .join("");
  return {
    sample: `<div class="bar"><h2>Proof questions</h2><a href="/proof-questions/">Explore all papers →</a></div><div class="proofGallery">${sample}</div>`,
    body: `<a href="/#activity">← Recent computations</a><h1>Proof questions</h1><p>${Object.keys(catalog).length - 1} papers and a worked example. Each diagram illustrates one question. Review labels apply only to that step.</p>
 <div class="guideTools"><input aria-label="Search papers" type="search" placeholder="Search papers or questions"><select aria-label="Subject"><option value="">All subjects</option>${fields.map((f) => `<option>${esc(f)}</option>`).join("")}</select><select aria-label="Review status"><option value="">All statuses</option><option value="open">Awaiting review</option><option value="support">Checks support step</option><option value="counter">Counterexample</option><option value="mixed">Inspect reports</option></select><button type="button">Reset</button></div>
 <p id="guideCount" role="status"></p><div class="proofGallery">${items.map((x) => x.html).join("")}</div><script defer src="/guides.js"></script>`,
  };
}
