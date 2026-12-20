import {
  checkExcerpt,
  fileLocation,
  readSource,
} from "../public/source-pin.js";
import { canonical, hash } from "./archive.js";

function requireSource(ok, message, status = 422) {
  if (!ok) throw Object.assign(Error(message), { status });
}

export async function sourceBytes(body, cached, get = fetch) {
  try {
    checkExcerpt(body);
  } catch (e) {
    requireSource(false, e.message);
  }
  const pin = body.archive;
  if (!pin) return null;
  let bytes = cached;
  if (!bytes) {
    let source;
    try {
      source = await readSource(pin.url, get);
    } catch {
      requireSource(
        false,
        "Cannot archive the pinned public file. Check availability and the 16 MiB limit.",
      );
    }
    requireSource(
      canonical(source.archive) === canonical(pin),
      "Full source pin mismatch.",
    );
    bytes = Buffer.from(source.bytes);
  }
  requireSource(
    bytes.length === pin.bytes && hash(bytes) === pin.sha256,
    "Archive size or SHA-256 mismatch.",
  );
  if (fileLocation(pin.url).pdf) {
    requireSource(
      bytes.subarray(0, 5).toString() === "%PDF-",
      "Expected a PDF.",
    );
  } else {
    let text;
    try {
      text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
        bytes,
      );
    } catch {
      requireSource(false, "Archive must be UTF-8 text or PDF.");
    }
    const normalized = text.replace(/\r\n?/g, "\n");
    const excerpt = body.sourceText.replace(/\r\n?/g, "\n");
    requireSource(
      normalized.includes(excerpt),
      "The excerpt is absent from the archived source.",
    );
    if (normalized !== excerpt)
      requireSource(
        body.theorem && body.omissions?.includes(pin.url),
        "Disclose omissions and the archived source URL.",
      );
    if (body.theorem && pin.url.endsWith(".lean")) {
      const declarations = Array.from(
        excerpt.matchAll(
          /^[ \t]*(?:@\[[^\n]*?\]\s*)?(?:(?:protected|private|noncomputable)\s+)*(?:theorem|lemma)\s+([^\s:(]+)/gm,
        ),
        (m) => m[1],
      );
      requireSource(
        declarations.includes(body.theorem),
        "Include the selected Lean declaration in the excerpt.",
      );
    }
  }
  return bytes;
}

// Authorize every chunk by the same capability as the associated review or draft.
export async function sourceChunk(b, one) {
  const { offset = 0, publicId, token, preview } = b;
  requireSource(
    Number.isSafeInteger(offset) && offset >= 0 && offset < 16777216,
    "Invalid source offset.",
  );
  const published =
    typeof publicId === "string" && /^[a-f0-9-]{36}$/.test(publicId);
  requireSource(
    published || (typeof token === "string" && /^[a-f0-9]{64}$/.test(token)),
    "Missing review link.",
    404,
  );
  const row = await one(
    `SELECT s.digest,octet_length(s.content) AS bytes,substring(s.content from $2::int for 393216) AS chunk FROM paper_sources s
   ${
     preview === true && !published
       ? "JOIN paper_drafts d ON d.token=s.draft WHERE d.token=$1 AND d.created>now()-interval '24 hours'"
       : "JOIN papers p ON p.id=s.paper WHERE p.expires>now() AND " +
         (published
           ? "p.id::text=$1 AND p.published_at IS NOT NULL AND p.delisted_at IS NULL"
           : "p.reader=$1")
   }`,
    published ? publicId : token,
    offset + 1,
  );
  requireSource(row && offset < row.bytes, "Source unavailable.", 404);
  return {
    sha256: row.digest,
    bytes: row.bytes,
    chunk: row.chunk.toString("base64"),
  };
}
