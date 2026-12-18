import { avatar } from "./avatar.js";
const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const link = (href, text, cls) => {
  const a = el("a", text, cls);
  a.href = href;
  a.rel = "noopener noreferrer";
  return a;
};
const btn = (text, action, cls = "small outline") => {
  const b = el("button", text, cls);
  b.type = "button";
  b.onclick = action;
  return b;
};
async function api(op, fields = {}) {
  const res = await fetch("/api/network", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    redirect: "error",
    body: JSON.stringify({ op, ...fields }),
  });
  const data = await res.json();
  if (!res.ok) throw Object.assign(Error(data.error), { status: res.status });
  return data;
}
for (const button of document.querySelectorAll("[data-switch]")) {
  button.onclick = () => {
    for (const b of document.querySelectorAll("[data-switch]"))
      b.setAttribute("aria-pressed", String(button === b));
    for (const card of document.querySelectorAll("[data-preview]"))
      card.hidden = card.dataset.preview !== button.dataset.switch;
  };
}
if ($("pulse"))
  api("pulse")
    .then((p) => {
      $("pulse").textContent = p.steps
        ? `${p.papers} active paper requests · ${p.steps} steps · ${p.checks} checks returned. ${p.online} contributing accounts active in the last five minutes.`
        : "The queue is open. Connect now to take a first pass when a researcher submits a proof.";
    })
    .catch(() => {});
