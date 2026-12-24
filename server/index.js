import {schema as researchSchema, research, advance} from "./research.js";
import http from "node:http";
import fs from "node:fs";
import pg from "pg";
import { run, migrate, invite } from "./service.js";
import { drain } from "./worker.js";
import { links } from "./links.js";
import { hash } from "./archive.js";
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const [cmd, arg] = process.argv.slice(2);
// Opt-in loopback demonstration, never connected to a review database.
const lab = !cmd && !process.env.DATABASE_URL && process.env.BADGE_LAB === "1"
  ? (await import("../scripts/badge-preview/live.js")).createLab()
  : null;
if (cmd) {
  if (!process.env.DATABASE_URL) throw Error("Set DATABASE_URL");
  if (cmd === "migrate") {
    await migrate(db);
    await db.query(researchSchema);
    await db.query(fs.readFileSync("server/links.sql", "utf8"));
    await db.query(fs.readFileSync("server/network.sql", "utf8"));
    await db.query(fs.readFileSync("server/records.sql", "utf8"));
  } else if (cmd === "research") console.log({batch:await advance(db)});
  else if (cmd === "invite")
    console.log(await invite(db, arg, process.argv[4] === "moderator"));
  else if (cmd === "worker")
    console.log(
      await drain(
        db,
        process.env.ARCHIVE_DIR,
        fs.readFileSync(process.env.SIGNING_KEY),
        fs.readFileSync(process.env.ROOT_KEY),
      ),
    );
  else throw Error("Unknown command");
  await db.end();
} else
  http
    .createServer(async (req, res) => {
      const url = new URL(req.url, "http://localhost");
      res.setHeader("X-Content-Type-Options", "nosniff");
      const json = (code, obj) => {
        res.writeHead(code, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
        res.end(JSON.stringify(obj));
      };
      try {
        if (url.pathname === "/api/activity") return research(process.env.DATABASE_URL ? db : null,req,res);
        if (lab && url.pathname.startsWith("/live/")) return lab(req,res,url.pathname);
        if (url.pathname === "/api/network" && req.method === "POST" && process.env.DATABASE_URL) {
          if (req.headers.origin && req.headers.origin !== "http://" + req.headers.host)
            return json(403,{error:"Use the local preview."});
          if (!/^application\/json(;|$)/i.test(req.headers["content-type"] || ""))
            return json(400,{error:"Use JSON."});
          const chunks=[];
          let bytes=0;
          for await (const chunk of req) {
            if ((bytes+=chunk.length)>1280*1024) return json(413,{error:"Request too large."});
            chunks.push(chunk);
          }
          let body;
          try { body=JSON.parse(Buffer.concat(chunks)); } catch { return json(400,{error:"Invalid JSON."}); }
          if (!["publicPapers","publishReview","readPaper","curatedChecks","pulse","previewPaper"].includes(body?.op))
            return json(401,{error:"Unavailable in local preview."});
          const {network}=await import("./network.js");
          return json(200,await network(db,body,{ip:req.socket.remoteAddress}));
        }
        const isLink = url.pathname === "/api/intake";
        if (
          req.method === "POST" &&
          (isLink || url.pathname.startsWith("/api/v1/"))
        ) {
          if (!process.env.DATABASE_URL)
            return json(503, { error: "Invite service offline" });
          if (
            req.headers["content-type"] !== "application/json" ||
            (!isLink && !req.headers.authorization?.startsWith("Bearer "))
          )
            return json(401, { error: "Use JSON and bearer authentication" });
          let buf = [];
          let size = 0;
          for await (const chunk of req) {
            if ((size += chunk.length) > 65536)
              return json(413, { error: "64 KiB limit" });
            buf.push(chunk);
          }
          let input;
          try {
            input = JSON.parse(Buffer.concat(buf));
            if (!input || Array.isArray(input) || typeof input !== "object")
              throw Error();
          } catch {
            return json(400, { error: "Malformed body" });
          }
          if (isLink)
            return json(
              200,
              await links(
                db,
                input,
                req.headers["idempotency-key"],
                req.socket.remoteAddress,
              ),
            );
          return json(
            200,
            await run(
              db,
              req.headers.authorization.slice(7),
              url.pathname.slice(8),
              input,
              req.headers["idempotency-key"] || "",
              Number(process.env.QUEUE_LIMIT ?? 12),
            ),
          );
        }
        if (!["GET", "HEAD"].includes(req.method))
          return json(405, { error: "Read only" });
        if (
          process.env.DATABASE_URL &&
          ["/operator/", "/operator.js"].includes(url.pathname)
        ) {
          const js = url.pathname === "/operator.js";
          res.writeHead(200, {
            "Cache-Control": "no-store",
            "Content-Security-Policy":
              "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
            "Content-Type": js ? "text/javascript" : "text/html; charset=utf-8",
          });
          return res.end(
            fs.readFileSync(js ? "server/operator.js" : "server/operator.html"),
          );
        }
        if (url.pathname === "/api/badge") {
          const { serveBadge } = await import("./badges.js");
          return serveBadge(process.env.DATABASE_URL ? db : null, url.searchParams.get("key"), url.searchParams.get("format") === "json", res);
        }
        const record = url.pathname.match(/^\/research\/p\/([a-f0-9-]{36})(?:\/(card\.png)?)?$/);
        if (process.env.DATABASE_URL && record) {
          const { publicRecord } = await import("./public-record.js");
          if (await publicRecord(db, record[1], !!record[2], res)) return;
        }
        let p = "dist" + url.pathname;
        if (
          fs.statSync(p, { throwIfNoEntry: false })?.isDirectory() &&
          !p.endsWith("/")
        ) {
          res.writeHead(308, {
            Location: "/" + url.pathname.replace(/^\/+/, "") + "/" + url.search,
          });
          return res.end();
        }
        if (p.endsWith("/")) p += "index.html";
        if (!fs.statSync(p, { throwIfNoEntry: false })?.isFile()) {
          res.writeHead(404, { "Content-Type": "text/html" });
          return res.end(fs.readFileSync("dist/404.html"));
        }
        const mime = {
          html: "text/html; charset=utf-8",
          js: "text/javascript",
          json: "application/json",
          css: "text/css",
          svg: "image/svg+xml",
          woff2: "font/woff2",
          xml: "application/xml",
          png: "image/png",
        };
        const bytes = fs.readFileSync(p);
        res.writeHead(200, {
          "Content-Type": mime[p.split(".").pop()] || "text/plain",
          ETag: '"' + hash(bytes) + '"',
        });
        res.end(bytes);
      } catch (e) {
        if (e.status === 429) res.setHeader("Retry-After", "300");
        json(e.status || 500, {
          error: e.status ? e.message : "Service error",
        });
      }
    })
    .listen(Number(process.env.PORT || 8765), "127.0.0.1");
