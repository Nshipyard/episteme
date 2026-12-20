import test from "node:test";
import assert from "node:assert/strict";
import {
  importLean,
  leanLink,
  leanSections,
  checkDraft,
  draftLimit,
} from "../public/proof-source.js";
import { boardTask, initialBoard } from "../server/coverage.js";

test("Pin GitHub branches and preserve Lean source across navigation sections", async () => {
  const url = "https://github.com/example/math/blob/main/Proof.lean";
  const version = "a".repeat(40);
  const source =
    "import Mathlib\n" +
    "-- αβγ\n".repeat(50000) +
    "/- nested /- comment -/\ntheorem OMA.fake : True\n-/\n" +
    "theorem OMA.solution : True := by trivial\n";
  const calls = [];
  const body = await importLean(url, async (u, options) => {
    calls.push(u);
    assert.equal(options.redirect, "error");
    assert.equal(options.credentials, "omit");
    return calls.length === 1
      ? Response.json({ sha: version })
      : new Response(source);
  });
  assert.deepEqual(calls, [
    "https://api.github.com/repos/example/math/commits/main",
    "https://raw.githubusercontent.com/example/math/" + version + "/Proof.lean",
  ]);
  assert.equal(body.url, url.replace("main", version));
  assert.equal(body.sourceText, source);
  const { target } = boardTask({ id: "test", body, board: initialBoard() });
  const lines = source.split(/(?<=\n)/);
  assert.equal(
    target.sourceSections
      .map((s) => lines.slice(s.start - 1, s.end).join(""))
      .join(""),
    source,
  );
  assert.equal(target.sourceSections.at(-1).name, "theorem OMA.solution");
  assert.ok(!leanSections(source).some((s) => s.name.includes("fake")));
  assert.deepEqual(body.steps, []);
});

test("Reject unsafe links, oversized excerpts and UTF-8 expansion", async () => {
  const url =
    "https://github.com/example/math/blob/" + "b".repeat(40) + "/Proof.lean";
  for (const bad of [
    url + "?token=x",
    url.replace("github.com", "github.com.example.org"),
    url.replace("/Proof", "/../Proof"),
  ])
    assert.equal(leanLink(bad), null);
  await assert.rejects(
    importLean(url, async () => new Response("a".repeat(draftLimit + 1))),
    /512 KiB/,
  );
  assert.throws(
    () => checkDraft({ sourceText: "α".repeat(draftLimit / 2 + 1) }),
    /512 KiB/,
  );
});

import { erdosRecord, matchedRecord, proofRevision } from "../public/erdos.js";
import { records } from "../public/erdos-records.js";
test("Erdős summaries stay tied to their exact files and distinguish the original target", async () => {
  for (const [id, record] of Object.entries(records)) {
    const url =
      "https://github.com/lefttosolve2/open-math-agents/blob/" +
      proofRevision +
      "/proofs/" +
      record.file;
    const result = erdosRecord(url);
    assert.equal(result.n, id);
    assert.ok(
      result.question && result.relation && result.target && result.credit,
    );
    assert.ok(!result.title.includes(".variants."));
    assert.ok(result.formal.endsWith("/" + id + ".lean#L" + record.statement));
    assert.equal(
      await matchedRecord({
        url,
        version: proofRevision,
        sourceText: "different proof",
      }),
      undefined,
    );
    assert.equal(erdosRecord(url.replace("lefttosolve2", "other")), undefined);
    if (id === "74") {
      assert.match(result.question, /every function/);
      assert.match(result.relation, /⌊√n⌋/);
    }
  }
});
