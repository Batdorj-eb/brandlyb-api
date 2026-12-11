import { app } from "./app";
import { config } from "./config";
import { pool } from "./db/pool";

const server = app.listen(config.port, () => {
  console.log(`API http://localhost:${config.port}`);
});

async function shutdown() {
  server.close();
  await pool.end();
}

process.on("SIGINT", () => {
  void shutdown();
});

process.on("SIGTERM", () => {
  void shutdown();
});
