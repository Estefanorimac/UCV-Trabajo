import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MODALITIES, SKILLS } from "@tsb/shared";
import { api } from "../api";
import { jobMeta, matchTone } from "../format";
import { Tags } from "../components/Ui";

export function Jobs() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [modality, setModality] = useState("");
  const [skill, setSkill] = useState("");
  const [jobs, setJobs] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.jobs({ q: debounced, modality, skill })
      .then((data) => { if (active) { setJobs(data.jobs); setError(""); } })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [debounced, modality, skill]);

  return (
    <section>
      <div className="page-title">
        <h1>Empleos</h1>
        <p className="muted">Cada vacante muestra habilidades, horario y ajustes del entorno. Si entras como candidato, también ves tu porcentaje de compatibilidad.</p>
      </div>
      <div className="filters">
        <label className="field">
          <span>Buscar</span>
          <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Puesto, empresa o habilidad" />
        </label>
        <label className="field">
          <span>Modalidad</span>
          <select value={modality} onChange={(event) => setModality(event.target.value)}>
            <option value="">Todas</option>
            {MODALITIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Habilidad</span>
          <select value={skill} onChange={(event) => setSkill(event.target.value)}>
            <option value="">Todas</option>
            {SKILLS.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="alert" role="alert">{error}</p>}
      {loading && <p className="center">Cargando vacantes…</p>}
      {!loading && jobs.length === 0 && <p className="card empty">No hay vacantes con esos filtros.</p>}
      <div className="job-grid">
        {jobs.map((job) => (
          <article className="job-card" key={job.id}>
            <div className="job-top">
              <p className="kicker">{job.companyName}</p>
              {job.match && <span className={`match-pill match-${matchTone(job.match.percent)}`}>{job.match.percent}% compatible</span>}
            </div>
            <h2>{job.title}</h2>
            <p className="muted">{jobMeta(job)}</p>
            <Tags items={job.requiredSkills.slice(0, 4)} />
            {job.applied && <p className="hint">Ya postulaste.</p>}
            {job.match && <p>{job.match.reasons[0]}</p>}
            <Link className="btn btn-navy" to={`/empleos/${job.id}`}>Ver vacante</Link>
          </article>
        ))}
      </div>
    </section>
  );
}
