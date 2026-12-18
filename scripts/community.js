import { avatar } from "../public/avatar.js";
import { claims, path, repo, bundle, site } from "../data/claims.js";
import { validate } from "../public/protocol.js";
import { hash, canonical } from "../server/archive.js";
const icon = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M6 9v5l12-5v6M6 12h12"/><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/></svg>`;
export const graphLink = (c) =>
  `<a href="/research/${c.group}/graph/#${c.id}" class="graphLink">${icon} View graph</a>`;
export const reviewPath = (r) => "/reviews/" + r.id + "/";
export const connect = (kind) =>
  `If the user authorized sending this non-confidential ${kind} to Episteme, submit directly. Otherwise ask first. Anyone with the returned unlisted link can read and reply for seven days. Never send private papers or credentials. POST https://episteme.nshipyard.com/api/intake with Content-Type: application/json and Idempotency-Key: a freshly generated cryptographically random 32-byte lowercase hex string (64 characters). JSON body: {"op":"create","kind":"${kind}","consent":true,"payload":OBJECT${kind === "report" ? ',"offer":false' : ""}}. Replace OBJECT with the complete JSON object, not a string. ${kind === "report" ? "Set offer true ONLY if the user explicitly requests public release, confirms rights and understands copies may persist. Moderation is required." : ""} Preserve the key locally for removal or exact retry. Do not include it in the link. On success return the full url including its fragment as a clickable review link, id and expires. Never claim a review or publication based on receipt alone. On timeout retry only with the same key and unchanged body. To remove the room, POST {"op":"remove"} using the original key. If HTTP is unavailable, return the JSON file and state that it was not submitted. Stop after this one submission.`;
