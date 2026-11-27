import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Layout } from "./components/Layout";
import { useAuth } from "./auth";
import { Home } from "./pages/Home";
import { Login, Register } from "./pages/AuthPages";
import { Jobs } from "./pages/Jobs";
import { JobDetail } from "./pages/JobDetail";
import { Candidate } from "./pages/Candidate";
import { Companies } from "./pages/Companies";
import { Panel } from "./pages/Panel";

function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <p className="center">Cargando tu sesión…</p>;
  if (!user) return <Navigate to={`/ingresar?next=${encodeURIComponent(location.pathname)}`} replace />;
  return children;
}

function NotFound() {
  return (
    <section className="card">
      <h1>No encontramos esa página</h1>
      <p>Vuelve al inicio o explora los empleos publicados.</p>
    </section>
  );
}

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/ingresar" element={<Login />} />
        <Route path="/registro" element={<Register />} />
        <Route path="/empleos" element={<Jobs />} />
        <Route path="/empleos/:id" element={<JobDetail />} />
        <Route path="/candidato" element={<Candidate />} />
        <Route path="/empresas" element={<Companies />} />
        <Route path="/panel" element={<RequireAuth><Panel /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}
