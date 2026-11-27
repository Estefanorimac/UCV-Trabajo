import fs from "fs";
import bcrypt from "bcryptjs";
import { config } from "./config.js";

let DatabaseSync;
try {
  const sqlite = await import("node:sqlite");
  DatabaseSync = sqlite.DatabaseSync || sqlite.Database;
} catch (error) {
  console.error("No está disponible node:sqlite. Instala Node.js 22.13 o superior.");
  console.error(error.message);
  process.exit(1);
}

if (!DatabaseSync) {
  console.error("Esta versión de Node no exporta la API de SQLite esperada.");
  process.exit(1);
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('candidate', 'company')),
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS candidate_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  headline TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  skills TEXT NOT NULL DEFAULT '[]',
  interests TEXT NOT NULL DEFAULT '',
  experience TEXT NOT NULL DEFAULT '',
  modality TEXT NOT NULL DEFAULT '',
  schedule TEXT NOT NULL DEFAULT '',
  adjustments TEXT NOT NULL DEFAULT '[]',
  adjustments_note TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  skill_demo TEXT NOT NULL DEFAULT '{}',
  visible INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS companies (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  sector TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  company_user_id TEXT NOT NULL REFERENCES companies(user_id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  required_skills TEXT NOT NULL DEFAULT '[]',
  modality TEXT NOT NULL,
  schedule TEXT NOT NULL,
  adjustments TEXT NOT NULL DEFAULT '[]',
  environment_note TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  candidate_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (job_id, candidate_user_id)
);
`;

function seedIfEmpty(database) {
  const total = Number(database.prepare("SELECT COUNT(*) AS total FROM users").get().total);
  if (total > 0) return false;

  const passwordHash = bcrypt.hashSync("Demo1234", 10);
  const now = new Date().toISOString();

  const insertUser = database.prepare(
    "INSERT INTO users (id, email, password_hash, role, name, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const insertCompany = database.prepare(
    "INSERT INTO companies (user_id, company_name, sector, description, website) VALUES (?, ?, ?, ?, ?)"
  );
  const insertProfile = database.prepare(`
    INSERT INTO candidate_profiles (
      user_id, headline, bio, skills, interests, experience, modality, schedule,
      adjustments, adjustments_note, location, skill_demo, visible
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertJob = database.prepare(`
    INSERT INTO jobs (
      id, company_user_id, title, description, required_skills, modality, schedule,
      adjustments, environment_note, location, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const jobs = [
    {
      id: "job-anfitrion",
      companyUserId: "user-brujula",
      title: "Anfitrión de salón",
      description:
        "Recibir a las personas, tomar pedidos sencillos y mantener la barra ordenada. Te enseñamos el menú con una lista corta y practicas el primer día junto a alguien del equipo. Buscamos trato claro y constancia, no experiencia previa en restaurantes.",
      requiredSkills: ["Atención al cliente", "Comunicación clara", "Puntualidad y constancia"],
      modality: "presencial",
      schedule: "manana",
      adjustments: ["pasos", "acompanamiento", "pausas"],
      environmentNote:
        "El salón es pequeño. Hay una pausa de 15 minutos a media mañana y acompañamiento los tres primeros turnos.",
      location: "Lima, Miraflores",
      createdAt: "2026-11-20T15:00:00.000Z",
    },
    {
      id: "job-coordinacion",
      companyUserId: "user-brujula",
      title: "Auxiliar de coordinación",
      description:
        "Apoyar la planilla de turnos en una hoja ya armada, avisar cambios por escrito y ordenar los mensajes del equipo. Sirve si te gusta organizar. Dejamos una guía con los pasos y no hace falta título técnico.",
      requiredSkills: ["Organización", "Microsoft Office", "Comunicación clara", "Hojas de cálculo"],
      modality: "hibrido",
      schedule: "completo",
      adjustments: ["escritas", "pasos", "acompanamiento"],
      environmentNote: "Dos días en el local y el resto con tareas escritas. Las indicaciones quedan en un documento compartido.",
      location: "Lima, Cercado de Lima",
      createdAt: "2026-11-18T15:00:00.000Z",
    },
    {
      id: "job-telefono",
      companyUserId: "user-brujula",
      title: "Orientación a socios por teléfono",
      description:
        "Responder llamadas breves con un guion escrito: horarios, productos y cómo llegar. El turno es de mañana y puede hacerse desde casa. No es una central de ventas ni hay metas de presión.",
      requiredSkills: ["Atención telefónica", "Comunicación clara", "Atención al cliente"],
      modality: "remoto",
      schedule: "manana",
      adjustments: ["escritas", "pausas", "por-escrito"],
      environmentNote: "Guion en pantalla, pausa entre bloques de llamadas y un canal de chat para preguntar dudas.",
      location: "Remoto, Perú",
      createdAt: "2026-11-22T15:00:00.000Z",
    },
    {
      id: "job-empaque",
      companyUserId: "user-brujula",
      title: "Apoyo de empaque y orden",
      description:
        "Armar bolsas y cajas con una guía visual, revisar que el pedido esté completo y etiquetar. El trabajo es repetitivo y tranquilo. No necesitas haber trabajado antes en un almacén.",
      requiredSkills: ["Empaque y control de calidad", "Organización", "Puntualidad y constancia"],
      modality: "presencial",
      schedule: "completo",
      adjustments: ["predecible", "pasos", "ruido", "sin-escaleras"],
      environmentNote: "El almacén está en planta baja, con poco ruido y la misma secuencia de tareas cada día.",
      location: "Lima, Ate",
      createdAt: "2026-11-16T15:00:00.000Z",
    },
    {
      id: "job-redes",
      companyUserId: "user-lumen",
      title: "Apoyo de redes sociales",
      description:
        "Preparar textos cortos y piezas simples para redes de negocios locales, a partir de ejemplos. Revisamos con comentarios escritos. No pedimos título en diseño ni una cartera formal: sí un ejemplo de algo que hayas hecho.",
      requiredSkills: ["Redes sociales", "Redacción", "Diseño gráfico"],
      modality: "remoto",
      schedule: "flexible",
      adjustments: ["escritas", "por-escrito", "horario", "pausas"],
      environmentNote: "Trabajo remoto, entregas con fecha clara y sin reuniones sorpresa. Los comentarios llegan por escrito.",
      location: "Remoto, Perú",
      createdAt: "2026-11-12T15:00:00.000Z",
    },
  ];

  database.exec("BEGIN");
  try {
    insertUser.run("user-ana", "ana.demo@tsb.demo", passwordHash, "candidate", "Ana Quispe", now);
    insertUser.run("user-brujula", "brujula.demo@tsb.demo", passwordHash, "company", "Lucía Ramos", now);
    insertUser.run("user-lumen", "lumen.demo@tsb.demo", passwordHash, "company", "Mateo Silva", now);

    insertCompany.run(
      "user-brujula",
      "Cooperativa Brújula",
      "Alimentos y servicios",
      "Vendemos café y productos de despensa. Miramos cómo se hace el trabajo, no el título del currículo.",
      ""
    );
    insertCompany.run(
      "user-lumen",
      "Estudio Lumen",
      "Comunicación",
      "Estudio pequeño de contenidos para marcas locales. Varios encargos se hacen en remoto.",
      ""
    );

    insertProfile.run(
      "user-ana",
      "Me gusta atender personas y mantener las cosas en orden",
      "Busco un primer empleo o uno flexible. Aprendo rápido cuando las instrucciones son claras.",
      JSON.stringify(["Atención al cliente", "Comunicación clara", "Organización", "Puntualidad y constancia"]),
      "Atención en tienda, coordinación de turnos y el trato con vecinos del barrio.",
      "Dos años ayudando en el puesto de desayunos de mi familia: tomaba pedidos, cobraba y organizaba la vitrina. También ordené donaciones en una feria del barrio.",
      "hibrido",
      "manana",
      JSON.stringify(["escritas", "pausas"]),
      "Me ayuda tener los pasos por escrito y una pausa corta a media mañana.",
      "Lima",
      JSON.stringify({
        logro: "Organizar pedidos y explicar precios con calma, incluso cuando hay cola.",
        ejemplo:
          "En el puesto familiar separé los pedidos para llevar y armé una lista visible de precios. Se cruzaban menos los pedidos.",
        instrucciones: "Prefiero ver los pasos escritos y luego practicar una vez con alguien al lado.",
        ritmo: "Rindo mejor en la mañana, con una pausa y sin música fuerte.",
      }),
      1
    );

    for (const job of jobs) {
      insertJob.run(
        job.id,
        job.companyUserId,
        job.title,
        job.description,
        JSON.stringify(job.requiredSkills),
        job.modality,
        job.schedule,
        JSON.stringify(job.adjustments),
        job.environmentNote,
        job.location,
        job.createdAt
      );
    }
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
  return true;
}

export function openDatabase() {
  fs.mkdirSync(pathDirname(config.dbPath), { recursive: true });
  const database = new DatabaseSync(config.dbPath);
  database.exec("PRAGMA foreign_keys = ON");
  database.exec("PRAGMA journal_mode = WAL");
  database.exec("PRAGMA busy_timeout = 3000");
  database.exec(SCHEMA);
  const seeded = seedIfEmpty(database);
  if (seeded) {
    console.log("Cuentas demo listas.");
    console.log("Candidato: ana.demo@tsb.demo");
    console.log("Empresas: brujula.demo@tsb.demo y lumen.demo@tsb.demo");
    console.log("Clave de las tres: Demo1234");
  }
  return database;
}

function pathDirname(filePath) {
  const index = Math.max(filePath.lastIndexOf("/"), filePath.lastIndexOf("\\"));
  return index === -1 ? "." : filePath.slice(0, index);
}
