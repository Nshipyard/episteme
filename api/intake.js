import pg from "pg";
import { links } from "../server/links.js";
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL?.replace(
    "sslmode=require",
    "sslmode=verify-full",
  ),
  max: 3,
  connectionTimeoutMillis: 8000,
  idleTimeoutMillis: 5000,
});
export default async function intake(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  if (!process.env.DATABASE_URL)
    return res.status(503).json({ error: "Storage unavailable" });
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  if (!/^application\/json(;|$)/i.test(req.headers["content-type"] || ""))
    return res.status(415).json({ error: "Send JSON" });
  try {
    const result = await links(
      pool,
      req.body,
      req.headers["idempotency-key"],
      req.headers["x-vercel-forwarded-for"] ||
        req.socket.remoteAddress ||
        "unknown",
      req.headers.origin === "https://episteme.nshipyard.com"
        ? req.headers.cookie?.match(
            /(?:^|; )__Host-episteme=([a-f0-9]{64})(?:$|;)/,
          )?.[1]
        : undefined,
    );
    res.status(200).json(result);
  } catch (e) {
    if (e.status === 429) res.setHeader("Retry-After", "3600");
    res.status(e.status || 503).json({
      error: e.status ? e.message : "Unable to save. Retry with the same key.",
    });
  }
}
