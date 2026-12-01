#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

const STATUS_FILE = path.join(__dirname, "status.json");
const VALID_AGENTS = ["anas", "adam", "naufal", "lokman", "fahim"];

const [, , rawAgent, rawStatus, ...taskParts] = process.argv;
const agent = (rawAgent || "").toLowerCase();
const status = (rawStatus || "").toLowerCase();
const task = status === "busy" ? taskParts.join(" ").trim() : "";

if (!VALID_AGENTS.includes(agent) || !["busy", "idle"].includes(status)) {
  console.error("Guna: node set-status.js <anas|adam|naufal|lokman|fahim> <busy|idle> [tajuk tugasan]");
  process.exit(1);
}

let data = Object.fromEntries(VALID_AGENTS.map(a => [a, { status: "idle", task: "" }]));
try {
  data = { ...data, ...JSON.parse(fs.readFileSync(STATUS_FILE, "utf8")) };
} catch (_) {
  // Guna default jika fail belum wujud
}

data[agent] = { status, task: status === "busy" ? (task || "Sedang bertugas...") : "" };

const tmpFile = `${STATUS_FILE}.tmp`;
fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2) + "\n", "utf8");
fs.renameSync(tmpFile, STATUS_FILE);

console.log(`OK: ${agent} -> ${status}${data[agent].task ? ` (${data[agent].task})` : ""}`);
