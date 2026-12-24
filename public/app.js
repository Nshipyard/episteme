import { copyReview } from "./review-auth.js";
import { cueNode } from "./review-cues.js";
import {datedCitation,validPriorArt} from "./protocol.js";
import { bibliography,authorPath } from "./bibliography.js";
import { wirePublication } from "./links.js";
import { validate, template } from "./protocol.js";
const $ = (id) => document.getElementById(id);
const inform = (msg) => {
  $("toast").textContent = msg;
  setTimeout(() => ($("toast").textContent = ""), 3000);
};
function store(form, key) {
  key = "episteme:" + key;
  try {
    for (const [k, v] of Object.entries(
      JSON.parse(localStorage.getItem(key) || "{}"),
    ))
      if (form.elements.namedItem(k)) form.elements.namedItem(k).value = v;
  } catch {}
  form.oninput = () => {
    try {
      localStorage.setItem(
        key,
        JSON.stringify(Object.fromEntries(new FormData(form))),
      );
    } catch {
      inform("Storage unavailable. Export before leaving.");
    }
  };
  form.onreset = () => {
    localStorage.removeItem(key);
    if ($("packet")) $("packet").hidden = true;
  };
}
function download(name, obj) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }),
  );
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
document.querySelectorAll("[data-copy]").forEach(
  (el) =>
    (el.onclick = async () => {
      try {
        await navigator.clipboard.writeText(
          el.dataset.copy === "module"
            ? location.href
            : el.dataset.copy === "url"
              ? location.origin + location.pathname
              : $(el.dataset.copy).value ?? $(el.dataset.copy).textContent,
        );
        inform("Copied");
      } catch {
        inform("Select the text and copy manually.");
      }
    }),
);
for (const button of document.querySelectorAll(".copyAgent")) {
  let timer;
  button.onclick = async () => {
    const line = button.previousElementSibling;
    const original = (button.dataset.original ||= button.textContent);
    try {
      if (line.textContent.includes("**Reply Approve**")) {
        if (!await copyReview(line.textContent,button)) return;
      } else await navigator.clipboard.writeText(line.textContent);
      clearTimeout(timer);
      button.textContent = "Copied";
      if (button.id === "copyAgent" && $("handoffStatus"))
        $("handoffStatus").textContent = "Paste in your chat, read the draft, then reply Approve to publish and get the link.";
      timer = setTimeout(() => (button.textContent = original), 2200);
    } catch {
      const r = document.createRange();
      r.selectNodeContents(line);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(r);
      inform("Text selected. Use your device’s Copy action.");
    }
  };
}
const author = $("author");
if (author) {
  store(author, "draft");
  author.onsubmit = (e) => e.preventDefault();
  const values = () => Object.fromEntries(new FormData(author));
  const edited = () => Object.values(values()).some(Boolean);
  const openEditor = () => {
    $("editor").hidden = false;
    $("editor").scrollIntoView({ block: "start" });
  };
  $("manual").onclick = () => {
    openEditor();
    $("argument").focus({ preventScroll: true });
  };
  if (edited()) {
    $("editor").hidden = false;
    $("manual").textContent = "Resume draft →";
    render();
  }
  function parsePacket(text) {
    $("parseIssue").textContent = "";
    let v;
    try {
      v = JSON.parse(
        text
          .trim()
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/\s*```$/, ""),
      );
    } catch {
      throw Error(
        "The JSON isn’t complete. Paste the entire object, including the braces.",
      );
    }
    if (!v || v.version !== 1 || v.status !== "No review yet")
      throw Error(
        "Use a proof step packet. Reviewer reports belong on the task page.",
      );
    const keys = Object.keys(values());
    for (const k of keys)
      if (typeof v[k] !== "string" || v[k].length > $(k).maxLength)
        throw Error(
          "Check the " +
            k +
            " field. It needs text within " +
            $(k).maxLength +
            " characters.",
        );
    if (Object.keys(v).length !== keys.length + 2)
      throw Error("Unexpected fields. Use the exact author schema.");
    if (edited() && !confirm("Replace the local draft with this packet?"))
      return;
    for (const k of keys) $(k).value = v[k];
    $("raw").value = "";
    author.dispatchEvent(new Event("input"));
    openEditor();
    render();
    $("packet").focus({ preventScroll: true });
  }
  async function load(f) {
    try {
      if (!f || f.size > 200000)
        throw Error("Choose an Episteme JSON packet under 200 KB.");
      parsePacket(await f.text());
    } catch (err) {
      $("parseIssue").textContent = err.message;
    } finally {
      $("loadDraft").value = "";
    }
  }
  $("loadDraft").onchange = (e) => load(e.target.files[0]);
  $("drop").ondragover = (e) => {
    e.preventDefault();
    $("drop").classList.add("drag");
  };
  $("drop").ondragleave = () => $("drop").classList.remove("drag");
  $("drop").ondrop = (e) => {
    e.preventDefault();
    $("drop").classList.remove("drag");
    load(e.dataTransfer.files[0]);
  };
  $("importText").onclick = () => {
    try {
      parsePacket($("raw").value);
    } catch (err) {
      $("parseIssue").textContent = err.message;
    }
  };
  function render() {
    const v = values();
    $("packet").hidden = false;
    $("previewTitle").textContent = v.question || "What needs checking?";
    $("previewScope").textContent = v.assumptions || "Assumptions unspecified";
    for (const key of ["argument", "step", "conclusion", "source"])
      $("preview" + key[0].toUpperCase() + key.slice(1)).textContent =
        v[key] || "Unspecified";
    const missing = [
      "argument",
      "step",
      "conclusion",
      "assumptions",
      "question",
    ].filter((k) => !v[k].trim());
    $("missing").textContent = missing.length
      ? "Still needed — " + missing.join(", ")
      : "Ready to export.";
  }
  author.addEventListener("input", () => {
    if (!$("packet").hidden) render();
  });
  $("preview").onclick = () => {
    render();
    $("packet").focus();
  };
  $("export").onclick = () =>
    download("episteme-draft", {
      version: 1,
      ...values(),
      status: "No review yet",
    });
  $("selectStep").onclick = () => {
    const a = $("argument"),
      s = a.value.slice(a.selectionStart, a.selectionEnd);
    if (!s) return inform("Select text in the argument first.");
    $("step").value = s;
    author.dispatchEvent(new Event("input"));
    $("step").focus();
  };
  $("sample").onclick = () => {
    if (
      Object.values(values()).some(Boolean) &&
      !confirm("Replace this local draft with the example?")
    )
      return;
    Object.entries({
      argument:
        "Let x be real. Cancel the radical with the square to get √(x²) = x.",
      assumptions: "x is real",
      step: "Cancel the radical with the square.",
      conclusion: "√(x²) = x",
      question: "Does this step require x ≥ 0?",
      source: "",
    }).forEach(([k, v]) => ($(k).value = v));
    author.dispatchEvent(new Event("input"));
    openEditor();
    render();
  };
}
async function loadPublicReviews() {
  const section=$("openReviews");
  if(!section) return;
  const res=await fetch("/api/network",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({op:"publicPapers"})});
  if(!res.ok) throw Error("Research index unavailable");
  const {papers}=await res.json();
  const home=!$("search");
  const heading=document.createElement("h2");
  heading.textContent=home?"Open for outside review":"Public paper reviews";
  section.append(heading);
  const list=home?papers.filter(p=>p.checks<2*p.steps).slice(0,3):papers;
  for(const p of list){
    const row=document.createElement("div"),a=document.createElement("a"),meta=document.createElement("small");
    row.className="result";
    const {authors}=bibliography(p);
    row.dataset.search=[p.title,p.version,p.authors,...authors.map(a=>a.name)].join(" ");
    row.dataset.group="published";
    row.dataset.state=p.checks<2*p.steps?"outside":"complete";
    row.dataset.outcomes=p.findings.join(" ");
    a.href="/research/p/"+p.publicId+"/";
    a.textContent=p.title;
    meta.textContent=p.version+(p.reviewCount ? " · "+p.reviewCount+" public review"+(p.reviewCount===1?"":"s") : "")+" · "+p.steps+" steps · "+p.checks+" of "+(2*p.steps)+" outside checks";
    row.append(cueNode("paper", "Paper"), a);
    if(authors.length){
      const line=document.createElement("p");
      line.className="cardByline";
      line.append("By ");
      authors.forEach((person,i)=>{
        const author=document.createElement("a");
        author.href=authorPath(person);author.textContent=person.name;
        if(i)line.append(", ");
        line.append(author);
      });
      row.append(line);
    }
    row.append(meta);
    const {findingNode}=await import("./findings.js");
    row.append(findingNode(p.findings));
    section.append(row);
  }
  section.hidden=!list.length;
}
const listing=loadPublicReviews().catch(()=>{
  if ($("openReviews") && $("search")) {
    $("openReviews").textContent="Public reviews are temporarily unavailable.";
    $("openReviews").hidden=false;
  }
});
if ($("search")) {
  const q = $("search"),
    filter = $("filter"),
    params = new URLSearchParams(location.search);
  q.value = params.get("q") || "";
  const sources = $("sourceMatches");
  let corpus, loading;
  let limit = 25;
  const reviewFilter = $("reviewFilter");
  const display = () => {
    let publicCount = 0;
    let count = 0,
      needle = q.value.trim().toLowerCase(),
      group = filter.value;
    const match = (s) =>
      needle.split(/\s+/).every((w) => s.toLowerCase().includes(w));
    document.querySelectorAll("[data-search]").forEach((el) => {
      el.hidden =
        !!(
          reviewFilter.value &&
            (el.dataset.outcomes ? !(el.dataset.state===reviewFilter.value || el.dataset.outcomes.split(" ").includes(reviewFilter.value) || (reviewFilter.value==="agent" && /supported|gap|uncertain|counterexample/.test(el.dataset.outcomes))) : reviewFilter.value === "human"
            ? el.dataset.human !== "true"
            : el.dataset.state !== reviewFilter.value &&
              el.dataset.finding !== reviewFilter.value)
        ) ||
        !!(group && group !== el.dataset.group) ||
        !match(el.dataset.search);
      if (!el.hidden) el.dataset.group === "published" ? publicCount++ : count++;
    });
    if ($("openReviews")?.querySelector("h2")) $("openReviews").hidden=!publicCount;
    $("papers").replaceChildren();
    const sourceOnly = group === "index";
    const includeSources = sourceOnly || (!group && needle && !reviewFilter.value);
    if (includeSources && !loading) {
      loading = fetch("/corpus.json")
        .then((r) => {
          if (!r.ok) throw Error();
          return r.json();
        })
        .then((data) => { corpus = data; })
        .catch(() => { corpus = null; })
        .then(display);
    }
    const rows = includeSources && corpus
      ? corpus.filter(([id]) => match(id.replaceAll("-", " ") + " OpenAI Math"))
      : [];
    sources.hidden = !rows.length;
    sources.querySelector("summary").textContent =
      "Source papers · " + rows.length;
    if (sources.open) {
      for (const [id] of rows.slice(0, limit)) {
        const a = document.createElement("a");
        a.className = "result";
        a.href = $("papers").dataset.base + encodeURIComponent(id);
        a.textContent = id.replaceAll("-", " ") + " ↗";
        $("papers").append(a);
      }
    }
    const sourceStatus = includeSources && !corpus
      ? corpus === null ? "Source papers unavailable." : "Searching source papers…"
      : "";
    $("count").textContent = [
      publicCount && publicCount + (publicCount === 1 ? " public review" : " public reviews"),
      count && count + (count === 1 ? " review question" : " review questions"),
      sourceStatus,
      rows.length && !publicCount && !count && !sourceOnly && "No matching reviews or questions.",
    ].filter(Boolean).join(" · ") || (rows.length ? "" : "No matches. Try a shorter term or clear the filter.");
    $("count").hidden = !$("count").textContent;
    $("more").hidden = rows.length <= limit;
  };
  sources.ontoggle = display;
  q.oninput = reviewFilter.onchange = filter.onchange = () => {
    limit = 25;
    const sourceOnly = filter.value === "index";
    if (sourceOnly) reviewFilter.value = "";
    reviewFilter.disabled = sourceOnly;
    sources.open = sourceOnly;
    display();
  };
  $("more").onclick = () => {
    limit += 25;
    display();
  };
  reviewFilter.value = params.get("status") || "";
  display();
  listing.then(display);
}
if ($("notes")) store($("notes"), location.pathname + ":notes");
if ($("task")) {
  const b = JSON.parse($("task").textContent);
  let current;
  wirePublication(() => current);
  const form = $("reply");
  if (form) {
    store(form, b.id + ":reply");
    const syncDisclosures = () => {
      const outcome=form.elements.outcome.value;
      for(const [name,active] of Object.entries({witness:outcome==="counterexample",artifact:["checked implication","reproduction"].includes(outcome)})){
        const input=form.elements[name];
        input.disabled=input.hidden=input.previousElementSibling.hidden=!active;
        input.required=active;
      }
      form.elements.priorArt.required=outcome==="already known";
      form.elements.artifact.type="url";
      form.elements.method.required = form.elements.kind.value !== "human";
      $("disclosures").open =
        form.elements.kind.value !== "human" ||
        form.elements.exposure.value === "prior results seen";
    };
    syncDisclosures();
    form.elements.outcome.addEventListener("change",syncDisclosures);
    form.elements.kind.addEventListener("change", syncDisclosures);
    async function previewMath() {
      const out = $("mathPreview");
      const { typeset } = await import("./typeset.js");
      out.textContent = form.elements.evidence.value;
      out.hidden = !out.textContent.includes("$");
      if (!out.hidden) typeset(out);
    }
    form.elements.evidence.addEventListener("input", previewMath);
    form.addEventListener("reset", () =>
      queueMicrotask(() => {
        syncDisclosures();
        previewMath();
      }),
    );
    previewMath();
    function invalidate() {
      form.querySelectorAll(".fieldError").forEach(n=>n.remove());
      $("saveReport").hidden = true;
      current = null;
      $("feedback").textContent = "";
    }
    form.addEventListener("input", invalidate);
    form.addEventListener("reset", invalidate);
    document.querySelector('a[href="#response"]').onclick = () => {
      $("response").open = true;
    };
    function reveal() {
      if (["#response", "#versions"].includes(location.hash)) {
        const detail = $(location.hash.slice(1));
        detail.open = true;
        detail.scrollIntoView();
      }
    }
    reveal();
    window.addEventListener("hashchange", reveal);
    form.onsubmit = (e) => {
      e.preventDefault();
      invalidate();
      let first;
      for (const input of form.elements) {
        if (input.disabled || !input.name) continue;
        const msg = input.required && !input.value.trim() ? "This field is required." :
          input.name==="artifact" && !/^https:\/\//.test(input.value) ? "Enter an HTTPS link." :
          input.name==="priorArt" && input.value.trim() && !validPriorArt(input.value) ? "Give a dated citation or one source | exact query per line after searched, none found." :
          input.name==="priorArt" && input.required && !datedCitation(input.value) ? "Give the publication and year." : input.validationMessage;
        if(!msg) continue;
        const error=document.createElement("small");
        error.className="fieldError";
        error.role="alert";
        error.textContent=msg;
        input.after(error);
        if(input.closest("details#disclosures")) $("disclosures").open=true;
        first ||= input;
      }
      if(first) return first.focus();
      const r = {
        ...template(b),
        ...Object.fromEntries(
          [...new FormData(form)].filter(([, v]) => v.trim()),
        ),
      };
      if (r.kind === "human" && !r.method) r.method = "Method not specified";
      const issue = validate(b, r);
      $("feedback").textContent =
        issue || "Ready to publish. Check all fields before confirming.";
      if (!issue) {
        current = r;
        $("saveReport").hidden = false;
      }
    };
    $("saveReport").onclick = () => {
      if (current) download(b.id + "-report", current);
    };
  }
  if ($("file")) {
    $("file").onchange = async (e) => {
      const file = e.target.files[0];
      current = null;
      $("reportText").textContent = "";
      try {
        if (!file || file.size > 65536)
          throw Error("Select a JSON file up to 64 KiB.");
        const r = JSON.parse(await file.text());
        if ($("file").files[0] !== file) return;
        const issue = validate(b, r);
        if (issue) throw Error(issue);
        current = r;
        $("reportText").textContent = JSON.stringify(r, null, 2);
        $("feedback").textContent =
          "Valid format and target. Local preview only. No submission made.";
      } catch (err) {
        $("feedback").textContent = "Rejected. " + err.message;
      }
    };
  }
}
if ($("modules")) {
  const { files } = await fetch("/modules.json").then((r) => r.json());
  const pick = $("moduleName");
  for (const name of Object.keys(files)) pick.add(new Option(name, name));
  function show() {
    const name = decodeURIComponent(location.hash.slice(1));
    pick.value = Object.hasOwn(files, name) ? name : "Main";
    const file = files[pick.value],
      links = $("imports");
    links.replaceChildren();
    const source = $("moduleSource");
    source.href =
      source.dataset.base + pick.value.replaceAll(".", "/") + ".lean";
    $("external").textContent = file.external.length
      ? "Outside this folder — " + file.external.join(", ")
      : "No direct external imports detected.";
    for (const dep of file.imports) {
      const a = document.createElement("a");
      a.href = "#" + dep;
      a.textContent = dep;
      a.className = "result";
      links.append(a);
    }
    if (!file.imports.length)
      links.textContent = "No further imports detected in this folder.";
  }
  pick.onchange = () => (location.hash = pick.value);
  window.addEventListener("hashchange", show);
  show();
}
const map = document.querySelector("[data-graph]");
if (map) {
  const nodes = Array.from(map.querySelectorAll("[data-node]"));
  const graph = map.querySelector(".argumentMap[data-stacked]");
  if (graph) {
    const layouts = Array.from(map.querySelectorAll("[data-stacked]"), element => {
      const attr = element === graph ? "viewBox" : element.hasAttribute("data-node") ? "transform" : "d";
      return {element, attr, wide: element.getAttribute(attr)};
    });
    let stacked = false;
    new ResizeObserver(([entry]) => {
      const narrow = entry.contentRect.width < 535;
      if (narrow === stacked) return;
      stacked = narrow;
      graph.classList.toggle("stacked", stacked);
      for (const {element, attr, wide} of layouts)
        element.setAttribute(attr, stacked ? element.dataset.stacked : wide);
    }).observe(map);
  }
  const show = () => {
    const id =
      nodes.find((x) => x.dataset.node === location.hash.slice(1))?.dataset
        .node || map.dataset.graph;
    for (const n of nodes)
      n.setAttribute("aria-current", String(n.dataset.node === id));
    for (const item of document.querySelectorAll("[data-inspect]"))
      item.hidden = item.dataset.inspect !== id;
  };
  show();
  addEventListener("hashchange", show);
}

if (
  $("userNav") &&
  document.cookie.split("; ").includes("__Host-epimember=1")
) {
  const account = document.createElement("a");
  account.href = "/account/";
  account.className = "btn small";
  account.textContent = "My account";
  $("userNav").replaceChildren(account);
}

if ($("network")) {
  for (const item of document.querySelectorAll("#userNav a")) {
    if (["/login/", "/signup/"].includes(item.pathname))
      item.search = "?next=connect";
  }
}
const mainNav = document.querySelector("header nav");
if (mainNav) {
  const menu = document.createElement("button");
  menu.id = "navToggle";
  menu.type = "button";
  mainNav.id = "primaryNav";
  menu.setAttribute("aria-controls", mainNav.id);
  const setMenu = (open) => {
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menu.textContent = open ? "×" : "";
    mainNav.classList.toggle("expanded", open);
  };
  setMenu(false);
  menu.onclick = () => setMenu(menu.getAttribute("aria-expanded") !== "true");
  mainNav.before(menu);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && mainNav.classList.contains("expanded")) {
      setMenu(false);
      menu.focus();
    }
  });
}

if (document.querySelector("[data-math]"))
  import("./typeset.js").then(({ typeset }) =>
    document.querySelectorAll("[data-math]").forEach(typeset),
  );

// Archived executor text is never treated as proof of a GitHub identity.
for (const slot of document.querySelectorAll(".reviewOperator[data-member]")) {
  const { member, offer } = slot.dataset;
  import("./avatar.js").then(({ contributor }) => {
    const owner = contributor(member, offer);
    slot.replaceWith(owner);
    const author = "Episteme contributor " + member;
    const fields = document.querySelectorAll("#reportCitation,#reportBib");
    if (fields.length) {
      const update = () => {
        const name = owner.querySelector("a")?.title;
        if (!name || !/^@[a-zA-Z0-9-]+$/.test(name)) return;
        for (const field of fields) field.value = field.value.replace(author, name);
      };
      new MutationObserver(update).observe(owner,{childList:true});
      update();
    }
  });
}

// Delegate so badges added after the page loads get the same explanation.
const findingTip = document.createElement("div");
findingTip.className = "findingTip";
findingTip.setAttribute("role", "tooltip");
function showFindingTip(event) {
  const badge = event.target.closest(".finding[aria-description]");
  if (!badge || badge.contains(event.relatedTarget)) return;
  findingTip.textContent = badge.getAttribute("aria-description");
  document.body.append(findingTip);
  const rect = badge.getBoundingClientRect();
  const { width, height } = findingTip.getBoundingClientRect();
  const left = rect.left + (rect.width - width) / 2;
  findingTip.style.left = Math.max(12, Math.min(left, document.documentElement.clientWidth - width - 12)) + "px";
  findingTip.style.top = (rect.top > height + 16 ? rect.top - height - 8 : rect.bottom + 8) + "px";
}
for (const event of ["mouseover", "focusin"])
  document.addEventListener(event, showFindingTip);
for (const event of ["mouseout", "focusout"])
  document.addEventListener(event, (e) => {
    const badge = e.target.closest(".finding");
    if (badge && !badge.contains(e.relatedTarget)) findingTip.remove();
  });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") findingTip.remove();
});
window.addEventListener("scroll", () => findingTip.remove(), true);
window.addEventListener("resize", () => findingTip.remove());

async function authorProfile(root) {
  const query=new URLSearchParams(location.search);
  const [curated,live]=await Promise.all([
    fetch("/curated-papers.json").then(r=>r.json()),
    fetch("/api/network",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({op:"publicPapers"})}).then(r=>r.json()).catch(()=>null)
  ]);
  const works = new Map();
  for (const paper of [...curated, ...(live?.papers || [])]) {
    const { authors, spectral, pdf } = bibliography(paper);
    const person = authors.find(a => query.get("orcid")
      ? a.orcid === query.get("orcid")
      : !a.orcid && a.name === query.get("name"));
    if (!person) continue;
    const href = paper.group ? "/research/" + paper.group + "/" : "/research/p/" + paper.publicId + "/";
    // Only the pinned spectral edition has known PDF and Typst aliases.
    const key = spectral ? pdf : JSON.stringify([paper.url || href, paper.version, paper.title]);
    if (!works.has(key)) works.set(key, { paper, person, reviews: new Map() });
    works.get(key).reviews.set(href, paper.group ? "Curated review" : "Community review");
  }
  root.replaceChildren();
  const add = (tag, text, parent = root) => {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.append(element);
    return element;
  };
  if (!works.size) { add("h1","No public works found"); return; }
  const {name,orcid} = works.values().next().value.person;
  document.title=name+" · Episteme";
  add("span","Author profile").className="label";
  add("h1",name);
  if(orcid)add("a","ORCID "+orcid+" ↗").href="https://orcid.org/"+orcid;
  add("small",orcid?"ORCID and affiliations are supplied with submissions. Ownership has not been authenticated.":"Grouped by exact byline. Different authors may share this name.");
  add("h2","Public reviews");
  const list = add("div", "");
  for (const { paper, person, reviews } of works.values()) {
    const row = add("article", "", list);
    row.className = "result";
    const title = add("h3", "", row);
    if (reviews.size === 1) add("a", paper.title, title).href = reviews.keys().next().value;
    else title.textContent = paper.title;
    add("small", [person.affiliation, paper.version].filter(Boolean).join(" · "), row);
    if (reviews.size > 1) {
      const links = add("div", "", row);
      links.className = "row";
      for (const [href, label] of reviews) add("a", label, links).href = href;
    }
  }
  if(!live?.papers)add("p","Some public reviews could not be loaded.");
}
if($("authorProfile"))authorProfile($("authorProfile")).catch(()=>{$("authorProfile").textContent="Author profile unavailable."});
