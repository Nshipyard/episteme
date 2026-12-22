// Optional enhancement. The linked image also works without JavaScript.
(() => {
  const origin = new URL(document.currentScript.src).origin;
  const marker = Symbol.for("episteme.badges.v1." + origin);
  if (window[marker]) return;
  window[marker] = true;
  function refresh() {
    if (document.hidden) return;
    const tick = Date.now();
    for (const img of document.querySelectorAll("img[data-episteme]")) {
      const url = new URL(img.src, document.baseURI);
      if (url.origin !== origin || url.pathname !== "/api/badge") continue;
      // Skip offscreen badges in long lists. Refresh them as they come into view.
      const box = img.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) continue;
      if (tick - Number(url.searchParams.get("t")) < 55000) continue;
      url.searchParams.set("t", tick);
      img.src = url.href;
    }
  }
  setInterval(refresh, 60000);
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) refresh();
  });
  let pending = false;
  window.addEventListener(
    "scroll",
    () => {
      if (!pending)
        setTimeout(() => {
          pending = false;
          refresh();
        }, 300);
      pending = true;
    },
    { passive: true },
  );
})();
