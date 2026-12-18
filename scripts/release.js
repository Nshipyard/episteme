import { claims } from "../data/claims.js";
import { publish, hash, canonical } from "../server/archive.js";
import { generateKeyPairSync } from "node:crypto";
import fs from "node:fs";
import { witness } from "../server/evidence.js";
const root = "data/root.pem",
  key = ".private/signing.key";
fs.mkdirSync(".private", { recursive: true, mode: 0o700 });
if (!fs.existsSync(root)) {
  const pair = generateKeyPairSync("ed25519");
  fs.writeFileSync(
    key,
    pair.privateKey.export({ type: "pkcs8", format: "pem" }),
    { mode: 0o600, flag: "wx" },
  );
  fs.writeFileSync(
    root,
    pair.publicKey.export({ type: "spki", format: "pem" }),
  );
}
const rows = claims.flatMap((c) => {
  const base = {
    subject: c.key,
    alias: "Episteme",
    date: "2026-12-18",
    rights: "Original annotations and source references only",
  };
  const events = [{ ...base, id: c.id, type: "question", claim: c }];
  if (c.id === "sqrt-1")
    events.push({
      ...base,
      id: "minus-one",
      subject: "sqrt-1-witness",
      type: "exact witness",
      target: c.proposition,
      x: -1,
      result: witness("real", -1),
    });
  if (c.key === "spectral")
    for (const log of ["spectral-grid", "spectral-replay"]) {
      const content = fs.readFileSync("public/" + log + ".txt", "utf8");
      events.push({
        ...base,
        id: log,
        subject: log,
        type: "local log",
        target: c.argument,
        content,
        digest: hash(content),
      });
    }
  return events;
});
const head = publish(
  "public/archive",
  rows,
  fs.readFileSync(key),
  fs.readFileSync(root),
);
fs.writeFileSync("data/head.txt", head + "\n");
