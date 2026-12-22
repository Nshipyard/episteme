const select = document.querySelector("select"),
  sample = document.querySelector("#sample"),
  dialog = document.querySelector("dialog");
const original = document.querySelector("#embed").innerHTML;
function render() {
  const state = select.value;
  const examples = {
    support: [
      "Statement reviewed",
      "The review covers the statement comparison at one pinned revision.",
    ],
    dispute: [
      "Disputed",
      "A public objection takes precedence over earlier review.",
    ],
    revision: [
      "New revision available",
      "The earlier review stays with the old version. The new proof requires a fresh check.",
    ],
  };
  document.querySelector("#embed").hidden = state !== "actual";
  document.querySelector("#quick").hidden = state !== "actual";
  sample.hidden = !examples[state];
  if (!examples[state]) return;
  sample.className = state;
  const [label, summary] = examples[state];
  sample.textContent = "Example · Episteme · " + label + " ↗";
  dialog.querySelector("h2").textContent = label;
  dialog.querySelector("p").textContent = "Example only. " + summary;
}
select.onchange = render;
sample.onclick = () => dialog.showModal();
document.querySelector("#close").onclick = () => dialog.close();
document.querySelectorAll(".tabs a").forEach(
  (a) =>
    (a.onclick = () => {
      document.querySelector(".tabs .active")?.classList.remove("active");
      a.classList.add("active");
    }),
);
render();

const quick = document.querySelector("#quick");
quick.onclick = async () => {
  try {
    await navigator.clipboard.writeText(original);
    quick.textContent = "Copied";
    setTimeout(() => (quick.textContent = "Copy HTML"), 1600);
  } catch {
    document.querySelector(".cta").click();
  }
};