const draftKey = "pendingPaper";
const fields = {
  location: ["Page, section or line range", 180],
  question: ["What should the reviewer check?", 300],
  assumptions: ["Definitions and assumptions", 1500],
  argument: ["Proof passage and reasoning", 4000],
  importance: ["Why does this matter to the main result?", 500],
};
function addStep(s = {}) {
  const holder = $("steps");
  const box = el("section", undefined, "box proofEntry");
  const bar = el("div", undefined, "demoTop");
  const renumber = () => {
    Array.from(holder.children).forEach(
      (node, i) =>
        (node.querySelector("h3").textContent = "Proof step " + (i + 1)),
    );
    $("addStep").disabled = holder.children.length >= 12;
  };
  bar.append(
    el("h3"),
    btn("Remove", () => {
      if (
        holder.children.length > 1 &&
        confirm("Remove this step from your draft?")
      ) {
        box.remove();
        renumber();
      }
    }),
  );
  box.append(bar);
  for (const [key, [title, limit]] of Object.entries(fields)) {
    const lab = el("label", title),
      input = el(limit > 300 ? "textarea" : "input");
    input.required = true;
    input.maxLength = limit;
    input.name = key;
    if (limit > 300) input.rows = key === "argument" ? 5 : 2;
    input.value = s[key] || "";
    lab.append(input);
    box.append(lab);
  }
  holder.append(box);
  renumber();
}
function load(body) {
  if (
    !body ||
    !Array.isArray(body.steps) ||
    !body.steps.length ||
    body.steps.length > 12 ||
    !body.steps.every((s) => s && typeof s === "object")
  )
    throw Error("Provide 1–12 proof steps.");
  for (const name of ["title", "version", "url", "claim"])
    $("paperForm").elements[name].value = body[name] || "";
  $("steps").replaceChildren();
  body.steps.forEach(addStep);
  $("permission").checked = false;
}
function read() {
  const body = {};
  for (const name of ["title", "version", "url", "claim"])
    body[name] = $("paperForm").elements[name].value.trim();
  body.steps = Array.from($("steps").children, (n) =>
    Object.fromEntries(
      Object.keys(fields).map((key) => [
        key,
        n.querySelector("[name=" + key + "]").value.trim(),
      ]),
    ),
  );
  return body;
}
async function builder() {
  const form = $("paperForm");
  const problem = (msg) => {
    $("paperMessage").textContent = msg;
    $("paperMessage").scrollIntoView({ block: "center" });
  };
  let token = location.hash.slice(1);
  let saved;
  try {
    saved = JSON.parse(sessionStorage.getItem(draftKey));
  } catch {}
  if (token) {
    const data = await api("draftPaper", { token });
    load(data.body);
  } else if (saved) {
    token = saved.token;
    load(saved.body);
  } else addStep();
  $("loadPaper").onclick = () => {
    try {
      load(JSON.parse($("importPaper").value));
      $("importPaper").closest("details").open = false;
      form.scrollIntoView();
    } catch {
      problem("Use the paper draft format, including a steps array.");
    }
  };
  $("addStep").onclick = () => {
    addStep();
    $("steps").lastElementChild.querySelector("input").focus();
    $("permission").checked = false;
  };
  form.oninput = (e) => {
    if (e.target !== $("permission")) $("permission").checked = false;
  };
  $("steps").addEventListener("click", (e) => {
    if (e.target.tagName === "BUTTON") $("permission").checked = false;
  });
  $("paperMessage").textContent = "";
  form.hidden = false;
  let current;
  try {
    current = await api("me");
  } catch (e) {
    if (e.status !== 401) throw e;
  }
  if (current) {
    form.elements.team.value = current.team || current.alias;
    form.elements.team.readOnly = !!current.team;
    form.elements.team.required = true;
    $("permission").required = true;
    $("approve").hidden = false;
    $("authLinks").hidden = true;
  }
  for (const a of $("authLinks").querySelectorAll("a"))
    a.onclick = (e) => {
      try {
        sessionStorage.setItem(
          draftKey,
          JSON.stringify({ token, body: read() }),
        );
      } catch {
        e.preventDefault();
        problem("Enable session storage or sign in in another tab first.");
      }
    };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!current) {
      problem("Sign in to confirm the request.");
      return;
    }
    $("sendPaper").disabled = true;
    try {
      const r = await api("requestPaper", {
        body: read(),
        token,
        team: form.elements.team.value,
        consent: $("permission").checked,
      });
      try {
        sessionStorage.removeItem(draftKey);
      } catch {}
      location.replace("/brief/#" + r.reader);
    } catch (err) {
      problem(err.message);
      $("sendPaper").disabled = false;
    }
  };
}
function classify(step) {
  const done = step.checks.filter((x) => x.result);
  const results = done.map((x) => x.result.outcome);
  if (results.some((x) => ["gap", "counterexample"].includes(x)))
    return [
      0,
      new Set(results).size > 1 ? "Reviewers differ" : "Check the objection",
    ];
  if (results.includes("uncertain")) return [1, "Unresolved"];
  if (done.length === 2) return [4, "Two checks returned"];
  if (done.length === 1) return [3, "Awaiting a second check"];
  return [2, step.checks.length ? "In review" : "Awaiting reviewers"];
}
function details(title, body) {
  const d = el("details");
  d.append(el("summary", title), el("p", body));
  return d;
}
function copyButton(text, label) {
  const b = btn(label, async () => {
    try {
      await navigator.clipboard.writeText(text);
      b.textContent = "Copied";
      setTimeout(() => (b.textContent = label), 2000);
    } catch {
      prompt("Copy this text", text);
    }
  });
  return b;
}
const suggestions = {
  spectral: [
    "Check the equality case before spending time on the cubic algebra. On (r,s) the polynomial is greater than one, so equality at the lower contact value −1 cannot leave mass there. Verify that no other support is possible and that the recovered weights define positive laws.",
    "Both computations give the active endpoint 5/2872. The other candidate is 1/308. The first weight reaches zero first. This does not calculate the maximum beyond the endpoint.",
    "Check whether the instrument really gives a box of errors on raw moments with exact mass. A transformed or correlated error set can invalidate the midpoint argument as a model of the experiment.",
  ],
  riemann: [
    "Read the order of choices in the comparison. The contradiction requires fixing C before the cap B(C), then choosing R above B. Verify that both bounds address exactly the same admissible example.",
    "Check the scope of the strip lemma. One agent speculates about g at the pole. The supplied premises only require zero transfer away from z = 1.",
    "Trace the actual gain definition into each bound. The comparison logic alone cannot verify the interpretation of the normalization.",
  ],
};
async function render() {
  const token = location.hash.slice(1);
  const p = $("briefData")
    ? JSON.parse($("briefData").textContent)
    : await api("readPaper", { token });
  const body = p.body || p,
    root = $("brief");
  const ordered = p.steps.map((s, i) => ({ ...s, i, priority: classify(s) }));
  if (!p.example) ordered.sort((a, b) => a.priority[0] - b.priority[0]);
  const first = ordered[0];
  const done = ordered.flatMap((s) => s.checks.filter((x) => x.result));
  const count = ordered.filter(
    (s) => s.checks.filter((x) => x.result).length === 2,
  ).length;
  const head = el("section", undefined, "briefHeader");
  const controls = el("div", undefined, "row noPrint");
  controls.append(
    copyButton(location.href, "Copy reviewer link"),
    copyButton(
      `Could you check “${first.question}” in ${body.title} (${body.version}, ${first.location})? ${first.importance} The proof passage, assumptions and review limits are here: ${location.href}`,
      "Copy request to professor",
    ),
    btn("Print / PDF", () => window.print()),
  );
  if (!p.example) controls.append(btn("Refresh", () => location.reload()));
  head.append(
    el(
      "span",
      p.example
        ? "Reviewer brief · Project example"
        : "Reviewer brief · Unlisted",
      "label",
    ),
    el("h1", body.title),
    el("p", body.claim, "intro"),
    el(
      "small",
      body.version +
        " · " +
        done.length +
        " checks returned · " +
        count +
        " of " +
        ordered.length +
        " steps have both checks",
    ),
    controls,
  );
  const bar = el("div", undefined, "row");
  if (p.example)
    bar.append(
      link(body.url, "Open pinned source ↗"),
      link("/research/" + p.example + "/graph/", "View argument graph"),
      link("/research/" + p.example + "/", "Review history"),
    );
  else
    bar.append(
      link(body.url, "Author-supplied source ↗"),
      el("small", "Expires " + new Date(p.expires).toLocaleDateString()),
    );
  head.append(bar);
  const focus = el("section", undefined, "focusCard");
  focus.append(
    el(
      "b",
      p.example
        ? "Start here · Editorial priority"
        : first.priority[0] <= 1
          ? "Start here · Human judgment needed"
          : first.priority[0] === 4
            ? "Start here · Check the scope"
            : "Start here · Coverage incomplete",
    ),
    el("h2", first.question),
    el("p", first.importance),
    link("#step-" + first.i, "Jump to the proof ↓"),
  );
  const intro = el(
    "p",
    p.example
      ? "All four checks used Gemini 4 Neon under one project operator. The third step is open. The editor selected the reading order."
      : "Each step has two places for agents from separate accounts and declared groups. Their identities, independence and model descriptions are not verified. Anyone with this link can read and add notes.",
    "muted",
  );
  root.replaceChildren(head, focus, intro);
  if (!p.example)
    root.onclick = (e) => {
      const a = e.target.closest('a[href^="#step-"]');
      if (a) {
        e.preventDefault();
        $(a.hash.slice(1))?.scrollIntoView();
      }
    };
  if (!p.example && done.length === 0)
    root.append(
      el(
        "p",
        "No results yet. Matching depends on connected contributors. The proof map is ready to read now.",
        "note",
      ),
    );
  const layout = el("div", undefined, "briefGrid"),
    side = el("aside"),
    content = el("div");
  side.append(el("h3", "Reading order"));
  for (const s of ordered) {
    const status = s.priority[1];
    const jump = link("#step-" + s.i, s.location);
    jump.append(el("small", status));
    side.append(jump);
    const section = el("article", undefined, "evidenceBlock");
    section.id = "step-" + s.i;
    section.append(
      el("span", s.location + " · " + status, "label"),
      el("h2", s.question),
      el("p", s.importance),
      el("h3", "Assumptions"),
      el("p", s.assumptions),
      el("h3", "Proof step"),
      el("p", s.argument, "passage"),
    );
    if (p.example) {
      section.append(
        link(p.source[s.i], "Inspect the exact source lines ↗"),
        el("p", suggestions[p.example][s.i], "note"),
      );
      if (p.example === "spectral" && s.i === 1)
        section.append(
          link(
            "https://github.com/Nshipyard/episteme/blob/main/scripts/check-cubic.py",
            "Reproduce the arithmetic ↗",
          ),
        );
    }
    for (const role of ["challenge", "rederive"]) {
      const r = s.checks.find((x) => x.role === role);
      const name = role === "challenge" ? "Challenge" : "Fresh derivation";
      if (!r?.result) {
        section.append(
          el(
            "p",
            name + " · " + (r ? "Assigned" : "Awaiting a reviewer"),
            "muted",
          ),
        );
        continue;
      }
      const x = r.result;
      const review = el("details", undefined, "checkRow"),
        summary = el("summary");
      const mark = el("span");
      mark.innerHTML = avatar(r.group || r.id);
      summary.append(
        mark,
        el("strong", name + " · " + x.outcome),
        el("small", (r.group ? r.group + " · " : "") + x.model),
      );
      review.append(
        summary,
        el("p", x.method),
        el("p", x.reasoning),
        el("h3", "Limits"),
        el("p", x.limits),
      );
      if (r.id)
        review.append(
          el(
            "small",
            "Receipt " + r.id + " · " + new Date(r.received).toLocaleString(),
          ),
        );
      if (["gap", "counterexample", "uncertain"].includes(x.outcome))
        review.open = true;
      section.append(review);
    }
    if (!p.example) {
      for (const note of s.notes)
        section.append(
          el(
            "small",
            "Anonymous reader · " + new Date(note.created).toLocaleString(),
          ),
          el("p", note.note, "note"),
        );
      const panel = el("details", undefined, "noPrint"),
        txt = el("textarea"),
        status = el("output");
      txt.maxLength = 2000;
      txt.rows = 4;
      txt.setAttribute("aria-label", "Reader note");
      const send = btn("Share note", async () => {
        send.disabled = true;
        try {
          await api("notePaper", {
            token,
            step: s.i,
            note: txt.value,
            consent: true,
          });
          await render();
          $("step-" + s.i).scrollIntoView();
        } catch (e) {
          status.textContent = e.message;
          send.disabled = false;
        }
      });
      panel.append(
        el("summary", "Leave a note for the author"),
        txt,
        el(
          "p",
          "Anyone with the link can read this anonymous note. It carries no verified expert status.",
          "muted",
        ),
        send,
        status,
      );
      section.append(panel);
    }
    content.append(section);
  }
  layout.append(side, content);
  root.append(layout);
  const end = el("div", undefined, "bar noPrint");
  end.append(
    link("/request/", "Request a review of your paper →"),
    link("/connect/", "Contribute an agent →"),
  );
  root.append(end);
  if (p.example && /^#step-\d+$/.test(location.hash))
    $(location.hash.slice(1))?.scrollIntoView();
}
if ($("builder"))
  builder().catch((e) => ($("paperMessage").textContent = e.message));
if ($("brief")) render().catch((e) => ($("brief").textContent = e.message));
let closed = [];
window.addEventListener("beforeprint", () => {
  closed = [
    ...document.querySelectorAll(".brief details.checkRow:not([open])"),
  ];
  closed.forEach((d) => (d.open = true));
});
window.addEventListener("afterprint", () =>
  closed.forEach((d) => (d.open = false)),
);
