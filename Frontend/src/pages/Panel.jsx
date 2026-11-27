import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ADJUSTMENTS, MODALITIES, SCHEDULES, SKILL_QUESTIONS, labelOf } from "@tsb/shared";
import { api } from "../api";
import { useAuth } from "../auth";
import { formatDate, jobMeta, matchTone } from "../format";
import { ChoiceSelect, ChipSelect, MatchPanel, SkillPicker, Tags } from "../components/Ui";

const EMPTY_JOB = {
  title: "",
  description: "",
  requiredSkills: [],
  modality: "",
  schedule: "",
  adjustments: [],
  environmentNote: "",
  location: "",
};

export function Panel() {
  const { user } = useAuth();
  return user.role === "company" ? <CompanyPanel /> : <CandidatePanel />;
}

function CandidatePanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.candidateOverview()
      .then((payload) => { if (active) setData(payload); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, []);

  if (error) return <p className="alert" role="alert">{error}</p>;
  if (!data) return <p className="center">Cargando tu panel…</p>;

  return (
    <section className="stack">
      <div className="page-title">
        <h1>Hola, {data.profile.name}</h1>
        <p className="muted">Aquí ves tu avance, tus postulaciones y los empleos con mejor compatibilidad.</p>
      </div>
      <div className="stats">
        <article className="stat"><b>{data.completeness.percent}%</b><span>Perfil completo</span></article>
        <article className="stat"><b>{data.profile.skills.length}</b><span>Habilidades</span></article>
        <article className="stat"><b>{data.applications.length}</b><span>Postulaciones</span></article>
      </div>
      <section className="card stack">
        <h2>Para completar</h2>
        <div className="progress" aria-hidden="true"><span style={{ width: `${data.completeness.percent}%` }} /></div>
        {data.completeness.pending.length === 0 ? <p>Tu perfil ya tiene los datos que usa el match.</p> : (
          <ul className="pending">{data.completeness.pending.map((item) => <li key={item}>{item}</li>)}</ul>
        )}
        <Link className="btn btn-navy" to="/candidato">Editar perfil</Link>
      </section>
      <section className="stack">
        <h2>Mejor compatibilidad</h2>
        <div className="job-grid">
          {data.recommendations.map((job) => (
            <article className="job-card" key={job.id}>
              <div className="job-top">
                <p className="kicker">{job.companyName}</p>
                <span className={`match-pill match-${matchTone(job.match.percent)}`}>{job.match.percent}%</span>
              </div>
              <h3>{job.title}</h3>
              <p className="muted">{jobMeta(job)}</p>
              <p>{job.match.reasons[0]}</p>
              <Link className="btn btn-navy" to={`/empleos/${job.id}`}>{job.applied ? "Ver postulación" : "Ver vacante"}</Link>
            </article>
          ))}
        </div>
      </section>
      <section className="card stack">
        <h2>Mis postulaciones</h2>
        {data.applications.length === 0 && <p>Todavía no postulas. Explora empleos y elige uno con buen match.</p>}
        {data.applications.map((item) => (
          <article key={item.id} className="person">
            <div className="job-top">
              <h3><Link to={`/empleos/${item.jobId}`}>{item.title}</Link></h3>
              {item.match && <span className={`match-pill match-${matchTone(item.match.percent)}`}>{item.match.percent}%</span>}
            </div>
            <p className="muted">{item.companyName} · {formatDate(item.createdAt)}</p>
          </article>
        ))}
      </section>
    </section>
  );
}

