
const mongoose = require("mongoose");
const dns = require("node:dns");

dns.setServers(["192.168.2.1"]);

const { config, assertConfig } = require("./config/env");
const { connectDB } = require("./config/db");
const app = require("./app");

async function start() {
  assertConfig();
  await connectDB();

  const server = app.listen(config.port, () => {
    console.log(
      `JobHunt server running at http://localhost:${config.port} (${config.env})`
    );
  });

  const shutdown = (signal) => {
    console.log(`\n${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

start().catch((error) => {
  console.error("Failed to start server:", error.message);
  process.exit(1);
});
