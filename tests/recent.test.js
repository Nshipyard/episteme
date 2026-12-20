import { test } from "node:test";
import assert from "node:assert/strict";
import Ajv from "ajv";
import { recent } from "../data/recent.js";
import { paperSchema } from "../server/papers.js";
import { curatedTasks } from "../server/public-steps.js";
import { publicPapers } from "../scripts/paper-pages.js";

test("recent manuscripts have unique source pins and no inherited reviews", () => {
  const validate = new Ajv().compile(paperSchema);
  const catalog = publicPapers(() => []);
  const versions = new Set();
  for (const [group, paper] of Object.entries(recent)) {
    assert.match(group, /^[a-z][a-z0-9-]{0,31}$/);
    assert.ok(validate(paper), JSON.stringify(validate.errors));
    assert.match(paper.version, /^SHA-256 [a-f0-9]{64}$/);
    assert.ok(!versions.has(paper.version));
    versions.add(paper.version);
    const tasks = curatedTasks(group);
    assert.equal(tasks.length, paper.steps.length);
    for (const [i, step] of catalog[group].steps.entries()) {
      assert.equal(tasks[i].pin, step.agentPin);
      assert.equal(tasks[i].target.url, paper.url);
      assert.deepEqual(step.recorded, []);
      assert.deepEqual(step.checks, []);
      assert.equal(step.publicReports, undefined);
    }
  }
});
