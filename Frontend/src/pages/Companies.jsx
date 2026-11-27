import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";

export function Companies() {
  const { user } = useAuth();
  const [companies, setCompanies] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.companies()
      .then((data) => { if (active) setCompanies(data.companies); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, []);

  return (
    <section className="stack">
      <div className="page-title">
        <h1>Empresas</h1>
        <p className="muted">Publica lo que la persona va a hacer, las habilidades que sirven y cómo es el entorno. El match no depende de un título ni de un diagnóstico.</p>
      </div>
      <div className="steps">
        <article className="step"><h2>1. Crea la cuenta</h2><p>Registra la empresa con un correo y una contraseña.</p></article>
        <article className="step"><h2>2. Publica la vacante</h2><p>Describe tareas, habilidades, modalidad, horario y ajustes que puedes ofrecer.</p></article>
        <article className="step"><h2>3. Revisa compatibles</h2><p>Mira postulantes y perfiles visibles ordenados por porcentaje de match.</p></article>
      </div>
      <div className="card stack">
        {user?.role === "company" ? (
          <>
            <h2>Tu empresa ya tiene cuenta</h2>
            <Link className="btn btn-green" to="/panel">Publicar una vacante</Link>
          </>
        ) : (
          <>
            <h2>¿Representas una empresa?</h2>
            <p>Crea una cuenta distinta a la de candidato. Así puedes publicar vacantes y ver personas compatibles.</p>
            <Link className="btn btn-green" to="/registro">Crear cuenta de empresa</Link>
          </>
        )}
      </div>
      {error && <p className="alert" role="alert">{error}</p>}
      <div className="job-grid">
        {companies.map((company) => (
          <article className="card" key={company.companyName}>
            <p className="kicker">{company.sector || "Empresa"}</p>
            <h2>{company.companyName}</h2>
            <p>{company.description}</p>
            <p className="muted">{company.jobCount} {company.jobCount === 1 ? "vacante" : "vacantes"}</p>
            {company.website && /^https?:\/\//i.test(company.website) && (
              <a href={company.website} target="_blank" rel="noreferrer">Sitio web</a>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
