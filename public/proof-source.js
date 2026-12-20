import { matchedRecord, enrichProof, erdosRecord } from "./erdos.js";
import { people } from "./bibliography.js";
import { checkExcerpt, excerptLimit, readSource } from "./source-pin.js";
export const draftLimit = excerptLimit;
export const requestLimit = 1280 * 1024;

export function checkDraft(body) {
  people(body.authors);
  checkExcerpt(body);
}

export function leanLink(url) {
  const m =
    /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/blob\/([\w.-]+)\/([\w./-]+\.lean)(?:#L\d+(?:-L\d+)?)?$/.exec(
      url,
    );
  if (
    !m ||
    url.length > 1000 ||
    url.split("/").some((x) => x === "." || x === "..")
  )
    return null;
  return { repo: m[1], ref: m[2], path: m[3] };
}

export async function importLean(url, get = fetch, select) {
  const file = leanLink(url);
  if (!file) throw Error("Use a public GitHub file link ending in .lean.");
  const { repo, ref, path } = file;
  const options = {
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  };
  let version = ref;
  if (!/^[0-9a-f]{40}$/.test(ref)) {
    const result = await get(
      `https://api.github.com/repos/${repo}/commits/${ref}`,
      options,
    );
    if (!result.ok)
      throw Error(
        "Cannot resolve this revision. Try a commit-pinned GitHub link.",
      );
    version = (await result.json()).sha;
    if (!/^[0-9a-f]{40}$/.test(version))
      throw Error("Invalid GitHub revision.");
  }
  const pinned = "https://github.com/" + repo + "/blob/" + version + "/" + path;
  const { archive, bytes } = await readSource(pinned, get);
  let sourceText = new TextDecoder("utf-8", {
    fatal: true,
    ignoreBOM: true,
  }).decode(bytes);
  let selection = {};
  if (bytes.length > draftLimit) {
    if (!select)
      throw Error(
        "Source exceeds 512 KiB. Select one theorem and disclose omissions. Full source " +
          pinned +
          " SHA-256 " +
          archive.sha256,
      );
    const chosen = await select(sourceText, archive);
    if (
      !chosen ||
      !sourceText.replace(/\r\n?/g, "\n").includes(chosen.sourceText) ||
      !chosen.omissions?.trim()
    )
      throw Error("Select an exact passage and describe omissions.");
    sourceText = chosen.sourceText;
    selection = {
      theorem: chosen.theorem,
      omissions: chosen.omissions + " " + pinned,
    };
  }
  if (
    Array.from(sourceText).length < 80 ||
    !sourceText.trim() ||
    sourceText.includes("\0")
  )
    throw Error("Supply a Lean text file with at least 80 characters.");
  const body = {
    title: path.split("/").at(-1).slice(0, 240),
    version,
    url: pinned,
    archive,
    ...selection,
    claim:
      "Review the declarations in this Lean file. Imported modules are external dependencies.",
    sourceText,
    steps: [],
  };
  if (body.theorem)
    body.claim = "Review " + body.theorem + " in the selected excerpt only.";
  const record = await matchedRecord(body);
  if (record) Object.assign(body, enrichProof(body, record));
  else {
    const heading = sourceText.match(/^# (.{1,220})$/m)?.[1];
    body.title = heading || "";
    if (erdosRecord(body.url))
      body.claim =
        "Source differs from the credited revision. Confirm the problem, theorem and attribution before requesting review.";
  }
  checkDraft(body);
  return body;
}

// Navigation only. Keep every line, including imports and comments, in source order.
// Prefer declaration boundaries. Split very long declarations into continuations.
export function leanSections(text) {
  const lines = text.split(/(?<=\n)/);
  const sections = [];
  let start = 0,
    depth = 0,
    name = "Source",
    length = 0;
  function close(end) {
    sections.push({ start: start + 1, end, name });
    start = end;
    length = 0;
  }
  lines.forEach((line, i) => {
    const head =
      !depth &&
      /^(?:(?:private|protected|noncomputable|unsafe|partial)\s+|@\[[^\]]*\]\s*)*(theorem|lemma|def|instance|example|structure|class|inductive|abbrev|axiom)\b\s*([^\s:({\[]*)/.exec(
        line,
      );
    if (head && (length >= 6000 || /^OMA\./.test(head[2]))) {
      if (i > start) close(i);
      name = head[1] + " " + head[2].slice(0, 80);
    } else if (length >= 12000) {
      close(i);
      name = "Continuation";
    } else if (head && name === "Source")
      name = head[1] + " " + head[2].slice(0, 80);
    length += line.length;
    let quoted = false;
    for (let j = 0; j < line.length; j++) {
      if (!depth && quoted && line[j] === "\\") {
        j++;
        continue;
      }
      if (!depth && line[j] === '"') quoted = !quoted;
      if (quoted) continue;
      if (!depth && line.startsWith("--", j)) break;
      if (line.startsWith("/-", j)) {
        depth++;
        j++;
      } else if (depth && line.startsWith("-/", j)) {
        depth--;
        j++;
      }
    }
  });
  if (start < lines.length) close(lines.length);
  return sections;
}
