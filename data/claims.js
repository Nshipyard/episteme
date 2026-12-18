import { hash, canonical } from "../server/archive.js";
import fs from "node:fs";
const pins = JSON.parse(fs.readFileSync("data/pins.json"));
export const site = "https://episteme.nshipyard.com",
  repo = "https://github.com/Nshipyard/episteme";
export const revision = "0a7d702ba75db81ba09de7600adeefcd637588c1",
  spectral = "ea9fbebc98874db99532ae8abb44e03e35bc4a0f";
export const base = "https://github.com/openai/math/blob/" + revision + "/",
  lean = base + "lean/OAI/NumberTheory/ExtendedRiemannHypothesis/",
  paper =
    base +
    "preprints/The-extended-Riemann-hypothesis-for-Dedekind-zeta-functions-December-11-2026/build/main.tex",
  spec =
    "https://github.com/Nshipyard/preprint/blob/" +
    spectral +
    "/preprints/spectral-detection/";
const real = "The radical denotes the principal, nonnegative square root.";
const cases = [
  [
    "sqrt",
    1,
    "Does this step require x ≥ 0?",
    "Square roots over the reals",
    "For every real x, the square root of x squared equals x.",
    String.raw`\sqrt{x^2}=x`,
    "x ∈ ℝ. " + real,
    "Squaring erases the sign. The proposed argument cancels the square and the radical. Check that cancellation when x is negative.",
    "/methods/#example",
    [],
    [
      "Principal root",
      "The unique nonnegative real number whose square equals the radicand.",
    ],
  ],
  [
    "sqrt",
    2,
    "When is the principal root unique?",
    "Square roots over the reals",
    "For every nonnegative real x, the square root of x squared equals x.",
    String.raw`x\ge 0\implies\sqrt{x^2}=x`,
    "x ∈ ℝ and x ≥ 0. " + real,
    "The number x is now nonnegative and its square is x². Does uniqueness of the principal square root justify the final step?",
    "/methods/#example",
    [],
    [
      "Revision",
      "The domain changed. Evidence from the first argument stays on version 1.",
    ],
  ],
  [
    "erh",
    1,
    "Do the two bounds use the same gain?",
    "The extended Riemann hypothesis for Dedekind zeta functions",
    "The arithmetic bound caps gain at B. The geometric construction can exceed any prescribed R. Can we apply both to one admissible configuration?",
    String.raw`R\leq \operatorname{gain}(H,J,V,\ell,y)\leq B<R`,
    "One Galois number field with Chebotarev, a digit prime q ≥ 10⁶, common scale parameters and frequently occurring excess.",
    "Fix H and J from the upper bound. With these prices the lower bound gives C before R is chosen. The upper bound then gives B for that C. Pick R > B. Intersect the two eventual conditions with frequent excess. Check that the constructed example meets the cap’s admissibility condition.",
    lean + "Comparison/CriticalLine.lean",
    ["upper", "lower", "gain"],
    [
      "Quantifier order",
      "A choice of C depending on R would let B depend on R too. Try this change as a separate control.",
    ],
  ],
  [
    "gain",
    1,
    "What is being normalized?",
    "Gain per lane",
    "Both statements refer to the same gain function. Identify the charge subtracted before division.",
    String.raw`G=\frac{J(V_{\rm final})-H(V)-\operatorname{charge}(\ell)}{n}`,
    "Nonzero lane count n, finite sets, fixed cold prices H and J.",
    "The expression abbreviates the two centers. Trace V.withFinal and the low observations in the definition before matching it to manuscript notation.",
    lean + "Comparison/Gain.lean#L62-L65",
    [],
    [
      "Source mapping",
      "A notation match alone cannot establish semantic equivalence.",
    ],
  ],
  [
    "upper",
    1,
    "May the cap depend on the configuration?",
    "Arithmetic upper bound",
    "After the field and digit prime, choose prices H and J. For each choice of scale parameters, automorphism and C there is one cap B.",
    String.raw`\exists B\;\forall^{\mathrm{eventual}}s,\quad \mathrm{Excess}\Rightarrow G\le B`,
    "Chebotarev, a digit prime, excess at the scale and admissibility for C.",
    "The cap precedes the choice of admissible example. The Lean comparison needs bounded gain. Compare this with the asymptotic estimate in the manuscript.",
    lean + "Activation/Statement.lean#L27-L36",
    ["gain"],
    [
      "Arithmetic estimate",
      "Check which quantities are fixed before choosing B.",
    ],
  ],
  [
    "lower",
    1,
    "Which parameter stays fixed as R grows?",
    "Geometric construction",
    "For arbitrary prices, one C works for all requested lower bounds R.",
    String.raw`\exists C\;\forall R,\quad G\ge R\ \text{eventually for some example}`,
    "Digit prime q ≥ 10⁶, fixed scale parameters and prices H and J.",
    "A new admissible example may be built at each sufficiently large scale. Check where the size threshold on q enters and why excess is unnecessary here.",
    lean + "Comparison/Gain.lean#L67-L83",
    ["gain"],
    [
      "Admissibility",
      "C controls which examples are available. It must work for arbitrarily large R.",
    ],
  ],
  [
    "rh",
    1,
    "How does the rational case yield classical RH?",
    "The Riemann hypothesis",
    "Trace the specialization from the Dedekind zeta statement to the Riemann hypothesis in Mathlib.",
    String.raw`0<\Re(s)<1,\quad\zeta(s)=0\implies\Re(s)=\tfrac12`,
    "Specialize to the rational field. Work in the open critical strip.",
    "Main.lean invokes CriticalLine.riemannHypothesis on dedekindZeta_criticalLine. Inspect the bridge for removal of the pole and its handling of zeros.",
    lean + "Main.lean#L23-L25",
    ["erh"],
    [
      "Separate development",
      "The Alpöge project has a different proof history. Its records do not transfer to this argument.",
    ],
  ],
  [
    "spectral",
    1,
    "Where does the sharp error threshold come from?",
    "Sharp Spectral Detection Bounds Under Deterministic Measurement Errors",
    "For degree three, the proposed greatest feasible mass is attained exactly through a specified error threshold.",
    String.raw`M(e)=\frac{2+968e}{27},\quad 0\le e\le\frac{5}{2872}`,
    "Positive scalar measures. Grid from 0 to 1/2, outer point 3/4. Equal nonnegative errors on moments 1–3 and zero error on moment 0.",
    "The proof reduces attainment to a sign condition at the left node. Check that the cubic system makes the other three inequalities redundant. Beyond the threshold the formula no longer gives an attained maximum.",
    spec + "lean/Announcement.lean#L8-L25",
    ["cubic"],
    [
      "Scope",
      "The scalar representation is assumed. The argument makes no experimental prediction.",
    ],
  ],
  [
    "cubic",
    1,
    "Does the uniform error include moment zero?",
    "Cubic sign condition",
    "The error schedule fixes the mass and permits the same error on each positive moment.",
    String.raw`\varepsilon_0=0,\quad\varepsilon_1=\varepsilon_2=\varepsilon_3=e`,
    "e ≥ 0. Interpolation nodes 0, 1/8, 3/8 and 1/2.",
    "Compare err3 with the coefficients used in cubic_system. Identify which part of the threshold calculation would change if the zeroth moment could move.",
    spec + "lean/Cubic.lean#L9-L63",
    [],
    [
      "Normalization",
      "Moment zero gives the total mass. Changing its tolerance changes the problem.",
    ],
  ],
];
export const path = (c) =>
  "/claims/" + c.key + "/v/" + c.version + "/spans/step/";
