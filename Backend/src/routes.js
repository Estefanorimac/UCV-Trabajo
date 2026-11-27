import bcrypt from "bcryptjs";
import crypto from "crypto";
import {
  ADJUSTMENTS,
  MODALITIES,
  SCHEDULES,
  SKILL_QUESTIONS,
  computeMatch,
  normalizeText,
  profileCompleteness,
} from "@tsb/shared";
import { requireAuth, requireRole, optionalAuth, signToken } from "./auth.js";
import { HttpError, wrap } from "./http.js";

const JOB_FROM = `
  SELECT
    j.id, j.company_user_id, j.title, j.description, j.required_skills, j.modality,
    j.schedule, j.adjustments, j.environment_note, j.location, j.created_at,
    c.company_name, c.sector, c.website AS company_website
  FROM jobs j
  JOIN companies c ON c.user_id = j.company_user_id
`;

const CANDIDATE_FROM = `
  SELECT
    p.user_id, u.name, u.email, p.headline, p.bio, p.skills, p.interests,
    p.experience, p.modality, p.schedule, p.adjustments, p.adjustments_note,
    p.location, p.skill_demo, p.visible
  FROM candidate_profiles p
  JOIN users u ON u.id = p.user_id
`;

function parseJson(value, fallback) {
  if (value == null || value === "") return fallback;
  try {
    return JSON.parse(value) ?? fallback;
  } catch {
    return fallback;
  }
}

function text(value, max) {
  return String(value || "").trim().slice(0, max);
}

function requiredText(value, min, max, label) {
  const clean = text(value, max);
  if (clean.length < min) throw new HttpError(400, `${label} necesita al menos ${min} caracteres.`);
  return clean;
}

function mustChoice(list, value, label) {
  const id = String(value || "");
  if (!list.some((item) => item.id === id)) throw new HttpError(400, `Elige una opción válida de ${label}.`);
  return id;
}

function optionalChoice(list, value, label) {
  if (!value) return "";
  return mustChoice(list, value, label);
}

function cleanSkills(input, { min = 0 } = {}) {
  if (!Array.isArray(input)) throw new HttpError(400, "Las habilidades deben enviarse en una lista.");
  const result = [];
  const seen = new Set();
  for (const item of input) {
    const skill = String(item || "").trim().replace(/\s+/g, " ").slice(0, 40);
    const key = normalizeText(skill);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(skill);
    if (result.length >= 20) break;
  }
  if (result.length < min) throw new HttpError(400, "Marca al menos una habilidad.");
  return result;
}

function cleanAdjustments(input) {
  if (input == null) return [];
  if (!Array.isArray(input)) throw new HttpError(400, "Los ajustes deben enviarse en una lista.");
  const allowed = new Set(ADJUSTMENTS.map((item) => item.id));
  const result = [];
  for (const item of input) {
    const id = String(item || "");
    if (!allowed.has(id)) throw new HttpError(400, "Hay un ajuste que no reconocemos.");
    if (!result.includes(id)) result.push(id);
  }
  return result;
}

function cleanSkillDemo(input) {
  const source = input && typeof input === "object" ? input : {};
  const demo = {};
  for (const question of SKILL_QUESTIONS) {
    const answer = text(source[question.id], 2000);
    if (answer) demo[question.id] = answer;
  }
  return demo;
}

function cleanWebsite(value) {
  const site = text(value, 200);
  if (!site) return "";
  if (!/^https?:\/\/.+/i.test(site)) throw new HttpError(400, "El sitio web debe empezar con http:// o https://.");
  return site;
}

function toJob(row) {
  return {
    id: row.id,
    companyUserId: row.company_user_id,
    title: row.title,
    description: row.description,
    requiredSkills: parseJson(row.required_skills, []),
    modality: row.modality,
    schedule: row.schedule,
    adjustments: parseJson(row.adjustments, []),
    environmentNote: row.environment_note || "",
    location: row.location || "",
    createdAt: row.created_at,
    companyName: row.company_name,
    sector: row.sector || "",
    companyWebsite: row.company_website || "",
  };
}

function toCandidate(row) {
  return {
    userId: row.user_id,
    name: row.name,
    email: row.email,
    headline: row.headline || "",
    bio: row.bio || "",
    skills: parseJson(row.skills, []),
    interests: row.interests || "",
    experience: row.experience || "",
    modality: row.modality || "",
    schedule: row.schedule || "",
    adjustments: parseJson(row.adjustments, []),
    adjustmentsNote: row.adjustments_note || "",
    location: row.location || "",
    skillDemo: parseJson(row.skill_demo, {}),
    visible: Number(row.visible) === 1,
  };
}

