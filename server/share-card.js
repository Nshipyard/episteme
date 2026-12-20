import { paperArt, drawArt } from "./paper-art.js";
import { openSync } from "fontkit";
import sharp from "sharp";
import fs from "node:fs";
import { bibliography } from "../public/bibliography.js";

const blue = "#174b79",
  ink = "#182f44",
  copper = "#995523";
const serif = openSync(
  "node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff",
);
const sans = openSync(
  "node_modules/@fontsource/inter/files/inter-latin-500-normal.woff",
);
const ams = openSync("node_modules/katex/dist/fonts/KaTeX_AMS-Regular.woff");
const math = openSync("node_modules/katex/dist/fonts/KaTeX_Main-Regular.woff");
const mark = fs
  .readFileSync("public/mark.svg", "utf8")
  .replace("<svg ", '<svg width="53" height="53" ');

// Use the same glyph advances for wrapping and drawing on every host.
// No author text is interpolated into SVG.
function line(value, font, size, x, y, color) {
  let width = 0,
    paths = "";
  for (const ch of value) {
    const raised = "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(ch);
    const code =
      raised >= 0 ? 48 + raised : ch === "ℝ" ? 82 : ch.codePointAt(0);
    const face =
      ch === "ℝ"
        ? ams
        : font.hasGlyphForCodePoint(code)
          ? font
          : math.hasGlyphForCodePoint(code)
            ? math
            : sans;
    const glyph = face.glyphForCodePoint(
      face === sans && !sans.hasGlyphForCodePoint(code) ? 63 : code,
    );
    const scale = (size / face.unitsPerEm) * (raised >= 0 ? 0.65 : 1);
    if (color)
      paths +=
        '<path transform="translate(' +
        (x + width) +
        " " +
        (raised >= 0 ? y - size * 0.38 : y) +
        ") scale(" +
        scale +
        " " +
        -scale +
        ')" d="' +
        glyph.path.toSVG() +
        '"/>';
    width += glyph.advanceWidth * scale;
  }
  return color ? '<g fill="' + color + '">' + paths + "</g>" : width;
}
function block(
  value,
  font,
  size,
  min,
  width,
  count,
  x,
  y,
  color,
  maxRise = Infinity,
) {
  const words = String(value || "")
    .normalize()
    .trim()
    .split(/\s+/);
  let rows;
  for (; size >= min; size -= 2) {
    rows = [""];
    for (const word of words) {
      const next = (rows.at(-1) + " " + word).trim();
      if (line(next, font, size) <= width) rows[rows.length - 1] = next;
      else if (rows.at(-1)) rows.push(word);
      else rows[0] = word;
      if (rows.length > count) break;
    }
    if (
      (size * (rows.length - 1) <= maxRise &&
        rows.length <= count &&
        rows.every((r) => line(r, font, size) <= width)) ||
      size === min
    )
      break;
  }
  size = Math.max(size, min);
  let svg = "";
  for (let i = 0; i < Math.min(count, rows.length); i++) {
    let row = rows[i];
    if (
      line(row, font, size) > width ||
      (i === count - 1 && rows.length > count)
    ) {
      const chars = Array.from(row).slice(0, 100);
      while (chars.length && line(chars.join("") + "…", font, size) > width)
        chars.pop();
      row = chars.join("").trimEnd() + "…";
      svg += line(row, font, size, x, y, color);
      y += size * 1.1;
      break;
    }
    svg += line(row, font, size, x, y, color);
    y += size * 1.1;
  }
  return { svg, y };
}
function engraving(kind) {
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
  if (kind === "surface")
    return (
      '<g fill="none" stroke="' +
      blue +
      '" stroke-width="1.6">' +
      repeat(
        32,
        (i) =>
          '<path d="M-156 ' +
          (i * 5 - 40) +
          " C-60 " +
          (-300 + 11 * i) +
          " 60 " +
          (300 - 11 * i) +
          " 156 " +
          (i * 5 - 115) +
          '"/>',
      ) +
      "</g>"
    );
  if (kind === "orbit")
    return (
      '<g fill="none" stroke="' +
      blue +
      '" stroke-width="1.5">' +
      repeat(
        26,
        (i) =>
          '<ellipse transform="rotate(' +
          (i * 3 - 40) +
          ')" rx="157" ry="' +
          (37 + i * 3) +
          '"/>',
      ) +
      "</g>"
    );
  if (kind === "graph")
    return (
      '<g stroke="' +
      blue +
      '" stroke-width="3" fill="white"><path d="M0 -100V-60L-100 0L0 100L100 0L0 -60" fill="none"/>' +
      [
        [0, -100],
        [-100, 0],
        [100, 0],
        [0, 100],
      ]
        .map(
          ([x, y], i) =>
            '<circle cx="' +
            x +
            '" cy="' +
            y +
            '" r="17" fill="' +
            (i === 1 ? copper : "white") +
            '"/>',
        )
        .join("") +
      "</g>"
    );
  return (
    '<g fill="none" stroke="' +
    blue +
    '" stroke-width="1.4">' +
    repeat(
      40,
      (i) =>
        '<ellipse rx="139" ry="' +
        (kind === "wave" ? 52 : 70) +
        '" transform="rotate(' +
        i * 4.5 +
        ") translate(" +
        (kind === "wave" ? 0 : 31) +
        ' 0)"/>',
    ) +
    '</g><circle r="8" fill="' +
    copper +
    '"/>'
  );
}
export function paperCard(body, id) {
  const { authors, abstract, summary } = bibliography(body);
  return {
    art: paperArt({ ...body, abstract }, id),
    label: "Paper review",
    title: body.title,
    sub: authors.map((a) => a.name).join(", ") || body.version,
    heading: summary
      ? "Editorial summary"
      : abstract
        ? "Abstract"
        : "Review scope",
    excerpt: abstract || body.claim,
  };
}
export async function shareCard({
  title,
  label,
  sub,
  heading,
  excerpt,
  kind,
  art,
}) {
  const main = block(title, serif, 80, 48, 628, 4, 68, 192, blue, 170);
  const sheetTitle = block(title, serif, 23, 17, 338, 3, 44, 105, ink);
  const body = block(excerpt, sans, 15, 15, 337, 6, 44, sheetTitle.y + 57, ink);
  const sheet =
    excerpt || art
      ? sheetTitle.svg +
        line(heading || "", sans, 16, 44, sheetTitle.y + 28, copper) +
        body.svg +
        '<g transform="translate(213 ' +
        (art ? Math.max(324, body.y + 105) : body.y + 98) +
        (art ? ')">' : ') scale(.66)">') +
        (art ? drawArt(art) : engraving("wave")) +
        "</g>"
      : '<g transform="translate(213 293)">' + engraving(kind) + "</g>";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
 <defs><linearGradient id="wash" x2="1" y2=".3"><stop stop-color="#fffefa"/><stop offset=".56" stop-color="#faf9f6"/><stop offset="1" stop-color="#dfe9ef"/></linearGradient></defs>
 <rect width="1200" height="630" fill="url(#wash)"/>
 <path d="M70 85h47" stroke="${copper}" stroke-width="4"/>
 ${block(label.toUpperCase(), sans, 22, 18, 554, 1, 134, 93, copper).svg}
 ${main.svg}
 ${block(sub, sans, 29, 23, 620, 2, 70, Math.min(main.y + 12, 438), "#526271").svg}
 <g transform="translate(63 505)">${mark}</g>${line("Episteme", serif, 43, 127, 546, blue)}
 <g transform="translate(760 79) rotate(6 215 310)">
 ${Array.from({ length: 24 }, (_, i) => `<rect x="${-i}" y="${i * 0.7}" width="${430 + i * 2}" height="650" rx="8" fill="#153454" opacity=".009"/>`).join("")}
 <rect width="430" height="650" fill="white" stroke="#d3d8d9" rx="5"/>
 ${line("EPISTEME", sans, 13, 44, 45, blue)}${line("01", sans, 13, 366, 45, blue)}
 <path d="M44 60H384" stroke="#aabdc9"/>
 ${sheet}</g></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
