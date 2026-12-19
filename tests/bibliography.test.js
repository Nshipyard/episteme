import test from "node:test";
import assert from "node:assert/strict";
import { bibliography, bibtex, people } from "../public/bibliography.js";
import { renderRecord } from "../server/metadata.js";
import { briefs } from "../data/briefs.js";
test("bylines bind to exact editions and validate ORCID", () => {
  assert.equal(bibliography(briefs.spectral).authors[0].name, "Nshipyard");
  assert.equal(
    bibliography(briefs.riemann).authors[0].name,
    "Unnamed OpenAI model",
  );
  assert.throws(() => people("A | B | 0000-0002-1825-0098"));
  assert.equal(people("A | B | 0000-0002-1825-0097; C").length, 2);
});
test("citation tags escape content and preserve author order and paper date", () => {
  const b = {
    title: 'A <what> & "why"',
    authors: "A | B; C",
    url: "https://example.org/a",
    version: "v1",
    publicationDate: "2025-01-23",
    abstract: "<script>bad</script>",
  };
  const html = renderRecord(
    '<head></head><p role="status">Opening paper…</p>',
    b,
    b.url,
  );
  assert.ok(!html.includes("<script>") && !html.includes("<what>"));
  assert.equal(html.match(/name="citation_author"/g).length, 2);
  assert.ok(html.includes("2025/01/23"));
  assert.ok(bibtex(b, b.url).includes("author = {A and C}"));
});
