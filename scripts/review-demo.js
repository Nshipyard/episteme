// A deliberately incomplete teaching derivation, separate from every paper and report.
import { authorBoard } from "../server/papers.js";
import { publicBoard, recordRole } from "../server/coverage.js";
import { appendRepair } from "../server/repairs.js";

const assumptions = "Find all distinct real solutions of x² = 4x.";
const questions = [
  [
    "Does dividing by x preserve every solution?",
    "Divide both sides of x² = 4x by x to obtain x = 4.",
    "A lost solution changes the set we count.",
  ],
  [
    "How many distinct solutions are there?",
    "Count the distinct values in the solution set from the first step.",
    "The count determines the denominator of the mean.",
  ],
  [
    "What is the mean of the solutions?",
    "Add the distinct solutions and divide by their count.",
    "The mean depends on both the values and their count.",
  ],
  [
    "Does zero satisfy the original equation?",
    "The variable x can be any real number, including zero.",
    "Division by x excludes zero, so that case needs its own check.",
  ],
].map(([question, argument, importance], i) => ({
  question,
  argument,
  importance,
  assumptions,
  location: ["Division", "Counting", "Mean", "Domain"][i],
}));
export const body = {
  title: "The missing solution",
  version: "Teaching example 1",
  url: "https://episteme.nshipyard.com/demo/",
  steps: [],
  claim: "Find the number and mean of the distinct real solutions of x² = 4x.",
  sourceText: [assumptions, ...questions.map((q) => q.argument)].join("\n"),
};
const common = {
  model: "Simulation",
  effort: "Illustrative",
  limits: "Only this algebra exercise.",
};
const accept = (id, requires, reason) => ({
  id,
  requires,
  reason,
  action: "accept",
  mergeInto: "",
});
const report = (outcome, reasoning) => ({
  method: "Substitution",
  model: common.model,
  limits: common.limits,
  exposure: "fresh",
  outcome,
  reasoning,
});
export const firstPass = {
  mapper: { ...common, questions: questions.slice(0, 3) },
  auditor: { ...common, questions: [] },
  steward: {
    ...common,
    decisions: [
      accept(
        "M1",
        [],
        "Check whether the division is valid for every allowed value.",
      ),
      accept("M2", ["M1"], "Count the solutions found in the first step."),
      accept("M3", ["M2"], "Use the count to calculate the mean."),
    ],
  },
  ...Object.fromEntries(
    [0, 1, 2].flatMap((i) =>
      ["challenge", "rederive"].map((role) => [
        role + i,
        report("uncertain", "Check that the list of solutions is complete."),
      ]),
    ),
  ),
};
export const outside = {
  mapper: { ...common, questions: [questions[0]] },
  auditor: { ...common, questions: [questions[3]] },
  steward: {
    ...common,
    decisions: [
      {
        ...accept("M1", [], "The initial map already asks about the division."),
        action: "merge",
        mergeInto: "S1",
      },
      accept("A1", [], "The initial map omitted a separate check for zero."),
    ],
  },
};
export const objection = report(
  "counterexample",
  "Substitute x = 0. Both sides equal zero, yet the division leaves only 4. Dividing by zero is undefined.",
);
export const repair = {
  step: 0,
  uses: [3],
  reason: "Keep the full domain by factoring instead of dividing.",
  assumptions,
  argument:
    "Subtract 4x from both sides. Then x(x − 4) = 0, so x = 0 or x = 4. Both satisfy the original equation.",
};
export const rechecks = [
  report(
    "supported",
    "Substitution gives 0 = 0 and 16 = 16. A product of real numbers vanishes only if a factor is zero, so the list is complete.",
  ),
  report("supported", "The values 0 and 4 are distinct, giving two solutions."),
  report("supported", "Their mean is (0 + 4) / 2 = 2."),
];
export function walkthrough() {
  const board = authorBoard(body, firstPass),
    p = { body, board, id: "demo", fingerprint: "demo" };
  const checks = {},
    stages = [];
  function capture() {
    stages.push(
      structuredClone({
        coverage: publicBoard(board),
        repairs: board.repairs || [],
        steps: board.steps.map((s, i) => ({
          ...s,
          checks: checks[i] || [],
          project: board.local[i] || [],
        })),
      }),
    );
  }
  capture();
  board.rounds.push({});
  for (const [role, result] of Object.entries(outside))
    recordRole(p, { role, task: "demo/board/2" }, result);
  checks[0] = [{ role: "challenge", id: "example", result: objection }];
  capture();
  const event = appendRepair(
    board,
    { ...repair, receipt: "example" },
    "demo",
    "Illustration",
  );
  capture();
  for (const [i, [, to]] of event.updates.entries())
    checks[to] = [{ role: "rederive", result: rechecks[i] }];
  capture();
  return stages;
}
