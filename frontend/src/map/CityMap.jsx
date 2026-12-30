import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { AttributionControl, LngLatBounds, Map as MapLibre, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { FONT_BOLD, basemap } from './basemap.js';
import { reducedMotion } from './motion.js';
import { COLOR, lineUpTo } from './scene.js';

gsap.registerPlugin(useGSAP);
setWorkerUrl(workerUrl);

const EMPTY = { type: 'FeatureCollection', features: [] };
const PHONE = '(max-width: 48rem)';

function lineFeatures(lines) {
  return {
    type: 'FeatureCollection',
    features: lines.map(({ line, id, color, width, dashed = false, opacity = 1 }, order) => ({
      type: 'Feature',
      properties: { id, color, width, dashed, opacity, order },
      geometry: { type: 'LineString', coordinates: line },
    })),
  };
}

function nodeFeatures(nodes, overrides) {
  return {
    type: 'FeatureCollection',
    features: nodes.map((node) => {
      const style = overrides[node.id];
      const facility = node.kind === 'facility';
      const color = style?.color ?? COLOR.ink;
      return {
        type: 'Feature',
        properties: {
          key: String(node.id),
          name: node.name,
          named: Boolean(style?.named),
          radius: style?.radius ?? (facility ? 4 : 5),
          fill: facility && !style ? '#ffffff' : color,
          stroke: facility && !style ? COLOR.ink : '#ffffff',
          ring: style?.ring ? color : 'rgba(0,0,0,0)',
          label: style ? COLOR.ink : '#52606b',
          // Lower draws first, so styled places win when names collide.
          rank: style ? (style.quiet ? 1 : 0) : facility ? 3 : 2,
        },
        geometry: { type: 'Point', coordinates: [node.lng, node.lat] },
      };
    }),
  };
}

function addNetworkLayers(map) {
  map.addSource('lines', { type: 'geojson', data: EMPTY });
  map.addSource('nodes', { type: 'geojson', data: EMPTY });
  const layout = { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['get', 'order'] };
  const paint = { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'], 'line-opacity': ['get', 'opacity'] };

  map.addLayer({
    id: 'line-casing',
    type: 'line',
    source: 'lines',
    filter: ['all', ['>=', ['get', 'width'], 3], ['!', ['get', 'dashed']]],
    layout,
    paint: { 'line-color': '#ffffff', 'line-width': ['+', ['get', 'width'], 3] },
  });
  map.addLayer({ id: 'line-solid', type: 'line', source: 'lines', filter: ['!', ['get', 'dashed']], layout, paint });
  map.addLayer({
    id: 'line-dashed',
    type: 'line',
    source: 'lines',
    filter: ['get', 'dashed'],
    layout: { ...layout, 'line-cap': 'butt' },
    paint: { ...paint, 'line-dasharray': [2.5, 1.5] },
  });
  const traceLayout = { 'line-cap': 'round', 'line-join': 'round' };
  map.addSource('trace', { type: 'geojson', data: EMPTY });
  map.addLayer({ id: 'trace-casing', type: 'line', source: 'trace', layout: traceLayout, paint: { 'line-color': '#ffffff', 'line-width': 9 } });
  map.addLayer({ id: 'trace', type: 'line', source: 'trace', layout: traceLayout, paint: { 'line-color': ['get', 'color'], 'line-width': 6 } });
  map.addLayer({
    id: 'node-ring',
    type: 'circle',
    source: 'nodes',
    paint: {
      'circle-radius': ['+', ['get', 'radius'], 5],
      'circle-color': 'rgba(0,0,0,0)',
      'circle-stroke-color': ['get', 'ring'],
      'circle-stroke-width': 2.5,
    },
  });
  map.addLayer({
    id: 'node-dot',
    type: 'circle',
    source: 'nodes',
    layout: { 'circle-sort-key': ['-', 0, ['get', 'rank']] },
    paint: {
      'circle-radius': ['get', 'radius'],
      'circle-color': ['get', 'fill'],
      'circle-stroke-color': ['get', 'stroke'],
      'circle-stroke-width': 1.75,
    },
  });
  const nameLayout = {
    'text-field': ['get', 'name'],
    'text-font': FONT_BOLD,
    'text-size': ['interpolate', ['linear'], ['zoom'], 9, 11, 13, 13.5],
    'text-variable-anchor': ['left', 'right', 'bottom', 'top', 'top-left', 'top-right', 'bottom-left', 'bottom-right'],
    'text-radial-offset': 0.75,
    'text-padding': 1,
    'text-justify': 'auto',
    'text-max-width': 7,
    'symbol-sort-key': ['get', 'rank'],
  };
  const namePaint = { 'text-color': ['get', 'label'], 'text-halo-color': '#ffffff', 'text-halo-width': 1.8 };
  map.addLayer({
    id: 'node-name',
    type: 'symbol',
    source: 'nodes',
    filter: ['!', ['get', 'named']],
    layout: nameLayout,
    paint: namePaint,
  });
  // Stops on a route keep their names even where the map is crowded.
  map.addLayer({
    id: 'stop-name',
    type: 'symbol',
    source: 'nodes',
    filter: ['get', 'named'],
    layout: { ...nameLayout, 'text-overlap': 'always' },
    paint: namePaint,
  });
  // Invisible, but placed first: keeps names from covering any place's dot.
  map.addLayer({
    id: 'node-clearance',
    type: 'symbol',
    source: 'nodes',
    layout: { 'text-field': '•', 'text-font': FONT_BOLD, 'text-size': 10, 'text-padding': 0, 'text-allow-overlap': true },
    paint: { 'text-opacity': 0 },
  });
}

/** One map for the whole app. Sections describe a scene; this draws it. */
export default function CityMap({ nodes, scene, onPick }) {
  const container = useRef(null);
  const map = useRef(null);
  const pick = useRef(onPick);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState(null);
  pick.current = onPick;

  useEffect(() => {
    let instance;
    try {
      instance = new MapLibre({
        container: container.current,
        style: basemap,
        center: [31.32, 30.02],
        zoom: 9.3,
        minZoom: 7.5,
        maxZoom: 16,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        attributionControl: false,
      });
    } catch {
      setProblem('This browser can’t draw the map. The tools and results still work.');
      return undefined;
    }
    map.current = instance;
    instance.touchZoomRotate.disableRotation();
    instance.keyboard.disableRotation();
    instance.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    instance.addControl(new AttributionControl({ compact: true }), 'top-left');
    instance.getCanvas().setAttribute('aria-label', 'Map of Greater Cairo');

    instance.once('style.load', () => {
      addNetworkLayers(instance);
      setReady(true);
    });
    // On phones the credit starts as an (i) button so it doesn't hide the map.
    if (window.matchMedia(PHONE).matches) {
      instance.once('idle', () => {
        instance.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
      });
    }

    let streetsSeen = false;
    instance.on('sourcedata', (event) => {
      if (event.sourceId !== 'streets' || !event.tile) return;
      streetsSeen = true;
      setProblem(null);
    });
    instance.on('error', () => {
      if (!streetsSeen) setProblem('Street background unavailable. The network and results still work.');
    });

    const nodeAt = (point) => {
      const reach = 10;
      const box = [[point.x - reach, point.y - reach], [point.x + reach, point.y + reach]];
      return instance.queryRenderedFeatures(box, { layers: ['node-dot'] })[0]?.properties.key;
    };
    instance.on('click', (event) => {
      const key = pick.current && instance.getLayer('node-dot') && nodeAt(event.point);
      if (key) pick.current(key);
    });
    instance.on('mousemove', (event) => {
      const over = pick.current && instance.getLayer('node-dot') && nodeAt(event.point);
      instance.getCanvas().style.cursor = over ? 'pointer' : '';
    });

    return () => {
      map.current = null;
      setReady(false);
      instance.remove();
    };
  }, []);

  useEffect(() => {
    if (!ready || !scene) return;
    map.current.getSource('lines').setData(lineFeatures(scene.lines));
    map.current.getSource('nodes').setData(nodeFeatures(nodes, scene.nodes));
  }, [ready, scene, nodes]);

  const trace = scene?.trace;
  useGSAP(
    () => {
      if (!ready) return;
      const source = map.current.getSource('trace');
      if (!trace) {
        source.setData(EMPTY);
        return;
      }
      const draw = (share) =>
        source.setData({
          type: 'Feature',
          properties: { color: trace.color },
          geometry: { type: 'LineString', coordinates: lineUpTo(trace.line, share) },
        });
      if (reducedMotion()) {
        draw(1);
        return;
      }
      const pen = { share: 0 };
      gsap.to(pen, { share: 1, duration: 1.1, ease: 'power2.inOut', onUpdate: () => draw(pen.share) });
    },
    { dependencies: [ready, trace], revertOnUpdate: true },
  );

  const fitKey = scene?.fitKey;
  useEffect(() => {
    if (!ready || !fitKey) return;
    const wanted = new Set(scene.fit);
    const bounds = new LngLatBounds();
    nodes.forEach((node) => wanted.has(node.id) && bounds.extend([node.lng, node.lat]));
    if (bounds.isEmpty()) return;
    const phone = window.matchMedia(PHONE).matches;
    map.current.fitBounds(bounds, {
      padding: phone ? { top: 44, right: 50, bottom: 88, left: 36 } : { top: 70, right: 130, bottom: 140, left: 80 },
      maxZoom: 13,
      duration: reducedMotion() ? 0 : 900,
    });
    // Scenes change on every replay step. Only a new fitKey moves the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fitKey]);

  return (
    <>
      <div className="map" ref={container} />
      {problem && <p className="map-problem" role="status">{problem}</p>}
    </>
  );
}
