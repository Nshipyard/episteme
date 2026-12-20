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
export function wireShare(kind, get, lookup = $) {
  const button = lookup("sharePacket");
  if (!button) return;
  let retry,
    revision = 0;
  const invalidate = () => {
    revision++;
    retry = null;
    lookup("linkConsent").checked = false;
    if (lookup("offer")) lookup("offer").checked = false;
    const out = lookup("linkResult"),
      remove = out.querySelector("button.plain");
    // A blur change can fire between pointerdown and click. Keep the target mounted.
    for (const child of [...out.childNodes])
      if (child !== remove) child.remove();
    if (remove) {
      remove.textContent = "Remove previous link";
    }
  };
  for (const form of [lookup("author"), lookup("reply"), lookup("file")])
    if (form) {
      for (const action of ["input", "reset", "change"])
        form.addEventListener(action, invalidate);
    }
  button.onclick = async () => {
    const payload = get();
    const output = lookup("linkResult");
    if (!payload || !lookup("linkConsent").checked) {
      output.textContent = payload ? "Confirm link access first." : "Prepare the packet and confirm link access first.";
      return;
    }
    const started = revision;
    const data = {
      op: "create",
      payload,
      kind,
      consent: true,
      offer: lookup("offer")?.checked || false,
    };
    if (retry?.body !== JSON.stringify(data))
      retry = { key: nonce(), body: JSON.stringify(data) };
    button.disabled = true;
    output.textContent = "Saving…";
    try {
      const key = retry.key;
      const r = await send(data, key);
      if (started !== revision) {
        await send({ op: "remove" }, key);
        return;
      }
      const a = el("a", "Open review link ↗");
      // The receipt names the canonical host, even for a local database.
      a.href = "/review/" + new URL(r.url).hash;
      const copy = el("button", "Copy link");
      copy.className = "small outline";
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(a.href);
          copy.textContent = "Copied";
        } catch {
          output.append(el("code", a.href));
        }
      };
      const remove = el("button", "Remove link");
      remove.className = "plain";
      remove.onclick = async () => {
        if (confirm("Remove this unlisted link and its replies?"))
          try {
            await send({ op: "remove" }, key);
            retry = null;
            output.textContent = "Link removed.";
          } catch {
            output.textContent = "Unable to remove link.";
          }
      };
      output.replaceChildren(
        el(
          "p",
          r.status + " · expires " + new Date(r.expires).toLocaleDateString(),
        ),
        a,
        copy,
        remove,
        el("small", "Keep this tab to remove the link early."),
      );
    } catch (e) {
      output.textContent = e.message === "Invite service offline" ? "Sharing is offline on this server. You can still download the report." : e.message;
    } finally {
      button.disabled = false;
    }
  };
}
if ($("linkView")) {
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
          "citation","priorArt","witness","artifact",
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
      view.append(findingNode(p.kind!=="agent" && finding([p.outcome])==="supported" ? "human" : finding([p.outcome])), a);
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
