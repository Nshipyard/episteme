import { githubAvatar } from "./avatar.js";
import { typeset } from "./typeset.js";
import { stepId } from "./step-links.js";
import { origin, superseded, consequences, priorSteps } from "./obligations.js";
import { summarize } from "./paper-review.js";
import { label } from "./findings.js";

function node(tag, text, cls) {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  if (typeof text === "string" && /\\(?:\(|\[)|\$/.test(text)) typeset(n);
  return n;
}
function button(text, fn) {
  const b = node("button", text, "small outline");
  b.type = "button";
  b.onclick = fn;
  return b;
}
const code = (i) => "Step " + (i + 1);
const reviews = (s) => [...s.checks, s.followup].filter((r) => r?.result);
const credit = (r) =>
  r.github_login ? "@" + r.github_login : r.role + " · " + r.result.model;
const objection = (r) =>
  ["counterexample", "gap", "uncertain"].includes(r.result.outcome);
function sourceLabel(step, coverage, demo) {
  switch (origin(step, coverage)) {
    case "Author":
      if (demo) return "Initial example";
      return coverage[step.round - 1]?.author ? "From the initial agent review" : "From the review brief";
    case "Mapper": return demo ? "Example mapper" : "Proposed by the mapper";
    case "Auditor": return demo ? "Example auditor" : "Proposed by the auditor";
    default: return "Proposed by both readers";
  }
}
export function obligationPanel(p, { anchor, api, initial, demo = false }) {
  const { steps, coverage = [], repairs = [] } = p;
  const retired = superseded(steps);
  const current = steps.flatMap((s, i) =>
    retired.has(i) || s.archiveOnly ? [] : [i],
  );
  const view = node("section", null, "obligations assessment");
  const link = (i, title = code(i)) => {
    const a = node("a", title);
    a.href = anchor(stepId(i));
    return a;
  };
  const introduced = current.filter(
    (i) => origin(steps[i], coverage) !== "Author",
  );
  const baseline = current.length - introduced.length;
  const pending = coverage.length && !coverage.at(-1).decisions;
  view.append(
    node("span", "Proof obligations", "label"),
    node(
      "h2",
      baseline && introduced.length
        ? introduced.length +
            (introduced.length === 1
              ? " outside addition to "
              : " outside additions to ") +
            baseline +
            (baseline === 1 ? " initial question" : " initial questions")
        : introduced.length
          ? introduced.length +
            (introduced.length === 1 ? " question" : " questions") +
            " selected by outside readers"
          : "What needs checking?",
    ),
  );
  view.append(
    node(
      "small",
      "Select a question to trace its uses. Arrows show recorded dependencies. A concern does not invalidate a later result.",
    ),
  );
  const overlaps = new Map();
  for (const [index, r] of coverage.entries()) {
    if (r.author) continue;
    for (const d of r.decisions || []) {
      if (d.action !== "merge" || !d.mergeInto.startsWith("S")) continue;
      let i = Number(d.mergeInto.slice(1)) - 1;
      while (retired.has(i)) i = retired.get(i);
      const rows = overlaps.get(i) || [];
      rows.push(
        "Round " +
          (index + 1) +
          " · " +
          (d.id[0] === "M" ? "Mapper" : "Auditor") +
          " · " +
          d.reason,
      );
      overlaps.set(i, rows);
    }
  }
  if (baseline && (introduced.length || overlaps.size)) {
    const comparison = node("details");
    comparison.append(
      node("summary", "Compare the initial map with outside proposals"),
    );
    for (const i of current) {
      const row = node("div", null, "obPath");
      row.append(
        link(i, code(i) + " · " + steps[i].question),
        node(
          "small",
          introduced.includes(i)
            ? "Added by " + origin(steps[i], coverage).toLowerCase()
            : overlaps.has(i)
              ? "Also proposed by an outside reader"
              : "On the initial map",
        ),
      );
      for (const note of overlaps.get(i) || []) row.append(node("small", note));
      comparison.append(row);
    }
    view.append(comparison);
  }
  if (pending)
    view.append(
      node(
        "p",
        coverage.at(-1).mapper && coverage.at(-1).auditor
          ? "Both maps returned. Awaiting selection."
          : "Waiting for outside maps. Each reader works without the other’s proposals.",
      ),
    );
  if (p.manageId && !pending && coverage.length < 3) {
    const audit = button("Look for missing questions", async () => {
      if (
        !confirm(
          "Ask two fresh readers to map " +
            (p.body.sourceText
              ? "the original passage"
              : "only the submitted argument excerpts") +
            " without seeing prior questions or checks? A steward will reconcile the proposals. This uses one coverage round.",
        )
      )
        return;
      audit.disabled = true;
      try {
        await api("reconsider", {
          id: p.manageId,
          blind: true,
          reason: "Check the original scope for overlooked obligations.",
        });
        location.reload();
      } catch (e) {
        audit.disabled = false;
        audit.after(node("p", e.message));
      }
    });
    view.append(audit);
  }
  const grid = node("div", null, "obGrid"),
    list = node("div", null, "obList"),
    detail = node("div", null, "obDetail");
  grid.append(list, detail);
  view.append(grid);
  const buttons = new Map();
  for (const i of current) {
    const s = steps[i];
    const b = button("", () => select(i));
    const source = node("small", code(i) + " · ", "obSource");
    const author = coverage[s.round - 1]?.author && !s.repair &&
      s.project?.find(r => !r.id && r.github_id && r.github_login);
    if (author) {
      // Keep the step button a single interactive target.
      const profile = githubAvatar(author, null);
      source.append(profile);
    } else source.append(s.repair ? "Revised argument · Revision " + s.repair : sourceLabel(s, coverage, demo));
    b.append(
      source,
      node("strong", s.question),
      node("small", label(summarize(s).result)),
    );
    buttons.set(i, b);
    list.append(b);
  }
  function select(i) {
    const s = steps[i],
      paths = consequences(steps, i);
    for (const [k, b] of buttons)
      b.setAttribute("aria-pressed", String(k === i));
    detail.replaceChildren(
      node("span", code(i), "label"),
      node("small", s.location, "obLocation"),
      node("h3", s.question),
    );
    const round = coverage[s.round - 1],
      decision = round?.decisions?.find((d) => d.id === s.candidate);
    if (decision) detail.append(node("strong", "Why this step matters"), node("p", decision.reason));
    if (s.requires?.length) {
      const inputs = node("div", null, "row");
      inputs.append(node("small", "Uses"));
      for (const k of s.requires)
        inputs.append(button(code(k), () => select(k)));
      detail.append(inputs);
    }
    if (s.repair)
      detail.append(
        node(
          "small",
          "The owner proposed this revision. Earlier findings stay with the previous target.",
        ),
      );
    for (const r of reviews(s).filter(objection))
      detail.append(
        node("p", credit(r) + " · " + r.result.reasoning, "obConcern"),
      );
    detail.append(
      node(
        "strong",
        paths.size
          ? paths.size + " downstream " + (paths.size === 1 ? "use" : "uses")
          : "No recorded downstream uses",
      ),
    );
    for (const [k, path] of paths) {
      const row = node("p", null, "obPath");
      row.append(
        node("small", path.map(code).join(" → ")),
        link(k, steps[k].question),
      );
      detail.append(row);
    }
    const read = link(i, demo ? "Read the example argument →" : "Read the argument and checks →");
    read.className = "obRead";
    detail.append(read);
    const lineage = priorSteps(steps, i);
    if (lineage.length)
      detail.append(
        node(
          "small",
          "Earlier targets · " + lineage.reverse().map(code).join(" → "),
        ),
      );
    const options = current.filter(
      (k) => k !== i && !paths.has(k) && !s.requires?.includes(k),
    );
    const outside = options.filter((k) => introduced.includes(k));
    if (
      p.manageId &&
      !pending &&
      (reviews(s).some(objection) || outside.length)
    )
      detail.append(repairForm(p, i, options, outside, paths, api));
  }
  if (current.length)
    select(
      current.includes(initial)
        ? initial
        : (current.find((i) => reviews(steps[i]).some(objection)) ??
            current.find((i) => steps[i].repair) ??
            introduced[0] ??
            current[0]),
    );
  if (repairs.length) view.append(node("h3", "Correction history"));
  for (const event of [...repairs].reverse()) {
    const record = node("details", null, "obHistory");
    record.open = event === repairs.at(-1);
    const before = steps[event.step],
      check = reviews(before).find((r) => r.id === event.receipt);
    record.append(
      node(
        "summary",
        "Revision " +
          event.number +
          " · " +
          code(event.step) +
          " → " +
          code(event.updates[0][1]) +
          " · " +
          (demo ? "Simulation" : event.date.slice(0, 10)),
      ),
    );
    if (event.additions)
      record.append(
        node(
          "p",
          "New outside prerequisites · " + event.additions.map(code).join(", "),
        ),
      );
    if (check)
      record.append(
        node(
          "p",
          "Raised by " + credit(check) + " · " + check.result.reasoning,
          "obConcern",
        ),
      );
    record.append(node("p", (demo ? "Example correction · " : "Paper owner · ") + event.reason));
    const pair = node("div", null, "obPair");
    for (const [i, title] of [
      [event.step, "Original"],
      [event.updates[0][1], "Proposed repair"],
    ]) {
      const s = steps[i],
        col = node("div");
      col.append(
        link(i, title + " · " + code(i)),
        node("p", s.assumptions),
        node("p", s.argument),
        node(
          "small",
          "Uses " + (s.requires?.map(code).join(", ") || "no recorded inputs"),
        ),
      );
      pair.append(col);
    }
    record.append(pair, node("strong", "Rechecks on these targets"));
    for (const [from, to] of event.updates) {
      const row = node("div", null, "obPath");
      row.append(
        link(to, code(from) + " → " + code(to) + " · " + steps[to].question),
      );
      const returned = reviews(steps[to]);
      if (!returned.length)
        row.append(
          node(
            "small",
            retired.has(to) ? "Superseded before recheck" : "Awaiting recheck",
          ),
        );
      for (const r of returned)
        row.append(
          node(
            "small",
            credit(r) + " · " + r.result.outcome + " · " + r.result.reasoning,
          ),
        );
      record.append(row);
    }
    view.append(record);
  }
  return view;
}

function repairForm(p, i, options, outside, paths, api) {
  const s = p.steps[i],
    box = node("details"),
    form = node("form", null, "stack");
  box.append(node("summary", "Propose a correction"), form);
  function field(text, control) {
    const l = node("label", text);
    l.append(control);
    form.append(l);
    return control;
  }
  const choice = field("Respond to", node("select"));
  const objections = reviews(s).filter(objection);
  for (const r of objections)
    choice.add(new Option(credit(r) + " · " + r.result.outcome, r.id));
  if (outside.length) choice.add(new Option("New outside prerequisite", ""));
  const excerpt = node("small");
  choice.onchange = () =>
    (excerpt.textContent =
      objections[choice.selectedIndex]?.result.reasoning ??
      "Include at least one new outside prerequisite below.");
  choice.onchange();
  form.append(excerpt);
  function area(title, text, max) {
    const a = field(title, node("textarea"));
    a.value = text;
    a.required = true;
    a.maxLength = max;
    a.rows = 4;
    return a;
  }
  const assumptions = area("Revised assumptions", s.assumptions, 1500);
  const argument = area("Revised argument", s.argument, 4000);
  const reason = area("Why does this address the concern?", "", 600);

  if (options.length) form.append(node("strong", "Add missing prerequisites"));
  for (const k of options) {
    const c = node("input");
    c.type = "checkbox";
    c.name = "uses";
    c.value = k;
    field(
      code(k) +
        (outside.includes(k) ? " · Outside" : "") +
        " · " +
        p.steps[k].question,
      c,
    );
  }
  form.append(
    node(
      "small",
      "This appends a proposal to the same manuscript. " +
        (1 + paths.size) +
        (paths.size
          ? " targets will need new checks."
          : " target will need a new check.") +
        " Previous evidence stays in history.",
    ),
  );
  const submit = node(
    "button",
    p.publicId
      ? "Publish correction and request rechecks"
      : "Add correction and request rechecks",
    "small",
  );
  const error = node("p");
  error.role = "alert";
  form.append(submit, error);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (
      !confirm(
        p.publicId
          ? "Publish this correction permanently with permission to share the text?"
          : "Share this correction with everyone who has the unlisted link and eligible reviewers?",
      )
    )
      return;
    submit.disabled = true;
    try {
      await api("repairStep", {
        id: p.manageId,
        pin: p.mapPin,
        public: !!p.publicId,
        consent: true,
        step: i,
        receipt: choice.value || null,
        assumptions: assumptions.value,
        argument: argument.value,
        reason: reason.value,
        uses: new FormData(form).getAll("uses").map(Number),
      });
      location.reload();
    } catch (e) {
      error.textContent = e.message;
      submit.disabled = false;
    }
  };
  return box;
}
