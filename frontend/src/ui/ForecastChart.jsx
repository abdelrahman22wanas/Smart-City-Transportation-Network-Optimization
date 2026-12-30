import { useState } from 'react';
import { count } from './index.jsx';

const SIZE = { width: 340, height: 230, top: 26, right: 4, bottom: 26, left: 42 };
const BAR = 24;

function ticksUpTo(most) {
  const step = [250, 500, 1000, 2000].find((size) => most / size <= 5) ?? 5000;
  return Array.from({ length: Math.ceil(most / step) + 1 }, (_, index) => index * step);
}

/** Recorded traffic as columns, the forecast as a mark across each. */
export default function ForecastChart({ rows, capacity, current }) {
  const [active, setActive] = useState(null);
  const ticks = ticksUpTo(Math.max(capacity, ...rows.map((row) => Math.max(row.recorded, row.forecast))));
  const floor = SIZE.height - SIZE.bottom;
  const y = (value) => floor - (value / ticks.at(-1)) * (floor - SIZE.top);
  const band = (SIZE.width - SIZE.left - SIZE.right) / rows.length;
  const middle = (index) => SIZE.left + band * (index + 0.5);
  const column = (index, value) => {
    const left = middle(index) - BAR / 2;
    const top = y(value);
    const r = Math.min(4, floor - top);
    return `M${left} ${floor}V${top + r}q0 ${-r} ${r} ${-r}h${BAR - 2 * r}q${r} 0 ${r} ${r}V${floor}z`;
  };
  const row = rows[active];
  return (
    <figure className="chart">
      <figcaption>Vehicles an hour through the day</figcaption>
      <ul className="chart-key">
        <li><span className="swatch recorded" />Recorded</li>
        <li><span className="swatch forecast" />Forecast</li>
      </ul>
      <div className="plot" onMouseLeave={() => setActive(null)}>
        <svg viewBox={`0 0 ${SIZE.width} ${SIZE.height}`} role="group" aria-label="Recorded and forecast traffic by time of day">
          {ticks.map((tick) => (
            <g key={tick} aria-hidden="true">
              <line className="grid" x1={SIZE.left} x2={SIZE.width - SIZE.right} y1={y(tick)} y2={y(tick)} />
              <text x={SIZE.left - 8} y={y(tick) + 4} textAnchor="end">{count(tick)}</text>
            </g>
          ))}
          {rows.map((each, index) => (
            <g
              key={each.id}
              role="img"
              tabIndex={0}
              aria-label={`${each.label}: ${count(each.recorded)} recorded, ${count(each.forecast)} forecast`}
              onMouseEnter={() => setActive(index)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
            >
              <rect className="hit" x={SIZE.left + band * index} y={SIZE.top} width={band} height={floor - SIZE.top} />
              <path className="recorded" d={column(index, each.recorded)} />
              <line className="forecast-gap" x1={middle(index) - 22} x2={middle(index) + 22} y1={y(each.forecast)} y2={y(each.forecast)} />
              <line className="forecast" x1={middle(index) - 20} x2={middle(index) + 20} y1={y(each.forecast)} y2={y(each.forecast)} />
              <text className={each.id === current ? 'current' : undefined} x={middle(index)} y={SIZE.height - 8} textAnchor="middle">
                {each.label}
              </text>
            </g>
          ))}
          <g aria-hidden="true">
            <line className="limit" x1={SIZE.left} x2={SIZE.width - SIZE.right} y1={y(capacity)} y2={y(capacity)} />
            <text className="limit-name" x={SIZE.width - SIZE.right} y={y(capacity) - 6} textAnchor="end">
              Capacity {count(capacity)}
            </text>
          </g>
        </svg>
        {row && (
          <div className="tip" aria-hidden="true" style={{ '--at': middle(active) / SIZE.width }}>
            <strong>{row.label}</strong>
            <span>Recorded {count(row.recorded)}</span>
            <span>Forecast {count(row.forecast)}</span>
          </div>
        )}
      </div>
    </figure>
  );
}
