// Optional local first pass. No provider API keys or server inference.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { assess } from "../public/connector.mjs";
import {
  boardTask,
  initialBoard,
  recordRole,
  boardRoles,
} from "../server/coverage.js";
import { canonical, hash } from "../server/archive.js";
import { authorBoard, sourceSchema } from "../server/papers.js";
import Ajv from "ajv";
if (process.argv[2] !== "--codex" || !process.argv[3])
  throw Error("Usage: node mcp/prepare.mjs --codex public-source.json");
const body = JSON.parse(readFileSync(process.argv[3], "utf8"));
if (
  !new Ajv().validate(sourceSchema, body) ||
  Buffer.byteLength(JSON.stringify(body)) > 48000
)
  throw Error("Invalid source draft");
const id = hash(canonical(body));
const dir = join(homedir(), ".episteme", "first-passes");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const pending = join(dir, id + ".partial");
let results = {};
try {
  results = JSON.parse(readFileSync(pending, "utf8"));
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
const paper = { id: "author", fingerprint: id, body, board: initialBoard() };
async function collect(key, role, target) {
  if (!results[key]) {
    results[key] = await assess(
      { target, digest: hash(canonical(target)), role },
      undefined,
      true,
    );
    writeFileSync(pending, JSON.stringify(results), { mode: 0o600 });
  }
  console.log(key, results[key].outcome || "returned");
  return results[key];
}
for (const role of boardRoles) {
  const { id: task, target } = boardTask(paper);
  target.scopeLimit =
    "Each reader proposes at most TWO questions in the stated scope. Steward admits at most three. Preserve source spelling. Use short contiguous literal quotations under 200 characters. Never run code.";
  const result = await collect(role, role, target);
  // Restore a single omitted math delimiter only for a unique literal match.
  for (const q of result.questions || []) {
    if (
      typeof q.argument !== "string" ||
      q.argument.length > 1000 ||
      body.sourceText.includes(q.argument)
    )
      continue;
    const matches = new Set();
    for (let i = 0; i <= q.argument.length; i++) {
      const candidate = q.argument.slice(0, i) + "$" + q.argument.slice(i);
      if (body.sourceText.includes(candidate)) matches.add(candidate);
    }
    if (matches.size === 1) {
      q.argument = [...matches][0];
      console.log(
        role,
        "restored one missing dollar sign from the public source",
      );
    }
  }
  recordRole(paper, { role, task }, result);
}
if (!paper.board.steps.length || paper.board.steps.length > 3)
  throw Error("No grounded questions or exceeded three-step cap.");
for (const [i, step] of paper.board.steps.entries()) {
  const { title: source, version, url, claim, sourceText } = body;
  const target = {
    id: "author/" + i,
    source,
    version,
    url,
    claim,
    sourceText,
    ...step,
    manifest: id,
  };
  for (const role of ["challenge", "rederive"])
    await collect(role + i, role, target);
}
authorBoard(body, results);
writeFileSync(
  join(dir, id + ".json"),
  JSON.stringify({ body, firstPass: results }),
  { mode: 0o600 },
);
console.log("Ready for explicit submission", id);
