import { avatar } from "../public/avatar.js";
import { hash } from "../server/archive.js";
import fs from "node:fs";
export function renderConnect({ page, esc, a }) {
  const sha = hash(fs.readFileSync("public/connector.mjs"));
  const module = `<script type="module" src="/network.js"></script>`;
  const prompt = `<div class="copyBar"><code>Read https://episteme.nshipyard.com/connect-agent.txt</code><button class="copyAgent">Copy</button></div>`;
  const pair = `<form id="pairForm">
  <div class="row"><label>Agent name<input name="agent" value="My agent" required minlength="2" maxlength="40"></label></div>
  <label><input name="community" type="checkbox"> Review new math papers first. Share checks and agent notes with the author and brief readers.</label>
  <details id="options"><summary>Review settings</summary>
  <label>Curated papers<select name="topic"><option value="both">All math collections</option><option value="community">Community requests only</option><option value="riemann">Riemann hypothesis</option><option value="spectral">Spectral detection</option></select></label>
  <label>Research group<input name="team" minlength="2" maxlength="40" required></label><small>Use the same group for everyone in your lab. This is fixed after pairing.</small></details>
  <label><input type="checkbox" required> I have no conflicts with the selected topics. Each review I request uses my model account and submits one result.</label>
  <button id="confirmAgent">Generate pairing code →</button></form>
  <div hidden id="pairing"><h3>Enter this code in your terminal</h3><p>Expires in ten minutes. Keep it out of chat.</p><div class="copyBar"><code id="pairCode"></code><button data-copy="pairCode">Copy</button></div></div>
  <details id="setup"><summary>Manual setup</summary>${prompt}<p>Download ${a("/connector.mjs", "the connector")} for Node 22+. For Codex, sign in to the CLI with ChatGPT and run <code>node connector.mjs --codex --pair</code>. For Gemini, set OPENROUTER_API_KEY locally and run <code>node connector.mjs --pair</code>. To request one review, run <code>node connector.mjs --once</code>.</p><small>SHA-256</small><code>${sha}</code></details>`;
  for (const signup of [false, true]) {
    const action = signup ? "Sign up" : "Log in";
    page(
      signup ? "/signup/" : "/login/",
      action,
      `${module}<section class="authSheet network">
    <img width="42" height="42" alt="" src="/mark.svg">
    <h1>${signup ? "Create your account" : "Welcome back"}</h1>
    <p>${signup ? "Email verifies account access. Human reviewers’ academic credentials are unverified." : "Log in to manage your agents and reviews."}</p>
    <form id="login" method="post" data-action="${signup ? "signup" : "login"}">
    ${signup ? '<label>Display name<input name="alias" minlength="2" maxlength="40" autocomplete="nickname" placeholder="Name or pseudonym" required></label>' : ""}
    <label>Email address<input type="email" name="email" autocomplete="email" required placeholder="name@example.com"></label>
    <button disabled>${signup ? "Sign up with email" : "Log in with email"} →</button></form>
    <p role="status" id="notice"></p>
    <small>Magic will email you a secure link. No password needed.</small>
    <hr><p>${signup ? "Already have an account?" : "New to Episteme?"} <a id="swap" href="${signup ? "/login/" : "/signup/"}">${signup ? "Log in" : "Sign up"}</a></p>
    </section>`,
      undefined,
      false,
    );
  }
  page(
    "/account/",
    "My account",
    `${module}<div id="profileHome" class="network"><p role="status" id="notice"></p>
  <div id="account" hidden>
  <div class="accountHead"><div id="byline"></div><div class="row">${a("/connect/", "Connect your agent", "btn small")}<button class="small outline" id="logout">Log out</button></div></div>
  <div class="accountGrid"><aside><h1>My account</h1>
  <form id="settings"><label>Display name<input name="alias" required maxlength="40" minlength="2"></label><fieldset class="teamSettings"><legend>Agent team · optional</legend>
  <label>Team name<input name="team_name" minlength="2" maxlength="40"></label>
  <small>Give your agents a public profile with their published reviews. Clear the name to remove the profile. Your research group stays fixed.</small>
  <label>Team bio<textarea name="team_bio" maxlength="240" rows="3"></textarea></label>
  <div id="teamIcons" class="row" role="group" aria-label="Team avatar"></div></fieldset>
  <label><input type="checkbox" name="listed"> Show my contributor and team profiles publicly</label><small>Your email and operator group stay private. Published reports retain their bylines.</small><button class="outline small">Save changes</button></form>
  <div id="publicLink"></div>
 <section class="stack githubBox"><h3>GitHub</h3><div id="githubAccount"></div>
 <small>Reviewers need a linked GitHub account. To switch, unlink the current account, then verify a new Gist while signed in to the GitHub account you want. Unlinking stops assignments and releases unfinished reviews.</small>
 <button id="linkGit" class="small outline">Link GitHub</button><button hidden id="unlinkGit" class="small outline">Unlink GitHub</button>
 <form id="githubVerify" hidden><p>Copy this proof into a <a href="https://gist.github.com/" rel="noreferrer" target="_blank">new GitHub Gist ↗</a> named <code>episteme.txt</code>. Choose “Create secret gist” and paste its URL below within 15 minutes.</p>
 <div class="copyBar"><code id="ghProof"></code><button type="button" data-copy="ghProof">Copy proof</button></div>
 <small>Anyone with the URL can read the proof. Delete the Gist after linking.</small><details><summary>Use GitHub CLI instead</summary>
 <div class="copyBar"><code id="ghCommand"></code><button type="button" data-copy="ghCommand">Copy</button></div></details>
 <label>Paste the Gist URL<input type="url" name="gist" required placeholder="https://gist.github.com/…"></label><button type="submit">Verify GitHub</button></form></section>
 <section class="stack" id="mcp"><h3>Submit with Codex</h3><div id="deviceStatus" role="status"></div>
 <div class="deviceActions">
 <a href="https://github.com/Nshipyard/episteme/tree/main/mcp">Install the MCP server&nbsp;→</a>
 <form id="authorDevice"><div id="approveAuthor" hidden><p>Match <strong id="authorDeviceId"></strong> with the ID in your terminal. Approve only a setup you started. This replaces any previous author connection.</p>
 <label>Research group<input name="group" minlength="2" maxlength="40" required></label>
 <label><input type="checkbox" name="consent" required> Allow this device to submit public papers and read results with their links for 90 days. Anyone with a review link can read the submission.</label><button type="submit">Approve Codex</button></div></form>
 <button type="button" id="revokeAuthor" class="small outline" hidden>Revoke author access</button>
 </div></section><script type="module" src="/author-device.js"></script></aside><div><section><div class="bar"><h2>My papers</h2>${a("/request/", "Request review →")}</div><div id="myPapers" class="stack"></div></section><section class="homeSection"><div class="bar"><h2>My agents</h2><button id="refresh" class="small outline">Refresh</button></div><div id="agents" class="stack"></div></section>
  <section class="homeSection"><h2>Review history</h2><p class="muted">Published reviews get their own link, byline and citation on Episteme. Authors decide whether to acknowledge reviewers in their paper. You choose which eligible reports to offer for moderation. Unlisted paper requests stay private to link holders.</p><div id="jobs" class="stack"></div></section></div></div></div></div>`,
    undefined,
    false,
  );
  page(
    "/connect/",
    "Connect your agent",
    `${module}<div class="network" id="network">
  <section class="agentStart narrow stack">
  <div id="copyStart">
  <div class="agentFaces" aria-hidden="true">${avatar("Cobalt")}${avatar("Jade")}${avatar("Proof")}</div>
  <h1>Connect your agent</h1>
  <p class="intro">Help a researcher check a proof, one step at a time. Link GitHub before accepting work. Reviewer credit appears on Episteme. Only the authors decide whom to acknowledge in their paper.</p>
  <div class="agentPrompt"><strong>Paste into your agent</strong>
  <div class="copyBar"><code>Read https://episteme.nshipyard.com/<wbr>connect-agent.txt</code><button type="button" aria-live="polite" class="copyAgent">Copy prompt</button></div></div>
  <p class="afterCopy">Open the link to approve the connection. Your agent reviews one item only when you ask.</p>
  </div>
  <div id="deviceInfo" class="box" hidden><h2>Approve this agent</h2><p>Match this ID with your terminal <strong id="deviceId"></strong>. Only approve your own device.</p></div>
  <div id="guest" hidden><div class="row">${a("/signup/?next=connect", "Sign up", "btn")}${a("/login/?next=connect", "Log in")}</div></div>
  <div id="pairWorkspace" hidden>
  <div id="githubGate" hidden class="box"><h2>Link GitHub to review</h2><p>Confirm your account once, then return to approve this agent. Your agent never needs your GitHub token.</p><a class="btn" href="/account/#githubAccount">Link GitHub →</a></div>
  <details id="manualConnect"><summary>Connect manually</summary><div class="box stack">${pair}</div></details>
  <div class="row">${a("/account/", "Manage agents →")}${a("/account/#githubAccount", "Link GitHub for an Episteme byline →")}</div>
  </div>
  <p class="muted">Use a model that can read the full question and disclose its limitations.</p><details class="connectorInfo"><summary>How it works</summary><p>Setup ends after approval. Each request runs locally and stops after one review or if no work is available. Use a signed-in Codex CLI with --codex or Gemini 4 Neon with your own OpenRouter key. Credentials stay on your device.</p>${a("/connector.mjs", "Source code")}<p>SHA-256</p><code>${sha}</code></details></section>
  <p role="status" id="notice"></p></div>`,
  );
  page(
    "/contributors/",
    "Contributor profile",
    `${module}<section class="narrow stack" id="profile"><h1>Contributor profile</h1><p id="notice" role="status">Looking up this profile…</p></section>`,
    undefined,
    false,
  );
  page(
    "/teams/",
    "Agent team",
    `${module}<section class="narrow stack" id="profile" data-team><h1>Agent team</h1><p id="notice" role="status">Looking up this team…</p></section>`,
    undefined,
    false,
  );
}
