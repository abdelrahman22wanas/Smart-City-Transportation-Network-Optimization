import { useEffect, useMemo, useState } from 'react';
import { useNetwork } from '../app/network.jsx';
import { useRun } from '../api/useRun.js';
import { Legend, useScene } from '../map/Stage.jsx';
import { ReplayBar, useReplay } from '../map/Replay.jsx';
import { COLOR, allPlaces, quietRoad, roadId, uniqueRoads } from '../map/scene.js';
import { Announce, Button, Checkbox, Choice, Facts, More, Notice, NumberField, Table, Timing, count } from '../ui/index.jsx';

const DASHED = { dashed: true, width: 2 };

export default function Network() {
  const [view, setView] = useState('connect');
  return (
    <>
      <h1>Plan the road network</h1>
      <div className="form">
        <Choice
          label="Goal"
          value={view}
          onChange={setView}
          options={[
            { value: 'connect', label: 'Connect everywhere' },
            { value: 'repair', label: 'Repair roads' },
          ]}
        />
      </div>
      {view === 'connect' ? <Connect /> : <Repair />}
    </>
  );
}

const useRoadName = () => {
  const { nodeById } = useNetwork();
  return (road) => `${nodeById.get(road.from).name} to ${nodeById.get(road.to).name}`;
};

/** Every road the algorithm looked at, in order, and whether it was kept. */
function decisions(result) {
  const kept = new Set(result.mst_edges.map((edge) => edge.road_id));
  return uniqueRoads(result.inspected_edges ?? result.mst_edges).map((edge) => ({ ...edge, kept: kept.has(edge.road_id) }));
}

function treeScene(network, roads, steps, step) {
  const seen = new Map(steps.slice(0, step).map((edge) => [edge.road_id, edge]));
  const done = step > steps.length;
  const current = done || step === 0 ? null : steps[step - 1].road_id;
  const lines = [];
  const kept = [];
  roads.forEach((road) => {
    const edge = seen.get(road.id);
    if (edge?.kept) kept.push({ ...road, color: COLOR.tree, width: road.id === current ? 7 : 4 });
    else if (edge) lines.push({ ...road, ...DASHED, color: road.id === current ? COLOR.ink : COLOR.quiet, width: road.id === current ? 4 : 2 });
    else lines.unshift(road.cost_million_egp ? { ...road, ...DASHED, color: COLOR.quiet, width: 1, opacity: 0.7 } : quietRoad(road));
  });
  const nodes = {};
  kept.forEach((road) => [road.from, road.to].forEach((id) => { nodes[id] = { color: COLOR.tree, radius: 5 }; }));
  return { lines: [...lines, ...kept], nodes };
}

function Connect() {
  const network = useNetwork();
  const roadName = useRoadName();
  const [algorithm, setAlgorithm] = useState('kruskal');
  const [proposed, setProposed] = useState(false);
  const { status, data, message, busy, run, clear } = useRun();
  const request = () => run(['/api/mst', { algorithm, include_new: proposed }]);

  useEffect(() => {
    run(['/api/mst', { algorithm: 'kruskal', include_new: false }]);
  }, [run]);

  const result = data?.[0].result;
  const steps = useMemo(() => (result ? decisions(result) : []), [result]);
  const replay = useReplay(result, steps.length + 1);
  const roads = useMemo(
    () => (proposed ? [...network.proposed_roads, ...network.roads] : network.roads),
    [network, proposed],
  );
  const scene = useMemo(
    () => ({ ...treeScene(network, roads, steps, result ? replay.step : 0), fit: allPlaces(network), fitKey: 'all' }),
    [network, roads, steps, result, replay.step],
  );
  useScene(scene);

  const edge = steps[replay.step - 1];
  let caption = 'No roads chosen yet';
  if (replay.done && result) caption = `${result.mst_edges.length} roads connect all ${result.node_count} places`;
  else if (edge) caption = `Road ${replay.step} of ${steps.length}: ${roadName(edge)}, ${edge.kept ? 'kept' : 'skipped'}`;

  return (
    <>
      <p>
        Find the fewest roads that still reach every place. Shorter roads are better, and roads serving large districts,
        hospitals, the airport and other key sites count as shorter than they are.
      </p>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          request();
        }}
      >
        <Choice
          label="Algorithm"
          value={algorithm}
          onChange={(value) => {
            setAlgorithm(value);
            clear();
          }}
          options={[
            { value: 'kruskal', label: 'Kruskal' },
            { value: 'prim', label: 'Prim' },
          ]}
        />
        <Checkbox
          label={`Consider the ${network.proposed_roads.length} proposed roads`}
          checked={proposed}
          onChange={(value) => {
            setProposed(value);
            clear();
          }}
        />
        <Button busy={busy}>{busy ? 'Choosing roads…' : 'Choose roads'}</Button>
      </form>
      <Announce>{status === 'done' && `${result.mst_edges.length} roads chosen`}</Announce>
      {status === 'failed' && <Notice>{message}</Notice>}
      {result && (
        <div aria-busy={busy}>
          <TreeResult response={data[0]} steps={steps} proposed={proposed} />
          <ReplayBar replay={replay} caption={caption} label="Road selection replay" />
        </div>
      )}
      <NetworkData />
    </>
  );
}

