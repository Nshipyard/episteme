import test from "node:test";
import assert from "node:assert/strict";
import { publicRecord } from "../server/public-record.js";
import { renderRecord } from "../server/metadata.js";
import { shareCard, paperCard } from "../server/share-card.js";
import sharp from "sharp";
import pg from "pg";
import { randomUUID } from "node:crypto";

const body = {
  title: 'A <proof> & "example"',
  authors: "A; B",
  url: "https://example.org/paper",
  claim: "x ≥ 0",
};
test("public reader replaces generic social tags once and escapes titles", () => {
  const url = "https://example.org/research/p/123/";
  const html = renderRecord(
    '<head><meta property="og:title" content="old"><meta property="og:image" content="old"><meta name="twitter:image" content="old"></head>',
    body,
    url,
  );
  assert.ok(!html.includes("old") && !html.includes("<proof>"));
  assert.equal(html.split(url + "card.png").length, 3);
  assert.match(
    html,
    /og:title" content="A &lt;proof&gt; &amp; &quot;example&quot;/,
  );
});
test("oversized text and math render as a 1200 by 630 PNG", async () => {
  const buffer = await shareCard(
    paperCard({ ...body, title: "x".repeat(300), abstract: "x ∈ ℝ, x ≥ 10⁶" }),
  );
  const { width, height, format } = await sharp(buffer).metadata();
  assert.deepEqual([width, height, format], [1200, 630, "png"]);
});
test(
  "only active published records serve thumbnails",
  { skip: !process.env.TEST_DATABASE_URL },
  async () => {
    const db = new pg.Client({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    await db.connect();
    try {
      await db.query(
        "CREATE TEMP TABLE papers(id uuid, body jsonb, published_at timestamptz, expires timestamptz, delisted_at timestamptz)",
      );
      const id = randomUUID();
      let png;
      const read = () =>
        publicRecord(db, id, true, {
          setHeader() {},
          end(bytes) {
            png = bytes;
          },
        });
      assert.equal(await read(), false);
      await db.query(
        "INSERT INTO papers VALUES ($1,$2,NULL,now()+interval '1 day',NULL)",
        [id, body],
      );
      assert.equal(await read(), false);
      await db.query("UPDATE pg_temp.papers SET published_at=now()");
      assert.equal(await read(), true);
      assert.equal((await sharp(png).metadata()).format, "png");
      await db.query("UPDATE pg_temp.papers SET delisted_at=now()");
      assert.equal(await read(), false);
      await db.query(
        "UPDATE pg_temp.papers SET delisted_at=NULL, expires=now()",
      );
      assert.equal(await read(), false);
    } finally {
      await db.end();
    }
  },
);

import { drawArt, paperArt } from "../server/paper-art.js";
test("subject artwork is stable, distinct within a topic and selected from public text", () => {
  for (const [subject, title] of Object.entries({
    number: "The Riemann hypothesis",
    spectral: "Spectral detection",
    geometry: "Riemannian geometry",
    graph: "Sparse graphs",
    probability: "Gaussian distributions",
    topology: "Torus knots",
    algebra: "Square roots over the reals",
    general: "A short note",
  })) {
    const card = paperCard({ ...body, title }, "first");
    assert.equal(card.art.subject, subject);
    const svg = drawArt(card.art);
    assert.equal(svg, drawArt(paperArt({ title }, "first")));
    assert.notEqual(svg, drawArt(paperArt({ title }, "second")));
    assert.doesNotMatch(svg, /NaN|Infinity/);
  }
  assert.equal(
    paperArt({ title: "A note", abstract: "Prime gaps", claim: "Curvature" })
      .subject,
    "number",
  );
  assert.equal(
    paperArt({ title: "A note", claim: "Eigenvalues" }).subject,
    "spectral",
  );
  assert.equal(
    paperArt({ title: "Torus knots", abstract: "Sparse graphs" }).subject,
    "topology",
  );
});
