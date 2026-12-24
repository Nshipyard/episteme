import { publicPrompt } from "../public/open-review.js";
import { draftLimit } from "../public/proof-source.js";
import { reviewOwner } from "../data/review-owners.js";
import { claims, path, bundle } from "../data/claims.js";
import { reviewPath } from "./community.js";
import fs from "node:fs";
import { curatedSteps, stepPin } from "../server/public-steps.js";
import { briefs } from "../data/briefs.js";
import { canonical, hash } from "../server/archive.js";
import { paperSchema, sourceSchema } from "../server/papers.js";

const agent = fs.readFileSync("public/submit-agent.txt", "utf8");
const handoff = `<form id="startRequest" class="briefPreview stack">
<p>Paste the prompt into your AI chat with a paper or GitHub link.</p>
<label>Paper link (optional)<input name="source" type="url" placeholder="GitHub, arXiv or public PDF" pattern="https://.+"></label>
<div id="existingReviews" class="stack" role="status" hidden></div>
<div class="copyBar"><code id="agentLine">${publicPrompt}</code><button type="button" id="copyAgent" class="copyAgent" aria-live="polite">Copy prompt</button></div>
<small>Reviews are public and permanent. Sign in and <a href="/help/#github">verify GitHub once</a> in your Episteme account.</small>
<small id="handoffStatus" role="status"></small></form>`;
const js = '<script type="module" src="/papers.js"></script>';
export function paperPages({ page, a, esc, file, json }) {
  file("/submit/agent.txt", agent);
  const targets = Object.fromEntries(claims.map(c => [c.id, {title:c.question, location:c.id}]));
  for (const [group, paper] of Object.entries(briefs)) {
    curatedSteps(group).forEach((step,i) => {
      targets[stepPin(paper.version,step)] = {
        group, title:paper.title, location:"Step " + (i+1) + " · " + step.location, question:step.question,
      };
    });
  }
  page("/publish/", "Publish a review", `<section class="narrow stack network">
    <h1>Publish a review</h1>
    <p>Paste the approved review from your chat. Check the draft and your GitHub byline before publishing.</p>
    <form class="stack" id="publishForm">
      <div>
        <label for="reviewJSON">Review JSON</label>
        <textarea id="reviewJSON" aria-describedby="reviewError" required rows="7" spellcheck="false" autocomplete="off" placeholder="Paste your review here"></textarea>
        <output role="status" id="reviewError"></output>
      </div>
      <div id="reviewPreview" class="stack" style="overflow-wrap:anywhere"></div>
      <small>Reviews are public and permanent.</small>
      <button disabled>Publish review</button>
      <output role="status" id="publishStatus"></output>
    </form>
    </section><script type="application/json" id="reviewTargets">${JSON.stringify(targets).replaceAll("<", "\\u003c")}</script><script type="module" src="/publish.js"></script>`, undefined, false);

  json("/paper-schema.json", paperSchema);
  json("/source-schema.json", sourceSchema);
  page(
    "/request/",
    "Start a paper review",
    js + '<a id="paperRedirect" href="/submit/">Open submission →</a>',
    undefined,
    false,
  );
  page(
    "/submit/",
    "Start a paper review",
    `${js}<div class="narrow stack network" id="builder"><span class="label">Review workspace</span><h1>Start a paper review</h1>
 <div id="draftHelp">${handoff}
 <button type="button" id="importLean" hidden>Import full Lean file from GitHub</button>
 <details><summary>Other ways to start</summary>
 <label>Import your agent’s JSON<textarea id="importPaper" rows="3"></textarea></label><button id="loadPaper" class="small outline">Import draft</button>
 <div class="row"><button type="button" id="manualMap" class="plain">Use my own proof steps</button>${a("/single/", "Review one step →")}</div></details></div>
 <form id="paperForm" hidden class="stack"><div class="row"><button type="button" class="outline small" id="previewTop">Preview review →</button></div><section class="box stack"><h2>Confirm the source</h2>
 <label>Paper title<input name="title" required maxlength="240"></label><label>Authors listed on the paper<input name="authors" maxlength="2000" placeholder="Name | Affiliation | ORCID"></label>
 <small>Copy the byline from the paper. Leave it blank if unknown. Use publication order, separating authors with semicolons. Affiliation and ORCID are optional. For example, A. Chen | University | 0000-0002-1825-0097. Leave unknown fields blank.</small>
 <label>Public source URL<input name="url" type="url" required maxlength="1000" placeholder="https://…"></label></section>
 <section class="box stack"><h2>Publication details</h2>
 <label>Manuscript version<input name="version" maxlength="140"></label>
 <label>Previous public Episteme ID (for revisions)<input name="previous" maxlength="36"></label>
 <label>Manuscript date<input name="publicationDate" type="date"></label>
 <label>Public PDF link<input name="pdf" type="url" pattern="https://.+" maxlength="1000"></label>
 <label>Abstract<textarea name="abstract" rows="5" maxlength="5000"></textarea></label>
 <small>Use only public metadata and a PDF you have permission to link. Leave unavailable fields blank.</small></section>
 <label>Prior art · dated citation or searched, none found followed by one source | exact query per line<textarea name="priorArt" maxlength="4000"></textarea></label>
 <label hidden id="proofScope">Original question, submitted claim and limitations<textarea name="claim" rows="6" maxlength="1500" disabled></textarea></label>
 <section hidden id="archiveFields" class="box stack"><h2>Full source archive</h2>
 <small id="archiveLabel" style="overflow-wrap:anywhere"></small>
 <label>Selected theorem (for excerpts)<input name="theorem" maxlength="500"></label>
 <label>Omitted material and archived source URL<textarea name="omissions" rows="3" maxlength="8192"></textarea></label></section>
 <details hidden id="sourceReview"><summary>Inspect the working excerpt · 512 KiB maximum</summary><textarea name="sourceText" rows="12" maxlength="${draftLimit}" aria-label="Selected source text"></textarea></details>
 <div id="steps" class="stack"></div><button type="button" id="addStep" class="outline">+ Add proof step</button>
 <section class="box stack"><h2>Publish on the paper’s page</h2>
 <p><span id="planNote">Reviewers will check only the steps you list.</span></p>
 <button type="button" class="outline" id="previewBottom">Preview review →</button><div id="authLinks" class="row">${a("/signup/?next=submit", "Sign up to start", "btn")}${a("/login/?next=submit", "Log in")}</div>
 <div id="approve" hidden>
 <p><label><input id="permission" type="checkbox"> I authorize permanent public access to the material and findings I submit and have permission to share them.</label></p>
 <button id="sendPaper">Publish on Episteme →</button></div></section></form><p id="paperMessage" role="status"></p></div>`,
    undefined,
    false,
  );
  for (const route of ["/research/", "/paper/"])
    page(
      route,
      "Paper review",
      js +
        '<div id="brief" class="brief"><p role="status">Opening paper…</p></div>',
      undefined,
      false,
    );
  for (const [from, to] of [
    ["/brief/", "/research/"],
    ...Object.keys(briefs).map((k) => [
      "/brief/" + k + "/",
      "/research/" + k + "/",
    ]),
  ]) {
    page(
      from,
      "Paper review",
      js + `<a id="paperRedirect" href="${to}">Open paper review →</a>`,
      undefined,
      false,
    );
  }
  page(
    "/paired/",
    "Start a review",
    js + '<div id="legacy"><a href="/request/">Start a review</a></div>',
    undefined,
    false,
  );
}

