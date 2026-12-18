import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { claims, bundle } from "../data/claims.js";
import { hash, canonical } from "../server/archive.js";
import { restore } from "../server/archive.js";
const read = (f) => JSON.parse(fs.readFileSync("data/" + f + ".json"));
test("real paper corpus has distinct manifests, bounded counts and exact anchors", () => {
  const rows = read("corpus");
  assert.equal(new Set(rows.map((r) => r[1])).size, 776);
  assert.equal(new Set(rows.map((r) => r[0])).size, 776);
  for (const [id, digest, count, n] of rows) {
    assert.ok(id && !id.includes("/") && count > 0 && n >= 0);
    assert.match(digest, /^[a-f0-9]{64}$/);
    assert.ok(!/^[.]{1,2}$/.test(id));
  }
  assert.equal(rows.filter((r) => !r[3]).length, 1);
  const {
    files: [source],
  } = read("erh");
  assert.equal(source.blocks.filter((b) => b.kind !== "definition").length, 65);
  assert.equal(source.blocks.find((x) => x.label === "r:bound").line, 2977);
  const g = read("modules"),
    seen = new Set();
  function visit(key) {
    if (seen.has(key)) return;
    seen.add(key);
    g.files[key].imports.forEach(visit);
  }
  visit("Main");
  assert.equal(seen.size, 630);
  assert.ok(seen.has("Comparison.CriticalLine"));
});
test("signed snapshot and scoped task digests", () => {
  const { events } = restore(
    "public/archive",
    fs.readFileSync("data/root.pem"),
    fs.readFileSync("data/head.txt", "utf8").trim(),
  );
  for (const c of claims) {
    assert.deepEqual(events.find((e) => e.id === c.id).claim, c);
    const { digest, ...payload } = bundle(c);
    assert.equal(hash(canonical(payload)), digest);
    assert.notEqual(hash(canonical({ ...payload, scope: "broader" })), digest);
  }
});
