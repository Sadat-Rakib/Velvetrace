#!/usr/bin/env node
import { serveVelvetraceStdio } from "./server.js";

serveVelvetraceStdio().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
