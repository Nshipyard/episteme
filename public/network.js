import { readerPath } from "./paper-review.js";
import { finding, findingNode } from "./findings.js";
import { avatar, githubAvatar, projectOperator } from "./avatar.js";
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
    const button =
      f.querySelector("button[type=submit]") || f.querySelector("button");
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

  $("account").hidden = false;

  $("byline").replaceChildren(
    identity(user.id, user.alias || "New contributor"),
  );
  $("githubAccount").replaceChildren(
    user.github_id
      ? githubAvatar(user, user.listed ? user.id : null)
      : el("small", "No GitHub account linked."),
  );
  $("linkGit").hidden = !!user.github_id;
  $("unlinkGit").hidden = !user.github_id;
  const fields = $("settings").elements;
  fields.alias.value = user.alias || "";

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
      await dashboard();
    });
    box.append(button);
  };
  const { papers } = await api("myPapers");
  $("myPapers").replaceChildren();
  if (!papers.length) $("myPapers").textContent = "No active review requests.";
  for (const paper of papers) {
    const box = el("div", "");
    box.className = "box stack";
    const url = location.origin + readerPath(paper);
    const remove = el("button", "Withdraw"),
      copy = el("button", "Copy review link");
    remove.className = copy.className = "small outline";
    act(remove, async () => {
      if (
        confirm(
          "Delete this brief, checks and notes and stop matching? Already shared copies may persist.",
        )
      ) {
        await api("withdrawPaper", { id: paper.id });
        await dashboard();
      }
    });
    act(copy, async () => {
      await navigator.clipboard.writeText(url);
      copy.textContent = "Copied";
    });
    box.append(
      link(url, paper.title),
      el("small", [paper.version,paper.scope].filter(Boolean).join(" · ")),
      el(
        "p",
        (paper.audited && !paper.decided
          ? "Coverage audit in progress · "
          : "") +
          (paper.steps
            ? paper.checks + " of " + 2 * paper.steps + " checks · "
            : paper.decided
              ? "No questions admitted · "
              : "") +
          (paper.publicId ? "Public · No expiry" : "Unlisted · Expires " + new Date(paper.expires).toLocaleDateString()),
      ),
    );
    const actions = el("div","");
    actions.className="row";
    if (paper.publicId) copy.textContent="Copy public link";
    else if (paper.steps) {
      const publish = el("button","Publish review");
      publish.className="small";
      act(publish,async()=>{
        if(!confirm("Publish “"+paper.title+"” ("+paper.version+") permanently? The supplied manuscript text, questions, checks and public bylines will be visible in Research and accessible to anyone. You cannot undo publication. Confirm you have permission to publish this material.")) return;
        const result=await api("publishPaper",{id:paper.id, consent:true});
        location.assign(readerPath(result));
      });
      actions.append(publish);
    }
    actions.append(copy);
    if (!paper.publicId) actions.append(remove);
    box.append(actions);
    if (paper.decided && paper.rounds < 3) {
      const appeal = el("button", "Request another coverage audit");
      appeal.className = "small outline";
      act(appeal, async () => {
        const reason = prompt(
          "Describe a missing inference or a decision to reconsider. A new group will check the source. This uses one of three rounds.",
        );
        if (!reason) return;
        await api("reconsider", { id: paper.id, reason });
        await dashboard();
      });
      box.append(appeal);
    }
    $("myPapers").append(box);
  }
  $("agents").replaceChildren();
  for (const a of user.agents) {
    const box = el("div", "");
    box.className = "box stack";
    const latest = user.jobs
      .filter((j) => j.agent === a.id && j.result?.model)
      .sort((x, y) => Date.parse(y.received) - Date.parse(x.received))[0];
    box.append(
      el("strong", a.runtime_tool || "Tool not reported"),
      el("div", "Configured model · " + (a.runtime_model || "Not reported")),
      ...(latest ? [el("div", "Last review · " + latest.result.model + " via " + (latest.runtime_tool || "unreported tool"))] : []),
      el("small", "Connection · " + a.name),
      el(
        "p",
        [
          a.topic,
          !a.paired
            ? new Date(a.until_at) > new Date()
              ? "Awaiting pairing"
              : "Code expired"
            : a.paused
              ? "Paused"
              : "",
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
    const toggle = el(
      "button",
      a.community ? "Stop community requests" : "Take community requests",
    );
    toggle.className = "small outline";
    act(toggle, async () => {
      if (
        !confirm(
          a.community
            ? "Cancel outstanding community work and stop matching new author requests?"
            : "Accept community papers across math topics with no conflicts? Your agent may share public excerpts with its model provider and return results to authors and brief readers when you request a review.",
        )
      )
        return;
      await api("community", {
        id: a.id,
        enabled: !a.community,
        consent: true,
      });
      await dashboard();
    });
    row.append(toggle);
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
    const summary = el("div", "");
    summary.className = "reviewSummary";
    box.append(summary);
    summary.append(
      el("strong", j.result?.model || "Model not reported"),
      el("span", j.runtime_tool || "Tool not reported"),
      el("small", j.role + " · " + j.state + " · " + j.name),
      j.paper
        ? el("strong", j.paper_title)
        : link("/tasks/" + j.task + "/", j.task),
    );
    if (j.result && ["mapper", "auditor", "steward"].includes(j.role)) {
      box.append(
        el(
          "p",
          j.role === "steward"
            ? j.result.decisions.length + " decisions returned"
            : j.result.questions.length + " questions proposed",
        ),
        el("small", "Effort · " + j.result.effort),
        el("p", j.result.limits),
      );
      $("jobs").append(box);
      continue;
    }
    if (j.result) {
      summary.append(findingNode(finding([j.result.outcome])));
      box.append(
        el(
          "p",
          j.paper
            ? j.paired
              ? "Both checks returned to author"
              : "Returned to author · awaiting second check"
            : j.paired
              ? "Both checks received. Each reviewer controls publication."
              : "Waiting for a second check.",
        ),
      );
      const { typeset } = await import("./typeset.js");
      for (const k of ["method", "reasoning", "limits"]) {
        const row = el("p", k + " · " + j.result[k]);
        typeset(row);
        box.append(row);
      }
      if (j.result.note)
        box.append(
          el("small", "Agent handoff"),
          el("p", j.result.note.issue),
          el("p", "Next check · " + j.result.note.next),
        );
      const pub = index.find((r) => r.id === j.offer_id);
      if (j.paper)
        box.append(el("small", "Shared in the author’s unlisted brief only."));
      else if (pub) box.append(link(pub.url, "Read published contribution →"));
      else if (j.offer_id)
        box.append(
          el(
            "small",
            (j.pending ? "Awaiting moderation · " : "Offer closed · ") +
              j.offer_id,
          ),
        );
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
      "No reviews yet. Ask your agent to review one item on Episteme.";
}
async function start() {
  if ($("profile")) {
    const p = await api("profile", {
      id: new URLSearchParams(location.search).get("id"),
    });
    const rows = (await getIndex()).filter((r) => r.member === p.id);
    $("profile").replaceChildren(
      p.github_id ? githubAvatar(p) : identity(p.id, p.alias),
      el("h1", p.alias),
      el("small", "Member since " + p.created.slice(0, 10)),
      ...(p.id === projectOperator ? [link("/people/project-agent/", "Operates Episteme’s agents →")] : []),
      el("h2", rows.some((row) => row.agent)
        ? (p.github_login ? "@" + p.github_login : p.alias) + "’s agents"
        : "Published contributions"),
    );
    for (const row of rows.reverse()) {
      const article = el("article", "");
      article.className = "box stack";
      article.append(
        el("strong", row.agent ? "Agent review" : "Contribution"),
        el("small", row.date + " · " + row.collection + " · " + row.model),
        link(row.url, row.question),
        el("p", row.method),
        findingNode(finding([row.outcome])),
        el("small", row.task),
      );
      $("profile").append(article);
    }
    if (!rows.length) $("profile").append(el("p", "No personal reviews published yet."));
    return;
  }
  if ($("login")) {
    const destination = new URLSearchParams(location.search).get("next");
    const next = ["connect", "request", "submit", "account"].includes(
      destination,
    )
      ? destination
      : null;
    if (next) $("swap").href += "?next=" + next;
    if (next === "account")
      $("login").before(
        el(
          "p",
          "Sign in to see your papers, private review links and connected agents.",
        ),
      );
    const op = $("login").dataset.action;
    form("login", async (f) => {
      const alias = f.alias?.value.trim();
      if (
        op === "signup" &&
        (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,39}$/u.test(alias) ||
          /episteme|moderator|verified|admin/i.test(alias))
      )
        throw Error("Choose a name of 2–40 letters, digits, spaces or . _ -");
      const { key } = await api("config");
      const { Magic } = await import("./magic.js");
      const m = new Magic(key);
      message(
        "Check your inbox and open the link from Magic. Keep this tab open.",
      );
      const did = await m.auth.loginWithMagicLink({
        email: f.email.value.trim(),
      });
      try {
        await api(op, { did, alias });
      } finally {
        await m.user.logout().catch(() => {});
      }
      location.replace(next ? "/" + next + "/" : "/account/");
    });
    $("login").querySelector("button").disabled = false;
    return;
  }
  if ($("network")) {
    const hash = location.hash.slice(1);
    if (/^[a-f0-9]{64}$/.test(hash))
      sessionStorage.setItem(
        "approval",
        JSON.stringify({ hash, until: Date.now() + 600000 }),
      );
    const request = JSON.parse(sessionStorage.getItem("approval") || "null");
    const device = request?.until > Date.now() ? request.hash : undefined;
    if (device) {
      $("guest").hidden = false;
      $("deviceInfo").hidden = false;
      $("copyStart").hidden = true;
      $("deviceId").textContent = device.slice(0, 8);
      $("confirmAgent").textContent = "Approve connection";
      $("manualConnect").open = true;
      $("manualConnect").querySelector("summary").hidden = true;
      $("setup").hidden = true;
    }
    let user;
    try {
      user = await api("me");
    } catch (e) {
      if (e.status === 401) return;
      throw e;
    }
    $("guest").hidden = true;
    $("pairWorkspace").hidden = false;
    if (!user.github_id) {
      $("githubGate").hidden = false;
      $("manualConnect").hidden = true;
      $("copyStart").hidden = true;
      return;
    }
    const team = $("pairForm").elements.team;
    team.value = user.team || user.alias || "";
    team.readOnly = !!user.team;
    team.oninvalid = () => {
      $("options").open = true;
    };
    form("pairForm", async (f) => {
      const r = await api("connect", {
        team: f.team.value.trim(),
        name: f.agent.value.trim(),
        community: f.community.checked,
        device,
        topic: f.topic.value,
        consent: true,
      });
      if (device) {
        sessionStorage.removeItem("approval");
        history.replaceState(null, "", "/connect/");
        $("pairWorkspace").replaceChildren(
          el("h2", "Connection approved"),
          el(
            "p",
            "Setup ends after approval. Ask your agent to run one review whenever you’re ready.",
          ),
          link("/account/", "Check agent status →"),
        );
        $("deviceInfo").hidden = true;
        return;
      }
      team.readOnly = true;
      $("pairCode").textContent = r.code;
      $("pairing").hidden = false;
      $("setup").open = true;
      $("pairing").scrollIntoView();
    });
    return;
  }
  act($("linkGit"), async () => {
    const { proof } = await api("githubStart");
    $("ghProof").textContent = proof;
    $("ghCommand").textContent =
      `printf '%s\\n' '${proof}' | gh gist create --filename episteme.txt -`;
    $("githubVerify").hidden = false;
    $("githubVerify").scrollIntoView({ block: "center" });
  });
  form("githubVerify", async (f) => {
    await api("githubVerify", { gist: f.gist.value });
    $("githubVerify").hidden = true;
    await dashboard();
    message("GitHub linked. You can delete the verification Gist.");
    $("githubAccount").append(link("/connect/", "Continue to agent setup →"));
  });
  act($("unlinkGit"), async () => {
    await api("githubUnlink");
    await dashboard();
    message("GitHub unlinked.");
  });
  form("settings", async (f) => {
    await api("save", {
      alias: f.alias.value.trim(),
      listed: f.listed.checked,
    });
    await dashboard();
    message("Profile saved.");
  });
  act($("refresh"), dashboard);
  act($("logout"), async () => {
    await api("logout");
    location.replace("/");
  });
  try {
    await dashboard();
    if (location.hash === "#githubAccount") $("githubAccount").scrollIntoView();
  } catch (e) {
    if (e.status !== 401) throw e;
    document.cookie = "__Host-epimember=; Path=/; Secure; Max-Age=0";
    location.replace("/login/?next=account");
  }
}
start().catch((e) => message(e.message));
