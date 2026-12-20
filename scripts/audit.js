// Never execute repository files. Imported files are evidence only.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import { begin, checkAudit, paths } from "../server/audits.js";
import { readSource, archiveLimit } from "../public/source-pin.js";
import { hash } from "../server/archive.js";
const [action, input, dir, url] = process.argv.slice(2);
function read(digest) {
  assert(/^[a-f0-9]{64}$/.test(digest), "Invalid source digest");
  const bytes = readFileSync(join(dir, digest));
  assert.equal(hash(bytes), digest, "Changed file");
  return bytes;
}
if (action === "evidence") {
  const bytes = readFileSync(input);
  assert(
    bytes.length > 0 && bytes.length <= archiveLimit,
    "Expected 1 byte to 16 MiB",
  );
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const digest = hash(bytes);
  if (existsSync(join(dir, digest))) read(digest);
  else writeFileSync(join(dir, digest), bytes, { flag: "wx", mode: 0o600 });
  console.log(digest);
} else if (action === "start" || action === "add") {
  const { bytes, archive } = await readSource(url);
  const record = begin(input, url, bytes);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const path = join(dir, archive.sha256);
  if (existsSync(path)) read(archive.sha256);
  else writeFileSync(path, bytes, { flag: "wx", mode: 0o600 });
  if (action === "start") {
    writeFileSync(
      join(dir, archive.sha256 + ".json"),
      JSON.stringify(record, null, 2) + "\n",
      { flag: "wx", mode: 0o600 },
    );
    console.log(record.pin, paths[input]);
  } else console.log(record.pin);
} else if (action === "check") {
  const obj = JSON.parse(readFileSync(input, "utf8"));
  const rows = Array.isArray(obj) ? obj : [obj];
  assert(rows.length > 0, "No audits");
  const receipts = rows.map((row) => checkAudit(row, read));
  assert.equal(
    new Set(receipts.map((x) => x.source)).size,
    rows.length,
    "Duplicate audit",
  );
  console.log(JSON.stringify(receipts, null, 2));
} else
  throw Error(
    "Use start|add davis|left DIRECTORY PINNED_URL or evidence FILE DIRECTORY or check RECORD.json DIRECTORY",
  );
