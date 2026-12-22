import { embed } from "./badge-embed.js";
const previewPort = new URL(import.meta.url).searchParams.get("preview");
if (
  location.hostname === "127.0.0.1" &&
  previewPort &&
  location.port !== previewPort
) {
  const next = new URL(location.href);
  next.port = previewPort;
  location.replace(next);
}
const panel = document.querySelector("[data-statement]");
if (panel) {
  const messages = {
    open: [
      "Independent review open",
      "No independent finding has been published for this exact comparison.",
    ],
    reviewed: [
      "Independently reviewed",
      "Reviewers checked the pinned statement comparison. This does not certify the whole proof.",
    ],
    disputedNewer: [
      "Disputed · newer revision available",
      "The objection applies to this version. Review the newer version separately.",
    ],
    disputed: [
      "Statement disputed",
      "An objection remains open for this comparison.",
    ],
    newer: [
      "New revision available",
      "This page preserves the original version. Its findings do not carry over.",
    ],
    unavailable: [
      "Status unavailable",
      "Check again before relying on an earlier review.",
    ],
  };
  async function update() {
    const url = "/api/badge?key=" + panel.dataset.statement + "&format=json";
    let status;
    try {
      const response = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      status = await response.json();
      if (!Object.hasOwn(messages, status.state)) throw Error();
    } catch {
      status = { state: "unavailable" };
    }
    const [title, description] = messages[status.state];
    panel.querySelector("strong").textContent = title;
    panel.querySelector("p").textContent = description;
    panel.querySelector("[data-newer]")?.remove();
    if (status.revision) {
      const next = document.createElement("a");
      next.dataset.newer = "";
      next.href = status.revision;
      next.textContent = "Open newer revision ↗";
      panel.append(next);
    }
    const link = panel.querySelector("a");
    link.href = status.evidence || url;
    link.textContent = status.evidence
      ? status.state === "newer"
        ? "Open newer revision ↗"
        : "Read the evidence ↗"
      : "Current status (JSON)";
  }
  update();
  setInterval(() => {
    if (!document.hidden) update();
  }, 60000);
}
const $ = (id) => document.getElementById("badge" + id);
async function copy(field, button, label) {
  try {
    await navigator.clipboard.writeText(field.value);
    button.textContent = "Copied";
    setTimeout(() => {
      if (button.textContent === "Copied") button.textContent = label;
    }, 1600);
  } catch {
    field.focus();
    field.select();
    button.textContent = "Select and copy";
  }
}
const request = document.querySelector("[data-copy-request]");
if (request)
  request.onclick = () =>
    copy(
      document.querySelector("textarea[aria-label='Review request']"),
      request,
      "Copy review request",
    );
if ($("Source"))
  setup().catch(() => {
    $("Error").textContent =
      "Could not load public records. Reload to try again.";
    $("Output").hidden = true;
  });

async function setup() {
  const choices = await (await fetch("/badges/choices.json")).json();
  const picker = $("Source"),
    input = $("URL"),
    format = $("Format"),
    code = $("Code");
  picker.replaceChildren(
    new Option("Choose a record…", ""),
    ...choices.map((c) => new Option(c.name, c.path)),
  );
  picker.disabled = false;
  const origin = location.origin;
  const production = "https://episteme.nshipyard.com";
  let selected;
  function render(item) {
    selected = item;
    picker.value = item?.path || "";
    $("Output").hidden = !item;
    $("Pin").hidden = !item?.id;
    $("Target").textContent = "";
    $("Error").textContent = item
      ? ""
      : "No matching public record. Check the version or choose a record above.";
    if (!item) {
      code.value = "";
      $("Link").removeAttribute("href");
      return;
    }
    const key =
      item.id || item.key || (item.dynamic ? item.path.split("/")[3] : null);
    $("Live").hidden = !key || format.value !== "HTML";
    const snippet = embed(
      origin,
      item.path,
      key,
      !!item.id,
      $("Live").querySelector("input").checked,
    );
    const { image, href, alt } = snippet;
    $("Target").textContent =
      item.name +
      (item.id ? " · Pinned revision " + item.revision.slice(0, 8) : "");
    $("Link").href = href;
    $("Art").toggleAttribute("data-episteme", !!key);
    $("Art").src = image;
    $("Art").alt = alt;
    code.value = snippet[format.value];
    $("Copy").textContent = "Copy " + format.value;
    $("Message").textContent = ["localhost", "127.0.0.1", "[::1]"].includes(
      location.hostname,
    )
      ? "Local preview · These links work on this computer only."
      : "";
  }
  function lookup(raw) {
    const found = choices.find((c) => c.id === raw || c.path === raw);
    if (found) return found;
    let url;
    try {
      url = new URL(raw);
    } catch {
      return;
    }
    if (
      url.origin === "https://github.com" &&
      /^#L[1-9]\d*(-L[1-9]\d*)?$/.test(url.hash)
    )
      url.hash = "";
    if (url.username || url.password || url.hash || url.search) return;
    if ([production, origin].includes(url.origin)) {
      const path = url.pathname.replace(/\/?$/, "/");
      if (
        /^\/research\/p\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\/$/.test(
          path,
        )
      )
        return { dynamic: true, path };
      return choices.find((c) => c.path === path);
    }
    return choices.find((c) => c.partner === url.href || c.source === url.href);
  }
  let requestNumber = 0;
  async function choose(raw) {
    const current = ++requestNumber;
    const item = lookup(raw.startsWith("/research/p/") ? origin + raw : raw);
    if (!item?.dynamic) return render(item);
    render(null);
    $("Error").textContent = "Checking public record…";
    try {
      const res = await fetch(item.path, {
        redirect: "error",
        credentials: "omit",
        cache: "no-store",
      });
      if (!res.ok || res.headers.get("X-Robots-Tag")?.includes("noindex"))
        throw Error();
      const doc = new DOMParser().parseFromString(
        await res.text(),
        "text/html",
      );
      const name = doc.querySelector('meta[name="citation_title"]')?.content;
      if (
        !name ||
        doc.querySelector('meta[property="og:url"]')?.content !==
          production + item.path
      )
        throw Error();
      if (current === requestNumber) render({ ...item, name });
    } catch {
      if (current === requestNumber) render(null);
    }
  }
  picker.onchange = () => {
    input.value = "";
    choose(picker.value);
  };
  input.oninput = () => choose(input.value.trim());
  $("Live").onchange = format.onchange = () => render(selected);
  $("Copy").onclick = () => copy(code, $("Copy"), "Copy " + format.value);
  code.onclick = () => code.select();
  function init() {
    const key = location.hash.slice(1);
    input.value = "";
    choose(key || choices[0].path);
  }
  window.addEventListener("hashchange", init);
  init();
}
