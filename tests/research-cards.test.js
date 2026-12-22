import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { briefs } from "../data/briefs.js";
import { statusFor } from "../scripts/research-cards.js";
test("gallery covers every published step and links to the original reader", () => {
  const html = readFileSync("dist/proof-questions/index.html", "utf8");
  const cards = html.match(/<article class="proofCard [\s\S]*?<\/article>/g);
  let count = 0;
  for (const key of [...Object.keys(briefs), "example"]) {
    const page = readFileSync("dist/research/" + key + "/index.html", "utf8");
    const { steps } = JSON.parse(
      page.match(/id="briefData">(.+?)<\/script>/s)[1],
    );
    for (const [i, step] of steps.entries()) {
      const card = cards.find((c) =>
        c.includes('id="guide-' + key + "-" + (i + 1) + '"'),
      );
      assert.ok(card, key);
      assert.ok(card.includes("/research/" + key + "/#proof-step-" + (i + 1)));
      assert.ok(
        card.includes(
          step.question
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;"),
        ),
        key,
      );
      assert.ok(card.includes('data-state="' + statusFor(step)[0] + '"'));
      assert.ok(!card.includes('data-field="Other"'));
      count++;
    }
  }
  assert.equal(cards.length, count);
});
test("completion alone confers no support and mixed findings stay visible", () => {
  assert.equal(statusFor({ state: "submitted" })[0], "open");
  assert.equal(
    statusFor({
      publicReports: [{ outcome: "supported" }, { outcome: "unresolved" }],
    })[0],
    "mixed",
  );
  assert.equal(
    statusFor({
      publicReports: [{ outcome: "supported" }, { outcome: "counterexample" }],
    })[0],
    "counter",
  );
});
