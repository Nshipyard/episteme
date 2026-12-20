import fs from "node:fs";
export default function missing(req, res) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.status(404).send(fs.readFileSync("dist/404.html", "utf8"));
}
