import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { jobMeta, matchTone } from "../format";

export function Home() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [failed, setFailed] = useState(false);
  const profileHref = !user ? "/registro" : user.role === "candidate" ? "/candidato" : "/panel";

  useEffect(() => {
    let active = true;
    api.jobs()
      .then((data) => { if (active) setJobs(data.jobs.slice(0, 3)); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [user?.id]);

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Tu talento merece una oportunidad</p>
          <h1>El empleo empieza por lo que sabes hacer.</h1>
          <p className="hero-lead">
            Conecta tus habilidades, intereses y preferencias con oportunidades laborales que consideren también las condiciones que necesitas para trabajar.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-green" to={profileHref}>Crear mi perfil <span aria-hidden="true">→</span></Link>
            <Link className="btn btn-white" to="/empleos">Explorar empleos</Link>
          </div>
        </div>
        <aside className="hero-card">
          <h2>Una plataforma para diferentes trayectorias</h2>
          <ol className="tracks">
            <li><span>01</span> Personas con discapacidad</li>
            <li><span>02</span> Personas neurodivergentes</li>
            <li><span>03</span> Jóvenes y adultos sin experiencia formal</li>
          </ol>
        </aside>
      </section>

      <section className="section" aria-labelledby="como-funciona">
        <div className="section-head">
          <h2 id="como-funciona">¿Cómo funciona?</h2>
          <p>Un proceso sencillo para candidatos y empresas.</p>
        </div>
        <div className="steps">
          <article className="step">
            <span className="bubble bubble-1" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26"><circle cx="12" cy="8" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="M5 19.2c1.4-3 3.8-4.5 7-4.5s5.6 1.5 7 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
            </span>
            <h3>1. Crea tu perfil</h3>
            <p>Describe tus habilidades, intereses, experiencia y modalidad de trabajo preferida.</p>
          </article>
          <article className="step">
            <span className="bubble bubble-2" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26"><path d="M8 4h5a3 3 0 0 1 3 3v2h2a2 2 0 0 1 2 2v7H8V4z" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="M8 9H5a2 2 0 0 0-2 2v7h5" fill="none" stroke="currentColor" strokeWidth="1.8"/></svg>
            </span>
            <h3>2. Muestra tus habilidades</h3>
            <p>Demuestra tus competencias mediante experiencias, proyectos o actividades prácticas.</p>
          </article>
          <article className="step">
            <span className="bubble bubble-3" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>
            </span>
            <h3>3. Conecta con empleos</h3>
            <p>Explora vacantes con funciones, requisitos y condiciones de trabajo claras.</p>
          </article>
        </div>
        <p className="privacy">
          <strong>Privacidad y autonomía:</strong> no necesitas indicar un diagnóstico médico. Tú decides qué información compartir y qué condiciones laborales necesitas.
        </p>
      </section>

      <section className="section" aria-labelledby="empleos-recientes">
        <div className="section-head split">
          <div>
            <h2 id="empleos-recientes">Empleos para explorar</h2>
            <p>Vacantes publicadas con habilidades y condiciones del entorno.</p>
          </div>
          <Link className="btn btn-navy" to="/empleos">Ver todos</Link>
        </div>
        {failed && <p className="alert" role="alert">No pudimos cargar empleos. Revisa que la API esté encendida.</p>}
        <div className="job-grid">
          {jobs.map((job) => (
            <article className="job-card" key={job.id}>
              <div className="job-top">
                <p className="kicker">{job.companyName}</p>
                {job.match && <span className={`match-pill match-${matchTone(job.match.percent)}`}>{job.match.percent}% compatible</span>}
              </div>
              <h3>{job.title}</h3>
              <p className="muted">{jobMeta(job)}</p>
              {job.match && <p>{job.match.reasons[0]}</p>}
              <Link className="btn btn-navy" to={`/empleos/${job.id}`}>Ver vacante</Link>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
