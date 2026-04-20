import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { GlobalRole } from "../generated/prisma/enums.js";
import { env } from "../lib/env.js";
import { prisma } from "../lib/prisma.js";

type AuthTokenPayload = {
  sub: string;
  email: string;
  role: string;
};

const extractToken = (req: Request) => {
  const authHeader = req.headers.authorization;

  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  if (typeof req.query.token === "string") {
    return req.query.token;
  }

  return null;
};

export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({ message: "Authentication token is required" });
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

export const requireRole = (role: (typeof GlobalRole)[keyof typeof GlobalRole]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: "Authentication token is required" });
    }

    if (req.user.role !== role) {
      return res.status(403).json({ message: "You do not have access to this action" });
    }

    return next();
  };
};
