import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { env } from "./env.js";
export const hashPassword = (value) => bcrypt.hash(value, 10);
export const comparePassword = (value, hash) => bcrypt.compare(value, hash);
export const createToken = (user) => jwt.sign({
    sub: user.id,
    email: user.email,
    role: user.role,
}, env.jwtSecret, { expiresIn: "7d" });
