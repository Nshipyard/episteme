import fs from "node:fs";
import { restore } from "../server/archive.js";
const [
  folder = "public/archive",
  root = "data/root.pem",
  head = "data/head.txt",
  out = "restored.json",
] = process.argv.slice(2);
const { events, parent } = restore(
  folder,
  fs.readFileSync(root),
  fs.readFileSync(head, "utf8").trim(),
);
const history = {},
  current = {};
for (const e of events) {
  (history[e.subject] ??= []).push(e);
  current[e.subject] = e;
}
fs.writeFileSync(
  out,
  JSON.stringify({ parent, events, history, current }, null, 2),
  { flag: "wx" },
);
console.log(events.length, "events restored", parent);