export const claims = cases.map(
  ([
    key,
    version,
    question,
    title,
    statement,
    tex,
    scope,
    context,
    url,
    deps,
    glossary,
  ]) => {
    const group =
      key === "sqrt"
        ? "example"
        : ["spectral", "cubic"].includes(key)
          ? "spectral"
          : "riemann";
    const source =
      group === "example"
        ? "Episteme · teaching example"
        : group === "spectral"
          ? "Nshipyard · v0.5"
          : "OpenAI Math · 0a7d702ba75d";
    if (url.startsWith("/")) url = site + url;
    const sourceHash =
      group === "example" ? hash(context) : pins[url.split("#")[0]];
    if (!sourceHash) throw Error(url);
    const occurrence = hash(canonical({ sourceHash, url, source })),
      proposition = hash(canonical({ statement, tex, scope })),
      argument = hash(canonical({ context, proposition, deps })),
      interpretation = hash(occurrence + argument);
    const id = key + "-" + version;
    return {
      id,
      key,
      version,
      question,
      title,
      statement,
      tex,
      scope,
      context,
      url,
      deps,
      glossary,
      source,
      sourceHash,
      group,
      occurrence,
      proposition,
      argument,
      interpretation,
    };
  },
);
export function bundle(c) {
  const payload = {
    ...c,
    dependencies: c.deps.map((k) => claims.find((x) => x.key === k)),
    protocol: "scientific-review/1",
    prompt: "one-step/1",
    rubric:
      "Check only the stated step. Cite the span, explain your derivation or witness and state unresolved limits. No code execution.",
    rights:
      "Citation only for third-party sources. Never include private content.",
    budget:
      "One pass, 10 minutes suggested. Set your own runner limit. No retries.",
    submission:
      "Local JSON or invite-only POST /api/v1/reports. Never paste credentials.",
    schema: site + "/tasks/" + c.id + "/schema.json",
  };
  return { ...payload, digest: hash(canonical(payload)) };
}
