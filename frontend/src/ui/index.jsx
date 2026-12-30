import { useId } from 'react';

export function Field({ label, children }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
    </div>
  );
}

export function Select({ label, value, onChange, options, ...rest }) {
  return (
    <Field label={label}>
      {(id) => (
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)} {...rest}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function NumberField({ label, unit, value, onChange, min, max, step = 1 }) {
  return (
    <Field label={label}>
      {(id) => (
        <div className="number">
          <input
            id={id}
            type="number"
            inputMode="numeric"
            required
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={(event) => onChange(event.target.value)}
          />
          <span>{unit}</span>
        </div>
      )}
    </Field>
  );
}

/** A small set of exclusive choices, shown side by side. */
export function Choice({ label, value, onChange, options }) {
  const name = useId();
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Button({ busy, children, ...rest }) {
  return (
    <button type="submit" className="button" aria-busy={busy || undefined} {...rest}>
      {children}
    </button>
  );
}

/** Label and value pairs. `items` is a list of [label, value]. */
export function Facts({ items }) {
  return (
    <dl className="facts">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A problem, with the way out of it. */
export function Notice({ action, onAction, children }) {
  return (
    <div className="notice" role="alert">
      <p>{children}</p>
      {action && <button type="button" className="text-button" onClick={onAction}>{action}</button>}
    </div>
  );
}
