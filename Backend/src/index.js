import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import { config } from "./config.js";
import { openDatabase } from "./db.js";
import { registerRoutes } from "./routes.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const webDist = path.resolve(here, "../../Frontend/dist");

if (config.nodeTooOld) {
  console.error(`Node ${process.versions.node} es antiguo para esta app. Usa Node.js 22.13 o superior.`);
  process.exit(1);
}

if (config.isProd && !process.env.JWT_SECRET) {
  console.warn("Aviso: define JWT_SECRET antes de publicar la app.");
}

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "200kb" }));

// CORS: localhost, los orígenes de CLIENT_ORIGIN y el mismo host que sirve la app.
const allowedOrigins = config.clientOrigin.split(",").map((item) => item.trim()).filter(Boolean);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  let allow = !origin || allowedOrigins.includes(origin);
  if (origin && !allow) {
    try {
      const url = new URL(origin);
      const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
      allow = local || url.host === req.headers.host;
    } catch {
      allow = false;
    }
  }
  if (allow && origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  }
  if (req.method === "OPTIONS") return res.sendStatus(allow ? 204 : 403);
  if (!allow) return res.status(403).json({ error: "Origen no permitido." });
  next();
});

if (!config.isProd) {
  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
    });
    next();
  });
}

const db = openDatabase();
registerRoutes(app, db);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Ruta no encontrada." });
});

if (config.isProd) {
  const indexHtml = path.join(webDist, "index.html");
  if (!fs.existsSync(indexHtml)) {
    console.error("Falta el frontend compilado. Ejecuta pnpm start desde la carpeta del proyecto.");
  } else {
    app.use(express.static(webDist));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api")) return next();
      res.sendFile(indexHtml);
    });
  }
}

app.use((err, _req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  const message = status >= 500 ? "Error interno. Inténtalo de nuevo." : err.message;
  res.status(status).json({ error: message });
});

// Sin host fijo: Node escucha en IPv6 y, en Windows, también acepta IPv4.
// Así localhost y 127.0.0.1 funcionan, y el servicio queda accesible en la red.
const server = app.listen(config.port, () => {
  const mode = config.isProd ? "producción" : "desarrollo";
  console.log(`Talento Sin Barreras (${mode}) en http://localhost:${config.port}`);
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") console.error(`El puerto ${config.port} ya está en uso.`);
  else console.error(error);
  process.exit(1);
});

function shutdown() {
  server.close();
  try { db.close(); } catch { /* la base ya estaba cerrada */ }
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
