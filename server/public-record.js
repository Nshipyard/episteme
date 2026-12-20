import fs from "node:fs";
import { renderRecord } from "./metadata.js";
import { site } from "../data/claims.js";

export async function publicRecord(db, id, image, res) {
  if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id)) return false;
  const {
    rows: [row],
  } = await db.query(
    "SELECT body,delisted_at FROM papers WHERE id::text=$1 AND published_at IS NOT NULL AND expires>now()",
    [id],
  );
  if (!row || (image && row.delisted_at)) return false;
  res.setHeader("Cache-Control", "private, no-store");
  if (image) {
    const { paperCard, shareCard } = await import("./share-card.js");
    const png = await shareCard(paperCard(row.body, id));
    res.setHeader("Content-Type", "image/png");
    res.end(png);
  } else {
    if (row.delisted_at) res.setHeader("X-Robots-Tag", "noindex");
    const template = fs.readFileSync("dist/public-reader.html", "utf8");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(
      renderRecord(
        template,
        row.body,
        site + "/research/p/" + id + "/",
        !row.delisted_at,
      ),
    );
  }
  return true;
}
