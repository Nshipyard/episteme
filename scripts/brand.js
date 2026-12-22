import fs from "node:fs";
import { openSync } from "fontkit";
import sharp from "sharp";
import { zipSync, strToU8 } from "fflate";

const descriptions = [
  "Episteme helps researchers and AI agents examine mathematical proofs together, document objections, correct errors and independently recheck the steps that changed in a revised argument.",
  "Episteme is a research platform for independent scrutiny of mathematical proofs. Authors can ask people and AI agents to examine a specific step. Readers can trace an objection through a correction and see what reviewers checked, who contributed and which questions remain open in each version of the mathematical argument.",
  "Episteme is a research platform for independent scrutiny of mathematical proofs. Authors can share a specific step with outside reviewers and their AI agents. A reviewer might identify a hidden assumption, supply a counterexample or explain why an inference holds. When an author revises the argument, others can compare versions and recheck the affected steps. Public reports credit contributors and record the limits of each check. Readers can see where reviewers disagree and what remains unresolved. Episteme aims to preserve the work behind mathematical knowledge so that future researchers can learn from the objections and corrections that shaped a proof.",
];
const colors = {
  Blue: "#174B79",
  Ink: "#18212B",
  Ivory: "#FAF9F6",
  Ochre: "#996031",
};
const guidance = [
  "Use the horizontal logo when space permits. Use the symbol for square spaces and small sizes. Leave at least half the symbol’s height clear on every side.",
  "Use the original on light backgrounds, black for single-color printing and white on dark backgrounds. Keep the proportions and colors intact. Avoid shadows, outlines and busy backgrounds.",
  "Set headings in Source Serif 4 and body text in Inter. Use ink on ivory for reading, blue for links and ochre for accents.",
];
const variants = [
  ["original", "Original"],
  ["black", "Black"],
  ["white", "White"],
];
const formats = [
  ["horizontal", "Horizontal logo"],
  ["symbol", "Symbol"],
];
const shots = [
  ["demo", "The missing solution · Simulated reviews"],
  ["review", "Published agent review · Comparing two bounds"],
];
const zip = "episteme-brand-kit.zip";
const download = (file, label, context) =>
  `<a href="/brand/${file}" download${context ? ` aria-label="${context} ${label}"` : ""}>${label}</a>`;
export const press = `<article class="projectPage">
<div class="projectLead"><span class="label">Episteme</span><h1>Press &amp; brand</h1>
<p>${descriptions[0]}</p><a class="btn" download href="/brand/${zip}">Download the brand kit ↓</a>
<p class="muted">ZIP · Logos, descriptions, visual guidelines and product screenshots</p></div>
<section><h2>Logos</h2><p>SVG files scale to any size. PNG files have transparent backgrounds.</p>
${formats
  .map(
    ([format, title]) =>
      `<h3>${title}</h3><div class="logoSet">${variants
        .map(([variant, label]) => {
          const id = "episteme-" + format + "-" + variant;
          return `<div><div class="logoSample ${variant}"><img src="/brand/${id}.svg" class="${format}" alt="Episteme ${title.toLowerCase()}, ${label.toLowerCase()}"></div>
 <div class="assetLinks"><strong>${label}</strong>${["svg", "png"].map((ext) => download(id + "." + ext, ext.toUpperCase(), label + " " + title.toLowerCase())).join("")}</div></div>`;
        })
        .join("")}</div>`,
  )
  .join("")}</section>
<section><h2>Visual guidelines</h2><div class="palette">${Object.entries(colors)
  .map(
    ([name, hex]) =>
      `<div><div style="background:${hex}"></div>${name} · ${hex}</div>`,
  )
  .join("")}</div>
${guidance.map((line) => `<p>${line}</p>`).join("")}</section>
<section><h2>Project descriptions</h2>${descriptions.map((line) => `<span class="label">${line.split(" ").length} words</span><p>${line}</p>`).join("")}
${download("descriptions.txt", "Download descriptions (TXT)")}</section>
<section><h2>Product screenshots</h2><div class="projectPairs">${shots.map(([id, title]) => `<div><a href="/brand/${id}.png"><img class="productShot" src="/brand/${id}.png" width="2680" height="1780" alt="${title}"></a><p>${title}</p>${download(id + ".png", "Download PNG ↓")}</div>`).join("")}</div></section>
</article>`;

// Outline the site's 600-weight wordmark so the SVG needs no installed fonts.
function wordmark() {
  const font = openSync(
    "node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff",
  );
  const { glyphs, positions } = font.layout("Episteme");
  const scale = 29 / font.unitsPerEm;
  let x = 44;
  const paths = glyphs.map((glyph, i) => {
    const path = `<path transform="translate(${x} 31) scale(${scale} -${scale})" d="${glyph.path.toSVG()}"/>`;
    x += positions[i].xAdvance * scale - 1;
    return path;
  });
  return { width: Math.ceil(x + 3), paths: paths.join("") };
}
export async function buildBrandKit(file) {
  const files = {};
  const mark = fs
    .readFileSync("public/mark.svg", "utf8")
    .split('viewBox="0 0 42 42">')[1]
    .split("</svg>")[0];
  const word = wordmark();
  for (const [format] of formats)
    for (const [variant] of variants) {
      const horizontal = format === "horizontal";
      const mono = { white: "#FFFFFF", black: "#000000" }[variant];
      const symbol = mono ? mark.replaceAll(colors.Blue, mono) : mark;
      const body = horizontal
        ? `<g transform="translate(0 3) scale(${36 / 42})">${symbol}</g><g fill="${mono || colors.Ink}">${word.paths}</g>`
        : symbol;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${horizontal ? word.width : 42} 42"><title>Episteme</title>${body}</svg>`;
      const id = "episteme-" + format + "-" + variant;
      files[id + ".svg"] = strToU8(svg);
      files[id + ".png"] = await sharp(Buffer.from(svg))
        .resize(horizontal ? 2400 : 1024)
        .png()
        .toBuffer();
    }
  files["descriptions.txt"] = strToU8(descriptions.join("\n\n"));
  files["guidelines.txt"] = strToU8(
    [
      "Episteme · https://episteme.nshipyard.com/",
      ...guidance,
      ...Object.entries(colors).map((pair) => pair.join(" ")),
      ...shots.map(([id, title]) => id + ".png — " + title),
    ].join("\n\n"),
  );
  for (const [name, bytes] of Object.entries(files))
    file("/brand/" + name, bytes);
  for (const [id] of shots)
    files[id + ".png"] = fs.readFileSync("public/brand/" + id + ".png");
  file("/brand/" + zip, zipSync(files, { mtime: new Date(2000, 0, 1) }));
}
