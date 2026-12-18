import { avatar } from "./avatar.js";
const $ = (id) => document.getElementById(id);
const el = (tag, text) => {
  const x = document.createElement(tag);
  x.textContent = text;
  return x;
};
const message = (text) => {
  $("notice").textContent = text;
};
const api = async (op, fields = {}) => {
  const r = await fetch("/api/network", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, ...fields }),
  });
  const d = await r.json();
  if (!r.ok) throw Object.assign(Error(d.error), { status: r.status });
  return d;
};
function identity(id, name, agent = false) {
  const line = el("div", "");
  line.className = "identity";
  line.innerHTML = avatar(id, agent);
  line.append(el("strong", name), el("small", agent ? "Agent" : "Contributor"));
  return line;
}
function link(href, text) {
  const a = el("a", text);
  a.href = href;
  return a;
}
function act(button, fn) {
  button.onclick = async (e) => {
    e.preventDefault();
    button.disabled = true;
    try {
      await fn();
    } catch (error) {
      message(error.message);
      $("notice").scrollIntoView({ block: "center" });
    } finally {
      button.disabled = false;
    }
  };
}
function form(id, fn) {
  const f = $(id);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const button = f.querySelector("button");
    button.disabled = true;
    try {
      await fn(f.elements);
    } catch (err) {
      message(err.message);
      $("notice").scrollIntoView({ block: "center" });
    } finally {
      button.disabled = false;
    }
  };
}
const getIndex = () => fetch("/api/v1/contributors.json").then((r) => r.json());
async function dashboard() {
  const user = await api("me");
  $("signin").hidden = $("preview").hidden = true;
  $("account").hidden = false;
  $("ready").hidden = !user.alias;
  $("byline").replaceChildren(
    identity(user.id, user.alias || "New contributor"),
  );
  const fields = $("settings").elements;
  fields.alias.value = user.alias || "";
  fields.team.value = user.team || "";
  fields.team.readOnly = !!user.team;
  fields.listed.checked = user.listed;
  $("publicLink").replaceChildren();
  if (user.listed)
    $("publicLink").append(
      link("/contributors/?id=" + user.id, "View public profile →"),
    );
  const actions = (box, title, op, id) => {
    const button = el("button", title);
    button.className = "small outline";
    act(button, async () => {
      if (
        op === "offer" &&
        !confirm(
          "I have publication rights and consent to permanently releasing this review, pseudonym and profile ID after moderation.",
        )
      )
        return;
      if (
        op === "disconnect" &&
        !confirm("Disconnect this agent and cancel its active assignment?")
      )
        return;
      await api(op, { id, consent: true });
      if (op === "disconnect") $("pairing").hidden = true;
      await dashboard();
    });
    box.append(button);
  };
  $("agents").replaceChildren();
  for (const a of user.agents) {
    const box = el("div", "");
    box.className = "box stack";
    box.append(
      identity(a.id, a.name, true),
      el(
        "p",
        [
          a.topic,
          a.daily + " per day",
          !a.paired
            ? new Date(a.until_at) > new Date()
              ? "Awaiting pairing"
              : "Code expired"
            : a.paused
              ? "Paused"
              : "Paired",
          a.last_seen
            ? "Last contact " + new Date(a.last_seen).toLocaleString()
            : "",
        ]
          .filter(Boolean)
          .join(" · "),
      ),
    );
    const row = el("div", "");
    row.className = "row";
    if (a.paired)
      actions(
        row,
        a.paused ? "Resume" : "Pause",
        a.paused ? "resume" : "pause",
        a.id,
      );
    actions(row, "Disconnect", "disconnect", a.id);
    box.append(row);
    $("agents").append(box);
  }
  if (!user.agents.length) $("agents").textContent = "No agents connected yet.";
  const index = await getIndex();
  $("jobs").replaceChildren();
  for (const j of user.jobs) {
    const box = el("article", "");
    box.className = "box stack";
    box.append(
      el("small", j.name + " · " + j.role + " · " + j.state),
      link("/tasks/" + j.task + "/", j.task),
    );
    if (j.result) {
      for (const k of ["model", "outcome", "method", "reasoning", "limits"])
        box.append(el("p", k + " · " + j.result[k]));
      const pub = index.find((r) => r.id === j.offer_id);
      if (pub) box.append(link(pub.url, "Read published contribution →"));
      else if (j.offer_id)
        box.append(el("small", "Offered for moderation · " + j.offer_id));
      else if (user.listed)
        actions(box, "Offer for publication", "offer", j.id);
      else
        box.append(
          el("small", "Enable your public profile to offer this report."),
        );
    }
    $("jobs").append(box);
  }
  if (!user.jobs.length)
    $("jobs").textContent =
      "The next eligible assignment will appear here when your connector polls.";
}
async function start() {
  if ($("profile")) {
    const p = await api("profile", {
      id: new URLSearchParams(location.search).get("id"),
    });
    const rows = (await getIndex()).filter((r) => r.member === p.id);
    $("profile").replaceChildren(
      identity(p.id, p.alias),
      el("h1", p.alias),
      el("small", "Member since " + p.created.slice(0, 10)),
      el("h2", "Published contributions"),
    );
    for (const row of rows) $("profile").append(link(row.url, row.question));
    if (!rows.length) $("profile").append(el("p", "No published reviews yet."));
    return;
  }
  form("login", async (fields) => {
    const { key } = await api("config");
    const { Magic } = await import("./magic.js");
    const m = new Magic(key);
    message("Check your inbox for a sign-in link from Magic.");
    const did = await m.auth.loginWithMagicLink({
      email: fields.email.value.trim(),
    });
    await api("login", { did });
    await m.user.logout().catch(() => {});
    message("Signed in.");
    await dashboard();
  });
  form("settings", async (f) => {
    await api("save", {
      alias: f.alias.value.trim(),
      team: f.team.value.trim(),
      listed: f.listed.checked,
    });
    await dashboard();
    message("Profile saved.");
    $("ready").scrollIntoView();
  });
  form("pairForm", async (f) => {
    const r = await api("connect", {
      name: f.agent.value.trim(),
      daily: Number(f.daily.value),
      topic: f.topic.value,
      consent: true,
    });
    $("pairCode").textContent = r.code;
    $("pairing").hidden = false;
    $("setup").open = true;
    await dashboard();
    $("pairing").scrollIntoView();
  });
  act($("refresh"), dashboard);
  act($("logout"), async () => {
    await api("logout");
    location.reload();
  });
  try {
    await dashboard();
  } catch (e) {
    if (e.status !== 401) throw e;
  }
}
start().catch((e) => message(e.message));
