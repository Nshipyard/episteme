import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { restore } from "../server/archive.js";
import { community } from "../scripts/community.js";

test("101 contributions remain reachable in bounded pages, newest first", () => {
  const { events } = restore(
    "public/archive",
    readFileSync("data/root.pem", "utf8"),
    readFileSync("data/head.txt", "utf8").trim(),
  );
  const fixture = events.find((e) => e.type === "report");
  const pages = new Map();
  community({
    events: Array.from({ length: 101 }, (_, i) => ({
      ...fixture,
      id: String(i),
    })),
    esc: String,
    a: (href) => `<a href="${href}"></a>`,
    copyField: () => "",
    page: (url, title, body) => {
      if (url.startsWith("/community/")) pages.set(url, body);
    },
  });
  assert.equal(pages.size, 6);
  const ids = [];
  for (const [url, body] of pages) {
    assert.doesNotMatch(body, /\/activity\//);
    const links = [...body.matchAll(/href="\/reviews\/(\d+)\/"/g)];
    const rows = [...new Set(links.map((m) => Number(m[1])))];
    assert.ok(rows.length <= 20, url);
    ids.push(...rows);
  }
  assert.deepEqual(
    ids,
    Array.from({ length: 101 }, (_, i) => 100 - i),
  );
  assert.match(pages.get("/community/"), /href="\/community\/page\/2\/"/);
  assert.match(pages.get("/community/page/2/"), /href="\/community\/"/);
});
