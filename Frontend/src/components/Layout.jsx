import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";

const LINKS = [
  { to: "/", label: "Inicio", end: true },
  { to: "/candidato", label: "Candidato" },
  { to: "/empleos", label: "Empleos" },
  { to: "/empresas", label: "Empresas" },
  { to: "/panel", label: "Panel" },
];

function isCurrent(pathname, link) {
  if (link.end) return pathname === link.to;
  return pathname === link.to || pathname.startsWith(`${link.to}/`);
}

export function Layout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  function exit() {
    logout();
    navigate("/");
  }

  return (
    <>
      <a className="skip" href="#contenido">Saltar al contenido</a>
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="logo" aria-hidden="true">TSB</span>
          <span className="brand-text">
            <strong>TALENTO SIN BARRERAS</strong>
            <small>Empleabilidad inclusiva</small>
          </span>
        </Link>
        <button
          className="menu-btn"
          type="button"
          aria-expanded={open}
          aria-controls="menu-principal"
          onClick={() => setOpen((value) => !value)}
        >
          Menú
        </button>
        <nav id="menu-principal" className={open ? "nav open" : "nav"} aria-label="Principal">
          {LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="nav-link"
              aria-current={isCurrent(location.pathname, link) ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
          <div className="session">
            {user ? (
              <>
                <span className="who">{user.companyName || user.name}</span>
                <button className="btn btn-white" type="button" onClick={exit}>Salir</button>
              </>
            ) : (
              <>
                <Link className="nav-link" to="/ingresar">Ingresar</Link>
                <Link className="btn btn-green" to="/registro">Crear cuenta</Link>
              </>
            )}
          </div>
        </nav>
      </header>
      <main id="contenido" className="page">
        <div className="wrap">{children}</div>
      </main>
      <footer className="footer">
        <div className="wrap footer-inner">
          <p><strong>Talento Sin Barreras</strong> · Empleabilidad inclusiva</p>
          <p className="muted">El match usa habilidades y condiciones de trabajo. No pedimos diagnósticos.</p>
        </div>
      </footer>
    </>
  );
}
