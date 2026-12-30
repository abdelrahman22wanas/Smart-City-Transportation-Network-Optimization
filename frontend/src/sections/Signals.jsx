import { useEffect, useMemo, useState } from 'react';
import { useNetwork } from '../app/network.jsx';
import { useRun } from '../api/useRun.js';
import { Legend, useScene } from '../map/Stage.jsx';
import { COLOR, TRAFFIC, allPlaces, journeyScene, quietRoad, trafficRoad, uniqueRoads } from '../map/scene.js';
import { Announce, Button, Choice, Facts, Notice, PlaceSelect, Stops, Table, TimeSelect, Timing, count } from '../ui/index.jsx';

const HOSPITALS = ['F9', 'F10'];
const isHospital = (node) => HOSPITALS.includes(node.id);

export default function Signals() {
  const [view, setView] = useState('junction');
  return (
    <>
      <h1>Set the signals</h1>
      <div className="form">
        <Choice
          label="Situation"
          value={view}
          onChange={setView}
          options={[
            { value: 'junction', label: 'Everyday traffic' },
            { value: 'emergency', label: 'Emergency vehicle' },
          ]}
        />
      </div>
      {view === 'junction' ? <Junction /> : <Emergency />}
    </>
  );
}

function Junction() {
  const network = useNetwork();
  const { nodeById } = network;
  const [time, setTime] = useState('morning');
  const [place, setPlace] = useState(3);
  const { status, data, message, busy, run } = useRun();

  useEffect(() => {
    run(['/api/greedy/signals', { time }]);
  }, [run, time]);

  const scene = useMemo(
    () => ({
      lines: network.roads
        .map((road) => {
          const here = road.from === place || road.to === place;
          return { ...trafficRoad(road, time), width: here ? 6 : 2.5, opacity: here ? 1 : 0.6, here };
        })
        .sort((a, b) => a.here - b.here),
      nodes: { [place]: { color: COLOR.ink, radius: 8, ring: true } },
      fit: allPlaces(network),
      fitKey: 'all',
    }),
    [network, time, place],
  );
  useScene(scene, setPlace);

  // Never show one time's order under another while a request is on its way.
  const result = data?.[0].result.time_of_day === time ? data[0].result : null;
  const junction = result?.signal_priorities.find((entry) => entry.node_id === place);
  const roads = uniqueRoads(junction?.incoming_roads ?? []);
  const otherEnd = (road) => nodeById.get(road.from === place ? road.to : road.from).name;
  const busiest = Math.max(1, ...roads.map((road) => road.flow));
  return (
    <>
      <p>At each junction, the road carrying the most traffic gets the green light first.</p>
      <div className="form">
        <TimeSelect value={time} onChange={setTime} />
        <PlaceSelect label="Junction" value={place} onChange={setPlace} />
      </div>
      <Announce>{junction && `Green order at ${nodeById.get(place).name}, ${time}: ${roads.map(otherEnd).join(', ')}`}</Announce>
      {status === 'failed' && (
        <Notice action="Try again" onAction={() => run(['/api/greedy/signals', { time }])}>{message}</Notice>
      )}
      {junction && (
        <section aria-busy={busy}>
          <h2>Green order at {nodeById.get(place).name}</h2>
          {roads.length === 1 && <p>Only one road meets here, so there is nothing to order.</p>}
          <ol className="bars">
            {roads.map((road) => (
              <li key={road.road_id}>
                <span>{otherEnd(road)}</span>
                <span className="figure">{count(road.flow)}</span>
                <span className="bar" style={{ '--share': road.flow / busiest }} />
              </li>
            ))}
          </ol>
          <p className="quiet">
            Vehicles an hour on the road to each place. Each junction is decided on its own, so queues at the next one
            are not considered.
          </p>
        </section>
      )}
      <Legend title="Traffic, share of capacity" items={TRAFFIC} />
    </>
  );
}

function Emergency() {
  const network = useNetwork();
  const { nodes, nodeById, roadById } = network;
  const [form, setForm] = useState({ from: 7, to: 'F9' });
  const { status, data, message, busy, run, clear } = useRun();

  useEffect(() => {
    run(['/api/greedy/emergency', { from: 7, to: 'F9' }]);
  }, [run]);

  const change = (patch) => {
    setForm((now) => ({ ...now, ...patch }));
    clear();
  };
  const result = data?.[0].result;
  const scene = useMemo(() => {
    const lines = network.roads.map(quietRoad);
    if (!result) {
      const ends = Object.fromEntries([form.from, form.to].map((id) => [id, { color: COLOR.route, radius: 8 }]));
      return { lines, nodes: ends, fit: allPlaces(network), fitKey: 'all' };
    }
    const journey = journeyScene(result.path, roadById);
    result.preempted_intersections.forEach(({ node_id: id }) => {
      journey.nodes[id] = { color: COLOR.signal, radius: 8, ring: true, named: true };
    });
    return { lines, ...journey, fit: result.path, fitKey: `emergency-${form.from}-${form.to}` };
  }, [network, roadById, result, form]);
  useScene(scene, (id) => {
    if (isHospital(nodeById.get(id))) change({ to: id });
    else change({ from: id });
  });

  const held = result?.preempted_intersections ?? [];
  return (
    <>
      <p>Send a vehicle to hospital by the shortest route and hold every signal on the way at green.</p>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          run(['/api/greedy/emergency', form]);
        }}
      >
        <PlaceSelect label="Emergency at" value={form.from} filter={(node) => !isHospital(node)} onChange={(from) => change({ from })} />
        <Choice
          label="Hospital"
          value={form.to}
          onChange={(to) => change({ to })}
          options={nodes.filter(isHospital).map((node) => ({ value: node.id, label: node.name.replace(' Hospital', '') }))}
        />
        <Button busy={busy}>{busy ? 'Clearing the way…' : 'Clear the way'}</Button>
      </form>
      <Announce>{status === 'done' && `Route cleared, ${held.length} signals held green`}</Announce>
      {status === 'failed' && <Notice>{message}</Notice>}
      {result && (
        <section aria-busy={busy}>
          <h2>{nodeById.get(form.from).name} to {nodeById.get(form.to).name}</h2>
          <Facts
            items={[
              ['Distance', `${result.route_analysis.total_distance_km.toFixed(1)} km`],
              ['Signals held green', held.length],
            ]}
          />
          <Stops ids={result.path} />
          {held.length > 1 && (
            <>
              <h2>Clear these first</h2>
              <Table
                rows={held}
                rowKey={(entry) => entry.node_id}
                columns={[
                  { head: 'Junction', cell: (entry) => entry.node_name },
                  { head: 'Priority score', figure: true, cell: (entry) => entry.severity.toFixed(1) },
                ]}
              />
              <p className="quiet">The score rises with population, and for hospitals, business districts, government sites and transport hubs.</p>
            </>
          )}
          <Timing response={data[0]} where="E is roads and V is places" />
          <Legend
            title="Emergency route"
            items={[
              { label: 'Route', color: COLOR.route },
              { label: 'Signal held green', color: COLOR.signal, dot: true },
            ]}
          />
        </section>
      )}
    </>
  );
}
