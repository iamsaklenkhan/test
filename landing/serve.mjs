#!/usr/bin/env node
/**
 * Production static server for the Najma Agent API landing page.
 *
 * Node port of serve.py — same behaviour, no Python required.
 *
 *   node landing/serve.mjs --port 8080
 *   node landing/serve.mjs --port 8080 --dir landing
 *
 * Features:
 *   - Correct Content-Type for html/css/js/svg/json/ico
 *   - ETag + Last-Modified conditional GET (304 Not Modified)
 *   - Cache-Control: no-cache for index.html, long max-age for assets
 *   - gzip for text assets when the client accepts it
 *   - Directory traversal blocked
 *   - Security headers (nosniff, frame options, referrer policy)
 */
import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

const EXTRA_TYPES = {
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

const COMPRESSIBLE = new Set([
  ".html", ".css", ".js", ".mjs", ".json", ".svg", ".txt", ".webmanifest", ".xml",
]);
const GZIP_MIN_BYTES = 1024;

/**
 * The landing page is a built React app (Vite). Serve landing/dist when it exists,
 * fall back to landing/legacy (the old zero-build page) before the first build.
 */
function defaultDir() {
  const built = path.join(HERE, "dist");
  if (fs.existsSync(path.join(built, "index.html"))) return built;
  const legacy = path.join(HERE, "legacy");
  if (fs.existsSync(path.join(legacy, "index.html"))) return legacy;
  return HERE;
}

function parseArgs(argv) {
  const out = { host: "127.0.0.1", port: 8080, dir: defaultDir() };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--host" && argv[i + 1]) out.host = argv[++i];
    else if (arg === "--port" && argv[i + 1]) out.port = Number(argv[++i]);
    else if (arg === "--dir" && argv[i + 1]) out.dir = argv[++i];
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const ROOT = path.resolve(args.dir);

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (EXTRA_TYPES[ext]) return EXTRA_TYPES[ext];
  const fallback = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".txt": "text/plain; charset=utf-8",
    ".pdf": "application/pdf",
  };
  return fallback[ext] || "application/octet-stream";
}

function resolveTarget(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded === "" || decoded === "/") decoded = "/index.html";
  const target = path.normalize(path.join(ROOT, decoded.replace(/^[/\\]+/, "")));
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) return null;
  try {
    if (fs.statSync(target).isDirectory()) return path.join(target, "index.html");
  } catch {
    return null;
  }
  return target;
}

function etagFor(filePath, stat) {
  const raw = filePath + ":" + stat.mtimeMs + ":" + stat.size;
  return '"' + crypto.createHash("sha256").update(raw).digest("hex").slice(0, 24) + '"';
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  const target = resolveTarget(urlPath);

  if (!target) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  let stat;
  try {
    stat = await fsp.stat(target);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  if (!stat.isFile()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const etag = etagFor(target, stat);
  const isIndex = path.basename(target) === "index.html";
  const cache = isIndex ? "no-cache" : "public, max-age=3600";

  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, { ETag: etag, "Cache-Control": cache, "Content-Length": "0" });
    res.end();
    return;
  }

  let payload = await fsp.readFile(target);
  const headers = {
    "Content-Type": contentType(target),
    "Cache-Control": cache,
    ETag: etag,
    "Last-Modified": new Date(stat.mtimeMs).toUTCString(),
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "SAMEORIGIN",
  };

  const accept = String(req.headers["accept-encoding"] || "").toLowerCase();
  const ext = path.extname(target).toLowerCase();
  if (accept.includes("gzip") && COMPRESSIBLE.has(ext) && payload.length >= GZIP_MIN_BYTES) {
    payload = zlib.gzipSync(payload, { level: 6 });
    headers["Content-Encoding"] = "gzip";
    headers.Vary = "Accept-Encoding";
  }
  headers["Content-Length"] = String(payload.length);

  res.writeHead(200, headers);
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(payload);
});

server.listen(args.port, args.host, () => {
  console.log("Landing page serving " + ROOT + " at http://" + args.host + ":" + args.port);
});

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.error("Port " + args.port + " is already in use. Try: node landing/serve.mjs --port 8081");
    process.exit(1);
  }
  throw err;
});
