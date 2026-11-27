/**
 * Catálogo y compatibilidad compartidos por la API y la web.
 * El porcentaje usa habilidades y condiciones de trabajo elegidas.
 * No interviene ningún dato de diagnóstico.
 */

export const MODALITIES = [
  { id: "presencial", label: "Presencial" },
  { id: "remoto", label: "Remoto" },
  { id: "hibrido", label: "Híbrido" },
  { id: "flexible", label: "Flexible" },
];

export const SCHEDULES = [
  { id: "manana", label: "Mañana" },
  { id: "tarde", label: "Tarde" },
  { id: "completo", label: "Tiempo completo" },
  { id: "medio", label: "Medio tiempo" },
  { id: "flexible", label: "Horario flexible" },
];

export const SKILLS = [
  "Atención al cliente",
  "Comunicación clara",
  "Organización",
  "Trabajo en equipo",
  "Microsoft Office",
  "Hojas de cálculo",
  "Redacción",
  "Diseño gráfico",
  "Programación básica",
  "Redes sociales",
  "Ventas",
  "Cocina",
  "Limpieza y orden",
  "Logística",
  "Atención telefónica",
  "Análisis de datos",
  "Inglés básico",
  "Puntualidad y constancia",
  "Resolución de problemas",
  "Empaque y control de calidad",
];

export const ADJUSTMENTS = [
  { id: "escritas", label: "Instrucciones escritas" },
  { id: "pasos", label: "Instrucciones paso a paso" },
  { id: "horario", label: "Horario flexible" },
  { id: "pausas", label: "Pausas programadas" },
  { id: "remoto", label: "Opción de trabajo remoto" },
  { id: "ruido", label: "Espacio con poco ruido" },
  { id: "subtitulos", label: "Subtítulos o transcripción" },
  { id: "lector", label: "Compatible con lector de pantalla" },
  { id: "sin-escaleras", label: "Acceso sin escaleras" },
  { id: "acompanamiento", label: "Acompañamiento los primeros días" },
  { id: "predecible", label: "Tareas con rutina predecible" },
  { id: "por-escrito", label: "Comunicación por escrito" },
];

export const SKILL_QUESTIONS = [
  {
    id: "logro",
    label: "Cuenta algo que sepas hacer bien, aunque no haya sido en un trabajo formal.",
  },
  {
    id: "ejemplo",
    label: "Describe un ejemplo concreto: qué hiciste, cómo y qué resultó.",
  },
  {
    id: "instrucciones",
    label: "¿Cómo prefieres que te expliquen una tarea nueva?",
  },
  {
    id: "ritmo",
    label: "¿Qué te ayuda a trabajar mejor? Por ejemplo ritmo, pausas, espacio o acompañamiento.",
  },
];

// Habilidades pesan más. El entorno no se ignora: ajustes, modalidad y horario suman el resto.
export const MATCH_WEIGHTS = {
  skills: 0.55,
  modality: 0.2,
  adjustments: 0.15,
  schedule: 0.1,
};

export function labelOf(list, id) {
  return list.find((item) => item.id === id)?.label || id || "Sin indicar";
}

