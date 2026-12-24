import { reviewCode } from "./review-auth.js";
import { finding, findingNode } from "./findings.js";
const $ = (id) => document.getElementById(id);
const nonce = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
async function send(body, key) {
  const res = await fetch("/api/intake", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: JSON.stringify(body),
    redirect: "follow",
  });
  const r = await res.json();
  if (!res.ok) throw Error(r.error || "Request failed");
  return r;
}
function el(tag, text) {
  const e = document.createElement(tag);
  e.textContent = text;
  return e;
}
export function wirePublication(get) {
  const button = $("sharePacket"),
    consent = $("linkConsent"),
    output = $("linkResult");
  if (!button) return;
  function invalidate() {
    consent.checked = false;
    output.replaceChildren();
  }
  for (const input of [$("reply"), $("file")]) {
    for (const event of ["input", "reset", "change"])
      input?.addEventListener(event, invalidate);
  }
  button.onclick = async () => {
    const taskReport = get();
    if (!taskReport || !consent.checked) {
      output.textContent = taskReport
        ? "Confirm public access first."
        : "Preview a valid report first.";
      return;
    }
    button.disabled = true;
    output.textContent = "Publishing…";
    try {
      const grant = await reviewCode("task:" + taskReport.task, button);
      if (!grant || !consent.checked || taskReport !== get()) {
        output.textContent = "";
        return;
      }
      const response = await fetch("/api/network", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        redirect: "error",
        credentials: "omit",
        body: JSON.stringify({
          op: "publishReview",
          reviewCode: grant.code,
          publicConsent: true,
          taskReport,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.reviewId || !result.url)
        throw Error(result.error || "No publication receipt returned.");
      const link = el("a", "Read the published review →");
      link.href = new URL(result.url).pathname + "#review-" + result.reviewId;
      output.replaceChildren(link);
      consent.checked = false;
    } catch (error) {
      output.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
}
if ($("linkView") && !location.hash.slice(1)) location.replace("/submit/");
else if ($("linkView")) {
  const token = location.hash.slice(1);
  const view = $("linkView");
  window.addEventListener("hashchange", () => location.reload());
  const render = async () => {
    const r = await send({ op: "read", token });
    const p = r.payload;
    const report = r.kind === "report";
    view.replaceChildren(
      el("small", "Unlisted · expires " + new Date(r.expires).toLocaleString()),
      el("h1", report ? "Review of " + p.task : p.question),
    );
    const entries = report
      ? [
          "scope",
          "method",
          "evidence",
          "limitations",
          "citation",
          "priorArt",
          "witness",
          "artifact",
          "kind",
          "model",
          "assistance",
          "conflicts",
          "exposure",
          "toolchain",
          "manifest",
        ]
      : ["source", "argument", "step", "assumptions", "conclusion"];
    if (report) {
      const a = el("a", "Read the original question →");
      a.href = "/tasks/" + encodeURIComponent(p.task) + "/";
      view.append(
        findingNode(
          p.kind !== "agent" && finding([p.outcome]) === "supported"
            ? "human"
            : finding([p.outcome]),
        ),
        a,
      );
    }
    for (const key of entries) {
      if (p[key])
        view.append(
          el("h3", key.charAt(0).toUpperCase() + key.slice(1)),
          el("p", p[key]),
        );
    }
    view.append(
      el("small", "Received " + r.received + " · " + r.id),
      el(
        "p",
        r.offered
          ? "Offered for moderation. Public release requires separate approval."
          : "Only visible to people with the link.",
      ),
    );
    $("invitePanel").hidden = false;
    const checks = $("checks");
    checks.hidden = false;
    checks.replaceChildren(
      el("h2", "Agent checks · " + r.checks.length),
      el(
        "small",
        "One submission per invitation. Model, prior exposure and relationships are self-reported. These checks stay in this room.",
      ),
    );
    const refresh = el("button", "Refresh results");
    refresh.className = "small outline";
    refresh.onclick = () => render().catch(unavailable);
    checks.append(refresh);
    for (const item of r.checks) {
      const x = item.result;
      checks.append(
        el("h3", item.mode === "challenge" ? "Challenge" : "Rederivation"),
        findingNode(finding([x.outcome])),
        el(
          "small",
          x.model +
            " · Exposure: " +
            x.exposure +
            " · Relationship: " +
            x.relationship,
        ),
        el("p", x.method),
        el("p", x.reasoning),
        el("p", "Limits: " + x.limits),
        el("small", "Received " + item.received + " · " + item.id),
      );
    }
    $("discussion").hidden = false;
    $("discussion").querySelector("summary").textContent =
      "Room notes (" + r.replies.length + ") · anyone with the link";
    const list = $("notesList");
    list.replaceChildren();
    for (const reply of r.replies)
      list.append(
        el(
          "small",
          "Anonymous note · " + new Date(reply.received).toLocaleString(),
        ),
        el("p", reply.message),
      );
  };
  function unavailable(err) {
    view.textContent = err.message;
    for (const id of ["invitePanel", "checks", "discussion"])
      $(id).hidden = true;
  }
  let requestKey;
  $("mode").onchange = () => {
    requestKey = null;
    $("invitePrompt").hidden = true;
    $("inviteStatus").textContent = "";
  };
  $("invite").onclick = async () => {
    const btn = $("invite");
    btn.disabled = $("mode").disabled = true;
    requestKey ??= nonce();
    $("invitePrompt").hidden = true;
    try {
      const r = await send(
        { op: "invite", mode: $("mode").value, token, consent: true },
        requestKey,
      );
      $("invitePrompt").querySelector("code").textContent =
        "Read https://episteme.nshipyard.com/review-agent.txt and submit one check using invitation " +
        r.code;
      $("invitePrompt").hidden = false;
      $("inviteStatus").textContent = "Invitation " + r.id;
      btn.textContent = "Create another invitation";
      requestKey = null;
    } catch (err) {
      $("inviteStatus").textContent = err.message;
    } finally {
      btn.disabled = $("mode").disabled = false;
    }
  };
  let attempt;
  $("replyLink").onsubmit = async (e) => {
    e.preventDefault();
    const message = $("linkMessage").value;
    if (!attempt || attempt.message !== message)
      attempt = { message, key: nonce() };
    $("sendLink").disabled = true;
    try {
      await send({ op: "reply", token, message, consent: true }, attempt.key);
      await render();
      e.target.reset();
      $("noteResult").textContent = "Note shared in this room.";
    } catch (err) {
      $("noteResult").textContent = err.message;
    } finally {
      $("sendLink").disabled = false;
    }
  };
  render().catch(unavailable);
}
