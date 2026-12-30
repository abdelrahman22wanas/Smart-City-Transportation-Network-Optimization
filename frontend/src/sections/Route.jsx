import { useEffect, useMemo, useState } from 'react';
import { useNetwork } from '../app/network.jsx';
import { useRun } from '../api/useRun.js';
import { useScene } from '../map/Stage.jsx';
import { ReplayBar, useReplay } from '../map/Replay.jsx';
import { COLOR, allPlaces, pathLine, quietRoad } from '../map/scene.js';
import { Announce, Button, Choice, Facts, Notice, PlaceSelect, Stops, TimeSelect, Timing } from '../ui/index.jsx';

const MODES = [
  { value: 'traffic', label: 'In traffic' },
  { value: 'distance', label: 'Shortest' },
  { value: 'emergency', label: 'Emergency' },
];

const ALGORITHM = {
  traffic: 'Dijkstra, with each road weighted by its traffic',
  distance: 'Dijkstra, by distance',
  emergency: 'A* search, by distance',
};

function requestsFor({ from, to, mode, time }) {
  const params = { from, to };
  if (mode === 'traffic') params.time = time;
  if (mode === 'emergency') params.mode = 'emergency';
  return [
    ['/api/route', params],
    ['/api/compare/dijkstra-vs-astar', { from, to }],
  ];
}

/** The search as it stood after `step` places, then the answer. */
function searchScene(network, search, step, ends) {
  const settled = new Set(search.visited_nodes.slice(0, step));
  const finished = step > search.visited_nodes.length;
  const lines = [];
  network.roads.forEach((road) => {
    if (settled.has(road.from) || settled.has(road.to)) {
      lines.push({ ...road, color: COLOR.water, width: 2.5, opacity: finished ? 0.45 : 0.9 });
    } else lines.unshift(quietRoad(road));
  });
  const nodes = {};
  settled.forEach((id) => {
    nodes[id] = { color: COLOR.water, radius: 6, quiet: finished };
  });
  if (finished) search.path.forEach((id) => { nodes[id] = { color: COLOR.route, radius: 6, named: true }; });
  else if (step > 0) nodes[search.visited_nodes[step - 1]] = { color: COLOR.water, radius: 7, ring: true };
  ends.forEach((id) => { nodes[id] = { color: COLOR.route, radius: 8, ring: nodes[id]?.ring, named: true }; });
  return { lines, nodes };
}

