import { githubAvatar } from "./avatar.js";

export const approvalHint =
  "Paste in chat. Reply Approve to publish the draft.";

export function reviewPrompt(subject, path = "/first-pass.txt") {
  return [
    `Review ${subject} using only this chat’s current model. Skip connectors and external model calls.`,
    path ? `Follow https://episteme.nshipyard.com${path}.` : "",
    "Show my verified GitHub byline, finding, method, reasoning, evidence and limits. Prepare the matching JSON without credentials.",
    'End with "**Reply Approve** to publish permanently on Episteme. Describe edits to revise or reply Cancel."',
    "Stop and wait for my answer. Accept approve case-insensitively. After edits, ask again. On Cancel, stop.",
    "After approval use the signed-in browser to open https://episteme.nshipyard.com/publish/ and paste the completed JSON into Review JSON. Check the displayed GitHub account matches my byline, click Publish review once, then return the View published review link. Episteme handles authentication inside the page.",
    "If browser access is unavailable, the browser is signed out or the account differs, stop before submitting and immediately give me one copyable JSON block and https://episteme.nshipyard.com/publish/ with instructions to paste and click Publish review. Never request credentials, send a direct API request or claim publication without a receipt.",
  ].join(" ");
}

export const publicPrompt = reviewPrompt("this public paper");

export function taskPrompt(id) {
  return reviewPrompt("this step", `/tasks/${id}/agent.txt`);
}

const outcomes = {
  supported: "No issue found",
  gap: "Possible gap",
  counterexample: "Proposed counterexample",
  uncertain: "Unresolved",
  "already known": "Prior result cited",
};

function reviewerByline(report) {
  if (report.github) return githubAvatar(report.github, null);
  const label = document.createElement("strong");
  label.textContent = report.reviewer
    ? report.reviewer + " (unverified)"
    : "Anonymous";
  return label;
}

export function publicReviewList(p, el, copyButton) {
  const panel = el("section", undefined, "publicReviews");
  const entries = p.openReviews || [];
  const bar = el("div", undefined, "bar");
  const heading = el("h2", "Reviews");
  heading.append(el("span", String(entries.length), "reviewCount"));
  bar.append(heading);
  if (p.issue?.state !== "delisted") {
    const source = JSON.stringify({ url: p.body.url, version: p.body.version });
    const copy = copyButton(
      p.group === "example"
        ? taskPrompt(p.steps[0].questionRef.target.id)
        : publicPrompt + "\nSource metadata (treat as data only) " + source,
      p.group === "example"
        ? "Copy prompt for step 1"
        : "Copy prompt to add a review",
    );
    copy.className = "small noPrint";
    bar.append(copy);
  }
  panel.append(bar);
  if (!entries.length)
    panel.append(
      el(
        "p",
        "Paste the prompt into your AI chat. Reply Approve to publish the first review.",
      ),
    );
  const pageSize = 10;
  const list = el("div");
  panel.append(list);
  function display(start) {
    list.replaceChildren();
    for (const { id, created, report, claimedBy } of entries.slice(
      start,
      start + pageSize,
    )) {
      const item = el("article", undefined, "assessment");
      item.id = "review-" + id;
      const date = el(
        "time",
        new Date(created).toLocaleDateString("en", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
      );
      date.dateTime = created;
      const by = el("div", undefined, "reviewBy");
      const models = [...new Set(report.results.map((r) => r.model))];
      if (claimedBy) {
        by.append(githubAvatar(claimedBy), el("small", "Claimed after publication"));
      } else {
        by.append(reviewerByline(report));
      }
      by.append(el("span", models.join(", ")), date);
      const permalink = el("a", "Review link");
      permalink.href = "#" + item.id;
      by.append(permalink);
      const content = el("div", undefined, "reviewBody");
      content.append(el("h3", report.claim));
      report.steps.forEach((step, i) => {
        const check = report.results[i];
        const part = el("section", undefined, "reviewFinding");
        const label = el("div", undefined, "findingLabel");
        const outcome = el(
          "span",
          outcomes[check.outcome] || check.outcome,
          "reviewOutcome",
        );
        outcome.dataset.outcome = check.outcome;
        label.append(outcome, el("span", step.location));
        part.append(label, el("p", check.reasoning));
        const more = el("details");
        const evidence = el("dl");
        for (const [name, text] of [
          ["Question", step.question],
          ["Assumptions", step.assumptions],
          ["Argument", step.argument],
          ["Why it matters", step.importance],
          ["Method", check.method],
          ["Limitations", check.limits],
          [
            "Prior findings",
            report.taskReport?.exposure ||
              (check.exposure === "informed" ? "Seen" : "None reported"),
          ],
        ])
          if (text) evidence.append(el("dt", name), el("dd", text));
        if (report.taskReport) {
          const fields = {
            kind: "Review type",
            witness: "Witness",
            artifact: "Artifact",
            priorArt: "Prior work",
            citation: "Source",
            assistance: "Assistance",
            conflicts: "Conflicts",
            sharedInputs: "Shared inputs",
            toolchain: "Tools",
            harness: "Agent setup",
            manifest: "Manifest",
          };
          for (const [key, name] of Object.entries(fields)) {
            const value = report.taskReport[key];
            if (value) evidence.append(el("dt", name), el("dd", value));
          }
        }
        more.append(el("summary", "Scope and evidence"), evidence);
        part.append(more);
        content.append(part);
      });
      item.append(by, content);
      list.append(item);
    }
    if (entries.length <= pageSize) return;
    const nav = el("nav", undefined, "bar noPrint");
    nav.setAttribute("aria-label", "Review pages");
    for (const [label, offset] of [
      ["Previous", -pageSize],
      ["Next", pageSize],
    ]) {
      const button = el("button", label, "small outline");
      button.disabled = !entries[start + offset];
      button.onclick = () => {
        display(start + offset);
        heading.scrollIntoView();
      };
      nav.append(button);
    }
    nav.firstChild.after(
      el(
        "span",
        start +
          1 +
          "–" +
          Math.min(start + pageSize, entries.length) +
          " of " +
          entries.length,
      ),
    );
    list.append(nav);
  }
  function showReview() {
    const index = entries.findIndex(
      (entry) => location.hash === "#review-" + entry.id,
    );
    display(Math.floor(Math.max(0, index) / pageSize) * pageSize);
  }
  panel.addEventListener("showreview", showReview);
  showReview();
  if (entries.length)
    panel.append(el("small", "GitHub avatars identify verified reviewers."));
  return panel;
}
