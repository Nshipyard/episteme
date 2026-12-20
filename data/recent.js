// Release dates identify the announcements or source editions. Questions are editorial paraphrases.
export const recent = {
  "bsd": {
    "title": "On the Birch and Swinnerton-Dyer Conjecture for elliptic curves over ℚ",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/On-the-Birch-and-Swinnerton-Dyer-Conjecture-for-elliptic-curves-over-Q-December-19-2026/paper.pdf",
    "publicationDate": "2026-12-19",
    "version": "SHA-256 3f159abc3488649cae83cd96397c596d8ed66684a8a33dc85411d2880c05e465",
    "claim": "The paper claims equality of algebraic and analytic rank for elliptic curves over ℚ.",
    "steps": [
      {
        "location": "Theorems 1.1–1.3",
        "question": "How do the two vanishing implications give rank equality?",
        "assumptions": "The rational points have finite rank r. The L-function has finite order of vanishing s at 1.",
        "argument": "For each nonnegative m, having m independent points implies that the first m Taylor coefficients vanish, and conversely. Apply the two implications at r and s, including zero.",
        "importance": "This isolates the rank conclusion. The leading coefficient over ℚ is a separate question."
      }
    ]
  },
  "sha": {
    "title": "Finiteness of Tate–Shafarevich groups of abelian varieties over number fields",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/Finiteness-of-Tate-Shafarevich-groups-of-abelian-varieties-over-number-fields-December-19-2026/paper.pdf",
    "publicationDate": "2026-12-19",
    "version": "SHA-256 37b8295c9791446bcef53fa201846a115a2c92cab465f51270330e49e1c9a8ee",
    "claim": "The paper claims finiteness of the Tate–Shafarevich group over number fields.",
    "steps": [
      {
        "location": "Lemma 1.3",
        "question": "Would an infinite group stay infinite after finite extension?",
        "assumptions": "Restriction preserves local triviality. Corestriction composed with restriction multiplies by the extension degree d. The d-torsion subgroup is finite.",
        "argument": "Bound the kernel of restriction by the d-torsion subgroup. Test whether the image can be finite if the original group is infinite.",
        "importance": "The reduction changes the ground field. It needs the hypothetical failure to survive this change."
      }
    ]
  },
  "symmetric": {
    "title": "The Riemann hypothesis for elliptic curves over ℚ and their symmetric powers",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/The-Riemann-hypothesis-for-elliptic-curves-over-Q-and-their-symmetric-powers-December-19-2026/paper.pdf",
    "publicationDate": "2026-12-19",
    "version": "SHA-256 295c550cb8050dfc14c0258b193fe875fe3b8213bd3c93cbdebc8d090cd56b6d",
    "claim": "The paper locates zeros of completed symmetric-power L-functions of elliptic curves over ℚ.",
    "steps": [
      {
        "location": "Theorems 1.1 and 1.3",
        "question": "Does the shifted line specialize correctly at m = 1?",
        "assumptions": "In the paper’s normalization the completed function is evaluated at s − m/2. The unshifted variable has critical line of real part 1/2.",
        "argument": "Translate the line into the s coordinate and specialize to the first symmetric power. Track the two possible poles when the curve has complex multiplication and 4 divides m.",
        "importance": "A misplaced half-shift changes the statement even if the zero estimate holds."
      }
    ]
  },
  "tate": {
    "title": "The Tate conjecture for divisors in positive characteristic",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/The-Tate-conjecture-for-divisors-in-positive-characteristic-December-19-2026/paper.pdf",
    "publicationDate": "2026-12-19",
    "version": "SHA-256 554975cf84b7c4b76d1f65b3b6efff0ea379d4cdd36c28679829feac8d5cc831",
    "claim": "The paper deduces the full BSD formula over global function fields from results about divisors.",
    "steps": [
      {
        "location": "§1.2 · Theorem 1.2",
        "question": "When does the leading term force the claimed rank?",
        "assumptions": "Let A be an abelian variety over a global function field with rank r. Assume the meromorphic continuation and the finite nonzero normalized leading term in (1.1).",
        "argument": "Expand near s = 1. Compare the order of the numerator with the r-th power of the local parameter in the denominator. Include r = 0.",
        "importance": "This separates the analytic order argument from the geometric proof of the formula and finiteness."
      }
    ]
  },
  "beal": {
    "title": "Beal’s conjecture and primes of order three",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/Beals-conjecture-and-primes-of-order-three-December-14-2026/paper.pdf",
    "publicationDate": "2026-12-14",
    "version": "SHA-256 3f090021c5c0f91171a41263b1286b29cba1c7c12d13b3a15ac820b7330389fe",
    "claim": "The paper claims a common prime divisor for every positive solution of Beal’s equation.",
    "steps": [
      {
        "location": "§1 · Theorem 1.1",
        "question": "Why must a counterexample give a primitive sum?",
        "assumptions": "The bases x, y and z are positive integers with xⁱ + yʲ = zᵏ and all exponents at least three. No prime divides all three bases.",
        "argument": "Consider a prime dividing any two powered terms. Reduce the equation modulo that prime and track divisibility back to each base. Check the case of a unit base.",
        "importance": "The later estimates apply to pairwise coprime terms. A common gcd of one alone would generally be weaker."
      }
    ]
  },
  "powerful": {
    "title": "The Erdős–Mollin–Walsh conjecture and gaps in powerful progressions",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/The-Erdos-Mollin-Walsh-conjecture-and-gaps-in-powerful-progressions-December-14-2026/paper.pdf",
    "publicationDate": "2026-12-14",
    "version": "SHA-256 e761086241d8bdd6d9fd0009a4fec6be7eae86393e5eb5a9598257ac16d8d6ce",
    "claim": "The paper bounds the length of runs of consecutive powerful integers.",
    "steps": [
      {
        "location": "Theorem 1.1",
        "question": "Is the claimed maximum of two attained?",
        "assumptions": "Every prime divisor of a powerful number occurs at least twice. Assume that three powerful integers in arithmetic progression with positive first term require step at least three.",
        "argument": "Specialize the progression to step one. Test the adjacent integers 8 and 9 against the definition and check whether longer runs could avoid a triple.",
        "importance": "An upper bound alone would leave open whether a pair exists."
      }
    ]
  },
  "adelic": {
    "title": "Simultaneous adelic comparison and arithmetic tensor geometry",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/Simultaneous-adelic-comparison-and-arithmetic-tensor-geometry-December-14-2026/paper.pdf",
    "publicationDate": "2026-12-14",
    "version": "SHA-256 d400b721522aebdc2983d95606d46dbabc8948c830ad9e5718b8d01ff70caa02",
    "claim": "The paper uses a common probability law for local measurements across scales.",
    "steps": [
      {
        "location": "Theorem 1.3",
        "question": "Does rescaling preserve a single law for all positive scales?",
        "assumptions": "A law at scale one gives a place and a functional P. At positive scale λ the value is λ times P evaluated at x/λ.",
        "argument": "Compare sampling once and rescaling at two values of λ with selecting a new place at each scale. Track the place marginal under the first construction.",
        "importance": "The order of the quantifiers matters for a simultaneous comparison."
      }
    ]
  },
  "heights": {
    "title": "Absolute spectral height inequalities on the projective line",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/Absolute-spectral-height-inequalities-on-the-projective-line-December-14-2026/paper.pdf",
    "publicationDate": "2026-12-14",
    "version": "SHA-256 ceb103a5340739235684658f612f1eeebae88ffa1ba492c72710cf0fd58598b1",
    "claim": "The paper bounds simultaneous approximation on the projective line using weighted heights.",
    "steps": [
      {
        "location": "Introduction · balance condition",
        "question": "Can one conjugate carry more than half the mass of its orbit?",
        "assumptions": "A nonrational algebraic point has at least two conjugates in characteristic zero. Its nonnegative mass is split equally among them.",
        "argument": "Sum contributions from such orbits to one fixed line. Check the boundary for a quadratic point and what changes when a rational target contributes extra mass.",
        "importance": "This identifies which part of the balance condition still needs a separate estimate."
      }
    ]
  },
  "abc": {
    "title": "The abc conjecture",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/The-abc-conjecture-December-11-2026/paper.pdf",
    "publicationDate": "2026-12-12",
    "version": "SHA-256 6397398788d164cf8f11348445afe31452e764741f75aa04069867f339f36dbf",
    "claim": "The paper gives an explicit bound for coprime positive triples with a + b = c.",
    "steps": [
      {
        "location": "Theorem A",
        "question": "How does the maximum in Theorem A yield a uniform abc constant?",
        "assumptions": "Fix ε > 0. Write R for the radical of abc. The theorem bounds c by the maximum of a positive constant depending only on ε and R raised to 1 + ε.",
        "argument": "Divide both branches by R raised to 1 + ε and use R ≥ 1. Track which quantities depend on the triple.",
        "importance": "A uniform bound and a procedure for computing the least bound are distinct claims."
      }
    ]
  },
  "vojta": {
    "title": "Vojta’s conjecture and strong Bombieri–Lang",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/Vojtas-conjecture-and-strong-Bombieri-Lang-December-11-2026/paper.pdf",
    "publicationDate": "2026-12-12",
    "version": "SHA-256 b99aba8023154463ba36b3dbecee71ec1e15b29153bfe9ed57015be5e3622e7a",
    "claim": "The paper specializes a truncated height inequality to three marked points.",
    "steps": [
      {
        "location": "Theorem A and Corollary 1.1",
        "question": "Why is the height coefficient one on the three-pointed line?",
        "assumptions": "Use the projective line with reduced divisor consisting of zero, one and infinity. The canonical divisor has degree −2.",
        "argument": "Compute the degree of the log canonical divisor and compare its height with the ordinary projective height up to a bounded error.",
        "importance": "The coefficient sets the scale for the three-mark inequality. The exceptional set needs its own argument."
      }
    ]
  },
  "schanuel": {
    "title": "Schanuel’s conjecture",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/Schanuels-conjecture-December-11-2026/paper.pdf",
    "publicationDate": "2026-12-12",
    "version": "SHA-256 4b5ca366769736b4180acd575dfda50019d01c17b34af0d052d5cb83a38d7da9",
    "claim": "The paper bounds transcendence degree in terms of rational linear rank.",
    "steps": [
      {
        "location": "Theorem 1.1",
        "question": "Does the independent case imply the bound for every tuple?",
        "assumptions": "Assume the bound for rationally independent complex inputs and their exponentials.",
        "argument": "Choose a basis from the original tuple. Compare the field for this subtuple and its exponentials with the field for the full tuple. Include the empty basis.",
        "importance": "The reduction must work even when the input contains rational dependencies."
      }
    ]
  },
  "dedekind": {
    "title": "The extended Riemann hypothesis for Dedekind zeta functions",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/The-extended-Riemann-hypothesis-for-Dedekind-zeta-functions-December-11-2026/paper.pdf",
    "publicationDate": "2026-12-12",
    "version": "SHA-256 95af7eae4661b66b4a4b2e21ca84f96dcb7558a5cde6b7ef7611898bea903ac1",
    "claim": "The paper claims a common critical line for Dedekind zeta functions over all number fields.",
    "steps": [
      {
        "location": "Theorem 1.1",
        "question": "Does specializing to ℚ recover the classical zeta function?",
        "assumptions": "Every nonzero integral ideal of ℤ has a unique positive generator and its norm is that generator.",
        "argument": "Compare the two Dirichlet series on their domain of absolute convergence. Identify the continuation needed to transfer equality into the open strip.",
        "importance": "Equality of series to the right of 1 alone gives no information about zeros inside the strip."
      }
    ]
  },
  "tensors": {
    "title": "Arithmetic tensor geometry",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/Arithmetic-tensor-geometry-December-11-2026/paper.pdf",
    "publicationDate": "2026-12-12",
    "version": "SHA-256 532b755b3da3966c6bcca40d8fc0ecbace19c87170c0ee0eb41456185f763a68",
    "claim": "The paper gives a per-copy lower bound for approximating products of shared indices.",
    "steps": [
      {
        "location": "Corollary 1.2",
        "question": "Can a subexponential number of summands change the per-copy bound?",
        "assumptions": "The cost of a direct sum is bounded above by the largest component cost plus the logarithm of the number of components. The number is 2 raised to o(n).",
        "argument": "Divide the logarithmic overhead by n and compare the resulting bound with the lower limit for the total cost.",
        "importance": "This tests the passage from the whole sum to one large component."
      }
    ]
  },
  "hodge": {
    "title": "Adelic comparison for tensors and Hodge filtrations",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/Adelic-comparison-for-tensors-and-Hodge-filtrations-December-11-2026/paper.pdf",
    "publicationDate": "2026-12-12",
    "version": "SHA-256 aba24566c27884a0f6a8759927da9ba260f192465ff43f74e4b3d2bd9ab4b7d9",
    "claim": "The paper compares global tensor measurements and local values at finite places.",
    "steps": [
      {
        "location": "Introduction · matrix example",
        "question": "Can a full-rank matrix lose rank on reduction?",
        "assumptions": "Take the diagonal matrix with entries one and a prime p. The two tensor positions are one unit apart.",
        "argument": "Compare its ranks over ℚ and modulo p. Check how the logarithmic rank changes and which part of the comparison would have to absorb the loss.",
        "importance": "This example tests why local equality cannot simply be assumed."
      }
    ]
  },
  "periods": {
    "title": "Monodromy and algebraic relations among periods",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/Monodromy-and-algebraic-relations-among-periods-December-11-2026/paper.pdf",
    "publicationDate": "2026-12-12",
    "version": "SHA-256 8c873b401b704751da9df4a5edc7367231c7da4816bf3593f349388534adb1e2",
    "claim": "The paper approximates period coordinates using a single Galois orbit.",
    "steps": [
      {
        "location": "Proposition 2.1",
        "question": "Which estimates can be passed to the selected sequence of scales?",
        "assumptions": "The proposition produces an unbounded sequence of powers of two with fixed positive exponents after choosing a transcendental coordinate.",
        "argument": "Check the quantifiers when restricting an eventual upper bound to that sequence. Contrast with a bound known only on a second unbounded sequence.",
        "importance": "A contradiction needs both bounds at the same scales."
      }
    ]
  },
  "mumford": {
    "title": "The Mumford–Tate conjecture for abelian varieties",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/The-Mumford-Tate-conjecture-for-abelian-varieties-December-11-2026/paper.pdf",
    "publicationDate": "2026-12-12",
    "version": "SHA-256 24be87a6a5de81a63fafb20089330c01ff1f7961879c168e9fc1f858b6138f5c",
    "claim": "The paper compares the connected monodromy and Mumford–Tate groups for abelian varieties.",
    "steps": [
      {
        "location": "Theorem 1.1",
        "question": "Would dimension equality suffice once inclusion is known?",
        "assumptions": "Work over an algebraic closure in characteristic zero. Assume a closed subgroup of a connected algebraic group and equality of dimensions.",
        "argument": "Compare dimensions using irreducibility of the ambient connected group. Test what can fail for an ambient group with several components.",
        "importance": "This tests the connectedness assumption in a possible reduction of the group equality."
      }
    ]
  },
  "oddzeta": {
    "title": "Algebraic independence of odd zeta values",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/Algebraic-independence-of-odd-zeta-values-December-11-2026/paper.pdf",
    "publicationDate": "2026-12-12",
    "version": "SHA-256 e9dd4b40c7996143f8303fb8ae00963e3746b4a8c145d9a01494a437bb737d3f",
    "claim": "The paper proposes a basis of multiple zeta values indexed by words in 2 and 3.",
    "steps": [
      {
        "location": "Theorem 1.2",
        "question": "Which dimension recurrence follows from the proposed basis?",
        "assumptions": "Assume the words of weight w form a basis. The empty word has weight zero.",
        "argument": "Partition the nonempty words by their first symbol and delete it. Check the base cases through weight three.",
        "importance": "The counting consequence is conditional on both spanning and independence."
      }
    ]
  },
  "leopoldt": {
    "title": "The conjectures of Leopoldt and Gross–Kuz’min",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/The-conjectures-of-Leopoldt-and-Gross-Kuzmin-December-11-2026/paper.pdf",
    "publicationDate": "2026-12-12",
    "version": "SHA-256 01113843367e510fdae19f705d1236bc8b427ff62c4947778062b66af6ef00e6",
    "claim": "The paper treats polynomial relations among p-adic logarithms of algebraic numbers.",
    "steps": [
      {
        "location": "Theorem 1.1",
        "question": "How does a linear basis determine the ideal of relations?",
        "assumptions": "Assume any rationally independent sublist of logarithms is algebraically independent over the embedded algebraic numbers.",
        "argument": "Express each remaining entry as a rational combination of the basis. Substitute into a vanishing polynomial and determine which relations were used.",
        "importance": "This distinguishes relations forced by dependence from additional polynomial constraints."
      }
    ]
  },
  "padic": {
    "title": "The p-adic Schanuel conjecture",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/The-p-adic-Schanuel-conjecture-December-11-2026/paper.pdf",
    "publicationDate": "2026-12-12",
    "version": "SHA-256 4e83f1733cf4768616c16be38f14f172983edf5efe8c749de114d2353dea0694",
    "claim": "The paper proposes a p-adic analogue of Schanuel’s inequality.",
    "steps": [
      {
        "location": "Theorem A",
        "question": "Does restricting to a rational basis preserve the domain?",
        "assumptions": "All coordinates lie in the open convergence disk of the p-adic exponential. Select a maximal rationally independent sublist.",
        "argument": "Compare the generated fields before and after selection. Check why taking arbitrary rational combinations instead could leave the disk.",
        "importance": "The exponential is defined only on a restricted domain in this statement."
      }
    ]
  },
  "zilber": {
    "title": "Effective Zilber–Pink for mixed Shimura varieties",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/Effective-Zilber-Pink-for-mixed-Shimura-varieties-December-11-2026/paper.pdf",
    "publicationDate": "2026-12-12",
    "version": "SHA-256 a9b4fe50e2b1a5df9e4fd5f8b6bad495c21e7a83c908f1be6da1cd116227d53a",
    "claim": "The paper bounds the total degree of optimal subvarieties in a fixed embedding.",
    "steps": [
      {
        "location": "Theorem 1.1",
        "question": "Does the summed degree bound imply a count bound?",
        "assumptions": "Each nonempty irreducible subvariety has a positive integral degree in the specified embedding.",
        "argument": "Compare the cardinality of each finite subcollection with its degree sum. Consider whether infinitely many terms can satisfy the uniform bound.",
        "importance": "This isolates the finiteness consequence from the construction of the recursive function."
      }
    ]
  },
  "abcformal": {
    "title": "The abc inequality over the rationals · Formal statement",
    "authors": "Levent Alpöge",
    "url": "https://alpo.ge/statements_only.tar.gz",
    "publicationDate": "2026-12-07",
    "version": "SHA-256 8320c39d8c43ba74d4ba5d3b2e3bb87a6340764d1c2e5d923d3f99f848636796",
    "claim": "Alpöge’s release specifies a family of abc inequalities. The supplied file contains a statement with a proof placeholder.",
    "steps": [
      {
        "location": "AbcInequalityRationals.lean · AbcInequality",
        "question": "Does the discrete exponent family cover every positive ε?",
        "assumptions": "The statement uses εₙ = 1/(n+1) for natural n, a constant depending on n and a radical R ≥ 1.",
        "argument": "For a given positive ε choose n with εₙ ≤ ε. Compare the two powers of R and track the constant. Treat the declared inequalities as assumptions.",
        "importance": "This checks the scope of a formal statement only. The archive supplies no proof of the inequalities."
      }
    ]
  },
  "valiant": {
    "title": "Paths, trees and grids separate Valiant’s hierarchy",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/Paths-trees-and-grids-separate-Valiants-hierarchy-November-24-2026/paper.pdf",
    "publicationDate": "2026-11-24",
    "version": "SHA-256 5fb87fe08aba63af8258ae71d8105b6a26c94dd8fec1fe57a45e68e6303edb99",
    "claim": "The paper proposes strict separations in Valiant’s arithmetic hierarchy over each field.",
    "steps": [
      {
        "location": "Theorem 1.1",
        "question": "Which witness is needed for the final strict inclusion?",
        "assumptions": "Assume the grid family belongs to VNP and exceeds every polynomial arithmetic circuit size bound over a fixed field.",
        "argument": "Check that these two premises put the same family outside VP and inside VNP. Identify where the inclusion VP ⊆ VNP is used.",
        "importance": "The classes here concern arithmetic computation. This step does not settle Boolean P versus NP."
      }
    ]
  },
  "matrix": {
    "title": "The matrix multiplication exponent is nine fourths",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/The-matrix-multiplication-exponent-is-nine-fourths-November-24-2026/paper.pdf",
    "publicationDate": "2026-11-24",
    "version": "SHA-256 ddde9ab7755596c6f0210c148985f9761f2c291582e4d0a045987ad1766e5a01",
    "claim": "The paper claims that the matrix multiplication exponent equals 9/4 over every field.",
    "steps": [
      {
        "location": "Theorem 1.1",
        "question": "Can the lower bound determine an infimum without an algorithm at the endpoint?",
        "assumptions": "Assume every size n requires at least half of n raised to 9/4 in counted gates. Assume the known upper bound on the exponent.",
        "argument": "Compare the gate bound with a putative O(nˢ) algorithm for fixed s below 9/4. Track constants as n grows.",
        "importance": "A matching infimum does not by itself provide an algorithm attaining it."
      }
    ]
  },
  "alpoge": {
    "title": "The Riemann Hypothesis",
    "authors": "Levent Alpöge",
    "url": "https://alpo.ge/remark.pdf",
    "publicationDate": "2026-11-20",
    "version": "SHA-256 3fc97784b71ddd44ff8aa0a177e99622a1c61b13cfa843a0989ee4a7a0cfeb8d",
    "claim": "Levent Alpöge announced a proof with Claude. This question concerns the classical statement identified by the Lean FRO and Mathlib Initiative.",
    "steps": [
      {
        "location": "Announcement and Mathlib · RiemannHypothesis",
        "question": "Which exceptions in the formal statement matter inside the critical strip?",
        "assumptions": "Mathlib excludes zeros at negative even integers and the pole at one from the critical-line assertion.",
        "argument": "Take a zero with real part strictly between zero and one. Check both exclusions before applying the formal implication. Identify what extra input would be required for the converse.",
        "importance": "This compares formulations only. It does not replay the Lean proof or address generalized RH."
      }
    ]
  },
  "jacobian": {
    "title": "Counterexamples to the Jacobian conjecture in dimensions greater than two",
    "authors": "Shuhong Gao",
    "url": "https://arxiv.org/pdf/2608.00222v2",
    "publicationDate": "2026-11-04",
    "version": "SHA-256 52cc1495bcd224be1624a1756a035082792282f34bce1d795694ee4a17b1d322",
    "claim": "Gao studies counterexamples to the Jacobian conjecture starting in dimension three, following Alpöge’s example.",
    "steps": [
      {
        "location": "Abstract · stabilization",
        "question": "Does adjoining identity coordinates preserve a counterexample?",
        "assumptions": "A polynomial map of complex three-space has a constant nonzero Jacobian determinant and two distinct points with the same image.",
        "argument": "Extend it by the identity in every new coordinate. Compare the block determinant and lift the colliding pair with identical extra coordinates.",
        "importance": "This tests the passage to larger dimensions. It says nothing about the plane case."
      }
    ]
  },
  "eth": {
    "title": "The Exponential Time Hypothesis is False",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/The-Exponential-Time-Hypothesis-is-False-October-25-2026/paper.pdf",
    "publicationDate": "2026-10-26",
    "version": "SHA-256 5b1612dc2eebb2cad5b4cbe62d1fed2982f01ab1908c26f70010a651487e8123",
    "claim": "The manuscript announces a result about the Exponential Time Hypothesis for fixed clause width.",
    "steps": [
      {
        "location": "Abstract · statement scope",
        "question": "Does the stated quantifier cover width three?",
        "assumptions": "The abstract quantifies over fixed integers k at least two and allows constants depending on k.",
        "argument": "Compare the quantifier with a statement specialized to k = 3. Distinguish a fixed width from one that grows with the input.",
        "importance": "This is a reading of the statement only. Algorithm design, runtime analysis and the proof are outside scope."
      }
    ]
  },
  "geometric": {
    "title": "The geometric case of the Erdős similarity conjecture",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/The-geometric-case-of-the-Erdos-similarity-conjecture-October-5-2026/geometric-erdos-similarity.pdf",
    "publicationDate": "2026-10-05",
    "version": "SHA-256 a689fb6bbb9d545ae2aee377b0d19555d4c7ad14fb7e5ee0c2d69e6d7d17301e",
    "claim": "The paper studies the Erdős similarity conjecture for geometric sequences.",
    "steps": [
      {
        "location": "Abstract · geometric sequence",
        "question": "Does the geometric statement include the dyadic case?",
        "assumptions": "Fix a ratio strictly between zero and one and an arbitrarily small positive measure loss. The excluded sequence starts at exponent one.",
        "argument": "Set the ratio to one half and compare the resulting sequence and the quantifiers on translations and nonzero dilations.",
        "importance": "The exceptional compact set can depend on the ratio. A simultaneous claim would be stronger."
      }
    ]
  },
  "dyadic": {
    "title": "The dyadic case of the Erdős similarity conjecture",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/The-dyadic-case-of-the-Erdos-similarity-conjecture-September-25-2026/paper.pdf",
    "publicationDate": "2026-09-25",
    "version": "SHA-256 7e7f6e576f6378978887e6f1043b550d7ea927fb31f29a3a65a7abf2ef29bbed",
    "claim": "The paper proposes compact sets of nearly full measure avoiding affine copies of the dyadic sequence.",
    "steps": [
      {
        "location": "Abstract · affine copies",
        "question": "Can a compact set avoiding the sequence contain an interval?",
        "assumptions": "The sequence consists of 2 raised to −n for positive n. Affine copies allow translation and any nonzero real dilation.",
        "argument": "Given an interval of positive length, place a scaled copy inside it. Compare this consequence with the stated lower bound on measure.",
        "importance": "Large measure does not guarantee nonempty interior."
      }
    ]
  },
  "distances": {
    "title": "The higher-dimensional Erdős distinct-distances conjecture",
    "authors": "OpenAI",
    "url": "https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/preprints/The-higher-dimensional-Erdos-distinct-distances-conjecture-September-23-2026/paper.pdf",
    "publicationDate": "2026-09-23",
    "version": "SHA-256 37f6355365a18510e75d897dc9ab6d29305d7ff132cf148845b6f16d080ee1bf",
    "claim": "The paper claims a lower bound on distinct distances for each fixed dimension at least three.",
    "steps": [
      {
        "location": "Abstract · dimension dependence",
        "question": "Does a cubic grid match the proposed exponent?",
        "assumptions": "Take the integer grid with m points on each axis in fixed dimension d ≥ 3 and n = mᵈ.",
        "argument": "Bound the number of possible positive squared distances by their largest integer value and rewrite the bound using n.",
        "importance": "This tests the sharpness of the exponent on one family. It cannot establish the universal lower bound."
      }
    ]
  },
  "erdossos": {
    "title": "The Erdős–Sós Theorem",
    "authors": "David R. Wood",
    "url": "https://arxiv.org/pdf/2609.17877v1",
    "publicationDate": "2026-09-15",
    "version": "SHA-256 65c23edb27fe836023ea27fd6c176c43748a88bffd46d8cc8ef4f057a77b428d",
    "claim": "Wood presents the Erdős–Sós tree embedding result attributed to GPT-6 Astra.",
    "steps": [
      {
        "location": "Theorem 1",
        "question": "Why is the average-degree inequality strict?",
        "assumptions": "For an integer t ≥ 2 the theorem assumes average degree greater than t − 2.",
        "argument": "Take a disjoint union of complete graphs on t − 1 vertices. Compute its average degree and compare the size of each component with a connected tree on t vertices.",
        "importance": "A boundary example tests whether equality can be admitted."
      }
    ]
  },
  "navier": {
    "title": "Finite time blowup for Navier–Stokes",
    "authors": "OpenAI",
    "url": "https://cdn.openai.com/pdf/32d9f210-8b73-45e0-91bc-82a30aef8a9a/navier-stokes.pdf",
    "publicationDate": "2026-09-08",
    "version": "SHA-256 0e779481c4da40bd28d1e642e1d8ca57447d129610df28dfa5a11e9af8ae228f",
    "claim": "The manuscript describes finite-time velocity blowup for three-dimensional forced Navier–Stokes flow starting from rest.",
    "steps": [
      {
        "location": "Theorem 1.1",
        "question": "How does the velocity bound rule out a smooth continuation?",
        "assumptions": "Velocity is supported in a fixed compact set before time one. Its supremum norm is unbounded along times approaching one while its kinetic energy stays bounded.",
        "argument": "Assume a smooth extension through time one. Restrict it to the compact spatial support times a closed time interval ending at one and compare the resulting uniform bound with the claimed blowup.",
        "importance": "This implication uses the fixed support and the forced solution. It does not establish the construction or an unforced result."
      }
    ]
  },
  "sphere": {
    "title": "Ten advances in mathematics and theoretical computer science · Sphere packing",
    "authors": "OpenAI",
    "url": "https://github.com/openai/ten-proofs/blob/94bc0feb6a9ff12c7d31d6de640a725c9d43d2b6/SpherePacking.lean#L55414-L55427",
    "publicationDate": "2026-04-09",
    "version": "SHA-256 5e8a4d4ffa0c3b8c488f99ecedc43943dff63513d65bd5bd70d5e33beccc2c0f",
    "claim": "The sphere-packing development compares radial and unrestricted Cohn–Elkies bounds in high dimensions.",
    "steps": [
      {
        "location": "SpherePacking.lean · lines 55414–55427",
        "question": "Does equality of quotient sets pass to the sets of roots?",
        "assumptions": "Assume equality of the radial and unrestricted sets of attainable quotients in a fixed dimension.",
        "argument": "For each witness on one side choose a witness with identical quotient on the other. Apply the same real power to each value and check both inclusions.",
        "importance": "This passage needs equality of attainable values. It does not identify the actual packing density with the upper bound."
      }
    ]
  }
};
