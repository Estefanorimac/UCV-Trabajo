import { labelOf, MODALITIES, SCHEDULES } from "@tsb/shared";

export function jobMeta(job) {
  return [job.location, labelOf(MODALITIES, job.modality), labelOf(SCHEDULES, job.schedule)].filter(Boolean).join(" · ");
}

export function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-PE", { dateStyle: "medium" }).format(date);
}

export function matchTone(percent) {
  if (percent >= 75) return "high";
  if (percent >= 50) return "mid";
  return "low";
}

export function safeNext(value) {
  if (value && value.startsWith("/") && !value.startsWith("//")) return value;
  return null;
}
