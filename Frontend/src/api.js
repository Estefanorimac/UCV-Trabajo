async function request(path, options = {}) {
  const headers = { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) };
  const token = localStorage.getItem("tsb_token");
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(path, { ...options, headers });
  } catch {
    throw new Error("No se pudo conectar con el servidor.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "No se pudo completar la acción.");
    error.status = response.status;
    throw error;
  }
  return data;
}

function query(path, filters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  const suffix = params.toString();
  return request(suffix ? `${path}?${suffix}` : path);
}

export const api = {
  me: () => request("/api/auth/me"),
  login: (body) => request("/api/auth/login", { method: "POST", body: JSON.stringify(body) }),
  register: (body) => request("/api/auth/register", { method: "POST", body: JSON.stringify(body) }),
  jobs: (filters) => query("/api/jobs", filters),
  job: (id) => request(`/api/jobs/${id}`),
  apply: (id, message) => request(`/api/jobs/${id}/apply`, { method: "POST", body: JSON.stringify({ message }) }),
  candidateProfile: () => request("/api/candidate/me"),
  saveCandidate: (body) => request("/api/candidate/me", { method: "PUT", body: JSON.stringify(body) }),
  candidateOverview: () => request("/api/candidate/overview"),
  saveCompany: (body) => request("/api/company/me", { method: "PUT", body: JSON.stringify(body) }),
  companyOverview: () => request("/api/company/overview"),
  createJob: (body) => request("/api/jobs", { method: "POST", body: JSON.stringify(body) }),
  updateJob: (id, body) => request(`/api/jobs/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteJob: (id) => request(`/api/jobs/${id}`, { method: "DELETE" }),
  jobCandidates: (id) => request(`/api/jobs/${id}/candidates`),
  companies: () => request("/api/companies"),
};
