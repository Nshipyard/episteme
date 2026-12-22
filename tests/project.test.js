import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync } from "fflate";
import sharp from "sharp";
import { about } from "../scripts/about.js";
import { projectPages } from "../scripts/project.js";
import { buildBrandKit, press } from "../scripts/brand.js";

test("About links to the intact letter and press resources", () => {
  const pages = new Map();
  projectPages((path, title, html) => pages.set(path, html));
  assert.ok(pages.get("/about/letter/").endsWith(about));
  for (const url of [
    "/about/letter/",
    "/press/",
    "/people/episteme/",
  ])
    assert.ok(pages.get("/about/").includes(`href="${url}"`));
  assert.ok(!pages.get("/about/").includes('href="/activity/"'));
  assert.doesNotMatch(press, /richardson|mailto:|press inquiries/i);
});

test("Brand archive includes every logo and screenshot download", async () => {
  const files = new Map();
  await buildBrandKit((path, bytes) => files.set(path, bytes));
  const kit = unzipSync(files.get("/brand/episteme-brand-kit.zip"));
  for (const [, name] of press.matchAll(/href="\/brand\/([^"]+)" download/g))
    if (!name.endsWith(".zip")) assert.ok(kit[name], name);
  for (const type of ["symbol", "horizontal"]) {
    for (const color of ["original", "black", "white"]) {
      const name = `episteme-${type}-${color}`;
      assert.deepEqual(
        kit[name + ".svg"],
        files.get("/brand/" + name + ".svg"),
      );
      const image = await sharp(kit[name + ".png"]).metadata();
      assert.ok(image.hasAlpha && image.width >= 1024);
    }
  }
  assert.deepEqual(
    new TextDecoder()
      .decode(kit["descriptions.txt"])
      .split("\n\n")
      .map((s) => s.split(" ").length),
    [25, 50, 100],
  );
});
