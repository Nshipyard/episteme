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
export function wireShare(kind, get) {
  const button = $("sharePacket");
  if (!button) return;
  let retry,
    revision = 0;
  const invalidate = () => {
    revision++;
    retry = null;
    $("linkConsent").checked = false;
    if ($("offer")) $("offer").checked = false;
    const out = $("linkResult"),
      remove = out.querySelector("button.plain");
    // A blur change can fire between pointerdown and click. Keep the target mounted.
    for (const child of [...out.childNodes]) if (child !== remove) child.remove();
    if (remove) {
      remove.textContent = "Remove previous link";
    }
  };
  for (const form of [$("author"), $("reply"), $("file")])
    if (form) {
      for (const action of ["input", "reset", "change"])
        form.addEventListener(action, invalidate);
    }
  button.onclick = async () => {
    const payload = get();
    const output = $("linkResult");
    if (!payload || !$("linkConsent").checked) {
      output.textContent = "Prepare the packet and confirm link access first.";
      return;
    }
    const started = revision;
    const data = {
      op: "create",
      payload,
      kind,
      consent: true,
      offer: $("offer")?.checked || false,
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
      a.href = r.url;
      const copy = el("button", "Copy link");
      copy.className = "small outline";
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(r.url);
          copy.textContent = "Copied";
        } catch {
          output.append(el("code", r.url));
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
      output.textContent = e.message;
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
          "outcome",
          "scope",
          "method",
          "evidence",
          "limitations",
          "citation",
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
      view.append(a);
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
      el("h2", "Replies · " + r.replies.length),
    );
    if (!r.replies.length) view.append(el("p", "No replies yet."));
    for (const reply of r.replies)
      view.append(
        el(
          "small",
          "Unverified contributor · " +
            new Date(reply.received).toLocaleString(),
        ),
        el("p", reply.message),
      );
    $("replyLink").hidden = false;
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
      $("noteResult").textContent = "Reply added to this link.";
    } catch (err) {
      $("noteResult").textContent = err.message;
    } finally {
      $("sendLink").disabled = false;
    }
  };
  render().catch((err) => (view.textContent = err.message));
}
