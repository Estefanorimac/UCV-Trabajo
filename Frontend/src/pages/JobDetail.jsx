import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ADJUSTMENTS } from "@tsb/shared";
import { api } from "../api";
import { useAuth } from "../auth";
import { formatDate, jobMeta } from "../format";
import { MatchPanel, Tags } from "../components/Ui";

export function JobDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [job, setJob] = useState(null);
  const [completeness, setCompleteness] = useState(null);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setJob(null);
    setError("");
    api.job(id)
      .then((data) => {
        if (!active) return;
        setJob(data.job);
        setCompleteness(data.completeness);
      })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [id, user?.id]);

  async function apply(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.apply(id, message);
      setJob((current) => ({ ...current, applied: true }));
      setNotice("Postulación enviada. La empresa verá tu perfil y tu compatibilidad.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (error && !job) {
    return <section className="card"><h1>Vacante</h1><p className="alert" role="alert">{error}</p></section>;
  }
  if (!job) return <p className="center">Cargando vacante…</p>;

  return (
    <section className="stack">
      <p><Link to="/empleos">← Volver a empleos</Link></p>
      <div className="layout-2">
        <article className="card stack">
          <p className="kicker">{job.companyName}{job.sector ? ` · ${job.sector}` : ""}</p>
          <h1>{job.title}</h1>
          <p className="muted">{jobMeta(job)}{job.createdAt ? ` · ${formatDate(job.createdAt)}` : ""}</p>
          <p>{job.description}</p>
          <div>
            <h2>Habilidades que piden</h2>
            <Tags items={job.requiredSkills} />
          </div>
          <div>
            <h2>Condiciones del entorno</h2>
            {job.adjustments.length > 0 ? <Tags items={job.adjustments} catalog={ADJUSTMENTS} /> : <p className="muted">La empresa todavía no detalló ajustes. Puedes preguntarlo al postular.</p>}
            {job.environmentNote && <p>{job.environmentNote}</p>}
          </div>
          {job.companyWebsite && /^https?:\/\//i.test(job.companyWebsite) && (
            <p><a href={job.companyWebsite} target="_blank" rel="noreferrer">Sitio de la empresa</a></p>
          )}
        </article>
        <div className="stack">
          <MatchPanel match={job.match} />
          {user?.role === "candidate" && (
            <form className="card form" onSubmit={apply}>
              <h2>Postular</h2>
              {completeness && completeness.percent < 100 && (
                <p className="hint">Tu perfil está al {completeness.percent}%. <Link to="/candidato">Completarlo</Link> mejora el porcentaje.</p>
              )}
              {notice && <p className="alert-ok" role="status">{notice}</p>}
              {error && <p className="alert" role="alert">{error}</p>}
              {job.applied ? (
                <p>Ya enviaste tu postulación a esta vacante.</p>
              ) : (
                <>
                  <label className="field">
                    <span>Mensaje opcional</span>
                    <textarea maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Cuéntale en pocas líneas por qué esta vacante te interesa." />
                  </label>
                  <button className="btn btn-green" type="submit" disabled={busy}>{busy ? "Enviando…" : "Postular"}</button>
                </>
              )}
            </form>
          )}
          {!user && (
            <div className="card stack">
              <h2>Postula con tu perfil</h2>
              <p>Entra como candidato para ver tu compatibilidad y enviar tu postulación.</p>
              <Link className="btn btn-green" to={`/ingresar?next=${encodeURIComponent(`/empleos/${job.id}`)}`}>Ingresar</Link>
              <Link className="btn btn-ghost" to="/registro">Crear mi perfil</Link>
            </div>
          )}
          {user?.role === "company" && (
            <div className="card stack">
              <h2>Cuenta de empresa</h2>
              <p>Las postulaciones se hacen con un perfil de candidato. Desde tu panel ves a las personas compatibles con tus vacantes.</p>
              {job.owned && <Link className="btn btn-navy" to="/panel">Ir a mi panel</Link>}
            </div>
          )}
        </div>
      </div>
      </section>
  );
}
