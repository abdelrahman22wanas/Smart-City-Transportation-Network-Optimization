import { useEffect, useMemo, useState } from 'react';
import { useNetwork } from '../app/network.jsx';
import { useRun } from '../api/useRun.js';
import { Legend, useScene } from '../map/Stage.jsx';
import { COLOR, TRAFFIC, allPlaces, trafficRoad } from '../map/scene.js';
import ForecastChart from '../ui/ForecastChart.jsx';
import { Announce, Facts, More, Notice, Select, Table, TimeSelect, capital, count } from '../ui/index.jsx';

export default function Forecast() {
  const network = useNetwork();
  const { nodeById, roadById, times_of_day: times } = network;
  const [road, setRoad] = useState('1-3');
  const [time, setTime] = useState('morning');
  const { status, data, message, busy, run } = useRun();

  useEffect(() => {
    // One response covers all four times of day.
    run(['/api/ml/predict', { road, time: 'morning' }]);
  }, [run, road]);

  const scene = useMemo(() => {
    const chosen = roadById.get(road);
    return {
      lines: network.roads
        .map((each) => ({ ...trafficRoad(each, time), width: each.id === road ? 8 : 3, opacity: each.id === road ? 1 : 0.7 }))
        .sort((a, b) => a.width - b.width),
      nodes: Object.fromEntries([chosen.from, chosen.to].map((id) => [id, { color: COLOR.ink, radius: 7 }])),
      fit: allPlaces(network),
      fitKey: 'all',
    };
  }, [network, roadById, road, time]);
  useScene(scene);

  const name = (each) => `${nodeById.get(each.from).name} to ${nodeById.get(each.to).name}`;
  const options = network.roads
    .map((each) => ({ value: each.id, label: name(each) }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const result = data?.[0].result;
  // A newly chosen road shows once its own forecast arrives.
  const shown = result && roadById.get(result.road_id);
  const rows = shown
    ? times.map((each) => ({
        id: each,
        label: capital(each),
        recorded: shown.traffic[each],
        forecast: Math.max(0, result.all_time_predictions[each]),
      }))
    : [];
  const now = rows.find((row) => row.id === time);
  const model = result?.model_status;

  return (
    <>
      <h1>Forecast traffic</h1>
      <p>Compare a neural network’s traffic estimate with the counts recorded for each road.</p>
      <div className="form">
        <Select label="Road" value={road} onChange={setRoad} options={options} />
        <TimeSelect value={time} onChange={setTime} />
      </div>
      <Announce>{status === 'done' && shown && `Forecast ready for ${name(shown)}`}</Announce>
      {status === 'failed' && <Notice action="Try again" onAction={() => run(['/api/ml/predict', { road, time: 'morning' }])}>{message}</Notice>}
      {busy && !result && <p className="quiet" role="status">Training the model. The first forecast takes a few seconds.</p>}
      {shown && (
        <div aria-busy={busy}>
          <section>
            <h2>{name(shown)}</h2>
            <Facts
              items={[
                [`${now.label} forecast`, `${count(now.forecast)} vehicles an hour`],
                ['Recorded', `${count(now.recorded)} vehicles an hour`],
                ['Forecast share of capacity', `${Math.round((now.forecast / shown.capacity) * 100)}%`],
              ]}
            />
            <ForecastChart rows={rows} capacity={shown.capacity} current={time} />
            <More summary="Chart data">
              <Table
                rows={rows}
                columns={[
                  { head: 'Time', cell: (row) => row.label },
                  { head: 'Recorded', figure: true, cell: (row) => count(row.recorded) },
                  { head: 'Forecast', figure: true, cell: (row) => count(row.forecast) },
                ]}
              />
            </More>
          </section>
          <Accuracy model={model} />
        </div>
      )}
      <Legend title={`Recorded traffic, ${time}, share of capacity`} items={TRAFFIC} />
    </>
  );
}

function Accuracy({ model }) {
  if (model.r2_score == null) {
    return (
      <section>
        <h2>How good is it?</h2>
        <p>The backend is running without scikit-learn, so these are rule-of-thumb estimates, not model forecasts.</p>
      </section>
    );
  }
  return (
    <section>
      <h2>How good is it?</h2>
      <p>
        On {model.testing_samples} records kept out of training, it was off by {count(model.mae)} vehicles an hour on
        average.
      </p>
      <p className="quiet">
        Treat that as a best case. Some of those records repeat ones it trained on, because the dataset lists several
        roads twice. Most forecasts here are also for numbers it has already seen.
      </p>
    </section>
  );
}
