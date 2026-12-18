import fs from "node:fs";
import { publish, restore, canonical } from "./archive.js";
export async function drain(pool, dir, key, pub, crash) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    await db.query("SELECT pg_advisory_xact_lock(917721)");
    const { rows } = await db.query("SELECT * FROM outbox ORDER BY seq");
    fs.mkdirSync(dir, { recursive: true });
    const existing = restore(dir, pub);
    if (existing.events.length > rows.length)
      throw Error("unrecognized archive suffix");
    for (const [i, row] of rows.entries()) {
      if (row.checkpoint && row.checkpoint !== existing.heads[i])
        throw Error("checkpoint divergence");
      if (
        i < existing.events.length &&
        canonical(existing.events[i]) !==
          canonical({ ...row.payload, sequence: i + 1 })
      )
        throw Error("payload divergence");
    }
    const head = publish(
      dir,
      rows.map((r) => r.payload),
      key,
      pub,
      crash,
    );
    const released = restore(dir, pub, head);
    if (released.events.length !== rows.length)
      throw Error("archive divergence");
    await db.query(
      "UPDATE intake SET state='published' WHERE id IN (SELECT id FROM outbox WHERE checkpoint IS NULL)",
    );
    for (const [i, row] of rows.entries())
      if (!row.checkpoint)
        await db.query("UPDATE outbox SET checkpoint=$1 WHERE seq=$2", [
          released.heads[i],
          row.seq,
        ]);
    await db.query("COMMIT");
    return head;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}
