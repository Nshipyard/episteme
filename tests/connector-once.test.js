import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("pairing and idle startup never claim work, --once requests only one item", (t) => {
  const home = mkdtempSync(join(tmpdir(), "episteme-once-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const mock = join(home, "mock.mjs");
  writeFileSync(mock, `
    globalThis.fetch = async (_, options) => {
      const {op, once} = JSON.parse(options.body);
      console.log("operation", op, once);
      return Response.json(op === "pair" ? {token: "fixture"} : {status: "waiting"});
    };
  `);
  function run(...args) {
    const result = spawnSync(process.execPath, ["--import", mock, "public/connector.mjs", ...args], {
      env: { HOME: home }, encoding: "utf8", input: "fixture\n", timeout: 4000,
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.match(/operation .*/g) || [];
  }
  assert.deepEqual(run("--codex", "--pair"), ["operation pair undefined"]);
  assert.deepEqual(run(), []);
  assert.deepEqual(run("--once"), ["operation next true"]);
});
