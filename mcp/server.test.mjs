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
