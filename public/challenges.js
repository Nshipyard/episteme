// Independent con-leche --compare logs for the five scope 386 challenges.
// Keep the required set separate so missing results remain visible.
const report = "https://math.mit.edu/~drew/openai-bsd/";
const required = {
  BSD: "Weak BSD for elliptic curves over ℚ",
  ShaFiniteness: "Tate–Shafarevich finiteness for elliptic curves over ℚ",
  ShaAV: "Tate–Shafarevich finiteness for abelian varieties over number fields",
  FunctionFieldBSD: "Full BSD and finiteness over global function fields",
  TateDivisorsSurface: "Tate conjecture for divisors in dimension at most two over finite fields",
};
const accepted = {
  BSD: "bsd", ShaFiniteness: "shafin", ShaAV: "shaav",
  FunctionFieldBSD: "ffbsd", TateDivisorsSurface: "tate",
};
const papers = {
  bsd: ["3f159abc3488649cae83cd96397c596d8ed66684a8a33dc85411d2880c05e465", "BSD"],
  sha: ["37b8295c9791446bcef53fa201846a115a2c92cab465f51270330e49e1c9a8ee", "ShaAV"],
  tate: ["554975cf84b7c4b76d1f65b3b6efff0ea379d4cdd36c28679829feac8d5cc831", "TateDivisorsSurface", "FunctionFieldBSD"],
};

export function challengeProgress(required, accepted) {
  const ids = Object.keys(required);
  const count = ids.filter(id => Object.hasOwn(accepted, id) && accepted[id]).length;
  return { count, total: ids.length, complete: count > 0 && count === ids.length };
}

export function challengePanel({group, body}, el, link) {
  const [hash, ...related] = papers[group] || [];
  if (!hash || body.version !== "SHA-256 " + hash ||
      !body.url.startsWith("https://raw.githubusercontent.com/openai/math/25d68c071b4859f800ddbe07a3d51f37830104d2/")) return;
  const {count, total, complete} = challengeProgress(required, accepted);
  const panel = el("details", undefined, "formalChecks assessment" + (complete ? " passed" : ""));
  const summary = el("summary");
  summary.append(el("strong", (complete ? "✓ All " : "") + count + " of " + total + " required Lean challenges accepted"),
    el("span", "View results", "challengeLink"));
  const subject = el("span", related.map(id => required[id]).join(" · "), "challengeSubject");
  summary.append(subject);
  panel.append(summary, el("p", "The scope 386 suite passes when con-leche accepts every solution against its formal theorem. Episteme reviews the manuscript separately."));
  const list = el("ul");
  for (const [id, name] of Object.entries(required)) {
    const row = el("li");
    const title = el("span", name);
    if (related.includes(id)) title.append(el("small", "This paper"));
    const log = accepted[id];
    row.append(title, log ? link(report + "record/check-" + log + "/" + id + "-con-leche-compare/log", "Accepted ↗") : el("span", "Pending"));
    if (log) row.lastChild.setAttribute("aria-label", name + " · Accepted · View log");
    list.append(row);
  }
  panel.append(list, link(report, "Andrew Sutherland’s verification report ↗"), " · 20 Dec 2026");
  return panel;
}