function TreeResult({ response, steps, proposed }) {
  const { algorithm, result } = response;
  const { roads } = useNetwork();
  const existing = result.mst_edges.filter((edge) => !edge.is_new_road);
  const added = result.selected_new_roads;
  const km = existing.reduce((sum, edge) => sum + edge.base_weight, 0);
  const allKm = roads.reduce((sum, road) => sum + road.distance_km, 0);
  const skipped = steps.filter((edge) => !edge.kept).length;
  return (
    <section>
      <h2>{existing.length} of {roads.length} roads are enough</h2>
      <Facts
        items={[
          ['Length kept', `${km.toFixed(1)} of ${allKm.toFixed(1)} km`],
          skipped > 0 && ['Skipped, already connected', skipped],
          added.length > 0 && ['New roads to build', added.length],
        ].filter(Boolean)}
      />
      <p className="quiet">
        {algorithm === 'kruskal'
          ? 'Kruskal takes the best remaining road anywhere in the city, and skips it if its ends are already connected.'
          : 'Prim grows outward from Maadi, always adding the best road to a place not yet reached.'}
      </p>
      {proposed && added.length === 0 && (
        <p className="quiet">
          No proposed road was chosen. The algorithm compares their cost in million EGP directly with distances in km,
          so existing roads always look cheaper.
        </p>
      )}
      <Timing response={response} where={algorithm === 'kruskal' ? 'E is roads' : 'E is roads and V is places'} />
    </section>
  );
}

function NetworkData() {
  const { nodes, proposed_roads: proposed } = useNetwork();
  const roadName = useRoadName();
  return (
    <section className="data">
      <h2>Data behind the map</h2>
      <More summary={`${proposed.length} proposed roads`}>
        <Table
          rows={proposed}
          columns={[
            { head: 'Road', cell: roadName },
            { head: 'Length (km)', figure: true, cell: (road) => road.distance_km.toFixed(1) },
            { head: 'Cost (million EGP)', figure: true, cell: (road) => count(road.cost_million_egp) },
          ]}
        />
      </More>
      <More summary={`${nodes.length} places`}>
        <Table
          rows={nodes}
          columns={[
            { head: 'Place', cell: (node) => node.name },
            { head: 'Type', cell: (node) => node.type },
            { head: 'Population', figure: true, cell: (node) => (node.population ? count(node.population) : 'None') },
          ]}
        />
      </More>
    </section>
  );
}

const repairTitle = (roads) => (roads ? `Repair ${roads} ${roads === 1 ? 'road' : 'roads'}` : 'No repair fits this budget');

function Repair() {
  const network = useNetwork();
  const roadName = useRoadName();
  const [budget, setBudget] = useState('500');
  const { status, data, message, busy, run, clear } = useRun();

  useEffect(() => {
    run(['/api/dp/road-maintenance', { budget: 500 }]);
  }, [run]);

  const result = data?.[0].result;
  const repairs = result ? uniqueRoads(result.selected_roads) : [];
  const repeated = result ? result.selected_roads.length - repairs.length : 0;
  const scene = useMemo(() => {
    const chosen = new Set(result?.selected_roads.map((road) => roadId(road.from, road.to)));
    const lines = network.roads.filter((road) => !chosen.has(road.id)).map(quietRoad);
    const repairs = network.roads.filter((road) => chosen.has(road.id));
    return {
      lines: [...lines, ...repairs.map((road) => ({ ...road, color: COLOR.route, width: 6 }))],
      nodes: Object.fromEntries(
        repairs.flatMap((road) => [road.from, road.to]).map((id) => [id, { color: COLOR.route, radius: 6 }]),
      ),
      fit: allPlaces(network),
      fitKey: 'all',
    };
  }, [network, result]);
  useScene(scene);

  const worstFirst = [...network.roads].sort((a, b) => a.condition - b.condition);
  return (
    <>
      <p>Choose the repairs that improve road condition most without going over budget.</p>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          run(['/api/dp/road-maintenance', { budget }]);
        }}
      >
        <NumberField
          label="Repair budget"
          unit="million EGP"
          value={budget}
          min={1}
          max={5000}
          onChange={(value) => {
            setBudget(value);
            clear();
          }}
        />
        <Button busy={busy}>{busy ? 'Choosing repairs…' : 'Choose repairs'}</Button>
      </form>
      <Announce>{status === 'done' && `${repairs.length} repairs chosen`}</Announce>
      {status === 'failed' && <Notice>{message}</Notice>}
      {result && (
        <section aria-busy={busy}>
          <h2>{repairTitle(repairs.length)}</h2>
          <Facts
            items={[
              ['Spent', `${count(result.used_budget_million_egp)} million EGP`],
              ['Left over', `${count(result.remaining_budget_million_egp)} million EGP`],
            ]}
          />
          {repairs.length === 0 && <p>Try a larger budget.</p>}
          {repairs.length > 0 && (
            <Table
              rows={repairs}
              rowKey={(road) => roadId(road.from, road.to)}
              columns={[
                { head: 'Road', cell: roadName },
                { head: 'Condition now', figure: true, cell: (road) => `${road.condition} of 10` },
                { head: 'Cost (million EGP)', figure: true, cell: (road) => count(road.estimated_repair_cost_million_egp) },
              ]}
            />
          )}
          {repeated > 0 && (
            <p className="quiet">
              The dataset lists 6th October City to Sheikh Zayed twice, so the amount spent counts that repair twice.
            </p>
          )}
          <p className="quiet">Costs are estimates from each road’s length and condition. The dataset has no repair prices.</p>
          <Timing response={data[0]} where="N is roads and B is the budget" />
          <Legend
            title="Roads"
            items={[
              { label: 'To repair', color: COLOR.route },
              { label: 'Leave as is', color: COLOR.road },
            ]}
          />
        </section>
      )}
      <section className="data">
        <h2>Data behind the map</h2>
        <More summary={`${worstFirst.length} roads, worst condition first`}>
          <Table
            rows={worstFirst}
            columns={[
              { head: 'Road', cell: roadName },
              { head: 'Condition', figure: true, cell: (road) => road.condition },
              { head: 'Length (km)', figure: true, cell: (road) => road.distance_km.toFixed(1) },
            ]}
          />
        </More>
      </section>
    </>
  );
}
