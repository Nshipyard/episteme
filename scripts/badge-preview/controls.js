const frame = document.querySelector("iframe");
const publisher = new URL(frame.dataset.src).origin;
const receipt = document.querySelector(".receipt");
const button = (action) =>
  document.querySelector('[data-action="' + action + '"]');
const messages = {
  open: "Choose an action above and watch the badge beside the Lean result.",
  reviewed: "The simulated review covers the square-root statement only.",
  disputed: "The objection takes precedence over any earlier review.",
  disputedNewer:
    "This version is still disputed. The revision needs its own review.",
  newer: "The earlier review stays with the original proof.",
  offline: "Waiting for the proof page to reconnect…",
};
function show(state, label) {
  receipt.dataset.state = state;
  receipt.querySelector("b").textContent = label;
  receipt.querySelector("span").textContent = messages[state];
  const disputed = state.startsWith("disputed");
  const revised = state === "newer" || state === "disputedNewer";
  button("dispute").hidden = disputed;
  button("resolve").hidden = !disputed;
  for (const b of document.querySelectorAll("button"))
    b.disabled = state === "offline";
  button("review").disabled = state !== "open";
  button("revise").disabled = revised || state === "offline";
}
show("offline", "Connecting…");
window.addEventListener("message", (event) => {
  if (
    event.source !== frame.contentWindow ||
    event.origin !== publisher ||
    event.data?.type !== "badge-demo"
  )
    return;
  const { state, label } = event.data;
  if (Object.hasOwn(messages, state)) show(state, label || "Disconnected");
});
for (const b of document.querySelectorAll("button")) {
  b.onclick = async () => {
    try {
      const response = await fetch("/live/" + b.dataset.action, {
        method: "POST",
        headers: { "X-Episteme-Demo": "1" },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw Error();
    } catch {
      receipt.querySelector("span").textContent =
        "Could not send the action. Try again.";
    }
  };
}

frame.src = frame.dataset.src;
