const origin = "{{origin}}";
const image = document.querySelector("#embed img");
const events = new EventSource(origin + "/live/events");
function notify(message) {
  if (window.parent !== window)
    window.parent.postMessage({ type: "badge-demo", ...message }, origin);
}
events.onmessage = (event) => {
  const update = JSON.parse(event.data);
  image.onload = () => {
    image.alt = "Simulated Episteme badge · " + update.label;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      image.animate(
        [
          { boxShadow: "0 0 0 5px #579be077" },
          { boxShadow: "0 0 0 12px #579be000" },
        ],
        { duration: 850 },
      );
    notify(update);
  };
  image.onerror = () => notify({ state: "offline" });
  image.src = origin + "/live/badge.svg?event=" + update.seq;
};
events.onerror = () => notify({ state: "offline" });
