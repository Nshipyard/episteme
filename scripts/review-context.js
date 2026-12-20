// Reading aids are separate from the exact signed question and its digest.
const meanings = {
  "sqrt-1":
    "Does squaring a number and taking its positive or zero root always recover the original number?",
  "sqrt-2":
    "If the starting number cannot be negative, does taking the root undo squaring?",
  "erh-1":
    "Can the same example both stay below a fixed limit and exceed that limit?",
  "gain-1":
    "Do both estimates measure the same net change per lane after subtracting the same cost?",
  "upper-1":
    "After prices and size limits are fixed, can one ceiling cover every allowed example at all sufficiently large relevant scales?",
  "lower-1":
    "Can one fixed size rule allow examples beating any target once the scale is large enough?",
  "rh-1":
    "Does the result for number fields force every nontrivial zero of the ordinary zeta function onto the middle line?",
  "spectral-1":
    "Can the proposed amount of hidden mass actually occur up to and including the stated error limit, and no further?",
  "cubic-1":
    "Is total mass exact while the next three measurements each have the same error allowance?",
};
const terms = {
  example:
    "Real numbers include negative numbers, zero and positive numbers. The principal square root is the nonnegative number whose square equals the input. Absolute value is distance from zero.",
  spectral:
    "A positive scalar measure assigns nonnegative mass. Moment k sums mass weighted by position raised to k. Moment zero is total mass. err3 is the list of allowed errors (0, e, e, e). cubic_system is the set of four sign constraints on interpolation weights at 0, 1/8, 3/8 and 1/2. Interpolation reconstructs a cubic from four values. M(e) is the proposed largest mass at the outer point 3/4. Attainment means an allowed measure realizes that value.",
  riemann:
    "A Galois number field is a finite normal, separable extension of the rationals. An automorphism preserves the field operations. Chebotarev describes the distribution of prime splitting types. The digit prime q sets the base. A scale s indexes the construction. Excess is the extra supply required by the arithmetic estimate. Frequent means at arbitrarily large scales. Eventual means at every sufficiently large scale. H and J price the initial configuration V and its final extension. Gain G is final value minus initial value and the low observation charge, divided by the number n of lanes. ℓ and y specify the observations and construction data. Admissible means meeting the construction restrictions for the fixed parameter C. B is the cap and R the requested target.",
};
export function context(c, events, reports, esc) {
  const glossary =
    c.id === "rh-1"
      ? "The Dedekind zeta function encodes arithmetic of a number field. Over the rationals it gives the ordinary Riemann zeta function ζ. A zero has value zero. A pole is a singularity. Re(s) is the real part of a complex input. The critical strip has real part between zero and one. The critical line has real part one half. Mathlib is Lean’s mathematics library."
      : terms[c.group];
  const history = events
    .filter(
      (e) =>
        e.claim?.key === c.key ||
        e.report?.task === c.id ||
        (c.key === "sqrt" && e.subject === "sqrt-1-witness") ||
        (c.group === "spectral" && e.type === "local log"),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.sequence - b.sequence)
    .map((e) => {
      const action = e.claim
        ? (e.claim.version === 1 ? "Submitted" : "Revised") +
          " v" +
          e.claim.version +
          " · pinned to " +
          e.claim.url
        : e.report
          ? [
              e.report.kind,
              e.report.model,
              e.report.outcome === "checked implication"
                ? (e.report.kind === "agent" ? "Agent" : "Human") +
                  " checked · self-reported"
                : e.report.outcome,
              e.report.limitations,
            ].join(" · ")
          : e.type === "local log"
            ? "Project reproduction · " + e.id
            : "Counterexample · x = −1";
      return "<li>" + esc([e.date, e.alias, action].join(" · ")) + "</li>";
    })
    .join("");
  return {
    history: '<h2>Activity</h2><ol class="history">' + history + "</ol>",
    plain: "<p>" + esc(meanings[c.id]) + "</p>",
    terms:
      "<h2>Glossary</h2><p>" +
      esc(glossary) +
      "</p><p><b>" +
      esc(c.glossary[0]) +
      ".</b> " +
      esc(c.glossary[1]) +
      "</p><h2>Prior art</h2><p>" +
      esc(
        reports(c)
          .map((r) => r.report.priorArt)
          .filter(Boolean)
          .join(" · ") || "No search recorded for this version.",
      ) +
      "</p>",
  };
}
