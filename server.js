const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 3456;
const ROOT = __dirname;
const STATUS_FILE = path.join(ROOT, "status.json");
const VALID_AGENTS = ["anas", "adam", "naufal", "lokman", "fahim"];

const STATIC_FILES = {
  "/": { file: "index.html", type: "text/html; charset=utf-8" },
  "/index.html": { file: "index.html", type: "text/html; charset=utf-8" },
  "/style.css": { file: "style.css", type: "text/css; charset=utf-8" },
  "/app.js": { file: "app.js", type: "application/javascript; charset=utf-8" }
};

function readStatus() {
  const base = Object.fromEntries(VALID_AGENTS.map(a => [a, { status: "idle", task: "" }]));
  try {
    return { ...base, ...JSON.parse(fs.readFileSync(STATUS_FILE, "utf8")) };
  } catch (_) {
    return base;
  }
}

function writeStatus(data) {
  const tmp = `${STATUS_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", "utf8");
  fs.renameSync(tmp, STATUS_FILE);
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  // GET /api/status
  if (req.method === "GET" && urlPath === "/api/status") {
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate"
    });
    res.end(JSON.stringify(readStatus()));
    return;
  }

  // POST /api/status
  if (req.method === "POST" && urlPath === "/api/status") {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 8192) req.destroy();
    });
    req.on("end", () => {
      try {
        const payload = JSON.parse(body || "{}");
        const current = readStatus();

        // Sokong format { agent, status, task } atau objek penuh { anas: {...}, ... }
        if (payload.agent && VALID_AGENTS.includes(payload.agent)) {
          const st = payload.status === "busy" ? "busy" : "idle";
          const task = st === "busy" ? String(payload.task || "Sedang bertugas...").slice(0, 60) : "";
          current[payload.agent] = { status: st, task };
        } else {
          for (const a of VALID_AGENTS) {
            if (payload[a] && typeof payload[a] === "object") {
              const st = payload[a].status === "busy" ? "busy" : "idle";
              const task = st === "busy" ? String(payload[a].task || "Sedang bertugas...").slice(0, 60) : "";
              current[a] = { status: st, task };
            }
          }
        }

        writeStatus(current);
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store"
        });
        res.end(JSON.stringify(current));
      } catch (_) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "JSON tidak sah" }));
      }
    });
    return;
  }

  // Fail statik
  const entry = STATIC_FILES[urlPath];
  if (req.method === "GET" && entry) {
    fs.readFile(path.join(ROOT, entry.file), (err, content) => {
      if (err) {
        res.writeHead(500);
        res.end("Ralat membaca fail");
        return;
      }
      res.writeHead(200, { "Content-Type": entry.type, "Cache-Control": "no-cache" });
      res.end(content);
    });
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Tidak ditemui");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Pejabat Maya 2D LIVE di http://localhost:${PORT}`);
});
