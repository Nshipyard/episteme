import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scopeFor, badgeSvg, buildBadges } from "../scripts/badges.js";
const pairs = JSON.parse(readFileSync("data/records-v2.json", "utf8"));
const mark = readFileSync("public/mark.svg", "utf8");
test("Draft mappings cannot supply scientific judgments", () => {
  const ids = new Set();
  for (const pair of pairs) {
    const { entry } = scopeFor(pair);
    ids.add(entry.id);
    assert.equal(entry.status, undefined);
  assert.ok(entry.statusUrl.endsWith(entry.id));
    const fake = structuredClone(pair);
    fake.proof.fields.C8 = { status: "verified", value: "matched" };
    fake.proof.uploaded = true;
    assert.deepEqual(scopeFor(fake).entry, entry);
  }
  assert.equal(ids.size, pairs.length);
  assert.throws(
    () => buildBadges({ pairs: [pairs[0], pairs[0]], file() {}, mark }),
    /Ambiguous/,
  );
});
test("Pin changes reject a mapping or select a new scope", () => {
  const { entry } = scopeFor(pairs[0]);
  for (const key of ["C1", "C4", "A3", "B1", "C2", "B2"]) {
    const copy = structuredClone(pairs[0]);
    const field = copy.proof.fields[key] ?? copy.problem.fields[key];
    field.value =
      key === "C1"
        ? field.value.replace(entry.revision, "0".repeat(40))
        : field.value + "x";
    if (["C2", "B2"].includes(key))
      assert.notEqual(scopeFor(copy).entry.id, entry.id);
    else assert.throws(() => scopeFor(copy), /Inconsistent/);
  }
});
test("Cached images carry no verdict, scripts or external references", () => {
  for (const statement of [true, false]) {
    const svg = badgeSvg(mark, statement);
    assert.match(svg, /Episteme/);
    assert.doesNotMatch(
      svg,
      /verified|supported|matched|script|href=|foreignObject/i,
    );
  }
});
