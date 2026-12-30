/* A scene is what a section wants drawn on the map:
     lines:  [{ id, line, color, width, dashed?, opacity? }]  drawn in order
     nodes:  { [nodeId]: { color, radius, ring?, quiet? } }   overrides; `named` always shows the name
     trace:  { line, color }  the answer: draws itself along the streets once
     fit:    [nodeId]  places to keep in view
     fitKey: string    the camera moves only when this changes */

export const COLOR = {
  ink: '#14202b',
  quiet: '#8b979d',
  road: '#7d8a91',
  water: '#0b6e8a',
  route: '#c2255c',
  tree: '#1f7a4d',
  signal: '#e8a100',
};

export const quietRoad = (road) => ({
  id: road.id,
  line: road.line,
  color: COLOR.road,
  width: 1.5,
  opacity: 0.55,
});

export function allPlaces(network) {
  return network.nodes.map((node) => node.id);
}

/** The network at rest, before anything has run. */
export function restingScene(network) {
  return { lines: network.roads.map(quietRoad), nodes: {}, fit: allPlaces(network), fitKey: 'all' };
}

export function roadId(from, to) {
  return String(from) <= String(to) ? `${from}-${to}` : `${to}-${from}`;
}

/** One continuous line along `path`, each road turned to face the way it is travelled. */
export function pathLine(path, roadById) {
  return path.slice(1).flatMap((node, index) => {
    const road = roadById.get(roadId(path[index], node));
    return String(road.from) === String(path[index]) ? road.line : [...road.line].reverse();
  });
}

/** The first `share` (0 to 1) of a line, by length. */
export function lineUpTo(line, share) {
  if (share >= 1) return line;
  const squash = Math.cos((line[0][1] * Math.PI) / 180);
  const lengths = line.slice(1).map(([x, y], i) => Math.hypot((x - line[i][0]) * squash, y - line[i][1]));
  let left = share * lengths.reduce((sum, length) => sum + length, 0);
  const drawn = [line[0]];
  for (let i = 0; i < lengths.length; i += 1) {
    const part = lengths[i] ? Math.min(1, left / lengths[i]) : 1;
    drawn.push([0, 1].map((axis) => line[i][axis] + (line[i + 1][axis] - line[i][axis]) * part));
    if (part < 1) break;
    left -= lengths[i];
  }
  return drawn;
}

/* Traffic as a share of capacity, light to dark. Same cut-offs as the backend. */
export const TRAFFIC = [
  { label: 'Under 50%', from: 0, color: '#d99a1c' },
  { label: '50 to 75%', from: 0.5, color: '#b57400' },
  { label: '75 to 90%', from: 0.75, color: '#854e00' },
  { label: 'Over 90%', from: 0.9, color: '#4d2a00' },
];

export const trafficColor = (share) => TRAFFIC.findLast((band) => share >= band.from).color;

export const trafficRoad = (road, time) => ({
  id: road.id,
  line: road.line,
  color: trafficColor(road.traffic[time] / road.capacity),
  width: 3,
});

/** Line and dots for a single finished journey. */
export function journeyScene(path, roadById) {
  const nodes = Object.fromEntries(path.map((id) => [id, { color: COLOR.route, radius: 6, named: true }]));
  [path[0], path.at(-1)].forEach((id) => { nodes[id] = { color: COLOR.route, radius: 8, named: true }; });
  return { trace: { line: pathLine(path, roadById), color: COLOR.route }, nodes };
}

/** The dataset lists one road twice, once in each direction. Keep the first of each. */
export function uniqueRoads(roads) {
  const byId = new Map();
  roads.forEach((road) => {
    const id = roadId(road.from, road.to);
    if (!byId.has(id)) byId.set(id, road);
  });
  return [...byId.values()];
}