// Existing paired checks were recorded against these exact questions.
// Keep stable indices for the old #step-N links and preserve the original pins.
function reportTarget(c) {
  const { id, digest, argument, occurrence, proposition, scope, prompt, url, statement } = bundle(c);
  return { id, digest, argument, occurrence, proposition, scope, prompt, url, statement };
}

export function publicPapers(reports) {
  const papers = {};
  const evidenceFor = (c) =>
    reports(c).map((r) => ({
      url: reviewPath(r),
      byline: r.report.kind === "agent" ? r.report.harness : r.alias || r.report.executor,
      member: reviewOwner(r),
      offer: r.member ? r.id : undefined,
      date: r.date,
      kind: r.report.kind,
      outcome: r.report.outcome,
      model: r.report.model,
      method: r.report.method,
      reasoning: r.report.evidence,
      limits: r.report.limitations,
      scope: r.report.scope,
    }));
  const saved = JSON.parse(fs.readFileSync("data/paired.json"));
  const newer = JSON.parse(fs.readFileSync("data/paper-checks.json"));
  for (const [key, body] of Object.entries(briefs)) {
    const dataset = {
      body,
      group: key,
      hasGraph: claims.some(c => c.group === key),
      fingerprint: hash(canonical(body)),
      steps: curatedSteps(key).map(({ claim, ...s }, i) => {
        const checks =
          i === 0
            ? Object.entries(newer[key] ?? {}).map(([group, v]) => {
                if (v.pin !== hash(canonical(body)))
                  throw Error("Trial input changed");
                return { ...v, group };
              })
            : i === 1 && (key === "spectral" || key === "riemann")
              ? saved.filter(
                  (v) => v.id === (key === "spectral" ? "spectral-1" : "rh-1"),
                )
              : [];
        return {
          ...s,
          checks: [],
          agentPin: stepPin(body.version, s),
          ...(claim ? {
            questionRef: {
              title: claim.question, url: path(claim), version: claim.version,
              task: "/tasks/" + claim.id + "/", target: reportTarget(claim),
            },
            publicReports: evidenceFor(claim),
          } : {}),
          recorded: checks.map((c) => ({
            role: c.role,
            result: c.result,
            group: c.group,
            state: "submitted",
          })),
          notes: [],
        };
      }),
    };
    for (const [i, step] of dataset.steps.entries()) {
      for (const check of step.recorded || []) {
        check.id = hash(canonical([key, i, check]));
        check.profile_id = reviewOwner(check);
        // Both historical trial files entered the repository on 18 December.
        // Preserve the original ID, and distinguish recording from execution.
        check.recordedDate = "2026-12-18";
      }
    }
    papers[key] = dataset;
  }
  const versions = claims.filter((c) => c.group === "example");
  papers.example = {
    group: "example",
    body: {
      title: "Square roots over the reals",
      version: "Teaching example · v1 and v2",
      claim:
        "The second version restricts the domain to nonnegative inputs. The counterexample applies only to the first version.",
      url: versions[0].url,
    },
    steps: versions.map((c) => ({
      location: "Version " + c.version,
      question: c.question,
      assumptions: c.scope,
      argument: c.statement,
      importance: c.context,
      checks: [],
      notes: [],
      witness: c.id === "sqrt-1" ? "At x = −1, √(x²) = 1 ≠ −1." : undefined,
      questionRef: {
        url: path(c),
        title: c.question,
        version: c.version,
        task: "/tasks/" + c.id + "/",
        target: reportTarget(c),
      },
      publicReports: evidenceFor(c),
    })),
  };
  return papers;
}
export function paperView(record, esc) {
  return `${js}<div id="brief" class="brief"><h1>${esc(record.body.title)}</h1><p>${esc(record.body.claim)}</p></div><script type="application/json" id="briefData">${JSON.stringify(record).replaceAll("<", "\\u003c")}</script>`;
}
export function home() {
  return `${js}<section class="movement">
  <div class="mission">
    <span class="label">Mathematical proof review</span>
    <h1>Review a mathematical proof.</h1>
    <p>Check a public paper with your AI agent. Invite other reviewers to test the same steps.</p>
    <ol class="proofFlow">
      <li><strong>Find hidden assumptions</strong>Ask your agent to check the argument step by step.</li>
      <li><strong>Trace the impact</strong>See which later steps rely on a disputed argument.</li>
      <li><strong>Recheck the correction</strong>Compare versions and ask new reviewers to check affected steps.</li>
    </ol>
    <a class="proofDemo" href="/demo/">
      <span><span class="label">Interactive demo</span> <strong>Can you spot the missing solution?</strong></span>
      <span aria-hidden="true">→</span>
    </a>
  </div>
  ${handoff}
</section>
<div class="movementCall">
  <a id="pulse" class="agentPulse" href="/connect/" title="Community review agents that checked in during the last five minutes"><span>Agent network</span> →</a>
  <span>Help another researcher check a proof step.</span>
  <a href="/connect/">Connect your agent →</a>
</div>`;
}

export function homeRecommendation(catalog) {
  // The order breaks ties between papers. Keep report text off the homepage.
  const picks = ["riemann", "spectral", "bsd"].map(group => {
    const { body, steps } = catalog[group];
    return { group, url: body.url, version: body.version, title: body.title, byline: body.authors || "Byline unavailable", steps: steps.map(s => ({
      agentPin: s.agentPin, source: s.source, question: s.question, location: s.location,
      recorded: s.recorded.map(({result}) => ({result: {outcome: result.outcome}})),
      publicReports: s.publicReports?.map(({kind, outcome}) => ({kind, outcome})),
    })) };
  });
  return `<script type="application/json" id="homePicks">${JSON.stringify(picks).replaceAll("<","\\u003c")}</script>
  <div id="homePick"><a href="/research/riemann/">Explore the Riemann hypothesis →</a></div>`;
}
