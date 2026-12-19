import { records } from "./erdos-records.js";

// Editorial summaries of the original questions and the submitted targets.
// Never infer a proof result from a path, a declaration name or an upload.
const questions = {
  74: [
    "How close can an infinitely chromatic graph be to bipartite?",
    "For every function f(n) tending to infinity, is there a graph of infinite chromatic number in which every n-vertex subgraph can be made bipartite by deleting at most f(n) edges?",
    "The submission rules out such a graph for the square-root bound. Its key lemma shows that the local deletion bound forces a finite coloring.",
    "Take f(n) = ⌊√n⌋. For every integer k ≥ 0, n ≥ k² implies f(n) ≥ k. Thus f tends to infinity. Edge counts are integers, so allowing √n deletions is equivalent to allowing ⌊√n⌋. Ruling out a graph for this one function refutes the original universal claim.",
  ],
  189: [
    "One color class and rectangles of every area",
    "In every finite coloring of the plane, must one color class contain a rectangle of each positive area?",
    "The proof concerns parallelograms of every prescribed area.",
    "A rectangle is a parallelogram. The submitted positive result for parallelograms does not force a right angle.",
  ],
  211: [
    "How many lines must a planar point set determine?",
    "Do n points with at most n − k on any line determine at least ckn lines for some absolute c > 0?",
    "The submission challenges the proposed asymptotic coefficient 1/6, uniformly over k.",
    "A counterexample to that coefficient leaves smaller positive constants possible.",
  ],
  344: [
    "When do finite subset sums contain an infinite progression?",
    "Does a sufficiently large constant times √N elements up to N guarantee an infinite arithmetic progression among finite subset sums?",
    "The submitted theorem takes the explicit threshold √(2N) for all sufficiently large N.",
    "This would give the required constant √2. The eventual bound also covers sets satisfying the bound for every N.",
  ],
  387: [
    "Large divisors of binomial coefficients",
    "Is there a fixed c > 0 such that every binomial coefficient n choose k, for 1 ≤ k < n, has a divisor in (cn, n]?",
    "Schinzel’s variant asks, for each sufficiently large k that is not a prime power, for an n where none of the k integers ending at n divides the coefficient.",
    "Excluding the final k integers alone does not exclude all divisors in an interval of fixed relative length.",
  ],
  473: [
    "Ordering the positive integers by prime sums",
    "Can all positive integers be listed exactly once so that every adjacent pair sums to a prime?",
    "The proof gives an ordering of 1 through n for each finite n ≥ 2.",
    "The finite orderings need not extend one another. An infinite ordering visiting every integer requires a separate argument.",
  ],
  889: [
    "New prime factors in consecutive integers",
    "As n grows, must the maximum over k ≥ 0 of the number of distinct prime factors of n + k greater than k tend to infinity?",
    "The proof concerns finiteness of the n for which the maximum over k ≥ 1 is exactly one.",
    "Excluding one value does not prove growth past every fixed bound. The variant also omits k = 0.",
  ],
  1032: [
    "High minimum degree in critical graphs",
    "Are there arbitrarily large edge-critical graphs of chromatic number four whose minimum degree grows at least linearly in their order?",
    "The construction gives five-chromatic critical graphs with a linear minimum degree.",
    "The chromatic number is different. A reduction preserving criticality and the degree bound would be needed.",
  ],
  1042: [
    "Connected components of polynomial lemniscates",
    "For closed sets of transfinite diameter one outside every unit disk, can a monic degree-n polynomial with roots in the set have n components where its modulus is below one? What happens below diameter one?",
    "The submission challenges the assertion for every eligible set and infinitely many degrees.",
    "A counterexample to universality does not rule out examples for particular sets or address the smaller-diameter question.",
  ],
  1066: [
    "Independent sets in planar unit-distance graphs",
    "Among n planar points separated by at least one unit, how many can always be chosen with no two exactly one unit apart? What is the limiting fraction?",
    "The submission refutes a lower bound cn/d with one positive constant valid across all dimensions d.",
    "Failure across dimensions does not determine the limiting fraction in the plane.",
  ],
};

export const proofRevision = "98ddcc8f68f5b2a56effb18453d0c13ea76a7b5e";
export function erdosRecord(url) {
  const match =
    /^https:\/\/github\.com\/lefttosolve2\/open-math-agents\/blob\/([0-9a-f]{40})\/proofs\/(Erdos(\d+)\.[\w.]+\.lean)$/.exec(
      url,
    );
  if (!match) return;
  const [, version, file, n] = match;
  const r = records[n];
  if (!r || r.file !== file) return;
  const [topic, question, target, relation] = questions[n];
  return {
    ...r,
    n,
    version,
    question,
    target,
    relation,
    title: "Erdős #" + n + " — " + topic,
    problem: "https://www.erdosproblems.com/" + n,
    result: "https://lefttosolve.com/p/" + file.slice(0, -5),
    formal:
      "https://github.com/google-deepmind/formal-conjectures/blob/9097e2f90e66d2f6244209cb1c07f7120d17ec53/FormalConjectures/ErdosProblems/" +
      n +
      ".lean#L" +
      r.statement,
  };
}

export async function matchedRecord(body) {
  const record = erdosRecord(body.url);
  if (!record || !body.sourceText || body.version !== record.version) return;
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(body.sourceText),
  );
  const digest = Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return digest === record.digest ? record : undefined;
}

export function enrichProof(body, r) {
  return {
    ...body,
    title: r.title,
    authors: r.credit,
    publicationDate: r.date,
    claim: [r.question, r.target, r.relation].join(" "),
  };
}
