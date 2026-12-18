import test from "node:test";
import assert from "node:assert/strict";
import { proveGithub } from "../server/github.js";
test("GitHub linking checks owner and exact file at a fixed origin", async () => {
  const url = "https://gist.github.com/other/" + "a".repeat(32);
  const request = async (endpoint) => {
    assert.equal(endpoint, "https://api.github.com/gists/" + "a".repeat(32));
    return {
      ok: true,
      json: async () => ({
        owner: { login: "ActualOwner", id: 123, type: "User" },
        files: { "episteme.txt": { content: "My proof\n" } },
      }),
    };
  };
  assert.deepEqual(await proveGithub(url, "My proof", request), {
    id: 123,
    login: "ActualOwner",
  });
  await assert.rejects(proveGithub(url, "wrong proof", request), {
    status: 422,
  });
  await assert.rejects(
    proveGithub("https://example.org/" + url, "My proof", request),
    { status: 422 },
  );
  await assert.rejects(proveGithub(url, null, request), { status: 422 });
});
