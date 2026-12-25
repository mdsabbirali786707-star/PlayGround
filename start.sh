#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="/home/runner/work/PlayGround/PlayGround"
METADATA_DIR="/home/runner/work/_temp/omgithub-web"
cd "$PROJECT_DIR"

PORT="${PORT:-3000}"
export PORT
export DIST_DIR="$PROJECT_DIR/dist"
DIST_DIR="$PROJECT_DIR/dist"
SOURCE_DIR="$PROJECT_DIR/.omgithub/.github/fixtures/test-project"

/usr/bin/time -p mkdir -p "$DIST_DIR" "$METADATA_DIR"
/usr/bin/time -p rm -rf "$DIST_DIR"
/usr/bin/time -p mkdir -p "$DIST_DIR"
/usr/bin/time -p cp -R "$SOURCE_DIR/." "$DIST_DIR/"

/usr/bin/time -p test -f "$DIST_DIR/index.html"
/usr/bin/time -p /usr/bin/printf '{"project":"%s","directory":"%s"}\n' "$PROJECT_DIR" "$DIST_DIR" > "$METADATA_DIR/deployment-output.json"

exec /usr/bin/time -p node -e '
const { createReadStream, existsSync, statSync } = require("node:fs");
const { createServer } = require("node:http");
const { extname, join, normalize } = require("node:path");
const root = process.env.DIST_DIR;
const port = Number(process.env.PORT || 3000);
const types = {".css":"text/css",".html":"text/html",".js":"text/javascript",".json":"application/json",".png":"image/png",".svg":"image/svg+xml",".ico":"image/x-icon"};
createServer((req,res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname); }
  catch (_) { res.writeHead(400).end("Bad request"); return; }
  const relative = pathname === "/" ? "index.html" : normalize(pathname).replace(/^[/\\]+/, "");
  let file = join(root, relative);
  if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404).end("Not found"); return; }
  if (statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file)) { res.writeHead(404).end("Not found"); return; }
  res.writeHead(200, {"content-type": `${types[extname(file)] || "application/octet-stream"}; charset=utf-8`});
  createReadStream(file).pipe(res);
}).listen(port, "0.0.0.0", () => console.log(`Hollow Creek listening on ${port}; serving ${root}`));
'