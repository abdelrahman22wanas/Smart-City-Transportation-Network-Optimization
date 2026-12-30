import { useId } from 'react';
import { useNetwork } from '../app/network.jsx';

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

const parseId = (value) => (/^\d+$/.test(value) ? Number(value) : value);

/** Choose any place in the network, or only those passing `filter`. */
export function PlaceSelect({ label, value, onChange, filter = () => true, ...rest }) {
  const { nodes } = useNetwork();
  const groups = [
    ['Districts', nodes.filter((node) => node.kind === 'district' && filter(node))],
    ['Landmarks', nodes.filter((node) => node.kind === 'facility' && filter(node))],
  ].filter(([, members]) => members.length);
  return (
    <Field label={label}>
      {(id) => (
        <select id={id} value={value} onChange={(event) => onChange(parseId(event.target.value))} {...rest}>
          {groups.map(([group, members]) => (
            <optgroup key={group} label={group}>
              {members.map((node) => (
                <option key={node.id} value={node.id}>{node.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
      )}
    </Field>
  );
}

export function TimeSelect({ value, onChange }) {
  const { times_of_day: times } = useNetwork();
  const options = times.map((time) => ({ value: time, label: capital(time) }));
  return <Select label="Time of day" value={value} onChange={onChange} options={options} />;
}

/** Places in travel order, named in both languages like the city's signs. */
export function Stops({ ids }) {
  const { nodeById } = useNetwork();
  return (
    <ol className="stops">
      {ids.map((id) => (
        <li key={id}>
          <span>{nodeById.get(id).name}</span>
          <span lang="ar" dir="rtl">{nodeById.get(id).name_ar}</span>
        </li>
      ))}
    </ol>
  );
}

export function Checkbox({ label, checked, onChange }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

/** How long the algorithm took, beside the result it produced. `where` explains the letters. */
export function Timing({ response, where }) {
  const ms = response.execution_time_ms;
  return (
    <p className="quiet">
      Worked out in {ms < 0.1 ? 'under 0.1' : ms.toFixed(1)} ms. Worst case: {response.complexity.time.replaceAll('*', '×')}, where {where}.
    </p>
  );
}

/** A table. `columns` is a list of { head, cell(row), figure? }; the first column names the row. */
export function Table({ columns, rows, rowKey = (row) => row.id }) {
  const align = (column) => (column.figure ? 'figure' : undefined);
  const [first, ...others] = columns;
  return (
    <table>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column.head} scope="col" className={align(column)}>{column.head}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)}>
            <th scope="row">{first.cell(row)}</th>
            {others.map((column) => (
              <td key={column.head} className={align(column)}>{column.cell(row)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function More({ summary, children }) {
  return (
    <details>
      <summary>{summary}</summary>
      {children}
    </details>
  );
}

export const count = (value) => Math.round(value).toLocaleString('en');
export const capital = (word) => word[0].toUpperCase() + word.slice(1);

/** Tells screen readers a result has arrived. Keep it mounted; change its text. */
export function Announce({ children }) {
  return <p className="visually-hidden" role="status">{children}</p>;
}
