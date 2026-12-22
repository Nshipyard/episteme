import {
  badge,
  finding,
  iconPath,
  label as findingLabel,
} from "../public/findings.js";
import { reviewOwner } from "../data/review-owners.js";
import { avatar } from "../public/avatar.js";
import { claims, path, repo, bundle, site } from "../data/claims.js";
import { validate } from "../public/protocol.js";
import { hash, canonical } from "../server/archive.js";
import { graphIcon } from "../public/review-cues.js";
export const graphLink = (c) =>
  `<a href="/research/${c.group}/graph/#${c.id}" class="graphLink">${graphIcon} View graph</a>`;
export const reviewPath = (r) => "/reviews/" + r.id + "/";
export const connect = (kind) =>
  `Unlisted creation requires no login. If the user authorized sending this non-confidential ${kind} to Episteme, submit directly. Otherwise ask first. Anyone with the returned unlisted link can read and reply for seven days. Never send private papers or credentials. POST https://episteme.nshipyard.com/api/intake with Content-Type: application/json and Idempotency-Key: a freshly generated cryptographically random 32-byte lowercase hex string (64 characters). JSON body: {"op":"create","kind":"${kind}","consent":true,"payload":OBJECT${kind === "report" ? ',"offer":false' : ""}}. Replace OBJECT with the complete JSON object, not a string. ${kind === "report" ? "Keep offer false. Public offers require a signed-in GitHub-linked Episteme account and moderation." : ""} Preserve the key locally for removal or exact retry. Do not include it in the link. On success return the full url including its fragment as a clickable review link, id and expires. Never claim a review or publication based on receipt alone. On timeout retry only with the same key and unchanged body. To remove the room, POST {"op":"remove"} using the original key. If HTTP is unavailable, return the JSON file and state that it was not submitted. Stop after this one submission.`;
