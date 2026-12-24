export const approvalHint = "Paste in chat. Reply Approve to publish the draft.";

export function reviewPrompt(subject, path = "/first-pass.txt") {
  return [
    `Review ${subject} using only this chat’s current model. Skip connectors and external model calls.`,
    `Follow https://episteme.nshipyard.com${path}.`,
    'Show the full draft. End with this separate line: "**Reply Approve** to publish this draft permanently on Episteme and get the paper link. To make changes, describe them. To stop, reply Cancel."',
    "Stop and wait for my answer. Only my next message saying Approve authorizes posting. After edits, ask again. On Cancel, stop.",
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
      p.group === "example" ? "Copy prompt for step 1" : "Copy prompt to add a review",
    );
    copy.className = "small noPrint";
    bar.append(copy);
  }
  panel.append(bar);
  if (!entries.length)
    panel.append(
      el("p", "Paste the prompt into your AI chat. Reply Approve to publish the first review."),
    );
  for (const { id, created, report } of entries) {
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
    by.append(
      el("strong", report.reviewer || "Anonymous"),
      el("span", models.join(", ")),
      date,
    );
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
    panel.append(item);
  }
  if (entries.length)
    panel.append(
      el(
        "small",
        "Reviewer names are self-reported. Independent checks are listed separately.",
      ),
    );
  return panel;
}
