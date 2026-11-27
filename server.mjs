import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const PORT = Number(process.env.PORT || 8731);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".vcf": "text/vcard; charset=utf-8",
  ".vcard": "text/vcard; charset=utf-8",
};

function resolveFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const relative = decoded.replace(/^\/+/, "");
  const full = path.resolve(ROOT, relative);
  if (full !== ROOT && !full.startsWith(`${ROOT}${path.sep}`)) return null;
  return full;
}

function send(res, status, body, type, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const full = resolveFile(req.url || "/");
  if (!full) {
    send(res, 400, "Bad path", "text/plain; charset=utf-8");
    return;
  }
  let target = full;
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    target = path.join(target, "index.html");
  }
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    const ext = path.extname(full);
    if (!ext || ext === ".html") {
      target = path.join(ROOT, "index.html");
    } else {
      send(res, 404, "Not found", "text/plain; charset=utf-8");
      return;
    }
  }
  const ext = path.extname(target);
  const type = TYPES[ext] || "application/octet-stream";
  const headers = {};
  if (ext === ".vcf" || ext === ".vcard") {
    headers["Content-Disposition"] = `inline; filename="${path.basename(target)}"`;
  }
  send(res, 200, fs.readFileSync(target), type, headers);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`PageLink preview at http://127.0.0.1:${PORT}`);
});
