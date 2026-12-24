import { reviewCode } from "./review-auth.js";

const form = document.querySelector("#publishForm");
const button = form.querySelector("button");
const input = document.querySelector("#reviewJSON");
const preview = document.querySelector("#reviewPreview");
const validationError = document.querySelector("#reviewError");
const status = document.querySelector("#publishStatus");
const targets = JSON.parse(
  document.querySelector("#reviewTargets").textContent,
);
let account;
let draft;
let pending = false;

function show(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  preview.append(element);
}

function showValidationError(message) {
  input.setAttribute("aria-invalid", "true");
  validationError.textContent = "Review JSON error. " + message;
}

function readDraft() {
  draft = null;
  button.disabled = true;
  preview.replaceChildren();
  input.removeAttribute("aria-invalid");
  validationError.replaceChildren();
  status.replaceChildren();
  const text = input.value.trim().replace(/^```(?:json)?\s*|\s*```$/gi, "");
  if (!text) return;
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    showValidationError("Paste the complete JSON block from your chat.");
    return;
  }
  if (data?.op !== "publishReview") {
    showValidationError('Paste the complete publish request with "op": "publishReview".');
    return;
  }
  if (data.reviewCode || data.reviewer) {
    showValidationError("Remove the review code or reviewer name.");
    return;
  }
  if ([data.stepPin, data.taskReport, data.body].filter(Boolean).length !== 1) {
    showValidationError("Include exactly one review target using stepPin, taskReport, or body.");
    return;
  }
  const task = data.taskReport;
  const target = targets[data.stepPin || task?.task];
  if (!data.body && (!target?.title || target.group !== data.group)) {
    showValidationError("Unknown review target. Copy a fresh prompt from the paper.");
    return;
  }
  const results = task ? [task] : data.results;
  if (
    !Array.isArray(results) ||
    !results.length ||
    results.some((r) => !r?.outcome || !(task ? r.evidence : r.reasoning))
  ) {
    showValidationError("Include a finding and evidence for each step.");
    return;
  }
  show("h2", target?.title || data.body.title);
  if (data.body) show("small", data.body.url);
  results.forEach((result, i) => {
    const step = target || data.body?.steps?.[i];
    show(
      "strong",
      [step?.location, step?.question].filter(Boolean).join(" · "),
    );
    show(
      "small",
      [result.outcome, result.model, result.method].filter(Boolean).join(" · "),
    );
    show("p", task ? result.evidence : result.reasoning);
    show("p", task ? result.limitations : result.limits);
  });
  const scope = task
    ? "task:" + task.task
    : data.stepPin
      ? "step:" + data.stepPin
      : "paper";
  draft = { data, scope };
  button.disabled = !account || pending;
}

async function identify() {
  account = await reviewCode(null, button);
  button.disabled = !draft || !account || pending;
}

input.addEventListener("input", readDraft);
window.addEventListener("focus", () => {
  if (!pending && !account) identify();
});
identify();

form.onsubmit = async (event) => {
  event.preventDefault();
  if (!draft || !account || pending) return;
  pending = true;
  button.disabled = input.disabled = true;
  status.textContent = "Publishing…";
  try {
    const grant = await reviewCode(draft.scope, button);
    if (!grant || grant.login !== account.login) {
      account = grant;
      throw Error("Check your signed-in account before publishing.");
    }
    const response = await fetch("/api/network", {
      method: "POST",
      credentials: "omit",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...draft.data,
        publicConsent: true,
        reviewCode: grant.code,
      }),
    });
    const receipt = await response.json();
    if (!response.ok || !receipt.reviewUrl)
      throw Error(
        receipt.error || "No publication receipt. Retry this exact draft.",
      );
    const link = document.createElement("a");
    link.href =
      new URL(receipt.reviewUrl).pathname + "#review-" + receipt.reviewId;
    link.textContent = "View published review";
    status.replaceChildren(link);
    button.textContent = "Published";
    input.hidden = true;
    draft = null;
  } catch (error) {
    status.textContent = error.message;
    input.disabled = false;
  } finally {
    pending = false;
    button.disabled = !draft || !account;
  }
};
