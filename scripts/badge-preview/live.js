import { readFileSync } from "node:fs";
import { statementStatus, liveSvg } from "../../server/badges.js";
import { checked } from "./fixture.js";

export function createLab() {
  const publisher = "http://127.0.0.1:" + Number(process.env.DEMO_PORT || 8732);
  const { entries } = JSON.parse(readFileSync("dist/badges/v1.json", "utf8"));
  const entry = entries.find(
    (e) => e.problem === "https://www.erdosproblems.com/74",
  );
  const clients = new Set();
  let pair = checked(entry),
    seq = 0;
  pair.proof.fields.C8.status = "drafted";
  const snapshot = () => {
    const { state, label } = statementStatus(entry, pair);
    return { seq, state, label };
  };
  const send = (res) =>
    res.write("data: " + JSON.stringify(snapshot()) + "\n\n");
  const pages = new Map([
    ["/live/", ["controls.html", "text/html"]],
    ["/live/controls.js", ["controls.js", "text/javascript"]],
    ["/live/controls.css", ["controls.css", "text/css"]],
  ]);
  return (req, res, path) => {
    const origin = "http://127.0.0.1:" + req.socket.localPort;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Robots-Tag", "noindex");
    if (req.headers.host !== new URL(origin).host)
      return res.writeHead(403).end();
    if (req.method === "POST") {
      if (
        req.headers.origin !== origin ||
        req.headers["x-episteme-demo"] !== "1"
      )
        return res.writeHead(403).end();
      const { fields, publicBadge } = pair.proof;
      switch (path) {
        case "/live/review":
          fields.C8.status = "verified";
          break;
        case "/live/dispute":
          fields.D4.disputed = true;
          break;
        case "/live/resolve":
          fields.D4.disputed = false;
          break;
        case "/live/revise":
          publicBadge.revision = "https://example.org/revision";
          break;
        case "/live/reset":
          pair = checked(entry);
          pair.proof.fields.C8.status = "drafted";
          break;
        default:
          return res.writeHead(404).end();
      }
      seq++;
      for (const client of clients) send(client);
      return res
        .writeHead(200, { "Content-Type": "application/json" })
        .end(JSON.stringify(snapshot()));
    }
    if (req.method !== "GET") return res.writeHead(405).end();
    if (path === "/live/events") {
      if (req.headers.origin !== publisher) return res.writeHead(403).end();
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Access-Control-Allow-Origin": publisher,
      });
      clients.add(res);
      send(res);
      const keepAlive = setInterval(() => res.write(": ping\n\n"), 15000);
      res.once("close", () => {
        clearInterval(keepAlive);
        clients.delete(res);
      });
      return;
    }
    if (path === "/live/badge.svg") {
      // Never issue an unmarked simulated badge.
      const svg = liveSvg(snapshot().state, { demo: true });
      return res.writeHead(200, { "Content-Type": "image/svg+xml" }).end(svg);
    }
    if (!pages.has(path)) return res.writeHead(404).end();
    const [file, type] = pages.get(path);
    const body = readFileSync(
      new URL(file, import.meta.url),
      "utf8",
    ).replaceAll("{{publisher}}", publisher);
    res
      .writeHead(200, {
        "Content-Type": type + "; charset=utf-8",
        "Content-Security-Policy": `default-src 'self'; frame-src ${publisher}; frame-ancestors 'none'; base-uri 'none'`,
      })
      .end(body);
  };
}
