import { requestLimit } from "../public/proof-source.js";
import pg from "pg";
import { Magic } from "@magic-sdk/admin";
import { network } from "../server/network.js";
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL?.replace(
    "sslmode=require",
    "sslmode=verify-full",
  ),
  max: 3,
  connectionTimeoutMillis: 8000,
});
let sdk;
async function magic() {
  if (!sdk) sdk = await Magic.init(process.env.MAGIC_SECRET_KEY);
  if (!sdk.clientId) throw Error("Missing application");
  return sdk;
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const reply = (s, d) => res.status(s).json(d);
  if (
    req.method !== "POST" ||
    !/^application\/json(;|$)/i.test(req.headers["content-type"] || "") ||
    !req.body ||
    typeof req.body.op !== "string" ||
    Buffer.byteLength(JSON.stringify(req.body)) >
      (["stagePaper","requestPaper","publishReview"].includes(req.body.op) ? requestLimit : 65536)
  )
    return reply(400, {
      error: "JSON limit is 64 KiB, or 1.25 MiB for paper submissions.",
    });
  const { op, did } = req.body;
  if (
    ![
      "stagePaper",
      "publishReview",
      "publicPapers",
      "agentStatus",
      "next",
      "finish",
      "decline",
      "pair",
      "profile",
      "config",
    ].includes(op) &&
    req.headers.origin !== "https://episteme.nshipyard.com"
  )
    return reply(403, { error: "Use the Episteme site" });
  const cookie = "__Host-episteme";
  const auth = {
    ip:
      req.headers["x-vercel-forwarded-for"] ||
      req.socket.remoteAddress ||
      "unknown",
    sid: req.headers.cookie?.match(
      /(?:^|; )__Host-episteme=([a-f0-9]{64})(?:$|;)/,
    )?.[1],
    token: req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1],
  };
  try {
    if (["config", "login", "signup"].includes(op)) {
      if (!process.env.MAGIC_SECRET_KEY || !process.env.MAGIC_PUBLISHABLE_KEY)
        return reply(503, { error: "Sign-in is unavailable" });
      const m = await magic();
      if (op === "config")
        return reply(200, { key: process.env.MAGIC_PUBLISHABLE_KEY });
      try {
        if (typeof did !== "string" || did.length > 8192) throw Error();
        m.token.validate(did);
        const claim = m.token.decode(did)[1];
        if (
          !claim.tid ||
          !Number.isFinite(claim.ext) ||
          !Number.isFinite(claim.iat) ||
          Math.abs(Date.now() / 1000 - claim.iat) > 600
        )
          throw Error();
        const user = await m.users.getMetadataByToken(did);
        if (!user.email || user.issuer !== claim.iss) throw Error();
        auth.issuer = user.issuer;
        auth.proof = user.issuer + "/" + claim.tid;
      } catch {
        return reply(401, {
          error: "Magic could not verify this link. Sign in again.",
        });
      }
    }
    const result = await network(pool, req.body, auth);
    if (["login", "signup", "logout"].includes(op)) {
      res.setHeader("Set-Cookie", [
        `${cookie}=${result.sid || ""}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${result.sid ? 604800 : 0}`,
        `__Host-epimember=1; Secure; SameSite=Lax; Path=/; Max-Age=${result.sid ? 604800 : 0}`,
      ]);
      return reply(200, { ok: true });
    }
    return reply(200, result);
  } catch (e) {
    return reply(e.status || 503, {
      error: e.status ? e.message : "Service unavailable. Try again later.",
    });
  }
}
