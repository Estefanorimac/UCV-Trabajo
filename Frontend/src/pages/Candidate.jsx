import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ADJUSTMENTS, MODALITIES, SCHEDULES, SKILL_QUESTIONS, profileCompleteness } from "@tsb/shared";
import { api } from "../api";
import { useAuth } from "../auth";
import { ChoiceSelect, SkillPicker, ChipSelect } from "../components/Ui";

const EMPTY = {
  name: "",
  headline: "",
  bio: "",
  skills: [],
  interests: "",
  experience: "",
  modality: "",
  schedule: "",
  adjustments: [],
  adjustmentsNote: "",
  location: "",
  skillDemo: {},
  visible: false,
};

export function Candidate() {
  const { user, ready, setUser } = useAuth();
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ready || user?.role !== "candidate") return;
    let active = true;
    api.candidateProfile()
      .then((data) => { if (active) setForm({ ...EMPTY, ...data.profile, name: data.profile.name || user.name }); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [ready, user]);

  if (!ready) return <p className="center">Cargando tu sesión…</p>;

  if (!user) {
    return (
      <section className="card stack auth-card">
        <h1>Candidato</h1>
        <p>Crea tu perfil con habilidades, experiencia informal y las condiciones en las que trabajas mejor. No hace falta un diagnóstico.</p>
        <Link className="btn btn-green" to="/registro">Crear mi perfil</Link>
        <Link className="btn btn-ghost" to="/ingresar?next=/candidato">Ya tengo cuenta</Link>
      </section>
    );
  }

  if (user.role !== "candidate") {
    return (
      <section className="card stack">
        <h1>Esta sección es para candidatos</h1>
        <p>Tu cuenta es de empresa. Publica vacantes y revisa compatibilidades desde el panel.</p>
        <Link className="btn btn-navy" to="/panel">Ir al panel</Link>
      </section>
    );
  }

  if (!form) return <p className="center">{error || "Cargando perfil…"}</p>;

  const completeness = profileCompleteness(form);

  function setField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data = await api.saveCandidate(form);
      setForm({ ...EMPTY, ...data.profile, name: data.profile.name });
      setUser(data.user);
      setNotice("Perfil guardado.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={save}>
      <div className="page-title">
        <h1>Tu perfil</h1>
        <p className="muted">Cuéntanos qué sabes hacer y cómo necesitas que sea el trabajo. Puedes guardar aunque todavía falten partes.</p>
      </div>
      <section className="card stack">
        <h2>Avance del perfil: {completeness.percent}%</h2>
        <div className="progress" aria-hidden="true"><span style={{ width: `${completeness.percent}%` }} /></div>
        {completeness.pending.length > 0 && (
          <ul className="pending">{completeness.pending.map((item) => <li key={item}>{item}</li>)}</ul>
        )}
      </section>
      {notice && <p className="alert-ok" role="status">{notice}</p>}
      {error && <p className="alert" role="alert">{error}</p>}

      <section className="card form">
        <h2>Sobre ti</h2>
        <label className="field"><span>Nombre</span><input required minLength={2} maxLength={80} value={form.name} onChange={(event) => setField("name", event.target.value)} /></label>
        <label className="field"><span>Frase corta</span><input maxLength={120} value={form.headline} onChange={(event) => setField("headline", event.target.value)} placeholder="Qué te gusta hacer" /></label>
        <label className="field"><span>Presentación</span><textarea maxLength={2000} value={form.bio} onChange={(event) => setField("bio", event.target.value)} /></label>
        <label className="field"><span>Ciudad o distrito</span><input maxLength={120} value={form.location} onChange={(event) => setField("location", event.target.value)} /></label>
      </section>

      <section className="card stack">
        <h2>Habilidades</h2>
        <p className="hint">Marca lo que sabes hacer, aunque lo hayas aprendido fuera de un empleo formal.</p>
        <SkillPicker id="candidate-skill" value={form.skills} onChange={(skills) => setField("skills", skills)} />
      </section>

      <section className="card form">
        <h2>Experiencia e intereses</h2>
        <label className="field">
          <span>Experiencia</span>
          <textarea maxLength={4000} value={form.experience} onChange={(event) => setField("experience", event.target.value)} placeholder="Negocio familiar, estudios, voluntariado, encargos o práctica." />
        </label>
        <label className="field">
          <span>Intereses</span>
          <textarea maxLength={2000} value={form.interests} onChange={(event) => setField("interests", event.target.value)} placeholder="Qué te gustaría hacer o seguir aprendiendo." />
        </label>
      </section>

      <section className="card stack">
        <h2>Condiciones de trabajo</h2>
        <p className="hint">Esto no es un diagnóstico. Son condiciones prácticas para trabajar mejor.</p>
        <div>
          <p className="label-text">Modalidad</p>
          <ChoiceSelect label="Modalidad" options={MODALITIES} value={form.modality} onChange={(modality) => setField("modality", modality)} />
        </div>
        <div>
          <p className="label-text">Horario</p>
          <ChoiceSelect label="Horario" options={SCHEDULES} value={form.schedule} onChange={(schedule) => setField("schedule", schedule)} />
        </div>
        <div>
          <p className="label-text">Ajustes que te ayudan</p>
          <ChipSelect options={ADJUSTMENTS} value={form.adjustments} onChange={(adjustments) => setField("adjustments", adjustments)} />
        </div>
        <label className="field">
          <span>Nota sobre tus condiciones</span>
          <textarea maxLength={2000} value={form.adjustmentsNote} onChange={(event) => setField("adjustmentsNote", event.target.value)} />
        </label>
      </section>

      <section className="card form">
        <h2>Demuestra lo que sabes</h2>
        <p className="hint">Respuestas breves. La empresa las ve si postulas o si dejas tu perfil visible.</p>
        {SKILL_QUESTIONS.map((question) => (
          <label className="field" key={question.id}>
            <span>{question.label}</span>
            <textarea
              maxLength={2000}
              value={form.skillDemo?.[question.id] || ""}
              onChange={(event) => setField("skillDemo", { ...form.skillDemo, [question.id]: event.target.value })}
            />
          </label>
        ))}
      </section>

      <section className="card stack">
        <h2>Privacidad</h2>
        <label className="checkline">
          <input type="checkbox" checked={form.visible} onChange={(event) => setField("visible", event.target.checked)} />
          <span>Permitir que las empresas vean mi perfil cuando hay compatibilidad, aunque todavía no haya postulado. Tu correo solo se muestra si postulas.</span>
        </label>
      </section>

      <button className="btn btn-green" type="submit" disabled={busy}>{busy ? "Guardando…" : "Guardar perfil"}</button>
    </form>
  );
}
