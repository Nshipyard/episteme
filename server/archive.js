import { createHash, sign, verify } from "node:crypto";
import fs from "node:fs";
export const hash = (x) => createHash("sha256").update(x).digest("hex");
export function canonical(x) {
  if (Array.isArray(x)) return "[" + x.map(canonical).join(",") + "]";
  if (x && typeof x === "object")
    return (
      "{" +
      Object.keys(x)
        .sort()
        .map((k) => JSON.stringify(k) + ":" + canonical(x[k]))
        .join(",") +
      "}"
    );
  if (typeof x === "number" && !Number.isSafeInteger(x))
    throw Error("integer expected");
  if (x === undefined) throw Error("missing");
  return JSON.stringify(x);
}
function put(p, bytes) {
  try {
    fs.writeFileSync(p, bytes, { flag: "wx", flush: true });
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
  }
  if (fs.readFileSync(p, "utf8") !== bytes)
    throw Error("fork or damaged object");
}
export function restore(dir, pub, expected = null) {
  let parent = null,
    events = [],
    heads = [],
    members = [],
    seen = new Set(),
    n = 0;
  const files = fs.readdirSync(dir).filter((f) => /^batch-\d+.json$/.test(f));
  for (; n < files.length; n++) {
    const raw = fs.readFileSync(dir + "/batch-" + (n + 1) + ".json", "utf8"),
      { manifest: m, signature } = JSON.parse(raw);
    if (
      m.parent !== parent ||
      m.batch !== n + 1 ||
      m.policy !== 1 ||
      !m.objects.length ||
      !verify(
        null,
        Buffer.from(canonical(m)),
        pub,
        Buffer.from(signature, "base64"),
      )
    )
      throw Error("invalid checkpoint");
    members.push("batch-" + (n + 1) + ".json");
    for (const id of m.objects) {
      if (!/^[a-f0-9]{64}$/.test(id)) throw Error("bad digest");
      members.push(id + ".json");
      heads.push(hash(raw));
      const bytes = fs.readFileSync(dir + "/" + id + ".json");
      if (hash(bytes) !== id) throw Error("tampering");
      const e = JSON.parse(bytes);
      if (e.sequence !== events.length + 1 || seen.has(e.id))
        throw Error("duplicate or gap");
      seen.add(e.id);
      events.push(e);
    }
    parent = hash(raw);
  }
  if (expected && expected !== parent)
    throw Error("missing or unexpected head");
  return { parent, events, n, heads, members };
}
export function publish(dir, rows, key, pub, crash = () => {}) {
  fs.mkdirSync(dir, { recursive: true });
  let { parent, events, n } = restore(dir, pub);
  const seen = new Map(events.map((e) => [e.id, e]));
  let objects = [];
  for (const row of rows) {
    if (seen.has(row.id)) {
      if (
        canonical({ ...row, sequence: seen.get(row.id).sequence }) !==
        canonical(seen.get(row.id))
      )
        throw Error("id conflict");
      continue;
    }
    let event = { ...row, sequence: events.length + objects.length + 1 };
    let raw = canonical(event),
      id = hash(raw);
    put(dir + "/" + id + ".json", raw);
    seen.set(row.id, event);
    objects.push(id);
  }
  if (!objects.length) return parent;
  crash("payload");
  const manifest = { batch: n + 1, parent, objects, policy: 1 };
  const signature = sign(null, Buffer.from(canonical(manifest)), key).toString(
    "base64",
  );
  if (
    !verify(
      null,
      Buffer.from(canonical(manifest)),
      pub,
      Buffer.from(signature, "base64"),
    )
  )
    throw Error("key mismatch");
  const raw = canonical({ manifest, signature });
  const tmp = dir + "/.stage-" + hash(raw);
  put(tmp, raw);
  try {
    fs.linkSync(tmp, dir + "/batch-" + (n + 1) + ".json");
  } finally {
    fs.unlinkSync(tmp);
  }
  crash("manifest");
  return restore(dir, pub, hash(raw)).parent;
}
