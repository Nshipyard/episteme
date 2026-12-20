import test from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer, sourceText } from "./server.mjs";
test("Codex discovers tools, submits by intent and reads a review", async () => {
  const [c, s] = InMemoryTransport.createLinkedPair();
  const calls = [];
  const server = createServer(async (x) => {
    calls.push(x);
    return { ok: true };
  });
  const client = new Client({ name: "test", version: "1" });
  await server.connect(s);
  await client.connect(c);
  assert.equal((await client.listTools()).tools.length, 3);
  const submit = (args) =>
    client.callTool({ name: "submit_paper", arguments: args });
  const body = {
    title: "Test",
    url: "https://example.org/test",
    claim: "Scope",
    sourceText: "text".repeat(30),
    version: "1",
  };
  assert.ok((await submit(body)).isError);
  assert.ok(
    (await submit({ ...body, consent: true, prepared_id: "a".repeat(64) }))
      .isError,
  );
  assert.equal(calls.length, 0);
  await submit({ ...body, consent: true });
  assert.deepEqual(calls[0].body, { ...body, steps: [] });
  const reader = "a".repeat(64);
  await client.callTool({
    name: "get_review",
    arguments: {
      review_url: "https://episteme.nshipyard.com/research/#" + reader,
    },
  });
  assert.equal(calls[1].reader, reader);
  await assert.rejects(sourceText("https://example.org/paper.pdf"));
  await client.close();
  await server.close();
});

test("MCP binds the supplied excerpt and rejects a changed archive pin", async (t) => {
  const [c, s] = InMemoryTransport.createLinkedPair();
  const calls = [];
  const server = createServer(async (x) => {
    calls.push(x);
    return { ok: true };
  });
  const client = new Client({ name: "test", version: "1" });
  await server.connect(s);
  await client.connect(c);
  t.after(async () => {
    await client.close();
    await server.close();
  });
  const excerpt = "theorem selected : True := by trivial\n-- " + "a".repeat(90);
  const file = excerpt + "\n-- " + "b".repeat(524288);
  t.mock.method(globalThis, "fetch", async () => new Response(file));
  const version = "a".repeat(40);
  const args = {
    title: "Sample",
    version,
    url: "https://github.com/example/math/blob/" + version + "/Sample.lean",
    claim: "Check the named theorem",
    sourceText: excerpt,
    consent: true,
    theorem: "selected",
    omissions: "Examples after declaration",
  };
  const submit = (options) =>
    client.callTool({ name: "submit_paper", arguments: options });
  assert((await submit({ ...args, sourceSha256: "0".repeat(64) })).isError);
  assert((await submit({ ...args, omissions: undefined })).isError);
  assert(!(await submit(args)).isError);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.archive.bytes, Buffer.byteLength(file));
  assert.equal(calls[0].body.sourceText, excerpt);
  assert(calls[0].body.omissions.includes(args.url));
});
