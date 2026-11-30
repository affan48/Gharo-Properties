/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS entry point loaded directly by Passenger / node */
/**
 * Production entry point for cPanel "Setup Node.js App" (Phusion Passenger) or any plain Node host.
 *   Application startup file: server.js        (run `npm run build` first)
 * Passenger provides the listening socket/port automatically; elsewhere PORT (default 3000) is used.
 * Environment variables come from the cPanel app's "Environment variables" panel or a .env file
 * next to this file (never commit it).
 */
const { createServer } = require("node:http");
const next = require("next");

const port = Number.parseInt(process.env.PORT || "3000", 10);
const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    createServer((req, res) => handle(req, res)).listen(port, () => {
      console.log(`> Gharo Properties ready on port ${port} (${process.env.NODE_ENV || "production"})`);
    });
  })
  .catch((err) => {
    console.error("Failed to start:", err);
    process.exit(1);
  });
