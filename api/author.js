import { requestLimit } from "../public/proof-source.js";
import pg from "pg";
import { author } from "../server/author.js";
const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL?.replace(
    "sslmode=require",
    "sslmode=verify-full",
  ),
  max: 3,
  connectionTimeoutMillis: 8000,
});
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const reply = (status, data) => res.status(status).json(data);
  if (
    req.method !== "POST" ||
    !/^application\/json(;|$)/i.test(req.headers["content-type"] || "") ||
    !req.body ||
    Buffer.byteLength(JSON.stringify(req.body)) >
      (req.body.op === "submit" ? requestLimit : 65536)
  )
    return reply(400, {
      error: "JSON limit is 64 KiB, or 1.25 MiB for paper submissions.",
    });
  const sid =
    req.headers.origin === "https://episteme.nshipyard.com"
      ? req.headers.cookie?.match(
          /(?:^|; )__Host-episteme=([a-f0-9]{64})(?:$|;)/,
        )?.[1]
      : undefined;
  const token = req.headers.authorization?.match(
    /^Bearer ([a-f0-9]{64})$/,
  )?.[1];
  try {
    return reply(200, await author(db, req.body, { sid, token }));
  } catch (e) {
    return reply(e.status || 503, {
      error: e.status ? e.message : "Service unavailable.",
    });
  }
}
