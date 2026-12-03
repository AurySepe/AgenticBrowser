import { createServer } from "node:http";
import { createNodeApp } from "./app.js";
import { createProductionDependencies } from "./composition.js";
import { extractBearerToken, verifyAuthToken } from "./lib/auth.js";
import { env } from "./lib/env.js";
import { prisma } from "./lib/prisma.js";

const handler = createNodeApp(createProductionDependencies());

const server = createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", env.CORS_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  const token = extractBearerToken(req.headers.authorization);
  const verified = token !== null ? verifyAuthToken(token, env.AUTH_SECRET, Date.now()) : null;

  void handler
    .handle(req, res, {
      context: { userId: verified !== null ? verified.userId : null },
    })
    .then(({ matched }) => {
      if (!matched) {
        res.statusCode = 404;
        res.end("Not found");
      }
    });
});

server.listen(env.PORT, "0.0.0.0", () => {
  console.log(`Trip Planner API listening on http://localhost:${String(env.PORT)}`);
  console.log(`API docs available at http://localhost:${String(env.PORT)}/docs`);
});

async function shutdown(): Promise<void> {
  await prisma.$disconnect();
  server.close();
}

process.on("SIGINT", () => {
  void shutdown();
});
process.on("SIGTERM", () => {
  void shutdown();
});
