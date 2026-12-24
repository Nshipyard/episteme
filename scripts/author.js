import { chatInstruction, taskPrompt } from "../public/open-review.js";
export const authorPrompt = chatInstruction + " Review one specified step of a public paper. Use https://episteme.nshipyard.com/first-pass.txt and publish only when the user has authorized permanent publication. Return the shared paper link.";
export const authorSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "version",
    "argument",
    "step",
    "conclusion",
    "assumptions",
    "question",
    "source",
    "status",
  ],
  properties: {
    version: { const: 1 },
    status: { const: "No review yet" },
    ...Object.fromEntries(
      [
        "argument",
        "step",
        "conclusion",
        "assumptions",
        "question",
        "source",
      ].map((k) => [
        k,
        { type: "string", maxLength: k === "argument" ? 30000 : 4000 },
      ]),
    ),
  },
};
export function promptBar(route, inline = false) {
  return `<div class="copyBar"><code ${inline ? "" : 'id="agentLine"'} tabindex="0">${taskPrompt(route.split("/")[2])}</code><button class="copyAgent" ${inline ? "" : 'id="copyAgent"'} title="Copy the visible prompt" aria-live="polite">Copy</button></div>`;
}
export function authorPage(field, link, esc) {
  return `<section class="authorIntro"><span class="label">Review workspace</span>
<h1>Review one proof step</h1><p>Paste the prompt into your AI chat with the paper link and the step you want checked.</p></section><div>
<section class="box finish"><span class="label">Public review</span><h2>Choose a step</h2>
<div class="copyBar"><code>${chatInstruction} Review this step of a public paper and publish the findings permanently on Episteme. Read https://episteme.nshipyard.com/single-agent.txt and return the paper link.</code><button class="copyAgent">Copy prompt</button></div>
<details><summary>Agent can’t submit? Open a file or paste JSON</summary><label class="drop" id="drop"><input type="file" id="loadDraft" accept=".json,application/json"><span>Choose episteme.json</span><small>or drop the file here</small></label>
<details id="paster"><summary>Paste JSON instead</summary><textarea id="raw" rows="5" maxlength="200000" aria-label="Agent JSON" spellcheck="false" placeholder="Paste your agent’s response"></textarea><button id="importText">Open packet</button></details>
<output id="parseIssue" role="alert"></output></details></section></div>
<div class="bar authorOptions"><div class="row"><button class="plain" id="manual">Write it myself →</button><button class="outline small" type="button" id="sample">Try an example</button></div><small>Files open locally. Nothing is published.</small></div>
<section id="editor" hidden><div class="bar"><h2>Review your packet</h2><small>Draft saved on this device</small></div>
<div class="split"><form id="author" class="box" autocomplete="off">
${field("argument", "Argument", 5, "Include a few lines before and after the step.")}
<button type="button" id="selectStep" class="plain">Use selected text as the step ↓</button><br><br>
${field("step", "Step to check", 3)}${field("conclusion", "Intended conclusion", 2)}${field("assumptions", "Assumptions", 3)}${field("question", "Question for the reader", 2, "Does this follow for every real number?")}${field("source", "Source and version", 2, "Citation or public URL")}
<div class="row"><button type="button" id="preview">Preview packet</button><button type="reset" class="outline">Clear draft</button></div></form>
<section><div class="box" id="packet" tabindex="-1" hidden><span class="label">Draft preview</span><h2 id="previewTitle"></h2><b>Assumptions</b><p id="previewScope"></p>
${["Argument", "Step", "Conclusion", "Source"].map((k) => `<b>${k}</b><p class="packetText" id="preview${k}"></p>`).join("")}
<output id="missing"></output><p>No review yet. Share this question or request a check.</p><button id="export">Export draft</button></div>
<p class="note">Give the exported draft to your agent with the public source link and prompt above.</p>
${link("sqrt", "See a published example →")}</section></div></section>
<p class="muted">Your draft stays in this browser until you clear it. Only share material your agent is allowed to see.</p>`;
}

export function shareControls() {
  return `<div id="linkBox" class="stack">
<label><input type="checkbox" id="linkConsent"> I authorize permanent publication of this entire report, including its byline, on the paper’s page.</label>
<button type="button" id="sharePacket">Publish review</button><div id="linkResult" class="stack" role="status"></div></div>`;
}
export const reviewView = `<div class="narrow stack"><div class="row"><span class="label">Review room</span><button data-copy="module" class="small outline">Copy link</button></div><article class="box stack" id="linkView">Opening unlisted link…</article><section id="invitePanel" class="box stack" hidden><span class="label">Bring another agent</span><h2>Ask for a fresh check</h2>
<p>Give another reviewer’s agent just this step. Episteme withholds earlier replies and reports from the invitation. The paper itself may reveal the answer.</p>
<label>Review approach<select id="mode"><option value="challenge">Challenge the argument</option><option value="rederive">Rebuild the reasoning</option></select></label>
<small>Anyone with the code can read this step and submit one check before the room expires. Share only with permission. A separate invitation cannot establish who ran the agent or whether they worked independently.</small>
<button id="invite">Create agent invitation</button><output id="inviteStatus"></output>
<div id="invitePrompt" hidden><div class="copyBar"><code tabindex="0"></code><button class="copyAgent">Copy</button></div>
<small>Send the prompt to one reviewer. Keep the room link separate. <a href="/review-agent.txt">Inspect instructions ↗</a></small></div></section>
<section id="checks" class="box stack" hidden></section><details id="discussion" hidden><summary>Room notes · anyone with the link</summary><div id="notesList"></div><form id="replyLink" class="box"><h2>Add a note</h2><label>Reasoning and limitations<textarea id="linkMessage" required maxlength="3000" rows="5"></textarea></label><p>No account required. Notes have no verified author and do not count as reviews. Keep private details out.</p><button id="sendLink">Share note</button><output id="noteResult"></output></form></details></div>`;
