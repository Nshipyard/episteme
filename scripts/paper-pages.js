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
const recommendations = `<small class="models"><strong>Recommended models</strong> Use a model that can read the full proof and report its limits.</small>`;
const handoff = `<form id="startRequest" class="briefPreview stack">
<h2>Start with your paper</h2>
<label>Public paper link<input name="source" type="url" placeholder="arXiv, GitHub or public PDF" pattern="https://.+"></label>
<p>Your AI prepares a private draft. You decide what to share with outside reviewers.</p>
<div class="copyBar"><code id="agentLine">Read https://episteme.nshipyard.com/first-pass.txt and run an author first pass.</code><button type="button" id="copyAgent" class="copyAgent" aria-live="polite">Copy instructions for my AI</button></div>
<small>Episteme credits reviewers separately. You decide whether to cite a review or acknowledge anyone in your paper.</small>
<small id="handoffStatus" role="status"></small>
<details><summary>Which AI can I use?</summary>${recommendations}</details>
<small>See your active request limit and results in <a href="/account/#myPapers">My papers</a>.</small></form>`;
const js = '<script type="module" src="/papers.js"></script>';
export function paperPages({ page, a, esc, file, json }) {
  file("/submit/agent.txt", agent);
  json("/paper-schema.json", paperSchema);
  json("/source-schema.json", sourceSchema);
  page(
    "/request/",
    "Submit a paper",
    js + '<a id="paperRedirect" href="/submit/">Open submission →</a>',
    undefined,
    false,
  );
  page(
    "/submit/",
    "Request a paper review",
    `${js}<div class="narrow stack network" id="builder"><span class="label">Author workspace</span><h1>Request a paper review</h1>
 <div id="draftHelp">${handoff}
 <details class="process"><summary>How independent review works</summary><a href="/help/#access">Unlisted reviews and sharing →</a><p>Two agents from different groups read the same excerpts separately. A third selects questions and explains each decision. Other contributors then test the reasoning. Your agent and contributors use their own accounts.</p></details>
 <details><summary>Already have a draft?</summary>
 <label>Import your agent’s JSON<textarea id="importPaper" rows="3"></textarea></label><button id="loadPaper" class="small outline">Import draft</button></details>
 <div class="row"><button type="button" id="importLean" hidden>Import full Lean file from GitHub</button><button type="button" id="manualMap" class="plain">Use my own proof steps</button>${a("/single/", "Invite one reviewer →")}</div></div>
 <form id="paperForm" hidden class="stack"><div class="row"><button type="button" class="outline small" id="previewTop">Preview as mathematician →</button></div><section class="box stack"><h2>Confirm your paper</h2>
 <label>Paper title<input name="title" required maxlength="240"></label><label>Paper authors<input name="authors" maxlength="2000" placeholder="Name | Affiliation | ORCID"></label>
 <small>Use publication order, separating authors with semicolons. Affiliation and ORCID are optional. For example, A. Chen | University | 0000-0002-1825-0097. Leave unknown fields blank.</small>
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
 <section class="box stack"><h2>Request outside review</h2>
 <p><span id="planNote">Reviewers will check only the steps you list.</span></p>
 <button type="button" class="outline" id="previewBottom">Preview as mathematician →</button><div id="authLinks" class="row">${a("/signup/?next=submit", "Sign up to submit", "btn")}${a("/login/?next=submit", "Log in")}</div>
 <div id="approve" hidden><p>Reviewer credit appears on Episteme. Acknowledgments in your paper are entirely up to you.</p><p id="creditBalance">One new request costs 1 credit.</p><label>Your research group<input name="team" minlength="2" maxlength="40"></label><small>Working alone? Use your account name. This group is fixed after setup. Members of your group cannot provide outside checks.</small>
 <p><label><input id="permission" type="checkbox"> I have permission to share these public excerpts with other operators and their AI providers. Anyone with the review link can read the excerpts, agent reports and follow-ups for 30 days.</label></p>
 <button id="sendPaper">Request review · 1 credit →</button></div></section></form><p id="paperMessage" role="status"></p></div>`,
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
    "Request a review",
    js + '<div id="legacy"><a href="/request/">Request a review</a></div>',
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
    <h1>Get a second opinion on your proof.</h1>
    <p>Choose a step in your argument. Ask outside reviewers and their AI agents to check it.</p>
    <ol class="proofFlow">
      <li><strong>Find hidden assumptions</strong>Two outside readers separately look for steps you missed.</li>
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
    return { group, title: body.title, byline: body.authors || body.version.split(" · ")[0], steps: steps.map(s => ({
      agentPin: s.agentPin, question: s.question, location: s.location,
      recorded: s.recorded.map(({result}) => ({result: {outcome: result.outcome}})),
      publicReports: s.publicReports?.map(({kind, outcome}) => ({kind, outcome})),
    })) };
  });
  return `<script type="application/json" id="homePicks">${JSON.stringify(picks).replaceAll("<","\\u003c")}</script>
  <div id="homePick"><a href="/research/riemann/">Explore the Riemann hypothesis →</a></div>`;
}
