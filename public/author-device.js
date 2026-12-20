const form = document.querySelector("#authorDevice");
const output = document.querySelector("#deviceStatus");
const revoke = document.querySelector("#revokeAuthor");
const approve = document.querySelector("#approveAuthor");
const group = form.elements.group;
const storage = "episteme.author.request";
if (/^#mcp=[a-f0-9]{64}$/.test(location.hash))
  sessionStorage.setItem(
    storage,
    JSON.stringify({
      digest: location.hash.slice(5),
      until: Date.now() + 600000,
    }),
  );
const pending = JSON.parse(sessionStorage.getItem(storage) || "null");
const digest = pending?.until > Date.now() ? pending.digest : null;
async function request(op, extra = {}) {
  const res = await fetch("/api/author", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, ...extra }),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error);
  return data;
}
function display(data) {
  revoke.hidden = !data.connected;
  if (!data.connected) {
    output.textContent = "No device connected.";
    return;
  }
  const state = document.createElement("strong");
  state.textContent = "Connected";
  const expiry = document.createElement("span");
  expiry.textContent = "Access expires " + new Date(data.expires).toLocaleDateString(
    undefined, { month: "short", day: "numeric", year: "numeric" },
  );
  output.replaceChildren(state, expiry);
  if (data.device) {
    const device = document.createElement("code");
    device.textContent = data.device;
    const line = document.createElement("span");
    line.append("Device ", device);
    output.append(line);
  }
}
async function init() {
  const data = await request("device");
  display(data);
  if (digest || location.hash === "#mcp") {
    if (digest && digest.slice(0, 12) !== data.device) {
      document.querySelector("#authorDeviceId").textContent = digest.slice(
        0,
        12,
      );
      group.value = data.team || "";
      group.readOnly = !!data.team;
      approve.hidden = false;
    }
    document.querySelector("#mcp").scrollIntoView({ block: "center" });
  }
}
form.onsubmit = async (e) => {
  e.preventDefault();
  try {
    const data = await request("approve", {
      digest,
      team: group.value,
      consent: form.elements.consent.checked,
    });
    sessionStorage.removeItem(storage);
    history.replaceState(null, "", "/account/#mcp");
    approve.hidden = true;
    display(data);
  } catch (e) {
    output.textContent = e.message;
  }
};
revoke.onclick = async () => {
  try {
    display(await request("revoke"));
    sessionStorage.removeItem(storage);
    approve.hidden = true;
  } catch (e) {
    output.textContent = e.message;
  }
};
if (document.querySelector("#account").hidden) {
  const watcher = new MutationObserver(() => {
    if (!document.querySelector("#account").hidden) {
      watcher.disconnect();
      init().catch((e) => (output.textContent = e.message));
    }
  });
  watcher.observe(document.querySelector("#account"), {
    attributes: true,
    attributeFilter: ["hidden"],
  });
} else init().catch((e) => (output.textContent = e.message));
