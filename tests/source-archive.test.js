import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import fs from "node:fs";
import { randomBytes } from "node:crypto";
import { hash } from "../server/archive.js";
import { sourceBytes } from "../server/sources.js";
import { network } from "../server/network.js";
import {
  archiveLimit,
  excerptLimit,
  readSource,
  checkExcerpt,
} from "../public/source-pin.js";
import { importLean } from "../public/proof-source.js";
import { boardTask, initialBoard } from "../server/coverage.js";

const version = "d".repeat(40);
const url = "https://github.com/example/math/blob/" + version + "/Proof.lean";
const excerpt =
  "-- " + "α".repeat(80) + "\ntheorem demo : True := by trivial\n";
const file = Buffer.from(excerpt + "-- omitted\n".repeat(50000));
const select = () => ({
  theorem: "demo",
  sourceText: excerpt,
  omissions: "Trailing examples.",
});
const load = () => importLean(url, async () => new Response(file), select);

test("Measure excerpt, metadata and attachment separately, including multi-byte UTF-8", async () => {
  const sourceText = "α".repeat(excerptLimit / 2);
  checkExcerpt({ sourceText, claim: "α".repeat(4096) });
  assert.throws(
    () => checkExcerpt({ sourceText: sourceText + "a" }),
    /512 KiB/,
  );
  assert.throws(
    () => checkExcerpt({ sourceText, claim: "a".repeat(8193) }),
    /8 KiB/,
  );
  const max = new Uint8Array(archiveLimit);
  const res = await readSource(url, async () => new Response(max));
  assert.equal(res.archive.bytes, archiveLimit);
  assert.equal(res.archive.sha256, hash(max));
  await assert.rejects(
    readSource(url, async () => new Response(new Uint8Array(archiveLimit + 1))),
    /16 MiB/,
  );
  await assert.rejects(
    readSource("https://example.com/private"),
    /commit-pinned/,
  );
});

test("Oversized import binds exactly one named target, omissions and the complete original file", async () => {
  const b = await load();
  assert.equal(b.sourceText, excerpt);
  assert.equal(b.archive.sha256, hash(file));
  assert(b.omissions.includes(url));
  assert.deepEqual(await sourceBytes(b, file), file);
  for (const patch of [
    { theorem: "missing" },
    { omissions: url },
    { omissions: "Other sections" },
    { archive: undefined },
    { version: "branch" },
    { sourceText: "wrong" + excerpt },
    { archive: { ...b.archive, sha256: "0".repeat(64) } },
  ])
    await assert.rejects(sourceBytes({ ...b, ...patch }, file), {
      status: 422,
    });
  await assert.rejects(
    sourceBytes(b, null, async () => new Response("changed")),
    /mismatch/,
  );
  const { target } = boardTask({
    id: "sample",
    body: b,
    board: initialBoard(),
  });
  assert.equal(target.archive.sha256, hash(file));
  assert.equal(target.sourceText, excerpt);
  assert(!JSON.stringify(target).includes("-- omitted"));
  const pdf = Buffer.from("%PDF-1.7\ntest");
  const paper = "https://arxiv.org/pdf/1234.56789v2";
  const { archive } = await readSource(paper, async () => new Response(pdf));
  assert.deepEqual(
    await sourceBytes(
      {
        ...b,
        archive,
        url: paper,
        version: archive.commit,
        omissions: "Appendix " + paper,
      },
      pdf,
    ),
    pdf,
  );
});

test(
  "Authorized draft transfer, independent chunk retrieval, withdrawal and rollback",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    const schema = "sources_" + randomBytes(8).toString("hex");
    const db = new pg.Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      options: "-c search_path=" + schema,
    });
    await db.query("CREATE SCHEMA " + schema);
    t.after(async () => {
      await db.query("DROP SCHEMA " + schema + " CASCADE");
      await db.end();
    });
    for (const f of ["links", "network"])
      await db.query(fs.readFileSync("server/" + f + ".sql", "utf8"));
    const file = Buffer.alloc(archiveLimit, 32);
    file.write(excerpt);
    const body = {
      ...(await importLean(url, async () => new Response(file), select)),
      title: "One theorem",
    };
    let calls = 0;
    t.mock.method(globalThis, "fetch", async () => {
      calls++;
      return new Response(file);
    });
    const owner = await network(
      db,
      { op: "signup", alias: "SourceOwner" },
      { issuer: "source", proof: "test" },
    );
    const req = { body, team: "SourceOwner", consent: true };
    const draft = await network(
      db,
      { ...req, op: "stagePaper" },
      { ip: "test" },
    );
    const token = draft.url.split("#")[1];
    const preview = { op: "sourceChunk", preview: true, token: hash(token) };
    const first = await network(db, preview);
    assert.equal(first.sha256, hash(file));
    await assert.rejects(network(db, { ...preview, token }), { status: 404 });
    await assert.rejects(
      network(
        db,
        {
          ...req,
          op: "requestPaper",
          token,
          body: { ...body, archive: undefined },
        },
        owner,
      ),
      { status: 422 },
    );
    const paper = await network(
      db,
      { ...req, op: "requestPaper", token },
      owner,
    );
    assert.equal(calls, 1);
    await assert.rejects(network(db, preview), { status: 404 });
    await assert.rejects(
      network(db, { op: "sourceChunk", publicId: paper.id }),
      { status: 404 },
    );
    const access = { op: "sourceChunk", token: paper.reader };
    const parts = [];
    for (let offset = 0; offset < file.length;) {
      const { chunk } = await network(db, { ...access, offset });
      parts.push(Buffer.from(chunk, "base64"));
      offset += parts.at(-1).length;
    }
    assert.deepEqual(Buffer.concat(parts), file);
    assert.equal(
      (await db.query("select count(*)::int n from paper_sources")).rows[0].n,
      1,
    );
    await network(db, { op: "withdrawPaper", id: paper.id }, owner);
    await assert.rejects(network(db, access), { status: 404 });
    assert.equal(
      (await db.query("select count(*)::int n from paper_sources")).rows[0].n,
      0,
    );
  },
);
