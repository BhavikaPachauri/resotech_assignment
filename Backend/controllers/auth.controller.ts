import type { Request, Response } from "express";
import { GlobalRole } from "../generated/prisma/enums.js";
import { comparePassword, createToken, hashPassword } from "../lib/auth.js";
import { prisma } from "../lib/prisma.js";

const sanitizeUser = (user: { id: string; name: string; email: string; role: GlobalRole }) => user;

export const register = async (req: Request, res: Response) => {
  const { name, email, password } = req.body as {
    name?: string;
    email?: string;
    password?: string;
  };

  if (!name || !email || !password) {
    return res.status(400).json({ message: "Name, email, and password are required" });
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true },
  });

  if (existingUser) {
    return res.status(409).json({ message: "Email is already registered" });
  }

  const userCount = await prisma.user.count();
  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      email: email.toLowerCase(),
      password: await hashPassword(password),
      role: userCount === 0 ? GlobalRole.ADMIN : GlobalRole.USER,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  return res.status(201).json({
    token: createToken(user),
    user: sanitizeUser(user),
  });
};

export const login = async (req: Request, res: Response) => {
  const { email, password } = req.body as {
    email?: string;
    password?: string;
  };

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      password: true,
    },
  });

  if (!user) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  const isPasswordValid = await comparePassword(password, user.password);

  if (!isPasswordValid) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  return res.json({
    token: createToken(user),
    user: sanitizeUser(user),
  });
};

export const getCurrentUser = async (req: Request, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ message: "Authentication token is required" });
  }

  return res.json({ user: req.user });
};
