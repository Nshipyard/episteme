import { claims, lean, spec, bundle, site } from "../data/claims.js";
import { template, validate } from "../public/protocol.js";
export const examples = [
  [
    "rh",
    "Trace the rational specialization through Main.lean and Rational.lean.",
    "The bridge specializes CriticalLine to ℚ to obtain the continuation g. For a nontrivial zero, nontrivial_zero_in_strip supplies both strict inequalities. Away from s = 1, meromorphicZeta_zero_iff and the identity with riemannZeta transfer the zero to g. The final application of hgz gives Re(s) = 1/2.",
    "This checks how the rational bridge uses its premises. It assumes the extended critical-line result. No Lean replay or independent proof of RH.",
    lean + "Rational.lean#L51-L91",
  ],
  [
    "erh",
    "Compare the order of choices in the upper and lower statements against the composition in CriticalLine.lean.",
    "Choose H and J from the arithmetic bound. The geometric statement works for those prices and supplies C before R. Fixing C makes the cap B available before selecting R > B. Frequent excess intersects the two eventual conditions, so the same example would have R ≤ gain ≤ B. If C could depend on R, a cap B(C) could grow with R and this comparison would fail.",
    "Conditional on both bounds, the shared gain definition, the digit-prime threshold and the frequency hypothesis. Source inspection only. The altered quantifier is a control.",
    lean + "Comparison/CriticalLine.lean#L22-L39",
  ],
  [
    "spectral",
    "Solve the four signed moment equations in cubic_system with exact rational coefficients. Apply the alternating inequalities in cubic_signs.",
    "The weights in node order are (−5 + 2872e)/27, (4 − 1232e)/9, (−20 − 1904e)/27 and (5 + 1232e)/9. For e ≥ 0 the first must be nonpositive, giving e ≤ 5/2872. The second permits e ≤ 1/308, a weaker condition. The final two already have the required signs. At e = 1/1000 the mass formula yields 371/3375.",
    "This checks the sign reduction with fixed zeroth moment. It assumes the connection from sign feasibility to the maximum. No experimental interpretation or novelty assessment.",
    spec + "lean/Cubic.lean#L38-L62",
  ],
].map(([key, method, evidence, limitations, citation]) => {
  const c = claims.find((c) => c.key === key),
    b = bundle(c);
  const payload = {
    ...template(b),
    method,
    evidence,
    limitations,
    citation,
    outcome: "checked implication",
    exposure: "prior results seen",
    conflicts:
      "Project implementation agent. Examples selected by the project owner.",
    model: "GPT-6 (self-reported)",
    harness: "Codex",
    executor: "Episteme project agent",
    sharedInputs: c.url,
    assistance: "Agent-authored. No independent human assessment.",
    toolchain:
      key === "spectral"
        ? "Python fractions.Fraction"
        : "Pinned Lean source inspection",
  };
  if (validate(b, payload, true)) throw Error("invalid example");
  return { op: "create", kind: "report", payload, offer: true, consent: true };
});
