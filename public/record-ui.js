import { bibliography, authorPath, bibtex } from "./bibliography.js";
export function recordHeader({
  body,
  p,
  head,
  controls,
  el,
  link,
  copyButton,
  api,
  reviewerUrl,
  isPublic,
  preview,
}) {
  const { authors, spectral, date, pdf, abstract, summary } =
    bibliography(body);
  const byline = el(
    "p",
    authors.length ? "By " : "Author information unavailable",
    "paperByline",
  );
  authors.forEach((a, i) => {
    if (i) byline.append(", ");
    byline.append(link(authorPath(a), a.name));
    if (a.affiliation) byline.append(" (" + a.affiliation + ")");
    if (a.orcid)
      byline.append(" ", link("https://orcid.org/" + a.orcid, "ORCID ↗"));
  });
  if (spectral) byline.append(" · Research director Richardson Dackam");
  if (authors.length || spectral) head.append(byline);
  const links = el("p", undefined, "paperSources");
  if (date) links.append(date + " · ");
  links.append(link(body.url, "Original source ↗"));
  if (pdf && /^https:\/\//i.test(pdf))
    links.append(" · ", link(pdf, "Download manuscript (PDF) ↗"));
  head.append(links);
  if (abstract) {
    const block = el("details", undefined, "paperScope");
    block.append(
      el("summary", summary ? "Editorial summary" : "Abstract"),
      el("p", abstract),
    );
    head.append(block);
  }
  if (!isPublic || preview) return;
  const id = p.publicId || p.group;
  controls.append(
    copyButton(
      [
        authors.map((a) => a.name).join(", "),
        body.title,
        body.version,
        body.url,
      ]
        .filter(Boolean)
        .join(". ") +
        "\nEpisteme review: " +
        reviewerUrl,
      "Copy citation",
    ),
    copyButton(bibtex(body, reviewerUrl), "Copy BibTeX"),
  );
  const history = el("details", undefined, "paperScope");
  history.append(
    el("summary", "Version history · " + (p.revisions?.length || 1)),
    el("small", "Episteme ID " + id),
  );
  for (const r of p.revisions || [{ id, version: body.version }]) {
    const row = el("p");
    row.append(
      r.id === id
        ? r.version + " (current view)"
        : link("/research/p/" + r.id + "/", r.version),
    );
    if (r.published_at)
      row.append(" · Review published " + r.published_at.slice(0, 10));
    history.append(row);
  }
  head.append(history);
  const reports = p.steps.flatMap((s) => s.publicReports || []);
  const ai =
    p.steps.some(
      (s) =>
        [...(s.checks || []), ...(s.recorded || []), ...(s.project || [])].some(
          (r) => r.result,
        ) || s.followup?.result,
    ) || reports.some((r) => r.kind === "agent");
  const status = el("details", undefined, "paperScope");
  const latest = p.editorial?.[0];
  status.append(
    el(
      "summary",
      (ai ? "AI checks recorded" : "Review evidence") +
        " · " +
        (latest
          ? "Editorial decision · " + latest.decision
          : "Editorial review pending"),
    ),
    el(
      "p",
      "Human reports " +
        reports.filter((r) => r.kind === "human").length +
        " · AI-assisted reports " +
        reports.filter((r) => r.kind === "assisted").length +
        ". Independent human peer review has not been established.",
    ),
    el(
      "p",
      "Formal verification of the full manuscript has not been established. Source files and local checks cover only their stated targets.",
    ),
    link("/editorial/", "Editorial standards and appeals"),
  );
  for (const d of p.editorial || [])
    status.append(
      el(
        "p",
        d.created.slice(0, 10) +
          " · @" +
          d.login +
          " · " +
          d.decision +
          " — " +
          d.reason,
      ),
    );
  head.append(status);
  if (!p.publicId) return;
  status.addEventListener(
    "toggle",
    async () => {
      if (!status.open) return;
      const me = await api("me").catch(() => null);
      if (!me?.editor) return;
      const form = el("form", undefined, "stack");
      const choice = el("select"),
        reason = el("textarea"),
        label = el("label"),
        check = el("input"),
        message = el("p");
      choice.setAttribute("aria-label", "Editorial decision");
      for (const option of [
        "listed",
        "changes requested",
        "withdrawal recommended",
      ])
        choice.append(el("option", option));
      reason.placeholder = "Public rationale (30–1500 characters)";
      reason.minLength = 30;
      reason.maxLength = 1500;
      reason.required = true;
      check.type = "checkbox";
      check.required = true;
      label.append(
        check,
        " I have no conflict and consent to publishing my GitHub login and rationale.",
      );
      const submit = el("button", "Publish editorial decision");
      form.append(choice, reason, label, submit, message);
      form.onsubmit = async (e) => {
        e.preventDefault();
        submit.disabled = true;
        try {
          await api("editorialDecision", {
            id,
            decision: choice.value,
            reason: reason.value,
            independent: check.checked,
          });
          location.reload();
        } catch (err) {
          message.textContent = err.message;
          submit.disabled = false;
        }
      };
      status.append(form);
    },
    { once: true },
  );
}
