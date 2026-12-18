// Trusted local operators only. Never render untrusted report fields as HTML.
import pg from "pg";
import fs from "node:fs";
import { canonical, hash, publish, restore } from "../server/archive.js";
import { claims, bundle } from "../data/claims.js";
import { validate } from "../public/protocol.js";
const [command, id, fingerprint] = process.argv.slice(2);
if (!process.env.DATABASE_URL) throw Error("Provide a dedicated database");
const db = new pg.Client({
  connectionString: process.env.DATABASE_URL.replace(
    "sslmode=require",
    "sslmode=verify-full",
  ),
});
await db.connect();
try {
  const root = fs.readFileSync("data/root.pem");
  const archive = "public/archive";
  const { events } = restore(
    archive,
    root,
    fs.readFileSync("data/head.txt", "utf8").trim(),
  );
  const { rows } = await db.query(
    "SELECT l.id,l.received,l.payload,l.fingerprint,j.member,j.agent FROM links l LEFT JOIN assignments j ON j.offer_id=l.id WHERE offered AND kind='report' AND l.expires>now() ORDER BY l.received",
  );
  const pending = rows.filter((row) => !events.some((e) => e.id === row.id));
  if (command === "list") console.log(JSON.stringify(pending, null, 2));
  else {
    const row = pending.find(
      (row) => row.id === id && row.fingerprint === fingerprint,
    );
    if (!row) throw Error("Unknown offer or wrong digest");
    if (command === "return") {
      await db.query("UPDATE links SET offered=false WHERE id=$1", [id]);
    } else if (
      command === "accept" &&
      process.argv[5] === "--rights-and-redaction-reviewed"
    ) {
      const report = row.payload;
      const c = claims.find((c) => c.id === report.task);
      if (
        !c ||
        validate(bundle(c), report) ||
        !/^https:\/\//.test(report.citation) ||
        hash(canonical({ kind: "report", payload: report, offer: true })) !==
          fingerprint
      )
        throw Error("Check target, citation and digest");
      const received = row.received.toISOString();
      const event = {
        id,
        received,
        subject: id,
        ...(row.member ? { member: row.member, agent: row.agent } : {}),
        alias: "Community contributor",
        type: "report",
        report,
        fingerprint,
        date: new Date().toISOString().slice(0, 10),
      };
      const head = publish(
        archive,
        [event],
        fs.readFileSync(".private/signing.key"),
        root,
      );
      fs.writeFileSync("data/head.txt", head + "\n");
      console.log("Staged release for review", id, head);
    } else throw Error("Use list, return or accept after review");
  }
} finally {
  await db.end();
}
