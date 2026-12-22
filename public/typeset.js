import katex from "./katex.js";

// Treat the manuscript as text. Only explicitly delimited input is parsed as TeX.
// Legacy plain text uses a small vocabulary and stays available verbatim.
const named = {
  int: "int",
  sum: "sum",
  supp: "operatorname{supp}",
  sign: "operatorname{sign}",
  Re: "operatorname{Re}",
  Im: "operatorname{Im}",
  gain: "mathrm{gain}",
  forall: "forall",
  exists: "exists",
  "∩": "cap",
  "∪": "cup",
  infty: "infty",
  subset: "subset",
  "∫": "int",
  Σ: "sum",
  "∑": "sum",
  ℓ: "ell",
  "≤": "le",
  "≥": "ge",
  "≠": "ne",
  "⇒": "Rightarrow",
  "∀": "forall",
  "∃": "exists",
  "∈": "in",
  "∞": "infty",
  "…": "ldots",
  "±": "pm",
  "×": "times",
  "→": "to",
};
for (const [
  i,
  name,
] of "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi o pi rho varsigma sigma tau upsilon phi chi psi omega"
  .split(" ")
  .entries()) {
  if (name === "o") continue;
  named[String.fromCodePoint(945 + i)] = named[name] = name;
}
const subs = "₀₁₂₃₄₅₆₇₈₉ᵢₖₛₙₘ";
const supers = "⁰¹²³⁴⁵⁶⁷⁸⁹ᵏⁿ";
const command = /[A-Za-z]+|[α-ω∫Σ∑ℓ≤≥≠⇒∀∃∈∞…±×→∩∪]/gu;
function tex(raw) {
  let s = raw
    .replace(/\b([A-Z])(\d+)\b/g, "$1_{$2}")
    .replaceAll("−", "-")
    .replaceAll("<=", "≤")
    .replaceAll(">=", "≥")
    .replaceAll("!=", "≠")
    .replace(/\bd\((mu|nu|sigma)\)/g, "d $1")
    .replace(/\bd([μνσ])/g, "d $1")
    .replace(/\{x in /g, "{x ∈ ")
    .replace(/\.\.\./g, "…")
    .replace(/(?<!_)\{([^{}]+)\}/g, "\\{$1\\}")
    .replace(
      /[₀₁₂₃₄₅₆₇₈₉ᵢₖₛₙₘ]+/gu,
      (m) =>
        "_{" +
        [...m].map((c) => "0123456789iksnm"[subs.indexOf(c)]).join("") +
        "}",
    )
    .replace(
      /[⁰¹²³⁴⁵⁶⁷⁸⁹ᵏⁿ]+/gu,
      (m) =>
        "^{" +
        [...m].map((c) => "0123456789kn"[supers.indexOf(c)]).join("") +
        "}",
    )
    .replace(command, (m) =>
      Object.hasOwn(named, m) ? "\\" + named[m] + " " : m,
    )
    .replace(/\\int\s+P\s*d\s*/g, "\\int P\\,\\mathrm{d}")
    .replace(/\(([^()\/]{1,30})\)\/\(([^()\/]{1,30})\)/g, "\\frac{$1}{$2}")
    .replace(/(?<![\w.])(\d+)\/(\d+)(?![\w.])/g, "\\frac{$1}{$2}");
  return s;
}
function formula(parent, raw, math, block) {
  if (
    math.length > 700 ||
    /\\(?:def|gdef|let|newcommand|renewcommand|html|href|url|includegraphics|class|style|color|rule|raisebox|kern|vspace|hspace|verb)/.test(
      math,
    )
  )
    return parent.append(raw);
  const node = document.createElement("span");
  try {
    katex.render(math, node, {
      displayMode: block,
      trust: false,
      throwOnError: true,
      strict: "error",
      maxSize: 5,
      maxExpand: 100,
      output: "htmlAndMathml",
    });
    node.className = block ? "mathBlock" : "mathRun";
    node.title = raw;
    if (block) node.tabIndex = 0;
    parent.append(node);
  } catch {
    parent.append(raw);
  }
}
function plain(parent, text) {
  let group = "";
  function flush() {
    if (!group) return;
    const before = group.match(/^\s*/)[0];
    let core = group.slice(before.length).replace(/[\s,;:.?!]+$/, "");
    parent.append(before);
    if (
      core &&
      /[=<>_^+∫Σ∑ℓ≤≥≠⇒∀∃∈∞±×→α-ω₀-₉ᵢₖₛₙᵏⁿ]|\b(?:forall|exists)\b|∩|∪|[A-Za-z]\(|\d\/\d|^[[(].*,.*[\])]$|^[b-zA-HJ-Z]$|^(mu|nu|sigma)\)?$/.test(
        core,
      )
    ) {
      const block =
        (core.length > 31 && /[=<>≤≥∫]/.test(core)) ||
        (core.length > 20 && /[Σ∫]/.test(core));
      if (block && /[.,;:]$/.test(group)) core += group.at(-1);
      formula(parent, core, tex(core), block);
    } else parent.append(core);
    parent.append(group.slice(before.length + core.length));
    group = "";
  }
  const words =
    text.replace(/\{([a-z]) in /g, "{$1 ∈ ").match(/\s+|\S+/g) || [];
  for (const word of words) {
    if (/^\s+$/.test(word)) {
      if (word.includes("\n")) flush();
      group += word;
      continue;
    }
    const names = word.match(/[A-Za-z]+/g) || [];
    if (word === "∈" || (word === ":" && group.includes("∈"))) {
      group += word;
      continue;
    }
    if (
      word.length > 350 ||
      /[\\$]/.test(word) ||
      /^(?:a|I|in|on|at|is|of|to|as|if|it|or|by|an|be|no|so|we|do|up|RH)[.,:;?!]?$/i.test(
        word,
      ) ||
      names.some(
        (n) =>
          n.length > 1 &&
          !Object.hasOwn(named, n) &&
          !/^(?:[A-Z][a-zA-Z]|[a-z][A-Z])$/.test(n),
      )
    ) {
      flush();
      parent.append(word);
      continue;
    }
    if (group.length > 320) flush();
    group += word;
    if (/[.,;:!?]$/.test(word)) flush();
  }
  flush();
}
// Resolve only references verified against this edition. Never execute a
// manuscript preamble or carry its notation into unrelated papers.
function passageText(text, body) {
  // A selected excerpt can stop just before the display's closing delimiter.
  if (body?.sourceText && text.lastIndexOf("\\[") > text.lastIndexOf("\\]")) {
    const at = body.sourceText.indexOf(text);
    if (at >= 0 && /^\s*\\\]/.test(body.sourceText.slice(at + text.length)))
      text += "\\]";
  }
  if (body?.version === "0a7d702ba75db81ba09de7600adeefcd637588c1") {
    if (body.url?.endsWith("/The-abc-conjecture-December-11-2026/paper.pdf"))
      return text.replace(/\\rad\b/g, "\\operatorname{rad}");
    if (body.url?.endsWith("/The-extended-Riemann-hypothesis-for-Dedekind-zeta-functions-December-11-2026/paper.pdf"))
      return text.replaceAll("~\\ref{r:bound}", " 5.5").replaceAll("~\\ref{r:construction}", " 5.6");
  }
  if (body?.version !== "da599f2cecbc41da346df8a6f7af76ef37f27771" ||
      !body.url?.includes("/On-the-Birch-and-Swinnerton-Dyer-Conjecture-for-elliptic-curves-over-Q-December-19-2026/")) return text;
  return text.replaceAll("\\cite[Corollary~1.4]{I}", "[36, Corollary 1.4]")
    .replaceAll("\\eqref{mean:f}", "(2.8)").replaceAll("\\eqref{u:x}", "(2.5)")
    .replaceAll("\\Cref{st:15.1}", "Theorem 15.1")
    .replace(/\\rankan\b/g, "r_{\\mathrm{an}}");
}
// Translate a small subset of quoted Typst math. Never run manuscript code.
function typstMath(eq) {
  if (/[{}#]/.test(eq)) return null;
  const operators = {
    integral: "\\int", dif: "\\,\\mathrm{d}", exp: "\\exp", ell: "\\ell",
    sum: "\\sum", mu: "\\mu", nu: "\\nu", delta: "\\delta", sigma: "\\sigma",
    alpha: "\\alpha", beta: "\\beta", gamma: "\\gamma",
  };
  const math = eq
    .replace(/\bbb\(([A-Za-z])\)/g, "\\mathbb{$1}")
    .replace(/"([A-Za-z ]+)"/g, "\\mathrm{$1}")
    .replace(/\b([A-Za-z]+)\b|\b([A-Za-z]+)(?=_)/g, (word) =>
      Object.hasOwn(operators, word) ? operators[word] + " " : word,
    )
    .replace(/([_^])\(([a-zA-Z0-9 +\-]+)\)/g, "$1{$2}")
    .replaceAll(">=", "\\ge ")
    .replaceAll("<=", "\\le ");
  return math.includes('"') ? null : math;
}
export function typeset(node, body, { typst = false, literalProse = false } = {}) {
  const text = passageText(node.textContent, body);
  node.replaceChildren();
  const prose = (part) => literalProse ? node.append(part) : plain(node, part);
  let i = 0;
  for (const m of text.matchAll(
    /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\((.+?)\\\)|\$([^$\n]+?)\$/g,
  )) {
    prose(text.slice(i, m.index));
    const eq = m[1] || m[2] || m[3] || m[4];
    const convert = typst && m[4] && !eq.includes("\\");
    const math = convert ? typstMath(eq) : eq;
    const display = !!(m[1] || m[2] || (convert && /^\s.*\s$/.test(eq)));
    if (math === null) node.append(m[0]);
    else formula(node, m[0], math, display);
    i = m.index + m[0].length;
  }
  prose(text.slice(i));
}
