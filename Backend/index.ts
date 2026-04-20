import "dotenv/config";
import cors from "cors";
import express from "express";
import { createServer } from "node:http";
import route from "./routers/route.js";
import { env } from "./lib/env.js";
import { closeRealtimeStream } from "./lib/realtime.js";

const app = express();
const server = createServer(app);

app.use(
  cors({
    origin: env.frontendOrigin === "*" ? true : env.frontendOrigin.split(","),
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "team-task-management-api" });
});

app.use("/api", route);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);

  if (err instanceof Error) {
    return res.status(500).json({ message: err.message });
  }

  return res.status(500).json({ message: "Unexpected server error" });
});

server.listen(env.port, () => {
  console.log(`API listening on http://localhost:${env.port}`);
});

const shutdown = async () => {
  closeRealtimeStream();
  server.close(() => {
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