function CompanyPanel() {
  const { setUser } = useAuth();
  const [overview, setOverview] = useState(null);
  const [companyForm, setCompanyForm] = useState(null);
  const [jobForm, setJobForm] = useState(EMPTY_JOB);
  const [editingId, setEditingId] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [people, setPeople] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  function load() {
    return api.companyOverview().then((data) => {
      setOverview(data);
      setCompanyForm(data.company);
    });
  }

  useEffect(() => {
    let active = true;
    load()
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, []);

  async function saveCompany(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api.saveCompany(companyForm);
      setUser(data.user);
      await load();
      setNotice("Datos de la empresa guardados.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveJob(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (editingId) await api.updateJob(editingId, jobForm);
      else await api.createJob(jobForm);
      setJobForm(EMPTY_JOB);
      setEditingId("");
      await load();
      setNotice(editingId ? "Vacante actualizada." : "Vacante publicada.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeJob(job) {
    if (!window.confirm(`¿Eliminar la vacante "${job.title}"? Esta acción no se puede deshacer.`)) return;
    setError("");
    try {
      await api.deleteJob(job.id);
      if (selectedId === job.id) { setSelectedId(""); setPeople(null); }
      if (editingId === job.id) { setEditingId(""); setJobForm(EMPTY_JOB); }
      await load();
      setNotice("Vacante eliminada.");
    } catch (err) {
      setError(err.message);
    }
  }

  function editJob(job) {
    setEditingId(job.id);
    setJobForm({
      title: job.title,
      description: job.description,
      requiredSkills: job.requiredSkills,
      modality: job.modality,
      schedule: job.schedule,
      adjustments: job.adjustments,
      environmentNote: job.environmentNote,
      location: job.location,
    });
    document.getElementById("job-form")?.scrollIntoView({ behavior: "smooth" });
  }

  async function openPeople(jobId) {
    setSelectedId(jobId);
    setPeople(null);
    setError("");
    try {
      setPeople(await api.jobCandidates(jobId));
    } catch (err) {
      setError(err.message);
    }
  }

  if (!overview || !companyForm) return <p className="center">{error || "Cargando tu panel…"}</p>;

  return (
    <section className="stack">
      <div className="page-title">
        <h1>{overview.company.companyName}</h1>
        <p className="muted">Publica vacantes y revisa personas compatibles o que ya postularon.</p>
      </div>
      {notice && <p className="alert-ok" role="status">{notice}</p>}
      {error && <p className="alert" role="alert">{error}</p>}

      <form className="card form" onSubmit={saveCompany}>
        <h2>Datos de la empresa</h2>
        <div className="filters">
          <label className="field"><span>Empresa</span><input required minLength={2} maxLength={120} value={companyForm.companyName} onChange={(event) => setCompanyForm({ ...companyForm, companyName: event.target.value })} /></label>
          <label className="field"><span>Contacto</span><input required minLength={2} maxLength={80} value={companyForm.contactName} onChange={(event) => setCompanyForm({ ...companyForm, contactName: event.target.value })} /></label>
          <label className="field"><span>Sector</span><input maxLength={80} value={companyForm.sector} onChange={(event) => setCompanyForm({ ...companyForm, sector: event.target.value })} /></label>
        </div>
        <label className="field"><span>Descripción</span><textarea maxLength={2000} value={companyForm.description} onChange={(event) => setCompanyForm({ ...companyForm, description: event.target.value })} /></label>
        <label className="field"><span>Sitio web</span><input maxLength={200} placeholder="https://" value={companyForm.website} onChange={(event) => setCompanyForm({ ...companyForm, website: event.target.value })} /></label>
        <button className="btn btn-navy" type="submit" disabled={busy}>Guardar empresa</button>
      </form>

      <form id="job-form" className="card stack" onSubmit={saveJob}>
        <h2>{editingId ? "Editar vacante" : "Publicar vacante"}</h2>
        <label className="field"><span>Título</span><input required minLength={4} maxLength={120} value={jobForm.title} onChange={(event) => setJobForm({ ...jobForm, title: event.target.value })} /></label>
        <label className="field"><span>Descripción</span><textarea required minLength={20} maxLength={4000} value={jobForm.description} onChange={(event) => setJobForm({ ...jobForm, description: event.target.value })} placeholder="Qué va a hacer la persona en el día a día." /></label>
        <div>
          <p className="label-text">Habilidades requeridas</p>
          <SkillPicker id="job-skill" value={jobForm.requiredSkills} onChange={(requiredSkills) => setJobForm({ ...jobForm, requiredSkills })} />
        </div>
        <div>
          <p className="label-text">Modalidad</p>
          <ChoiceSelect label="Modalidad de la vacante" options={MODALITIES} value={jobForm.modality} onChange={(modality) => setJobForm({ ...jobForm, modality })} />
        </div>
        <div>
          <p className="label-text">Horario</p>
          <ChoiceSelect label="Horario de la vacante" options={SCHEDULES} value={jobForm.schedule} onChange={(schedule) => setJobForm({ ...jobForm, schedule })} />
        </div>
        <label className="field"><span>Ubicación</span><input maxLength={120} value={jobForm.location} onChange={(event) => setJobForm({ ...jobForm, location: event.target.value })} /></label>
        <div>
          <p className="label-text">Ajustes que ofrece el entorno</p>
          <ChipSelect options={ADJUSTMENTS} value={jobForm.adjustments} onChange={(adjustments) => setJobForm({ ...jobForm, adjustments })} />
        </div>
        <label className="field"><span>Nota sobre el entorno</span><textarea maxLength={2000} value={jobForm.environmentNote} onChange={(event) => setJobForm({ ...jobForm, environmentNote: event.target.value })} /></label>
        <div className="hero-actions">
          <button className="btn btn-green" type="submit" disabled={busy}>{editingId ? "Guardar cambios" : "Publicar vacante"}</button>
          {editingId && <button className="btn btn-ghost" type="button" onClick={() => { setEditingId(""); setJobForm(EMPTY_JOB); }}>Cancelar edición</button>}
        </div>
      </form>

      <section className="stack">
        <h2>Tus vacantes</h2>
        {overview.jobs.length === 0 && <p className="card">Todavía no publicas vacantes.</p>}
        {overview.jobs.map((job) => (
          <article className="card stack" key={job.id}>
            <div className="job-top">
              <h3>{job.title}</h3>
              <span className="tag">{job.applicantCount} {job.applicantCount === 1 ? "postulación" : "postulaciones"}</span>
            </div>
            <p className="muted">{jobMeta(job)}</p>
            <Tags items={job.requiredSkills} />
            <div className="hero-actions">
              <button className="btn btn-navy" type="button" onClick={() => openPeople(job.id)}>Ver personas</button>
              <button className="btn btn-ghost" type="button" onClick={() => editJob(job)}>Editar</button>
              <button className="btn btn-danger" type="button" onClick={() => removeJob(job)}>Eliminar</button>
              <Link className="btn btn-ghost" to={`/empleos/${job.id}`}>Ver pública</Link>
            </div>
          </article>
        ))}
      </section>

      {selectedId && (
        <section className="stack">
          <h2>Personas para {people?.job.title || "esta vacante"}</h2>
          {!people && <p>Cargando compatibilidades…</p>}
          {people && (
            <>
              <PeopleList title="Postularon" empty="Nadie ha postulado todavía." people={people.applicants} />
              <PeopleList title="Compatibles con perfil visible" empty="No hay otros perfiles visibles con match de 45% o más." people={people.compatible} />
            </>
          )}
        </section>
      )}
    </section>
  );
}

function PeopleList({ title, empty, people }) {
  return (
    <section className="stack">
      <h3>{title}</h3>
      {people.length === 0 && <p className="card">{empty}</p>}
      {people.map((person) => (
        <article className="card person" key={person.userId}>
          <div className="job-top">
            <div>
              <h3>{person.name}</h3>
              <p className="muted">{person.headline}</p>
            </div>
            <span className={`match-pill match-${matchTone(person.match.percent)}`}>{person.match.percent}% compatible</span>
          </div>
          <p className="muted">
            {labelOf(MODALITIES, person.modality)} · {labelOf(SCHEDULES, person.schedule)}
            {person.location ? ` · ${person.location}` : ""}
          </p>
          {person.email && <p>Correo: {person.email}</p>}
          {person.appliedAt && <p className="hint">Postuló el {formatDate(person.appliedAt)}</p>}
          {person.message && <p>Mensaje: {person.message}</p>}
          <Tags items={person.skills} />
          {person.experience && <p>{person.experience}</p>}
          {person.adjustments?.length > 0 && <Tags items={person.adjustments} catalog={ADJUSTMENTS} />}
          <ul className="reasons">{person.match.reasons.map((reason, index) => <li key={`${reason}-${index}`}>{reason}</li>)}</ul>
          {person.skillDemo && Object.keys(person.skillDemo).length > 0 && (
            <div>
              <h4>Cómo demuestra sus habilidades</h4>
              {SKILL_QUESTIONS.filter((question) => person.skillDemo[question.id]).map((question) => (
                <p key={question.id}><strong>{question.label}</strong> {person.skillDemo[question.id]}</p>
              ))}
            </div>
          )}
          <MatchPanel match={person.match} />
        </article>
      ))}
    </section>
  );
}
