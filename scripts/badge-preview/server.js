import { embed } from "../../public/badge-embed.js";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const origin = "http://127.0.0.1:" + Number(process.env.EPI_PORT || 8733);
const files = {
  "/": ["index.html", "text/html"],
  "/live/": ["index.html", "text/html"],
  "/stream.js": ["stream.js", "text/javascript"],
  "/demo.js": ["demo.js", "text/javascript"],
  "/demo.css": ["demo.css", "text/css"],
};
createServer((req, res) => {
  const route = new URL(req.url, "http://localhost").pathname;
  const lab = process.env.BADGE_LAB === "1";
  if (!lab && (route === "/live/" || route === "/stream.js"))
    return res.writeHead(404).end();
  if (!Object.hasOwn(files, route)) return res.writeHead(404).end();
  const [file, mime] = files[route];
  try {
    const { entries } = JSON.parse(readFileSync("dist/badges/v1.json", "utf8"));
    const { id } = entries.find(
      (e) => e.problem === "https://www.erdosproblems.com/74",
    );
    if (!/^[0-9a-f]{64}$/.test(id)) throw Error();
    const live = route === "/live/";
    let template = readFileSync(new URL(file, import.meta.url), "utf8");
    template = template.replace(
      "{{labLink}}",
      lab
        ? '<a class="tryLive" href="{{origin}}/live/">Try live updates →</a>'
        : "",
    );
    if (live) {
      template = template
        .replace(
          /<aside>[\s\S]*?<\/aside>/,
          `<div class="liveNotice">Local simulation · Erdős 74 <a href="{{origin}}/live/" target="_blank" rel="noopener">Episteme controls ↗</a></div>`,
        )
        .replace('src="/demo.js"', 'src="/stream.js"')
        .replace(
          "{{badge}}",
          `<a href="{{origin}}/s/{{id}}/" target="_blank" rel="noopener" title="Open the actual comparison"><img alt="Connecting to Episteme" width="286" height="30"></a>`,
        );
    }
    const body = template
      .replaceAll("{{badge}}", embed(origin, "/s/" + id + "/", id, true).HTML)
      .replaceAll("{{origin}}", origin)
      .replaceAll("{{id}}", id);
    res
      .writeHead(200, {
        "Content-Type": mime + "; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
        "Referrer-Policy": "no-referrer",
      })
      .end(body);
  } catch {
    res.writeHead(503).end("Build Episteme with npm run build first.");
  }
}).listen(Number(process.env.DEMO_PORT || 8732), "127.0.0.1", function () {
  console.log(
    "Local publisher preview http://127.0.0.1:" + this.address().port + "/",
  );
});
