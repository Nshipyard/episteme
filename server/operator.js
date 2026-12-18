import { validate } from "/protocol.js";
const $ = (id) => document.getElementById(id);
const tasks = await fetch("/api/v1/tasks.json").then((r) => r.json());
for (const task of tasks) $("task").add(new Option(task.id, task.id));
let report,
  session = 0;
function reset() {
  session++;
  report = undefined;
  for (const id of ["preview", "actor", "result", "pending"])
    $(id).textContent = "";
  for (const id of [
    "id",
    "key",
    "target",
    "gid",
    "decisionId",
    "reason",
    "file",
  ])
    $(id).value = "";
  $("consent").checked = $("rights").checked = false;
  $("tools").hidden = true;
}
$("token").oninput = reset;
$("clear").onclick = () => {
  $("token").value = "";
  reset();
};
const pretty = (o) => JSON.stringify(o, null, 2);
function bind(id, fn, event = "onclick") {
  $(id)[event] = async () => {
    const guard = session;
    $(id).disabled = true;
    $("result").textContent = "";
    try {
      await fn();
    } catch (err) {
      if (guard === session) $("result").textContent = err.message;
    } finally {
      $(id).disabled = false;
    }
  };
}
async function api(action, body = {}, key = crypto.randomUUID()) {
  const guard = session;
  const response = await fetch("/api/v1/" + action, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + $("token").value,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (guard !== session) throw Error("Session changed");
  if (!response.ok) throw Error(data.error);
  $("result").textContent = pretty(data);
  return data;
}
bind("identity", async () => {
  const me = await api("identity");
  $("actor").textContent = "Signed in as " + me.alias;
  $("tools").hidden = false;
  $("moderation").hidden = !me.moderator;
});
bind(
  "file",
  async () => {
    const guard = session;
    report = undefined;
    $("preview").textContent = "";
    $("consent").checked = false;
    $("key").value = "";
    const f = $("file").files[0];
    if (!f || f.size > 65536) throw Error("Choose a file under 64 KiB");
    const r = JSON.parse(await f.text());
    if (!tasks.some((x) => x.id === r.task)) throw Error("Unknown task");
    const b = await fetch("/tasks/" + r.task + "/bundle.json").then((res) =>
      res.json(),
    );
    if (guard !== session) return;
    const error = validate(b, r);
    if (error) throw Error(error);
    report = r;
    $("preview").textContent = pretty(r);
  },
  "onchange",
);
bind("submit", async () => {
  if (!report || !$("consent").checked)
    throw Error("Inspect a report and consent first");
  const type = $("type").value;
  const key = $("key").value || crypto.randomUUID();
  $("key").value = key;
  const result = await api(
    "reports",
    {
      report,
      task: report.task,
      consent: true,
      type,
      target: $("target").value,
    },
    key,
  );
  $("id").value = result.id;
});
bind("receipt", () => api("receipt", { id: $("id").value }));
bind("lookup", async () => {
  $("id").value = (await api("lookup", { key: $("key").value })).id;
});
bind("grant", async () => {
  $("gid").value = (await api("grant", { task: $("task").value })).id;
});
bind("revoke", () => api("revoke", { id: $("gid").value }));
bind("queue", async () => {
  $("pending").textContent = pretty(await api("queue"));
});
for (const decision of ["accept", "return"])
  bind(decision, async () => {
    const reviewed = $("rights").checked;
    await api("moderate", {
      id: $("decisionId").value,
      reason: $("reason").value,
      decision,
      rightsReviewed: reviewed,
      redactionReviewed: reviewed,
    });
    $("pending").textContent = "";
    $("rights").checked = false;
  });
