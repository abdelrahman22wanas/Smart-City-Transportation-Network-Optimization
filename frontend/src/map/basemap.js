/* A quiet map of Cairo on OpenFreeMap vector tiles. It carries only what helps
   people place the network: the Nile, green space, streets and a few names. */

const WATER = '#b5d3da';
const zoomWidth = (...stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops];
const roadClass = (...names) => ['match', ['get', 'class'], names, true, false];

const road = (id, classes, minzoom, width, color = '#ffffff') => ({
  id,
  type: 'line',
  source: 'streets',
  'source-layer': 'transportation',
  minzoom,
  filter: roadClass(...classes),
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: { 'line-color': color, 'line-width': width },
});

const fill = (id, sourceLayer, color, filter) => ({
  id,
  type: 'fill',
  source: 'streets',
  'source-layer': sourceLayer,
  ...(filter && { filter }),
  paint: { 'fill-color': color },
});

export const FONT = ['Noto Sans Regular'];
export const FONT_BOLD = ['Noto Sans Bold'];

export const basemap = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    streets: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
  },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': '#f0f0ea' } },
    fill('built', 'landuse', '#e7e8e2', roadClass('residential', 'commercial', 'industrial')),
    fill('green', 'landcover', '#d9e4d1', roadClass('grass', 'wood', 'farmland')),
    fill('park', 'park', '#d9e4d1'),
    fill('water', 'water', WATER),
    {
      id: 'waterway',
      type: 'line',
      source: 'streets',
      'source-layer': 'waterway',
      minzoom: 10,
      paint: { 'line-color': WATER, 'line-width': 1.2 },
    },
    fill('runway', 'aeroway', '#dcdfdc'),
    road('minor', ['minor', 'service'], 13, zoomWidth(13, 0.8, 18, 10)),
    road('middle', ['secondary', 'tertiary'], 11, zoomWidth(11, 0.7, 18, 16)),
    road('major', ['motorway', 'trunk', 'primary'], 7, zoomWidth(8, 0.8, 12, 2.4, 18, 22)),
    {
      id: 'street-names',
      type: 'symbol',
      source: 'streets',
      'source-layer': 'transportation_name',
      minzoom: 14,
      layout: {
        'symbol-placement': 'line',
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ''],
        'text-font': FONT,
        'text-size': 11,
      },
      paint: { 'text-color': '#6b767c', 'text-halo-color': '#ffffff', 'text-halo-width': 1.4 },
    },
    {
      id: 'river-name',
      type: 'symbol',
      source: 'streets',
      'source-layer': 'waterway',
      minzoom: 9,
      filter: ['==', ['get', 'class'], 'river'],
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 500,
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ''],
        'text-font': ['Noto Sans Italic'],
        'text-size': 13,
        'text-letter-spacing': 0.1,
      },
      paint: { 'text-color': '#3f7c8c', 'text-halo-color': WATER, 'text-halo-width': 1 },
    },
  ],
};
