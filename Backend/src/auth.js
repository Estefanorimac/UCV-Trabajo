import jwt from "jsonwebtoken";
import { config } from "./config.js";

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: "7d" });
}

function readToken(req) {
  const header = req.headers.authorization || "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

function userFromToken(db, token) {
  const payload = jwt.verify(token, config.jwtSecret);
  return db.prepare("SELECT id, email, role, name FROM users WHERE id = ?").get(payload.sub) || null;
}

export function requireAuth(db) {
  return (req, res, next) => {
    const token = readToken(req);
    if (!token) return res.status(401).json({ error: "Necesitas iniciar sesión." });
    try {
      const user = userFromToken(db, token);
      if (!user) return res.status(401).json({ error: "La sesión ya no es válida." });
      req.user = user;
      next();
    } catch {
      return res.status(401).json({ error: "Sesión vencida. Vuelve a entrar." });
    }
  };
}

export function optionalAuth(db) {
  return (req, _res, next) => {
    const token = readToken(req);
    if (!token) return next();
    try {
      req.user = userFromToken(db, token) || undefined;
    } catch {
      req.user = undefined;
    }
    next();
  };
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) {
      return res.status(403).json({ error: "Tu tipo de cuenta no puede hacer esto." });
    }
    next();
  };
}