function presentJob(job, { user, profile, appliedIds }) {
  return {
    id: job.id,
    title: job.title,
    description: job.description,
    requiredSkills: job.requiredSkills,
    modality: job.modality,
    schedule: job.schedule,
    adjustments: job.adjustments,
    environmentNote: job.environmentNote,
    location: job.location,
    createdAt: job.createdAt,
    companyName: job.companyName,
    sector: job.sector,
    companyWebsite: job.companyWebsite,
    owned: Boolean(user && user.id === job.companyUserId),
    applied: Boolean(appliedIds?.has(job.id)),
    match: profile ? computeMatch(profile, job) : null,
  };
}

function presentCandidate(candidate, includeContact) {
  return {
    userId: candidate.userId,
    name: candidate.name,
    email: includeContact ? candidate.email : null,
    headline: candidate.headline,
    bio: candidate.bio,
    skills: candidate.skills,
    interests: candidate.interests,
    experience: candidate.experience,
    modality: candidate.modality,
    schedule: candidate.schedule,
    adjustments: candidate.adjustments,
    adjustmentsNote: candidate.adjustmentsNote,
    location: candidate.location,
    skillDemo: includeContact || candidate.visible ? candidate.skillDemo : {},
    visible: candidate.visible,
    message: candidate.message || "",
    appliedAt: candidate.appliedAt || null,
  };
}

function publicUser(db, userId) {
  const user = db.prepare("SELECT id, name, email, role FROM users WHERE id = ?").get(userId);
  if (!user) return null;
  const company = db.prepare("SELECT company_name FROM companies WHERE user_id = ?").get(userId);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    companyName: company?.company_name || null,
  };
}

function listJobs(db) {
  return db.prepare(`${JOB_FROM} ORDER BY j.created_at DESC`).all().map(toJob);
}

function appliedSet(db, userId) {
  const rows = db.prepare("SELECT job_id FROM applications WHERE candidate_user_id = ?").all(userId);
  return new Set(rows.map((row) => row.job_id));
}

function candidateProfile(db, userId) {
  const row = db.prepare(`${CANDIDATE_FROM} WHERE p.user_id = ?`).get(userId);
  return row ? toCandidate(row) : null;
}

function filterJobs(jobs, query) {
  const q = normalizeText(query.q || "");
  const modality = String(query.modality || "");
  const skill = normalizeText(query.skill || "");
  return jobs.filter((job) => {
    if (modality && job.modality !== modality) return false;
    if (skill && !job.requiredSkills.some((item) => normalizeText(item).includes(skill))) return false;
    if (!q) return true;
    const haystack = normalizeText(
      [job.title, job.description, job.companyName, job.location, job.sector, ...job.requiredSkills].join(" ")
    );
    return haystack.includes(q);
  });
}

function readJobInput(body) {
  return {
    title: requiredText(body.title, 4, 120, "El título"),
    description: requiredText(body.description, 20, 4000, "La descripción"),
    requiredSkills: cleanSkills(body.requiredSkills, { min: 1 }),
    modality: mustChoice(MODALITIES, body.modality, "modalidad"),
    schedule: mustChoice(SCHEDULES, body.schedule, "horario"),
    adjustments: cleanAdjustments(body.adjustments),
    environmentNote: text(body.environmentNote, 2000),
    location: text(body.location, 120),
  };
}

function saveJob(db, id, companyUserId, input) {
  db.prepare(
    `UPDATE jobs SET
      title = ?, description = ?, required_skills = ?, modality = ?, schedule = ?,
      adjustments = ?, environment_note = ?, location = ?
     WHERE id = ? AND company_user_id = ?`
  ).run(
    input.title,
    input.description,
    JSON.stringify(input.requiredSkills),
    input.modality,
    input.schedule,
    JSON.stringify(input.adjustments),
    input.environmentNote,
    input.location,
    id,
    companyUserId
  );
}

function ownedJob(db, req) {
  const row = db.prepare(`${JOB_FROM} WHERE j.id = ?`).get(req.params.id);
  if (!row) throw new HttpError(404, "No encontramos esa vacante.");
  const job = toJob(row);
  if (job.companyUserId !== req.user.id) {
    throw new HttpError(403, "Solo la empresa que publicó la vacante puede hacer esto.");
  }
  return job;
}

