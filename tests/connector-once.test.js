import { createHash } from "node:crypto";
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

test("step connector previews locally, then sends only the approved draft", (t) => {
  const home = mkdtempSync(join(tmpdir(), "episteme-step-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const mock = join(home, "mock.mjs");
  writeFileSync(mock, `
    import { createHash } from "node:crypto";
    const hash = x => createHash("sha256").update(JSON.stringify(x)).digest("hex");
    globalThis.fetch = async (url, options) => {
      const data = JSON.parse(options.body);
      console.log("operation", data.op || "model");
      if (data.op === "pair") return Response.json({token:"fixture"});
      if (data.op === "next") {
        const target = {argument:"A", assumptions:"P", id:"curated/spectral/2/"+data.reviewStep.pin,
          location:"L", question:"Q", version:"V"};
        return Response.json({id:"job", target, digest:hash(target), approvalRequired:true,
          status:"assigned", role:"challenge", expires:"test"});
      }
      if (data.op === "finish") {
        if (!data.approval || data.result.reasoning !== "boundary") throw Error("Bad draft");
        return Response.json({id:"job",status:"submitted"});
      }
      if (url.includes("openrouter.ai")) return Response.json({choices:[{message:{
        content:JSON.stringify({outcome:"gap",method:"fixture",reasoning:"boundary",limits:"one step"})
      }}]});
      throw Error("Unexpected operation");
    };
  `);
  function run(...args) {
    return spawnSync(process.execPath, ["--import", mock, "public/connector.mjs", ...args], {
      env: { HOME: home, OPENROUTER_API_KEY: "fixture" }, encoding: "utf8", input: "fixture\n", timeout: 4000,
    });
  }
  assert.equal(run("--pair").status, 0);
  const pin = createHash("sha256").update(JSON.stringify(["V","L","Q","P","A"])).digest("hex");
  const step = "spectral/2/" + pin;
  const preview = run("--review-step", step);
  assert.equal(preview.status, 0, preview.stderr);
  assert.deepEqual(preview.stdout.match(/operation .*/g), ["operation next", "operation model"]);
  assert.match(preview.stdout, /boundary/);
  const approval = preview.stdout.match(/Draft approval code ([a-f0-9]{64})/)[1];
  assert.doesNotMatch(run("--review-step", step).stdout, /operation model/);
  assert.equal(run("--approve-step", "invalid").status, 1);
  const sent = run("--approve-step", approval);
  assert.equal(sent.status, 0, sent.stderr);
  assert.deepEqual(sent.stdout.match(/operation .*/g), ["operation finish"]);
  assert.match(sent.stdout, /submitted job/);
  assert.equal(run("--approve-step", approval).status, 1);
});
