import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.join(here, "..");

dotenv.config({ path: path.join(apiRoot, ".env") });

function resolveDbPath() {
  const raw = process.env.DATABASE_PATH;
  if (!raw) return path.join(apiRoot, "data", "tsb.sqlite");
  return path.isAbsolute(raw) ? raw : path.resolve(apiRoot, raw);
}

const [major, minor] = process.versions.node.split(".").map(Number);

export const config = {
  port: Number(process.env.PORT || 3001),
  jwtSecret: process.env.JWT_SECRET || "tsb-dev-secret-cambia-esto-en-produccion",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  dbPath: resolveDbPath(),
  isProd: process.argv.includes("--prod") || process.env.NODE_ENV === "production",
  nodeTooOld: major < 22 || (major === 22 && minor < 13),
};
