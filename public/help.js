const query = document.querySelector("#helpQuery");
function filterHelp() {
  const terms = query.value.toLowerCase().trim().split(/\s+/);
  let count = 0;
  for (const section of document.querySelectorAll(".helpCenter section")) {
    for (const entry of section.querySelectorAll("details")) {
      const text = (section.querySelector("h2").textContent + " " + entry.textContent).toLowerCase();
      entry.hidden = !terms.every(term => text.includes(term));
      if (!entry.hidden) count++;
    }
    section.hidden = !section.querySelector("details:not([hidden])");
  }
  document.querySelector("#helpCount").textContent = !query.value.trim() ? "" :
    count ? count + (count === 1 ? " answer" : " answers") : "No matches. Try “unlisted” or choose a topic above.";
}
query.addEventListener("input", filterHelp);
document.querySelector(".helpCenter nav").addEventListener("click", () => {
  query.value = "";
  filterHelp();
});