export function normalizeText(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function uniqueNormalized(list) {
  const seen = new Set();
  const result = [];
  for (const item of list || []) {
    const key = normalizeText(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(String(item).trim());
  }
  return result;
}

function scoreChoice(candidateValue, jobValue) {
  if (!candidateValue || !jobValue) return 0.6;
  if (candidateValue === "flexible" || jobValue === "flexible") return 1;
  if (candidateValue === jobValue) return 1;
  return null;
}

function scoreModality(candidateValue, jobValue) {
  const exact = scoreChoice(candidateValue, jobValue);
  if (exact !== null) return exact;
  if (candidateValue === "hibrido" || jobValue === "hibrido") return 0.65;
  return 0.2;
}

function scoreSchedule(candidateValue, jobValue) {
  const exact = scoreChoice(candidateValue, jobValue);
  if (exact !== null) return exact;
  if (candidateValue === "completo" && (jobValue === "manana" || jobValue === "tarde" || jobValue === "medio")) {
    return 0.55;
  }
  if (jobValue === "completo" && (candidateValue === "manana" || candidateValue === "tarde")) return 0.7;
  if (candidateValue === "medio" && (jobValue === "manana" || jobValue === "tarde")) return 0.8;
  if (
    (candidateValue === "manana" && jobValue === "tarde") ||
    (candidateValue === "tarde" && jobValue === "manana")
  ) {
    return 0.25;
  }
  return 0.4;
}

export function computeMatch(candidate, job) {
  const candidateSkills = uniqueNormalized(candidate.skills);
  const jobSkills = uniqueNormalized(job.requiredSkills);
  const candidateKeys = new Set(candidateSkills.map(normalizeText));
  const skillHits = jobSkills.filter((skill) => candidateKeys.has(normalizeText(skill)));
  const skillScore = jobSkills.length === 0 ? 0.55 : skillHits.length / jobSkills.length;

  const modalityScore = scoreModality(candidate.modality, job.modality);
  const scheduleScore = scoreSchedule(candidate.schedule, job.schedule);

  const candidateAdjustments = [...new Set(candidate.adjustments || [])];
  const offered = new Set(job.adjustments || []);
  const adjustmentHits = candidateAdjustments.filter((id) => offered.has(id));
  const adjustmentMissing = candidateAdjustments.filter((id) => !offered.has(id));
  const adjustmentScore = candidateAdjustments.length === 0 ? 1 : adjustmentHits.length / candidateAdjustments.length;

  const raw =
    skillScore * MATCH_WEIGHTS.skills +
    modalityScore * MATCH_WEIGHTS.modality +
    adjustmentScore * MATCH_WEIGHTS.adjustments +
    scheduleScore * MATCH_WEIGHTS.schedule;
  const percent = Math.max(0, Math.min(100, Math.round(raw * 100)));

  const reasons = [];
  if (jobSkills.length === 0) {
    reasons.push("La vacante no lista habilidades concretas, así que ese punto queda neutro.");
  } else if (skillHits.length === jobSkills.length) {
    reasons.push(`Tienes las habilidades que piden: ${skillHits.join(", ")}.`);
  } else if (skillHits.length > 0) {
    reasons.push(`Coinciden ${skillHits.length} de ${jobSkills.length} habilidades: ${skillHits.join(", ")}.`);
  } else {
    reasons.push("Todavía no coinciden las habilidades publicadas en la vacante.");
  }

  if (!candidate.modality || !job.modality) {
    reasons.push("Falta indicar la modalidad en el perfil o en la vacante.");
  } else if (modalityScore >= 0.95) {
    reasons.push(`La modalidad encaja: ${labelOf(MODALITIES, job.modality).toLowerCase()}.`);
  } else if (modalityScore >= 0.5) {
    reasons.push("La modalidad se acerca a tu preferencia, aunque no es exacta.");
  } else {
    reasons.push(`La modalidad de la vacante es ${labelOf(MODALITIES, job.modality).toLowerCase()}, distinta a la tuya.`);
  }

  if (candidateAdjustments.length === 0) {
    reasons.push("No indicaste ajustes de accesibilidad, así que ese punto no resta.");
  } else if (adjustmentMissing.length === 0) {
    reasons.push(`El entorno ofrece los ajustes que pediste: ${adjustmentHits.map((id) => labelOf(ADJUSTMENTS, id)).join(", ")}.`);
  } else if (adjustmentHits.length > 0) {
    reasons.push(
      `Ofrecen parte de tus ajustes (${adjustmentHits.map((id) => labelOf(ADJUSTMENTS, id)).join(", ")}). Falta: ${adjustmentMissing.map((id) => labelOf(ADJUSTMENTS, id)).join(", ")}.`
    );
  } else {
    reasons.push(`Esta vacante no ofrece los ajustes que marcaste: ${adjustmentMissing.map((id) => labelOf(ADJUSTMENTS, id)).join(", ")}.`);
  }

  if (!candidate.schedule || !job.schedule) {
    reasons.push("El horario todavía no está completo, así que pesa poco.");
  } else if (scheduleScore >= 0.95) {
    reasons.push(`El horario es compatible (${labelOf(SCHEDULES, job.schedule).toLowerCase()}).`);
  } else if (scheduleScore < 0.45) {
    reasons.push(`El horario publicado (${labelOf(SCHEDULES, job.schedule).toLowerCase()}) no coincide con el que prefieres.`);
  }

  return {
    percent,
    reasons,
    breakdown: {
      skills: Math.round(skillScore * 100),
      modality: Math.round(modalityScore * 100),
      adjustments: Math.round(adjustmentScore * 100),
      schedule: Math.round(scheduleScore * 100),
      skillHits,
      adjustmentHits,
      adjustmentMissing,
    },
  };
}

export function profileCompleteness(profile) {
  if (!profile) return { percent: 0, pending: ["Crea tu perfil"] };
  const checks = [
    [profile.skills?.length > 0, "Elige al menos una habilidad"],
    [Boolean(profile.experience?.trim()), "Cuenta tu experiencia, aunque sea informal"],
    [Boolean(profile.interests?.trim()), "Escribe tus intereses"],
    [Boolean(profile.modality), "Indica tu modalidad preferida"],
    [Boolean(profile.schedule), "Indica tu horario"],
    [Object.values(profile.skillDemo || {}).some((answer) => String(answer).trim()), "Responde al menos una pregunta de habilidades"],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return {
    percent: Math.round((done / checks.length) * 100),
    pending: checks.filter(([ok]) => !ok).map(([, label]) => label),
  };
}
