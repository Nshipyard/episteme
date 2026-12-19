// Reconstruct the reviewed Lean 4.36 port without changing upstream files.
// Usage: node scripts/replay-erdos74.mjs <74.lean> <proof.lean> > Replay.lean
// Inside a Mathlib project pinned to fc4f59e577feb1a4956671bc04ac18aaaf8cd842,
// run lake env lean Replay.lean and inspect the printed axioms and exit code.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { records } from "../public/erdos-records.js";
function checked(file, expected) {
  const text = readFileSync(file, "utf8");
  if (createHash("sha256").update(text).digest("hex") !== expected)
    throw Error("Input does not match the pinned revision: " + file);
  return text;
}
const upstream = checked(
  process.argv[2],
  "c52c189542480471bf67303d2d637c98ef14c1e2e20faaa9f747b1ce6bac0df1",
);
const proof = checked(process.argv[3], records[74].digest);
// Keep the graph definitions and proved auxiliary results, never the
// conjecture declarations with placeholder bodies. Inline the target type.
const definitions = upstream
  .split("\n")
  .slice(27, 119)
  .filter(
    (line) =>
      !line.startsWith("@[category") && !line.startsWith("set_option linter"),
  )
  .join("\n");
const port = proof
  .slice(proof.indexOf("\n") + 1)
  .replace("| h n ih =>", "| ind n ih =>")
  .replace("Finset.prod_le_prod ", "Finset.prod_le_prod₀ ")
  .replace(
    "¬ (type_of% @Erdos74.erdos_74.variants.sqrt)",
    "¬ (∃ (V : Type u) (G : SimpleGraph V), G.chromaticNumber = ⊤ ∧ ∀ n, (maxSubgraphEdgeDistToBipartite G n : ℝ) ≤ (n : ℝ).sqrt)",
  );
const end = readFileSync(
  new URL("../public/proofs/Erdos74Conclusion.lean", import.meta.url),
  "utf8",
);
const replay =
  "import Mathlib\n" + definitions + "\nend Erdos74\n" + port + "\n" + end;
if (
  createHash("sha256").update(replay).digest("hex") !==
  "d136f4074846d819f3e0f2414ca9782211c81be8dfaf7747a186342d71682b29"
)
  throw Error(
    "Replay changed. Recheck the new output before recording a new digest.",
  );
process.stdout.write(replay);