export function registerRoutes(app, db) {
  const auth = requireAuth(db);
  const maybe = optionalAuth(db);
  const onlyCandidate = requireRole("candidate");
  const onlyCompany = requireRole("company");

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "talento-sin-barreras" });
  });

  app.post("/api/auth/register", wrap(async (req, res) => {
    const body = req.body || {};
    const role = body.role === "company" || body.role === "candidate" ? body.role : null;
    if (!role) throw new HttpError(400, "Elige si la cuenta es de candidato o de empresa.");
    const name = requiredText(body.name, 2, 80, "Tu nombre");
    const email = text(body.email, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Escribe un correo válido.");
    const password = String(body.password || "");
    if (password.length < 8 || password.length > 100) {
      throw new HttpError(400, "La contraseña debe tener entre 8 y 100 caracteres.");
    }
    const companyName = role === "company" ? requiredText(body.companyName, 2, 120, "El nombre de la empresa") : "";
    const sector = role === "company" ? text(body.sector, 80) : "";
    const passwordHash = await bcrypt.hash(password, 10);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.exec("BEGIN");
    try {
      db.prepare("INSERT INTO users (id, email, password_hash, role, name, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
        id,
        email,
        passwordHash,
        role,
        name,
        now
      );
      if (role === "candidate") {
        db.prepare("INSERT INTO candidate_profiles (user_id) VALUES (?)").run(id);
      } else {
        db.prepare("INSERT INTO companies (user_id, company_name, sector) VALUES (?, ?, ?)").run(id, companyName, sector);
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      if (String(error.message).includes("UNIQUE")) throw new HttpError(409, "Ese correo ya está registrado.");
      throw error;
    }

    const user = publicUser(db, id);
    res.status(201).json({ token: signToken(user), user });
  }));

  app.post("/api/auth/login", wrap(async (req, res) => {
    const email = text(req.body?.email, 120).toLowerCase();
    const password = String(req.body?.password || "");
    const row = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    const matches = row ? await bcrypt.compare(password, row.password_hash) : false;
    if (!row || !matches) throw new HttpError(401, "Correo o contraseña incorrectos.");
    const user = publicUser(db, row.id);
    res.json({ token: signToken(user), user });
  }));

  app.get("/api/auth/me", auth, wrap((req, res) => {
    res.json({ user: publicUser(db, req.user.id) });
  }));

  app.get("/api/jobs", maybe, wrap((req, res) => {
    const profile = req.user?.role === "candidate" ? candidateProfile(db, req.user.id) : null;
    const appliedIds = profile ? appliedSet(db, req.user.id) : null;
    const jobs = filterJobs(listJobs(db), req.query).map((job) => presentJob(job, { user: req.user, profile, appliedIds }));
    res.json({ jobs });
  }));

  app.get("/api/jobs/:id", maybe, wrap((req, res) => {
    const row = db.prepare(`${JOB_FROM} WHERE j.id = ?`).get(req.params.id);
    if (!row) throw new HttpError(404, "No encontramos esa vacante.");
    const profile = req.user?.role === "candidate" ? candidateProfile(db, req.user.id) : null;
    const appliedIds = profile ? appliedSet(db, req.user.id) : null;
    res.json({
      job: presentJob(toJob(row), { user: req.user, profile, appliedIds }),
      completeness: profile ? profileCompleteness(profile) : null,
    });
  }));

  app.post("/api/jobs", auth, onlyCompany, wrap((req, res) => {
    const input = readJobInput(req.body || {});
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    db.prepare(
      `INSERT INTO jobs (
        id, company_user_id, title, description, required_skills, modality, schedule,
        adjustments, environment_note, location, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      req.user.id,
      input.title,
      input.description,
      JSON.stringify(input.requiredSkills),
      input.modality,
      input.schedule,
      JSON.stringify(input.adjustments),
      input.environmentNote,
      input.location,
      createdAt
    );
    const job = toJob(db.prepare(`${JOB_FROM} WHERE j.id = ?`).get(id));
    res.status(201).json({ job: presentJob(job, { user: req.user, profile: null, appliedIds: null }) });
  }));

  app.put("/api/jobs/:id", auth, onlyCompany, wrap((req, res) => {
    ownedJob(db, req);
    const input = readJobInput(req.body || {});
    saveJob(db, req.params.id, req.user.id, input);
    const job = toJob(db.prepare(`${JOB_FROM} WHERE j.id = ?`).get(req.params.id));
    res.json({ job: presentJob(job, { user: req.user, profile: null, appliedIds: null }) });
  }));

  app.delete("/api/jobs/:id", auth, onlyCompany, wrap((req, res) => {
    ownedJob(db, req);
    db.prepare("DELETE FROM jobs WHERE id = ? AND company_user_id = ?").run(req.params.id, req.user.id);
    res.json({ ok: true });
  }));

  app.post("/api/jobs/:id/apply", auth, onlyCandidate, wrap((req, res) => {
    const row = db.prepare("SELECT id FROM jobs WHERE id = ?").get(req.params.id);
    if (!row) throw new HttpError(404, "No encontramos esa vacante.");
    const message = text(req.body?.message, 1000);
    try {
      db.prepare("INSERT INTO applications (id, job_id, candidate_user_id, message, created_at) VALUES (?, ?, ?, ?, ?)").run(
        crypto.randomUUID(),
        req.params.id,
        req.user.id,
        message,
        new Date().toISOString()
      );
    } catch (error) {
      if (String(error.message).includes("UNIQUE")) throw new HttpError(409, "Ya postulaste a esta vacante.");
      throw error;
    }
    res.status(201).json({ ok: true });
  }));

  app.get("/api/candidate/me", auth, onlyCandidate, wrap((req, res) => {
    const profile = candidateProfile(db, req.user.id);
    if (!profile) throw new HttpError(404, "No encontramos el perfil.");
    res.json({ profile, completeness: profileCompleteness(profile) });
  }));

  app.put("/api/candidate/me", auth, onlyCandidate, wrap((req, res) => {
    const body = req.body || {};
    const name = requiredText(body.name, 2, 80, "Tu nombre");
    const profile = {
      headline: text(body.headline, 120),
      bio: text(body.bio, 2000),
      skills: cleanSkills(body.skills || []),
      interests: text(body.interests, 2000),
      experience: text(body.experience, 4000),
      modality: optionalChoice(MODALITIES, body.modality, "modalidad"),
      schedule: optionalChoice(SCHEDULES, body.schedule, "horario"),
      adjustments: cleanAdjustments(body.adjustments),
      adjustmentsNote: text(body.adjustmentsNote, 2000),
      location: text(body.location, 120),
      skillDemo: cleanSkillDemo(body.skillDemo),
      visible: Boolean(body.visible),
    };
    db.prepare("UPDATE users SET name = ? WHERE id = ?").run(name, req.user.id);
    db.prepare(
      `UPDATE candidate_profiles SET
        headline = ?, bio = ?, skills = ?, interests = ?, experience = ?, modality = ?, schedule = ?,
        adjustments = ?, adjustments_note = ?, location = ?, skill_demo = ?, visible = ?
       WHERE user_id = ?`
    ).run(
      profile.headline,
      profile.bio,
      JSON.stringify(profile.skills),
      profile.interests,
      profile.experience,
      profile.modality,
      profile.schedule,
      JSON.stringify(profile.adjustments),
      profile.adjustmentsNote,
      profile.location,
      JSON.stringify(profile.skillDemo),
      profile.visible ? 1 : 0,
      req.user.id
    );
    const saved = candidateProfile(db, req.user.id);
    res.json({ profile: saved, completeness: profileCompleteness(saved), user: publicUser(db, req.user.id) });
  }));

  app.get("/api/candidate/overview", auth, onlyCandidate, wrap((req, res) => {
    const profile = candidateProfile(db, req.user.id);
    const jobs = listJobs(db);
    const applications = db.prepare(
      `SELECT a.id, a.message, a.created_at, a.job_id
       FROM applications a
       WHERE a.candidate_user_id = ?
       ORDER BY a.created_at DESC`
    ).all(req.user.id);
    const byId = new Map(jobs.map((job) => [job.id, job]));
    const appliedIds = new Set(applications.map((item) => item.job_id));
    res.json({
      profile,
      completeness: profileCompleteness(profile),
      applications: applications.map((item) => {
        const job = byId.get(item.job_id);
        return {
          id: item.id,
          message: item.message,
          createdAt: item.created_at,
          jobId: item.job_id,
          title: job?.title || "Vacante eliminada",
          companyName: job?.companyName || "",
          location: job?.location || "",
          match: job ? computeMatch(profile, job) : null,
        };
      }),
      recommendations: jobs
        .map((job) => presentJob(job, { user: req.user, profile, appliedIds }))
        .sort((a, b) => b.match.percent - a.match.percent)
        .slice(0, 4),
    });
  }));

  app.get("/api/company/me", auth, onlyCompany, wrap((req, res) => {
    const company = db.prepare("SELECT * FROM companies WHERE user_id = ?").get(req.user.id);
    res.json({
      company: {
        companyName: company.company_name,
        sector: company.sector,
        description: company.description,
        website: company.website,
        contactName: req.user.name,
      },
    });
  }));

  app.put("/api/company/me", auth, onlyCompany, wrap((req, res) => {
    const body = req.body || {};
    const contactName = requiredText(body.contactName || body.name, 2, 80, "Tu nombre");
    const companyName = requiredText(body.companyName, 2, 120, "El nombre de la empresa");
    const sector = text(body.sector, 80);
    const description = text(body.description, 2000);
    const website = cleanWebsite(body.website);
    db.prepare("UPDATE users SET name = ? WHERE id = ?").run(contactName, req.user.id);
    db.prepare("UPDATE companies SET company_name = ?, sector = ?, description = ?, website = ? WHERE user_id = ?").run(
      companyName,
      sector,
      description,
      website,
      req.user.id
    );
    res.json({ user: publicUser(db, req.user.id) });
  }));

  app.get("/api/company/overview", auth, onlyCompany, wrap((req, res) => {
    const company = db.prepare("SELECT * FROM companies WHERE user_id = ?").get(req.user.id);
    const counts = new Map(
      db.prepare("SELECT job_id, COUNT(*) AS total FROM applications GROUP BY job_id").all().map((row) => [row.job_id, Number(row.total)])
    );
    const jobs = listJobs(db)
      .filter((job) => job.companyUserId === req.user.id)
      .map((job) => ({
        ...presentJob(job, { user: req.user, profile: null, appliedIds: null }),
        applicantCount: counts.get(job.id) || 0,
      }));
    res.json({
      company: {
        companyName: company.company_name,
        sector: company.sector,
        description: company.description,
        website: company.website,
        contactName: req.user.name,
      },
      jobs,
    });
  }));

  app.get("/api/jobs/:id/candidates", auth, onlyCompany, wrap((req, res) => {
    const job = ownedJob(db, req);
    const applicantRows = db.prepare(
      `SELECT
        a.message, a.created_at AS applied_at,
        p.user_id, u.name, u.email, p.headline, p.bio, p.skills, p.interests,
        p.experience, p.modality, p.schedule, p.adjustments, p.adjustments_note,
        p.location, p.skill_demo, p.visible
       FROM applications a
       JOIN candidate_profiles p ON p.user_id = a.candidate_user_id
       JOIN users u ON u.id = a.candidate_user_id
       WHERE a.job_id = ?`
    ).all(job.id);
    const visibleRows = db.prepare(`${CANDIDATE_FROM} WHERE p.visible = 1`).all();
    const appliedIds = new Set(applicantRows.map((row) => row.user_id));

    const withMatch = (row, includeContact) => {
      const candidate = toCandidate(row);
      candidate.message = row.message || "";
      candidate.appliedAt = row.applied_at || null;
      return {
        ...presentCandidate(candidate, includeContact),
        match: computeMatch(candidate, job),
      };
    };

    const applicantsOut = applicantRows
      .map((row) => ({ ...withMatch(row, true), applied: true }))
      .sort((a, b) => b.match.percent - a.match.percent);
    const compatible = visibleRows
      .filter((row) => !appliedIds.has(row.user_id))
      .map((row) => ({ ...withMatch(row, false), applied: false }))
      .filter((item) => item.match.percent >= 45)
      .sort((a, b) => b.match.percent - a.match.percent);

    res.json({
      job: presentJob(job, { user: req.user, profile: null, appliedIds: null }),
      applicants: applicantsOut,
      compatible,
    });
  }));

  app.get("/api/companies", wrap((_req, res) => {
    const rows = db.prepare(
      `SELECT c.company_name, c.sector, c.description, c.website, COUNT(j.id) AS job_count
       FROM companies c
       LEFT JOIN jobs j ON j.company_user_id = c.user_id
       GROUP BY c.user_id
       ORDER BY c.company_name COLLATE NOCASE`
    ).all();
    res.json({
      companies: rows.map((row) => ({
        companyName: row.company_name,
        sector: row.sector,
        description: row.description,
        website: row.website,
        jobCount: Number(row.job_count),
      })),
    });
  }));
}
