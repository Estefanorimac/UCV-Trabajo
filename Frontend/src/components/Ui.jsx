import { useState } from "react";
import { ADJUSTMENTS, SKILLS, labelOf, normalizeText } from "@tsb/shared";
import { matchTone } from "../format";

export function ChipSelect({ options, value, onChange }) {
  return (
    <div className="chips">
      {options.map((option) => {
        const id = typeof option === "string" ? option : option.id;
        const label = typeof option === "string" ? option : option.label;
        const pressed = value.includes(id);
        return (
          <button
            key={id}
            type="button"
            className="chip"
            aria-pressed={pressed}
            onClick={() => onChange(pressed ? value.filter((item) => item !== id) : [...value, id])}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function ChoiceSelect({ options, value, onChange, label }) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className="chip"
          role="radio"
          aria-checked={value === option.id}
          onClick={() => onChange(value === option.id ? "" : option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function SkillPicker({ id, value, onChange }) {
  const [custom, setCustom] = useState("");
  const extras = value.filter((skill) => !SKILLS.some((item) => normalizeText(item) === normalizeText(skill)));

  function add(event) {
    event.preventDefault();
    const skill = custom.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!skill) return;
    const exists = value.some((item) => normalizeText(item) === normalizeText(skill));
    if (!exists) onChange([...value, skill]);
    setCustom("");
  }

  return (
    <>
      <ChipSelect options={[...SKILLS, ...extras]} value={value} onChange={onChange} />
      <form className="inline-form" onSubmit={add}>
        <label className="sr-only" htmlFor={id}>Agregar otra habilidad</label>
        <input id={id} value={custom} maxLength={40} placeholder="Otra habilidad" onChange={(event) => setCustom(event.target.value)} />
        <button className="btn btn-navy" type="submit">Agregar</button>
      </form>
    </>
  );
}

export function MatchPanel({ match }) {
  if (!match) return null;
  const tone = matchTone(match.percent);
  return (
    <aside className={`match-panel tone-${tone}`}>
      <p className="kicker">Compatibilidad</p>
      <p className="match-percent">{match.percent}%</p>
      <ul className="reasons">
        {match.reasons.map((reason, index) => <li key={`${reason}-${index}`}>{reason}</li>)}
      </ul>
      <div className="meters">
        <Meter label="Habilidades" value={match.breakdown.skills} />
        <Meter label="Modalidad" value={match.breakdown.modality} />
        <Meter label="Ajustes" value={match.breakdown.adjustments} />
        <Meter label="Horario" value={match.breakdown.schedule} />
      </div>
    </aside>
  );
}

export function Meter({ label, value }) {
  return (
    <div className="meter">
      <span>{label}</span>
      <span className="meter-track" aria-hidden="true"><span style={{ width: `${value}%` }} /></span>
      <span>{value}%</span>
    </div>
  );
}

export function Tags({ items, catalog }) {
  if (!items?.length) return null;
  return (
    <div className="tags">
      {items.map((item) => <span className="tag" key={item}>{catalog ? labelOf(catalog, item) : item}</span>)}
    </div>
  );
}

export function adjustmentLabel(id) {
  return labelOf(ADJUSTMENTS, id);
}
