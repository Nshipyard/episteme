// Byte limits apply to the original file and the UTF-8 excerpt separately.
export const excerptLimit = 512 * 1024;
export const archiveLimit = 16 * 1024 * 1024;
const encoder = new TextEncoder();
export const sizeOf = (text) => encoder.encode(text).byteLength;
export async function sha256(bytes) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
}

// Never pass an author-controlled host, redirect or credential to the fetcher.
export function fileLocation(url) {
  const m =
    /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/blob\/([a-f0-9]{40})\/([\w./-]+)$/.exec(
      url,
    );
  if (m && !url.split("/").some((s) => s === "." || s === ".."))
    return {
      commit: m[2],
      raw: "https://raw.githubusercontent.com/" + m.slice(1).join("/"),
      pdf: /\.pdf$/i.test(m[3]),
    };
  const paper =
    /^https:\/\/arxiv\.org\/pdf\/(\d{4}\.\d{4,5}v[1-9]\d*)(?:\.pdf)?$/.exec(
      url,
    );
  if (paper)
    return {
      commit: paper[1],
      raw: "https://arxiv.org/pdf/" + paper[1],
      pdf: true,
    };
}
export async function readSource(url, get = fetch) {
  const location = fileLocation(url);
  if (!location)
    throw Error("Use a commit-pinned GitHub file or versioned arXiv PDF.");
  const response = await get(location.raw, {
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok || !response.body)
    throw Error("Cannot read the pinned public source.");
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > archiveLimit)
      throw Error("Full source exceeds the 16 MiB archive limit.");
    chunks.push(chunk);
  }
  if (!size) throw Error("The source file is empty.");
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  const archive = {
    url,
    commit: location.commit,
    bytes: size,
    sha256: await sha256(bytes),
  };
  return { archive, bytes };
}

export function checkExcerpt(body) {
  const { sourceText, archive, theorem, omissions, claim, url, version } = body;
  if (sourceText === undefined) return;
  if (sizeOf(sourceText) > excerptLimit)
    throw Error(
      "Excerpt exceeds 512 KiB. Select one theorem with its definitions and proof.",
    );
  if (sizeOf([claim, theorem, omissions].join("")) > 8192)
    throw Error("Claim, theorem and omissions exceed 8 KiB.");
  if (!archive) {
    if (
      theorem ||
      omissions ||
      fileLocation(url) ||
      /^(https:\/\/github\.com\/.*\/blob\/.*\.lean|https:\/\/arxiv\.org\/pdf\/)/i.test(
        url,
      )
    )
      throw Error("Include the pinned full source archive.");
    return;
  }
  const location = fileLocation(url);
  if (
    !location ||
    archive.url !== url ||
    location.commit !== archive.commit ||
    version !== archive.commit ||
    !Number.isInteger(archive.bytes) ||
    archive.bytes < 1 ||
    archive.bytes > archiveLimit ||
    !/^[a-f0-9]{64}$/.test(archive.sha256)
  )
    throw Error("Check the archive URL, revision, byte count and SHA-256.");
  if (
    archive.bytes > excerptLimit ||
    location.pdf ||
    theorem ||
    omissions ||
    sizeOf(sourceText) < archive.bytes
  ) {
    if (
      !theorem?.trim() ||
      !omissions?.includes(url) ||
      !omissions.replaceAll(url, "").trim()
    )
      throw Error(
        "Name the selected theorem and describe skipped material, including the archived source URL.",
      );
  }
}

export function sourceScope({ archive, theorem, omissions }) {
  return archive ? { archive, ...(theorem ? { theorem, omissions } : {}) } : {};
}