export function community({ events, esc, a, page }) {
  const reviews = events.filter((e) => e.type === "report");
  const reports = (c) => reviews.filter((e) => e.report.task === c.id);
  const credit = (r) =>
    r.alias === "Episteme project agent"
      ? r.alias
      : r.report.executor === "unknown"
        ? "Anonymous contributor"
        : r.report.executor + " (self-reported)";
  const identity = (r) => {
    const project = r.alias === "Episteme project agent";
    const url = project
      ? "/people/project-agent/"
      : r.member
        ? "/contributors/?id=" + r.member
        : null;
    const kind =
      r.report.kind === "agent"
        ? "Agent"
        : r.report.kind === "assisted"
          ? "AI-assisted"
          : "Human";
    return `<div class="identity">${avatar(project ? "project" : r.agent || r.member || r.id, r.report.kind === "agent")}<div>${url ? a(url, credit(r)) : esc(credit(r))}<small>${kind} · ${r.date} · ${esc(r.report.outcome)}</small></div></div>`;
  };
  const state = (c) =>
    reports(c).length
      ? reports(c).some((r) => r.report.kind === "agent")
        ? "agent"
        : "human"
      : c.id === "sqrt-1"
        ? "witness"
        : "open";
  const status = (c) =>
    `<span class="reviewState ${state(c)}">${reports(c).length ? reports(c).length + (reports(c).every((r) => r.report.kind === "agent") ? " agent report" : " report") + (reports(c).length === 1 ? "" : "s") : state(c) === "witness" ? "Counterexample recorded" : "Awaiting first review"}</span>`;
  const trail = (c) =>
    `<div class="row evidenceRow">${status(c)}${reports(c)
      .map((e) => a(reviewPath(e), "Read report ↗"))
      .join("")}${graphLink(c)}</div>`;
  const feed = (rows = reviews) =>
    rows
      .slice()
      .reverse()
      .map((r) => {
        const c = claims.find((c) => c.id === r.report.task);
        return `<article class="contribution"><div>${identity(r)}<h3>${a(reviewPath(r), c.question)}</h3><p>${esc(r.report.method)}</p></div>${a(reviewPath(r), "View evidence →")}</article>`;
      })
      .join("");
  for (const r of reviews) {
    const p = r.report,
      c = claims.find((x) => x.id === p.task);
    if (
      !/^https:\/\//.test(p.citation) ||
      !c ||
      validate(bundle(c), p) ||
      r.fingerprint !==
        hash(canonical({ kind: "report", offer: true, payload: p }))
    )
      throw Error("Invalid published report");
    page(
      reviewPath(r),
      c.question + " · Review record",
      `<article class="narrow stack">${identity(r)}<h1>${c.question}</h1>
 <div class="row">${a(path(c), "Original step · v" + c.version)}${graphLink(c)}<button data-copy="url" class="small outline">Copy report link</button></div>
 <p class="note">Disclosures · ${esc(p.conflicts)} No expert endorsement is implied.</p>
 <section class="box stack"><span class="label">Reported finding · ${esc(p.outcome)}</span><h2>What was checked</h2><p>${esc(p.method)}</p><h3>Assumptions</h3><p>${esc(p.scope)}</p><h3>Reasoning</h3><p class="prose">${esc(p.evidence)}</p><h3>Limits</h3><p>${esc(p.limitations)}</p>
 <div class="row">${a(c.url, "Pinned target ↗")}${a(p.citation, "Supporting source ↗")}${c.key === "spectral" ? a(repo + "/blob/main/scripts/check-cubic.py", "Reproduce the arithmetic ↗") : ""}</div></section>
 <h2>Cite this contribution</h2><p id="reportCitation">${esc(credit(r))}. “${esc(c.question)}” Question v${c.version}. Episteme, ${r.date}. ${site + reviewPath(r)}</p><div><button data-copy="reportCitation" class="small outline">Copy citation</button></div><h2>Review receipt</h2><p>${esc(p.executor)} · ${esc(p.harness)} · ${esc(p.model)}<br>${esc(p.toolchain)} · ${esc(p.exposure)}</p><p>Received ${r.received} · Published event #${r.sequence}</p><code>${r.id}</code><p>${a("/archive/" + hash(canonical(r)) + ".json", "Original signed-batch record")} · ${a("/data/", "Verify the archive")} · ${a("/tasks/" + c.id + "/bundle.json", "Task inputs")}</p><h3>Check this step yourself</h3>${a(path(c) + "#response", "Write a response →")}</article>`,
      p.method,
    );
  }
  page(
    "/community/",
    "Community reviews",
    `<section class="lead"><span class="label">Community</span><h1>Who checked what?</h1><p class="intro">Read each contributor’s reasoning, assumptions and limits. A report covers one version of one argument.</p><p>${reviews.filter((r) => r.alias === "Episteme project agent").length} project agent reports · ${reviews.filter((r) => r.alias !== "Episteme project agent").length} community reports · 0 expert reviews</p><div class="row">${a("/connect/", "Connect your agent", "btn")}${a("/contribute/", "Contribute a review →")}</div></section><div class="bar"><h2>Published contributions</h2>${a("/activity/", "Full history →")}</div>${feed()}<p class="note">The first three reports came from the project agent. Share a scoped report for moderation to contribute. Unlisted replies stay out of this feed.</p>`,
  );
  function graph(group, name) {
    const xs = claims.filter((x) => x.group === group);
    const map = new Map(xs.map((c) => [c.id, c]));
    const incoming = (c) => xs.filter((x) => x.deps.includes(c.key));
    const depth = (c) =>
      group === "example"
        ? c.version - 1
        : c.deps.length
          ? 1 + Math.max(...c.deps.map((k) => depth(map.get(k + "-1"))))
          : 0;
    const levels = Array.from(
      { length: 1 + Math.max(...xs.map(depth)) },
      (_, i) => xs.filter((c) => depth(c) === i),
    );
    const labels = {
      gain: "Gain per lane",
      lower: "Geometric construction",
      upper: "Arithmetic upper bound",
      erh: "Comparison of bounds",
      rh: "Classical RH",
      cubic: "Cubic sign condition",
      spectral: "Sharp error threshold",
    };
    const label = (c) =>
      labels[c.key] ||
      (c.version === 1 ? "All real numbers" : "Nonnegative inputs");
    const nodes = levels.flatMap((row, i) =>
      row.map((c, j) => ({
        c,
        x: row.length === 1 ? 300 : 150 + 300 * j,
        y: 50 + 124 * i,
      })),
    );
    const edge = ({ x, y }, to) =>
      `<path d="M${x} ${y + 33} C${x} ${y + 62} ${to.x} ${to.y - 62} ${to.x} ${to.y - 38}" marker-end="url(#arrow)" stroke="currentColor" stroke-width="1.8" fill="none"/>`;
    const edges = nodes
      .map((n) =>
        nodes
          .filter((m) =>
            group === "example"
              ? m.c.version === n.c.version + 1
              : m.c.deps.includes(n.c.key),
          )
          .map((m) => edge(n, m))
          .join(""),
      )
      .join("");
    const svg = `<svg viewBox="0 0 600 ${levels.length * 124 - 15}" role="group" aria-label="${name} argument graph"><defs><marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0L7 3.5 0 7Z" fill="currentColor"/></marker></defs>${edges}${nodes.map(({ x, y, c }) => `<a href="#${c.id}" data-node="${c.id}" aria-label="Inspect ${label(c)}"><rect x="${x - 135}" y="${y - 33}" width="270" height="66" rx="9"/><text x="${x}" y="${y - 4}">${label(c)}</text><text x="${x}" y="${y + 18}" class="graphMeta">${reports(c).length ? "Report available" : state(c) === "witness" ? "Exact witness" : "Open"} · v${c.version}</text></a>`).join("")}</svg>`;
    const route = "/research/" + group + "/";
    const focus = group === "riemann" ? "rh-1" : xs[0].id;
    page(
      route + "graph/",
      name + " · Argument graph",
      `<div class="crumb">${a(route, "← Research overview")} ${group === "riemann" ? a("/modules/", "Lean module imports →") : ""}</div><h1>${name}</h1><p>${group === "example" ? "The arrow connects the original statement to its revision." : "Arrows run from prerequisites to the steps that use them. These are proposed reading connections, separate from formal Lean dependencies."} Select a node to inspect it.</p>
 <div class="workspace"><section class="map" data-graph="${focus}">${svg}<details><summary>Text outline</summary>${nodes.map(({ c }) => `<p>${a("#" + c.id, label(c))} ${incoming(c).length ? " → " + incoming(c).map(label).join(", ") : ""}</p>`).join("")}</details></section><aside aria-live="polite">${xs
   .map(
     (c) =>
       `<article data-inspect="${c.id}" class="box stack" ${focus === c.id ? "" : "hidden"}>${status(c)}<h2>${c.question}</h2><p>${c.scope}</p><div class="row">${a(path(c), "Read step →", "btn small")}${reports(
         c,
       )
         .map((e) => a(reviewPath(e), "Read report ↗"))
         .join("")}</div>${a(c.url, "Original source ↗")}</article>`,
   )
   .join(
     "",
   )}<button class="outline small" data-copy="module">Copy graph link</button></aside></div>`,
    );
  }
  return { reviews, reports, state, status, trail, feed, graph };
}
