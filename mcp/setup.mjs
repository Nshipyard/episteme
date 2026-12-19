import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { execFileSync } from "node:child_process";
import { hash } from "../server/archive.js";
const dir = join(homedir(), ".episteme");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const p = join(dir, "author.key");
if (!existsSync(p))
  writeFileSync(p, randomBytes(32).toString("hex"), {
    flag: "wx",
    mode: 0o600,
  });
const digest = hash(readFileSync(p, "utf8").trim());
const script = fileURLToPath(new URL("./server.mjs", import.meta.url));
execFileSync(
  "codex",
  ["mcp", "add", "episteme", "--", process.execPath, script],
  { stdio: "inherit" },
);
console.log(
  "Sign in and approve device",
  digest.slice(0, 12),
  "at https://episteme.nshipyard.com/account/#mcp=" + digest,
);
