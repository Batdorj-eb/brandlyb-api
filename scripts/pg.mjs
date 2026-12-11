import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const dataDir = path.join(root, ".pgdata");
const binDir = "C:\\Program Files\\PostgreSQL\\18\\bin";
const initdb = path.join(binDir, "initdb.exe");
const pgCtl = path.join(binDir, "pg_ctl.exe");
const action = process.argv[2];

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (action === "init") {
  if (existsSync(path.join(dataDir, "PG_VERSION"))) {
    console.log("Postgres data dir already exists");
    process.exit(0);
  }
  const pwFile = path.join(root, ".pg-init-pw");
  writeFileSync(pwFile, "brandlyb\n", "utf8");
  try {
    run(initdb, ["-D", dataDir, "-U", "brandlyb", "-A", "scram-sha-256", "--pwfile", pwFile, "-E", "UTF8"]);
  } finally {
    rmSync(pwFile, { force: true });
  }
  process.exit(0);
}

if (!existsSync(dataDir)) {
  console.error("Run npm run db:init first");
  process.exit(1);
}

if (action === "up") {
  const started = spawnSync(pgCtl, ["-D", dataDir, "-l", path.join(dataDir, "server.log"), "-o", "-p 5434", "start"], {
    stdio: "inherit",
  });
  if (started.status !== 0) console.log("Postgres is already running");
  const createdb = path.join(binDir, "createdb.exe");
  const create = spawnSync(createdb, ["-h", "localhost", "-p", "5434", "-U", "brandlyb", "brandlyb"], {
    stdio: "inherit",
    env: { ...process.env, PGPASSWORD: "brandlyb" },
  });
  if (create.status !== 0 && create.status !== 1) process.exit(create.status ?? 1);
  process.exit(0);
}

if (action === "down") {
  run(pgCtl, ["-D", dataDir, "stop"]);
  process.exit(0);
}

console.error("Use init, up, or down");
process.exit(1);
