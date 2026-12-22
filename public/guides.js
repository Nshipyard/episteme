(() => {
  const [search, field, status, reset] =
    document.querySelector(".guideTools").children;
  const cards = [...document.querySelectorAll(".proofCard")];
  function filter() {
    const term = search.value.trim().toLowerCase();
    let count = 0;
    for (const card of cards) {
      card.hidden = Boolean(
        (field.value && field.value !== card.dataset.field) ||
        (status.value && status.value !== card.dataset.state) ||
        !card.textContent.toLowerCase().includes(term),
      );
      if (!card.hidden) count++;
    }
    document.querySelector("#guideCount").textContent = count
      ? count + " of " + cards.length + " questions"
      : "No matches. Try another subject or reset the filters.";
  }
  for (const item of [search, field, status]) item.oninput = filter;
  reset.onclick = () => {
    search.value = field.value = status.value = "";
    filter();
  };
  filter();
})();
