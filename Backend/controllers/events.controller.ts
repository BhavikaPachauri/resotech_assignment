import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../lib/env.js";
import { addRealtimeClient, removeRealtimeClient } from "../lib/realtime.js";

export const streamEvents = (req: Request, res: Response) => {
  const token = typeof req.query.token === "string" ? req.query.token : null;

  if (!token) {
    return res.status(401).json({ message: "Authentication token is required" });
  }

  try {
    jwt.verify(token, env.jwtSecret);
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  });

  addRealtimeClient(res);
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  req.on("close", () => {
    removeRealtimeClient(res);
  });
};
