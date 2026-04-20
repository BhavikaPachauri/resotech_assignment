import jwt from "jsonwebtoken";
import { env } from "../lib/env.js";
import { prisma } from "../lib/prisma.js";
const extractToken = (req) => {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
        return authHeader.slice(7);
    }
    if (typeof req.query.token === "string") {
        return req.query.token;
    }
    return null;
};
export const requireAuth = async (req, res, next) => {
    const token = extractToken(req);
    if (!token) {
        return res.status(401).json({ message: "Authentication token is required" });
    }
    try {
        const payload = jwt.verify(token, env.jwtSecret);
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
    }
    catch {
        return res.status(401).json({ message: "Invalid or expired token" });
    }
};
export const requireRole = (role) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: "Authentication token is required" });
        }
        if (req.user.role !== role) {
            return res.status(403).json({ message: "You do not have access to this action" });
        }
        return next();
    };
};
