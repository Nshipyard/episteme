import { spec, lean, spectral, revision, claims } from "./claims.js";
import { recent } from "./recent.js";
export const briefs = {
  ...recent,
  spectral: {
    title: claims.find((c) => c.id === "spectral-1").title,
    url: spec + "paper.pdf",
    version: "v0.5 · " + spectral.slice(0, 12),
    claim:
      "For normalized measures and a fixed zeroth moment, the proposed bound h on hidden mass is attained exactly when the interpolation weights have the required signs. The cubic example tests the endpoint.",
    steps: [
      {
        location: "§4.2 · Theorem 3, equality case",
        question: "Does equality force every extremizer onto the contact grid?",
        assumptions:
          "P is an affine rescaling of the Chebyshev polynomial of degree N≥1 on [a,r], 0≤a<r<s<1. P(s)=D>1. The null law μ is a probability on [a,r], the alternative ν on [a,1], t=ν([s,1]). Their kth moments differ by at most 2eₖ and b=Σ |pₖ|eₖ, k=1,…,N.",
        argument:
          "t(1+D)−1 ≤ ∫P dν ≤ ∫P dμ+2b ≤ 1+2b. At t=h=(2+2b)/(1+D) all inequalities bind. The paper places μ at P=1, ν below s at P=−1, and the outer mass at s. With ℓᵢ the contact-grid cardinal polynomials and L(f)=2Σ eₖ sign(pₖ) fₖ, testing μ−ν+hδₛ gives wᵢ=hℓᵢ(s)−L(ℓᵢ). Check the support step including (r,s), and whether equality fixes zero-radius coordinates.",
        importance:
          "The cubic arithmetic alone cannot rule out an off-grid extremizer. The converse and uniqueness both depend on this step.",
      },
      {
        location: "§6 · Three lags",
        question: "Which weight sets the last attainable error level?",
        assumptions:
          "e ≥ 0, h=(2+968e)/27, moments of order 1 to 3 have uniform radius e. Moment zero is exact.",
        argument:
          "For nodes x=(0,1/8,3/8,1/2), solve Σ wᵢ xᵢᵏ=h(3/4)ᵏ+(0,−2,2,−2)ₖ e for k=0,…,3. Check w₀≤0, w₁≥0, w₂≤0, w₃≥0, including equality.",
        importance:
          "A reversed inequality changes the reported measurement tolerance.",
      },
      {
        location: "§4 · Measurement model",
        question: "When does doubling each error radius suffice?",
        assumptions:
          "Each reported raw moment is in an independent deterministic interval of radius eₖ around its true value. Both laws have mass one.",
        argument:
          "If |mₖ−nₖ|≤2eₖ, choose yₖ=(mₖ+nₖ)/2. Then |mₖ−yₖ| and |nₖ−yₖ| are at most eₖ for every k. Conversely, a shared y gives the doubled bounds by the triangle inequality.",
        importance:
          "This is the bridge from an experimental error model to the mathematical constraints. A correlated error set would need a separate check.",
      },
    ],
  },
  riemann: {
    title: "The Riemann hypothesis",
    url: lean + "Main.lean#L16-L25",
    version: "OpenAI Math · " + revision.slice(0, 12),
    claim:
      "This review traces two implications in the formal development, from opposing bounds to a critical line and from the rational specialization to classical RH. It assumes the upstream theorems.",
    steps: [
      {
        location: "CriticalLine.lean · lines 21–39",
        question: "Can the cap depend on the size of the requested gain?",
        assumptions:
          "Fix field, prime, parameters and g. Excess occurs frequently along a filter. The arithmetic upper theorem chooses H,J and for each C gives B(C) such that eventually excess implies every admissible example has gain ≤ B(C). The lower theorem for those H,J chooses C once, and for each R eventually supplies an admissible example with gain ≥ R.",
        argument:
          "Assuming failure of the critical line, choose H,J, then C, then B=B(C), then R>B. Intersect the two eventual conditions with frequent excess. Use the same admissible example to get R≤gain≤B. Test whether changing the lower quantifiers to ∀R ∃C would preserve the contradiction.",
        importance:
          "If the lower construction changes C after R is chosen, the upper bound could move with the requested gain.",
      },
      {
        location: "Rational.lean · lines 51–91",
        question:
          "Does the rational specialization cover every nontrivial zero?",
        assumptions:
          "Assume a function g for the rational field, the critical-line theorem g(z)=0 ⇒ Re(z)=1/2 inside 0<Re(z)<1, and agreement of the zero sets of g and ζ away from z=1.",
        argument:
          "Take a nontrivial zero of ζ. The strip lemma places it in 0<Re(z)<1. Therefore z≠1, the zero transfers to g, and the critical-line theorem applies.",
        importance:
          "The zero-transfer statement excludes the pole. The reduction should not require any value of g at that point.",
      },
      {
        location: "Gain.lean · lines 62–83",
        question:
          "Do both bounds use the same normalization and admissibility conditions?",
        assumptions:
          "Upper and lower bounds concern a common set of parameters and the same comparison functional.",
        argument:
          "The comparison applies the upper bound to the example constructed in the lower statement. Check the definition of gain and the admissibility argument at the use site against each originating theorem.",
        importance:
          "A statement about a rescaled quantity could satisfy the displayed bounds without proving the intended comparison.",
      },
    ],
  },
};
export const anchors = {
  spectral: [
    spec + "paper.typ#L96-L113",
    spec + "lean/Cubic.lean#L9-L63",
    spec + "paper.typ#L75-L84",
  ],
  riemann: [
    lean + "Comparison/CriticalLine.lean#L21-L39",
    lean + "Rational.lean#L51-L91",
    lean + "Comparison/Gain.lean#L62-L83",
  ],
};