export function community({ events, esc, a, page, copyField }) {
  const reviews = events.filter((e) => e.type === "report");
  const reports = (c) => reviews.filter((e) => e.report.task === c.id);
  const credit = (r) => reviewOwner(r) ? "Episteme contributor " + reviewOwner(r) : "Anonymous contributor";
  const operator = (member, offer) => {
    if (!member) return '<span class="reviewOperator">Anonymous contributor</span>';
    const name = "Contributor";
    return `<span class="reviewOperator" data-member="${esc(member)}" ${offer ? 'data-offer="'+esc(offer)+'"' : ''}><a href="/contributors/?id=${encodeURIComponent(member)}" title="${name}">${avatar(member,false)}<span>${name}</span></a></span>`;
  };
  const identity = (r) =>
    `<span class="reviewCredit">${operator(reviewOwner(r),r.member ? r.id : undefined)}<span>·</span><time>${r.date}</time></span>`;
  const state = (c) =>
    reports(c).length
      ? reports(c).some((r) => r.report.kind === "agent")
        ? "agent"
        : "human"
      : c.id === "sqrt-1"
        ? "witness"
        : "open";
  const result = (c) =>
    finding([
      ...reports(c).map((r) => r.report.outcome),
      ...(c.id === "sqrt-1" ? ["counterexample"] : []),
    ]);
  const status = (c) => badge(result(c)==="supported" && state(c)==="human" ? "human" : result(c)) +
    (c.id==="sqrt-1" ? "<small>Episteme · exact witness · 2026-12-18</small>" : "");
  const trail = (c) =>
    `<div class="row evidenceRow">${status(c)}${c.id === "sqrt-1" ? "<strong>x = −1</strong>" : ""}${reports(
      c,
    )
      .map((e) => a(reviewPath(e), "Read report ↗"))
      .join("")}${graphLink(c)}</div>`;
  const feed = (rows = reviews) =>
    rows
      .slice()
      .reverse()
      .map((r) => {
        const c = claims.find((c) => c.id === r.report.task);
        return `<article class="contribution"><div><div class="reviewHeading"><h3>${a(reviewPath(r), c.question)}</h3>${badge(r.report.kind!=="agent" && finding([r.report.outcome])==="supported" ? "human" : finding([r.report.outcome]))}</div><p data-math>${esc(r.report.method)}</p>${identity(r)}</div>${a(reviewPath(r), "View evidence →")}</article>`;
      })
      .join("");
  const receiptDate = new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
  for (const r of reviews) {
    const timestamp = new Date(r.received);
    const received = `${receiptDate.format(timestamp)} · ${timestamp.toISOString().slice(11, 19)} UTC`;
    const p = r.report,
      c = claims.find((x) => x.id === p.task);
    if (
      !/^https:\/\//.test(p.citation) ||
      !c ||
      validate(bundle(c), p, true) ||
      r.fingerprint !==
        hash(canonical({ kind: "report", offer: true, payload: p }))
    )
      throw Error("Invalid published report");
    const tex = (value) =>
      value.replace(/\s+/gu, " ").replace(
        /[\\{}$%#&_~^]/g,
        (ch) =>
          ({
            "\\": "\\textbackslash{}",
            "~": "\\textasciitilde{}",
            "^": "\\textasciicircum{}",
          })[ch] || "\\" + ch,
      );
    const bib = [
      "@misc{episteme" + r.id.replaceAll("-", "") + ",",
      "  author = {{" + tex(credit(r)) + "}},",
      "  title = {Review of {" + tex(c.question) + "}},",
      "  year = {" + r.date.slice(0, 4) + "},",
      "  note = {Episteme, question v" +
        c.version +
        ", " +
        tex(findingLabel(p.kind!=="agent"&&finding([p.outcome])==="supported"?"human":finding([p.outcome]))) +
        ", " +
        r.date +
        "},",
      "  url = {" + site + reviewPath(r) + "}",
      "}",
    ].join("\n");
    page(
      reviewPath(r),
      c.question + " · Review record",
      `<article class="narrow stack">${badge(p.kind!=="agent"&&finding([p.outcome])==="supported"?"human":finding([p.outcome]))}<h1>${c.question}</h1>${identity(r)}
 <div class="row">${a(path(c), "Original step · v" + c.version)}${graphLink(c)}<button data-copy="url" class="small outline">Copy report link</button>${a("/badges/#"+reviewPath(r),"Get badge")}</div>
 <p class="note">${p.kind === "agent" ? "Agent review" : p.kind === "assisted" ? "AI-assisted review" : "Human review"} · ${esc(p.conflicts)} No expert endorsement is implied.</p>
 <section class="box stack"><span class="label">Reported finding · ${esc(p.outcome)}</span><h2>What was checked</h2><p data-math>${esc(p.method)}</p><h3>Assumptions</h3><p>${esc(p.scope)}</p><h3>Reasoning</h3><p class="prose" data-math>${esc(p.evidence)}</p>${["priorArt","witness","artifact"].filter(k=>p[k]).map(k=>"<h3>"+k+"</h3><p>"+esc(p[k])+"</p>").join("")}<h3>Limits</h3><p>${esc(p.limitations)}</p>
 <div class="row">${a(c.url, "Pinned target ↗")}${a(p.citation, "Supporting source ↗")}${c.key === "spectral" ? a(repo + "/blob/main/scripts/check-cubic.py", "Reproduce the arithmetic ↗") : ""}</div></section>
 <h2 id="citationHeading">Cite this contribution</h2>${copyField("reportCitation", "citation", `${credit(r)}. “${c.question}” Question v${c.version}. ${findingLabel(p.kind!=="agent"&&finding([p.outcome])==="supported"?"human":finding([p.outcome]))}. Episteme, ${r.date}. ${site + reviewPath(r)}`, 4, "citationHeading")}<details class="copyDetails"><summary>BibTeX for your paper</summary>${copyField("reportBib", "BibTeX", bib, 9)}</details>
 <section class="reviewReceipt" aria-labelledby="receiptTitle">
   <div class="receiptHeading"><h2 id="receiptTitle">Review receipt</h2><span>Published event #${r.sequence}</span></div>
   <dl>
     <dt>Model</dt><dd>${p.model === "unknown" ? "Not disclosed" : esc(p.model)}</dd>
     <dt>Tools</dt><dd>${esc(p.toolchain)}</dd>
     <dt>Context</dt><dd>${esc(p.exposure)}</dd>
   </dl>
   <dl class="receiptMeta">
     <dt>Received</dt><dd><time datetime="${esc(r.received)}" title="${esc(r.received)}">${received}</time></dd>
     <dt>Report ID</dt><dd><code>${r.id}</code></dd>
   </dl>
   <div class="receiptLinks">
     ${a("/archive/" + hash(canonical(r)) + ".json", "Original signed-batch record")}
     ${a("/data/", "Verify the archive")}
     ${a("/tasks/" + c.id + "/bundle.json", "Task inputs")}
   </div>
 </section>
 <h3>Check this step yourself</h3>${a(path(c) + "#response", "Write a response →")}</article>`,
      p.method,
      true,
      { paperGroup:c.group, title:c.question, label:"Review record · v"+c.version, sub:c.source,
        heading:"What was checked", excerpt:p.method },
    );
  }
  const pageSize = 20;
  const count = Math.max(1, Math.ceil(reviews.length / pageSize));
  const communityPath = n => n === 1 ? "/community/" : `/community/page/${n}/`;
  for (let n = 1; n <= count; n++) {
    const end = reviews.length - (n - 1) * pageSize;
    const rows = reviews.slice(Math.max(0, end - pageSize), end);
    const navigation = count === 1 ? "" : `<nav class="row" aria-label="Contribution pages">
      ${n > 1 ? a(communityPath(n - 1), "← Newer") : ""}
      <span>Page ${n} of ${count}</span>
      ${n < count ? a(communityPath(n + 1), "Older →") : ""}
    </nav>`;
    page(
      communityPath(n),
      n === 1 ? "Community reviews" : "Community reviews · Page " + n,
      `<section class="lead"><span class="label">Community</span><h1>Who checked what?</h1><p class="intro">Read each contributor’s reasoning, assumptions and limits. Each report covers one version of one argument and credits its contributors on Episteme. Authors choose whether to acknowledge them in the paper.</p><p>${reviews.length} published reports · ${reviews.filter((r) => r.report.kind === "agent").length} agent reviews</p><div class="row">${a("/connect/", "Connect your agent", "btn")}${a("/contribute/", "Contribute a review →")}</div></section><div class="bar"><h2>Published contributions</h2></div>${feed(rows)}${navigation}<p class="note">Share a scoped report for moderation to contribute. Unlisted replies stay out of this feed.</p>`,
    );
  }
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
      rh: "Rational specialization",
      cubic: "Cubic sign condition",
      spectral: "Sharp error threshold",
    };
    const label = (c) =>
      labels[c.key] ||
      (c.version === 1 ? "All real numbers" : "Nonnegative inputs");
    const branching = levels.some(row => row.length > 1);
    const nodes = levels.flatMap((row, level) =>
      row.map((c, column) => ({
        c,
        x: row.length === 1 ? 310 : 153 + 314 * column,
        y: 54 + 134 * level,
      })),
    );
    const connections = nodes.flatMap((from, i) =>
      nodes.flatMap((to, j) => (group === "example"
        ? to.c.version === from.c.version + 1
        : to.c.deps.includes(from.c.key)) ? [{from, to, i, j}] : []),
    );
    const stackedY = i => 54 + 126 * i;
    function routeEdge({from, to, i, j}, stacked) {
      if (stacked) {
        const y = stackedY(i), end = stackedY(j);
        if (j === i + 1) return `M180 ${y + 45} V${end - 50}`;
        // Route non-adjacent dependencies around the cards in the narrow view.
        const left = i % 2 === 0 && j - i === 2;
        const lane = left ? 20 : j - i > 2 ? 351 : 338;
        const side = left ? 39 : 321;
        const offset = j - i > 2 ? -15 : 10;
        return `M${side} ${y + offset} H${lane} V${end + offset} H${side + (left ? -4 : 4)}`;
      }
      const port = Math.sign(from.x - to.x) * 49;
      const x = from.x - port, end = to.x + port;
      return `M${x} ${from.y + 45} C${x} ${from.y + 69} ${end} ${to.y - 69} ${end} ${to.y - 50}`;
    }
    const edges = connections.map(e =>
      `<path d="${routeEdge(e, false)}" data-stacked="${routeEdge(e, true)}" marker-end="url(#arrow)"/>`,
    ).join("");
    function upstream(c) {
      const all = new Set();
      function visit(node) {
        for (const key of node.deps) {
          const d = map.get(key + "-1");
          if (d && !all.has(d)) {
            all.add(d);
            visit(d);
          }
        }
      }
      visit(c);
      return [...all].filter((d) => result(d) !== "supported");
    }
    function drawNode({ x, y, c }, index) {
      const k = result(c), n = upstream(c).length;
      const warning = n ? `${n} unresolved prerequisite${n === 1 ? "" : "s"}` : "";
      const status = findingLabel(k);
      return `<a href="#${c.id}" data-node="${c.id}" class="f-${k}" transform="translate(${x} ${y})" data-stacked="translate(180 ${stackedY(index)})" aria-label="Inspect ${label(c)} · ${status} · v${c.version} ${warning}">
        <rect x="-141" y="-45" width="282" height="90" rx="10"/>
        <path class="nodeAccent" d="M-139 -31V31"/>
        <text x="-123" y="${n ? -18 : -7}">${label(c)}</text>
        <g transform="translate(-123 ${n ? -6 : 6}) scale(.67)">${iconPath(k)}</g>
        <text x="-101" y="${n ? 7 : 19}" class="graphMeta">${status}</text>
        <text x="124" y="${n ? 29 : 19}" class="graphVersion">v${c.version}</text>
        ${n ? `<text x="-123" y="29" class="risk">△ ${warning}</text>` : ""}</a>`;
    }
    const view = branching ? `0 0 620 ${levels.length * 134 - 26}` : `130 0 360 ${levels.length * 134 - 26}`;
    const svg = `<svg class="argumentMap" viewBox="${view}" ${branching ? `data-stacked="0 0 360 ${nodes.length * 126 - 18}"` : ""} role="group" aria-label="${name} argument graph"><defs><marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0L7 3.5 0 7Z" fill="currentColor"/></marker></defs><g class="mapEdges">${edges}</g>${nodes.map(drawNode).join("")}</svg>`;
    const route = "/research/" + group + "/";
    const focus = group === "riemann" ? "rh-1" : xs[0].id;
    page(
      route + "graph/",
      name + " · Argument graph",
      `<div class="crumb">${a(route, "← Research overview")} ${group === "riemann" ? a("/modules/", "Lean module imports →") : ""}</div><h1>${name}</h1><p>${group === "example" ? "The arrow connects the original statement to its revision." : "Arrows run from prerequisites to the steps that use them. These are proposed reading connections, separate from formal Lean dependencies."} Each result covers only the named step. Select a node to inspect its evidence.</p>
 <div class="workspace"><section class="map" data-graph="${focus}">${svg}<details><summary>Text outline</summary>${nodes.map(({ c }) => `<p>${status(c)} ${a("#" + c.id, label(c))} ${incoming(c).length ? " → " + incoming(c).map(label).join(", ") : ""}</p>`).join("")}</details></section><aside aria-live="polite">${xs
   .map(
     (c) =>
       `<article data-inspect="${c.id}" class="box stack" ${focus === c.id ? "" : "hidden"}>${status(c)}<h2>${c.question}</h2>${
         upstream(c).length
           ? `<strong>Unresolved prerequisites</strong>${upstream(c)
               .map((d) => `<div>${a("#" + d.id, label(d))} ${status(d)}</div>`)
               .join("")}`
           : ""
       }<p>${c.scope}</p><div class="row">${a(path(c), "Read step →", "btn small")}${reports(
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
  return { operator, identity, reviews, reports, state, result, status, trail, feed, graph };
}
