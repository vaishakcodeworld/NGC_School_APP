import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, "..");
const mode = process.argv[2] || "dev";
const port = process.env.PORT || "3001";
const edition = process.env.NGC_EDITION || "school_dashboard";

const dataDir = path.join(appDir, "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbFile = path.join(dataDir, `${edition}.db`);
const dbUrl = process.env.DATABASE_URL?.startsWith("file:./")
  ? `file:${path.resolve(appDir, process.env.DATABASE_URL.slice(5))}`
  : process.env.DATABASE_URL || `file:${dbFile}`;

if (!fs.existsSync(dbFile) || fs.statSync(dbFile).size === 0) {
  console.log(`Initializing standalone database at ${dbFile}...`);
  const push = spawnSync(
    process.execPath,
    [path.join(appDir, "scripts", "prisma-local.mjs"), "db", "push", "--skip-generate"],
    { cwd: appDir, env: { ...process.env, DATABASE_URL: dbUrl }, stdio: "inherit" }
  );
  if (push.status !== 0) process.exit(push.status ?? 1);
}

console.log(`\n🚀 Starting NexGenCodify — School Dashboard (Edition 1) on http://localhost:${port} (${mode})`);
console.log(`📦 Database: ${dbUrl}\n`);

const child = spawn(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["next", mode, "-p", String(port)],
  {
    cwd: appDir,
    env: {
      ...process.env,
      NGC_EDITION: edition,
      NEXT_PUBLIC_DEFAULT_EDITION: edition,
      DATABASE_URL: dbUrl,
      PORT: String(port),
    },
    stdio: "inherit",
    shell: process.platform === "win32",
  }
);

child.on("exit", (code) => process.exit(code ?? 0));
