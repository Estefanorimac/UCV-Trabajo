import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth";
import { safeNext } from "../format";

function destination(user, params) {
  return safeNext(params.get("next")) || (user.role === "company" ? "/panel" : "/candidato");
}

export function Login() {
  const { user, ready, login } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (ready && user) return <Navigate to={destination(user, params)} replace />;

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const nextUser = await login(email, password);
      navigate(destination(nextUser, params));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card auth-card">
      <h1>Ingresar</h1>
      <p className="muted">Usa tu correo y contraseña. Si aún no tienes cuenta, puedes crearla como candidato o como empresa.</p>
      <form className="form" onSubmit={submit}>
        {error && <p className="alert" role="alert">{error}</p>}
        <label className="field">
          <span>Correo</span>
          <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="field">
          <span>Contraseña</span>
          <input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        <button className="btn btn-green" type="submit" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
      </form>
      <p>¿No tienes cuenta? <Link to="/registro">Crear cuenta</Link></p>
      <p className="hint">Cuentas de prueba: ana.demo@tsb.demo, brujula.demo@tsb.demo y lumen.demo@tsb.demo. Clave: Demo1234.</p>
    </section>
  );
}

export function Register() {
  const { user, ready, register } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState("candidate");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [sector, setSector] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (ready && user) return <Navigate to={user.role === "company" ? "/panel" : "/candidato"} replace />;

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const nextUser = await register({ role, name, email, password, companyName, sector });
      navigate(nextUser.role === "company" ? "/panel" : "/candidato");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card auth-card">
      <h1>Crear cuenta</h1>
      <p className="muted">No pedimos diagnósticos ni documentos médicos. Eliges qué compartir en tu perfil.</p>
      <form className="form" onSubmit={submit}>
        {error && <p className="alert" role="alert">{error}</p>}
        <fieldset className="role-picker">
          <legend>Tipo de cuenta</legend>
          <div className="role-options">
            <label className="role">
              <input type="radio" name="role" value="candidate" checked={role === "candidate"} onChange={() => setRole("candidate")} />
              <strong>Candidato</strong>
              <small>Busco empleo por lo que sé hacer.</small>
            </label>
            <label className="role">
              <input type="radio" name="role" value="company" checked={role === "company"} onChange={() => setRole("company")} />
              <strong>Empresa</strong>
              <small>Quiero publicar vacantes.</small>
            </label>
          </div>
        </fieldset>
        <label className="field">
          <span>{role === "company" ? "Tu nombre" : "Nombre"}</span>
          <input required minLength={2} maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        {role === "company" && (
          <>
            <label className="field">
              <span>Nombre de la empresa</span>
              <input required minLength={2} maxLength={120} value={companyName} onChange={(event) => setCompanyName(event.target.value)} />
            </label>
            <label className="field">
              <span>Sector</span>
              <input maxLength={80} value={sector} onChange={(event) => setSector(event.target.value)} placeholder="Por ejemplo, alimentos o comunicación" />
            </label>
          </>
        )}
        <label className="field">
          <span>Correo</span>
          <input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="field">
          <span>Contraseña</span>
          <input type="password" required minLength={8} maxLength={100} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          <small className="hint">Mínimo 8 caracteres.</small>
        </label>
        <button className="btn btn-green" type="submit" disabled={busy}>{busy ? "Creando…" : "Crear mi cuenta"}</button>
      </form>
      <p>¿Ya tienes cuenta? <Link to="/ingresar">Ingresar</Link></p>
    </section>
  );
}
