import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { User } from "../models/index.js";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Never fall back to a fixed string: production requires a strong secret, and
 * local runs without one get a random per-process secret (sessions reset on restart).
 */
function resolveSecret() {
  const s = process.env.JWT_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("JWT_SECRET must be set (32+ chars) in production");
  return crypto.randomBytes(48).toString("hex");
}
const SECRET = resolveSecret();

export const signToken = (user) => jwt.sign({ sub: String(user._id) }, SECRET, { algorithm: "HS256", expiresIn: "7d" });

/** Wrap async route handlers so rejections reach the error middleware. */
export const handle = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Verifies the token and loads the user, so role changes take effect immediately. */
export const requireAuth = handle(async (req, _res, next) => {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) throw new HttpError(401, "Please sign in");
  let payload;
  try {
    payload = jwt.verify(token, SECRET, { algorithms: ["HS256"] });
  } catch {
    throw new HttpError(401, "Session expired — please sign in again");
  }
  const user = await User.findById(payload.sub);
  if (!user) throw new HttpError(401, "Account not found");
  req.user = user;
  next();
});

/** Like requireAuth, but anonymous requests continue without a user. */
export const optionalAuth = (req, res, next) => (req.headers.authorization ? requireAuth(req, res, next) : next());

export const requireAdmin = (req, _res, next) => (req.user?.role === "admin" ? next() : next(new HttpError(403, "Admins only")));

export const objectId = (value, what = "Resource") => {
  if (!mongoose.isValidObjectId(value)) throw new HttpError(404, `${what} not found`);
  return value;
};

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) return res.status(400).json({ error: err.issues[0]?.message ?? "Invalid input" });
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err?.code === 11000) return res.status(409).json({ error: "That already exists" });
  if (err instanceof mongoose.Error.ValidationError) return res.status(400).json({ error: Object.values(err.errors)[0]?.message });
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
}

export const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
