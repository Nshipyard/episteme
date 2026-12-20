import { stepId, stepIndex, upgradeStepLink } from "./step-links.js";
import { obligationPanel } from "./obligation-ui.js";
const stages = JSON.parse(document.getElementById("simulation").textContent);
const area = document.getElementById("demoArea");
const copy = [
  [
    "First attempt",
    "Is 4 the only solution?",
    "A student divides x² = 4x by x and gets x = 4. With just one solution, the average would be 4. Can you find another value that works?",
  ],
  [
    "Discovery",
    "Division lost a solution",
    "An outside reader tries x = 0. Both sides equal zero, but division by x ruled that case out. The missing solution changes the count in step 2 and the average in step 3.",
  ],
  [
    "Correction",
    "Factor instead of dividing",
    "Rewrite the equation as x(x − 4) = 0. Either factor can be zero. The new argument and both steps that use it now need fresh checks.",
  ],
  [
    "Rechecks",
    "Two solutions give an average of 2",
    "The reviewers confirm that 0 and 4 are the only solutions. Their average is (0 + 4) / 2 = 2. Compare the original and revised arguments in the correction history below.",
  ],
];
const trial = document.getElementById("trySolution");
const output = trial.querySelector("output");
trial.oninput = () => {
  output.value = "";
};
trial.onsubmit = (event) => {
  event.preventDefault();
  const x = trial.elements.guess.valueAsNumber;
  const left = x * x,
    right = 4 * x;
  output.value =
    left !== right
      ? `${left} ≠ ${right}. Try another value.`
      : x === 0
        ? "0 = 0. You found the missing solution! Open Discovery to see what changes."
        : "16 = 16. The student found this one. Can you find another?";
};
const bar = document.querySelector(".obWalk .row");
const tabs = copy.map(([title], i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "small";
  b.textContent = i + 1 + " · " + title;
  b.onclick = () => show(i);
  bar.append(b);
  return b;
});
function show(i) {
  trial.hidden = i !== 0;
  tabs.forEach((b, k) => b.setAttribute("aria-pressed", k === i));
  document.querySelector(".obWalk h2").textContent = copy[i][1];
  document.querySelector(".obWalk p").textContent = copy[i][2];
  const p = stages[i];
  const detail = document.createElement("section");
  detail.append(
    Object.assign(document.createElement("h2"), {
      textContent: "Example arguments",
    }),
  );
  p.steps.forEach((s, k) => {
    const row = document.createElement("article");
    row.id = stepId(k);
    row.append(
      Object.assign(document.createElement("strong"), {
        textContent: "Step " + (k + 1) + " · " + s.question,
      }),
      Object.assign(document.createElement("p"), { textContent: s.argument }),
    );
    detail.append(row);
  });
  area.replaceChildren(
    obligationPanel(p, {
      demo: true,
      anchor: (id) => "#" + id,
      initial: i < 2 ? 0 : 4,
    }),
    detail,
  );
}
show(0);

function followDemoStep() {
  const index = stepIndex(location.hash);
  if (index === undefined) return;
  const id = stepId(index);
  if (!document.getElementById(id)) {
    const stage = stages.findIndex((p) => index < p.steps.length);
    if (stage < 0) return;
    show(stage);
  }
  upgradeStepLink(id);
  document.getElementById(id).scrollIntoView();
}
window.addEventListener("hashchange", followDemoStep);
followDemoStep();
