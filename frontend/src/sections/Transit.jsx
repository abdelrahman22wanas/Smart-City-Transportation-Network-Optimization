import { useEffect, useMemo, useState } from 'react';
import { useNetwork } from '../app/network.jsx';
import { useRun } from '../api/useRun.js';
import { Legend, useScene } from '../map/Stage.jsx';
import { COLOR, allPlaces } from '../map/scene.js';
import { Announce, Button, Checkbox, Facts, More, Notice, NumberField, Table, Timing, count } from '../ui/index.jsx';

const FIRST_FLEET = 150;

function transitScene(network, running, focus, metro) {
  const shown = (route) => running.has(route.id);
  const faded = (route) => focus && route.id !== focus;
  const byState = [...network.bus_routes].sort(
    (a, b) => (a.id === focus) - (b.id === focus) || shown(a) - shown(b),
  );
  const lines = byState.map((route) => ({
    id: route.id,
    line: route.line,
    color: shown(route) ? COLOR.route : COLOR.road,
    width: route.id === focus ? 6 : shown(route) ? 3 : 2,
    dashed: !shown(route),
    opacity: faded(route) ? 0.25 : 1,
  }));
  if (metro) {
    network.metro_lines.forEach((line) => lines.push({ id: line.id, line: line.line, color: COLOR.ink, width: 2.5, dashed: true }));
  }
  const stops = focus
    ? network.bus_routes.find((route) => route.id === focus).stops
    : network.bus_routes.filter(shown).flatMap((route) => route.stops);
  return {
    lines,
    nodes: Object.fromEntries(stops.map((id) => [id, { color: COLOR.route, radius: 6 }])),
    fit: allPlaces(network),
    fitKey: 'all',
  };
}

export default function Transit() {
  const network = useNetwork();
  const { nodeById, bus_fleet: fleet } = network;
  const [buses, setBuses] = useState(String(FIRST_FLEET));
  const [focus, setFocus] = useState(null);
  const [metro, setMetro] = useState(false);
  const { status, data, message, busy, run, clear } = useRun();

  useEffect(() => {
    run(['/api/dp/bus-scheduling', { total_buses: FIRST_FLEET }]);
  }, [run]);

  const result = data?.[0].result;
  const running = useMemo(() => new Set(result?.selected_routes.map((route) => route.id)), [result]);
  const scene = useMemo(() => transitScene(network, running, focus, metro), [network, running, focus, metro]);
  useScene(scene);

  const demand = network.bus_routes.reduce((sum, route) => sum + route.daily_passengers, 0);
  const ends = (stops) => `${nodeById.get(stops[0]).name} to ${nodeById.get(stops.at(-1)).name}`;

  return (
    <>
      <h1>Schedule the buses</h1>
      <p>Choose which routes to run so a limited fleet carries the most passengers.</p>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          run(['/api/dp/bus-scheduling', { total_buses: buses }]);
        }}
      >
        <NumberField
          label="Buses available"
          unit={`${fleet} in the full fleet`}
          value={buses}
          min={1}
          max={1000}
          onChange={(value) => {
            setBuses(value);
            clear();
          }}
        />
        <Button busy={busy}>{busy ? 'Scheduling buses…' : 'Schedule buses'}</Button>
      </form>
      <Announce>{status === 'done' && `${running.size} routes can run`}</Announce>
      {status === 'failed' && <Notice>{message}</Notice>}
      {result && (
        <section aria-busy={busy}>
          <h2>
            {running.size === network.bus_routes.length
              ? `All ${running.size} routes can run`
              : `Run ${running.size} of ${network.bus_routes.length} routes`}
          </h2>
          <Facts
            items={[
              ['Passengers a day', `${count(result.served_passengers)} of ${count(demand)}`],
              ['Buses used', `${result.used_buses} of ${result.total_buses}`],
            ]}
          />
          <Timing response={data[0]} where="N is routes and B is buses" />
        </section>
      )}
      <section>
        <h2>Bus routes</h2>
        <p>
          Select a route to pick it out on the map. Where the dataset has no road between two stops, the line is straight.
        </p>
        <Table
          rows={network.bus_routes}
          columns={[
            {
              head: 'Route',
              cell: (route) => (
                <button
                  type="button"
                  className="text-button"
                  aria-pressed={focus === route.id}
                  onClick={() => setFocus(focus === route.id ? null : route.id)}
                >
                  {route.id}, {ends(route.stops)}
                </button>
              ),
            },
            { head: 'Buses', figure: true, cell: (route) => route.buses_assigned },
            { head: 'Runs', cell: (route) => (result ? (running.has(route.id) ? 'Yes' : 'No') : 'Not set') },
          ]}
        />
      </section>
      <section>
        <h2>Metro</h2>
        <Checkbox label="Show metro lines on the map" checked={metro} onChange={setMetro} />
        <More summary={`${network.metro_lines.length} metro lines`}>
          <Table
            rows={network.metro_lines}
            columns={[
              { head: 'Line', cell: (line) => line.name },
              { head: 'Passengers a day', figure: true, cell: (line) => count(line.daily_passengers) },
            ]}
          />
        </More>
        {metro && <p className="quiet">Metro lines are drawn straight between stations, not along their real tracks.</p>}
      </section>
      <Legend
        title="Bus routes"
        items={[
          result && { label: 'Running', color: COLOR.route },
          { label: result ? 'Not running' : 'Not scheduled', color: COLOR.road, dashed: true },
          metro && { label: 'Metro', color: COLOR.ink, dashed: true },
        ].filter(Boolean)}
      />
    </>
  );
}