export default function Route() {
  const network = useNetwork();
  const { nodeById, roadById } = network;
  const [form, setForm] = useState({ from: 1, to: 5, mode: 'traffic', time: 'morning' });
  const [nextPick, setNextPick] = useState('from');
  const [shown, setShown] = useState('route');
  const { status, data, message, busy, run, clear } = useRun();

  // Open on a worked example, so the first thing people see is a search.
  useEffect(() => {
    run(...requestsFor({ from: 1, to: 5, mode: 'traffic', time: 'morning' }));
  }, [run]);

  const change = (patch) => {
    setForm((now) => {
      const next = { ...now, ...patch };
      // Choosing the other end's place swaps the two, so they always differ.
      if (next.from === next.to) return 'from' in patch ? { ...next, to: now.from } : { ...next, from: now.to };
      return next;
    });
    clear();
  };
  // After one end is chosen, the next place picked on the map sets the other.
  const choose = (patch) => {
    change(patch);
    setNextPick('from' in patch ? 'to' : 'from');
  };
  const pickPlace = (id) => choose({ [nextPick]: id });

  const answer = data?.[0].result;
  const race = data?.[1].result;
  const search = answer && (shown === 'route' ? answer : race[shown]);
  const total = search ? search.visited_nodes.length + 1 : 1;
  const replay = useReplay(search, total);

  const trace = useMemo(
    () => (search && replay.done ? { line: pathLine(search.path, roadById), color: COLOR.route } : null),
    [search, replay.done, roadById],
  );
  const scene = useMemo(() => {
    const ends = [form.from, form.to];
    if (!search) {
      const nodes = Object.fromEntries(ends.map((id) => [id, { color: COLOR.route, radius: 8 }]));
      return { lines: network.roads.map(quietRoad), nodes, fit: allPlaces(network), fitKey: 'all' };
    }
    return {
      ...searchScene(network, search, replay.step, ends),
      trace,
      fit: [...search.visited_nodes, ...search.path],
      fitKey: `${form.from}-${form.to}-${shown}`,
    };
  }, [network, search, replay.step, trace, form.from, form.to, shown]);
  useScene(scene, pickPlace);

  const name = (id) => nodeById.get(id).name;
  const visited = search?.visited_nodes ?? [];
  let caption = '';
  if (search) {
    if (replay.done) caption = `Route found after checking ${visited.length} places`;
    else if (replay.step === 0) caption = `Search starts from ${name(form.from)}`;
    else caption = `Place ${replay.step} of ${visited.length}: ${name(visited[replay.step - 1])}`;
  }

  return (
    <>
      <h1>Find a route</h1>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          setShown('route');
          run(...requestsFor(form));
        }}
      >
        <div className="pair">
          <PlaceSelect label="From" value={form.from} onChange={(from) => choose({ from })} onFocus={() => setNextPick('from')} />
          <PlaceSelect label="To" value={form.to} onChange={(to) => choose({ to })} onFocus={() => setNextPick('to')} />
        </div>
        <Choice label="Route type" value={form.mode} onChange={(mode) => change({ mode })} options={MODES} />
        {form.mode === 'traffic' && <TimeSelect value={form.time} onChange={(time) => change({ time })} />}
        <Button busy={busy}>{busy ? 'Finding route…' : 'Find route'}</Button>
      </form>

      {status === 'idle' && <p className="quiet">You can also select places on the map. The next one sets {nextPick === 'from' ? 'From' : 'To'}.</p>}
      <Announce>{status === 'done' && `Route found: ${name(answer.source)} to ${name(answer.target)}, ${answer.path.length} stops`}</Announce>
      {status === 'failed' && <Notice>{message}</Notice>}
      {answer && (
        <div aria-busy={busy}>
          <RouteResult answer={answer} response={data[0]} mode={form.mode} roadById={roadById} nodeById={nodeById} />
          <Race race={race} shown={shown} onShow={setShown} />
          <ReplayBar replay={replay} caption={caption} label="Search replay" />
        </div>
      )}
    </>
  );
}

function RouteResult({ answer, response, mode, roadById, nodeById }) {
  const km = answer.edges.reduce((sum, edge) => sum + roadById.get(edge.road_id).distance_km, 0);
  const minutes = answer.estimated_travel_time_hours && Math.round(answer.estimated_travel_time_hours * 60);
  return (
    <section>
      <h2>{nodeById.get(answer.source).name} to {nodeById.get(answer.target).name}</h2>
      <Facts
        items={[
          ['Distance', `${km.toFixed(1)} km`],
          minutes && ['Estimated time', `${minutes} min`],
          ['Method', ALGORITHM[mode]],
        ].filter(Boolean)}
      />
      <Stops ids={answer.path} />
      <p className="quiet">
        Distances come from the project dataset, so they can differ from the street route drawn on the map.
      </p>
      <Timing response={response} where="E is roads and V is places" />
    </section>
  );
}

function Race({ race, shown, onShow }) {
  const { dijkstra, astar } = race;
  const saved = dijkstra.visited_nodes.length - astar.visited_nodes.length;
  const verdict =
    saved > 0
      ? `A* found the same distance after checking ${saved} fewer ${saved === 1 ? 'place' : 'places'}.`
      : 'Both checked the same number of places here.';
  return (
    <section>
      <h2>Dijkstra or A*?</h2>
      <p>Both search by distance alone. {verdict}</p>
      <table>
        <thead>
          <tr>
            <th scope="col">Algorithm</th>
            <th scope="col" className="figure">Places checked</th>
            <th scope="col" className="figure">Distance</th>
          </tr>
        </thead>
        <tbody>
          {[['Dijkstra', dijkstra], ['A*', astar]].map(([label, result]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td className="figure">{result.visited_nodes.length}</td>
              <td className="figure">{result.total_distance_km.toFixed(1)} km</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Choice
        label="Replay on the map"
        value={shown}
        onChange={onShow}
        options={[
          { value: 'route', label: 'Your route' },
          { value: 'dijkstra', label: 'Dijkstra' },
          { value: 'astar', label: 'A*' },
        ]}
      />
    </section>
  );
}
