import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, "..");
const enginesDir = path.join(appDir, "node_modules", "@prisma", "engines");

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error("Usage: node prisma-local.mjs <prisma-subcommand...>");
  process.exit(1);
}

const dataDir = path.join(appDir, "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const queryEngine = path.join(
  enginesDir,
  process.platform === "win32" ? "query_engine-windows.dll.node" : "libquery_engine-debian-openssl-3.0.x.so.node"
);
const schemaEngine = path.join(
  enginesDir,
  process.platform === "win32" ? "schema-engine-windows.exe" : "schema-engine"
);

const env = {
  ...process.env,
  PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING: "1",
  DATABASE_URL: process.env.DATABASE_URL || `file:${path.join(dataDir, "school_dashboard.db")}`,
};

if (fs.existsSync(queryEngine)) env.PRISMA_QUERY_ENGINE_LIBRARY = queryEngine;
if (fs.existsSync(schemaEngine)) env.PRISMA_SCHEMA_ENGINE_BINARY = schemaEngine;

const res = spawnSync(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["prisma", ...args, "--schema=prisma/schema.local.prisma"],
  {
    cwd: appDir,
    env,
    stdio: "inherit",
    shell: process.platform === "win32",
  }
);

process.exit(res.status ?? 0);
