import Overview from '../sections/Overview.jsx';

/** Navigation order. Each Panel fills the tool column beside the map. */
export const SECTIONS = [
  { id: 'route', label: 'Route', Panel: () => <Overview title="Find a route" /> },
  { id: 'network', label: 'Network', Panel: () => <Overview title="Connect the city" /> },
  { id: 'transit', label: 'Transit', Panel: () => <Overview title="Plan transit" /> },
  { id: 'signals', label: 'Signals', Panel: () => <Overview title="Set the signals" /> },
  { id: 'forecast', label: 'Forecast', Panel: () => <Overview title="Forecast traffic" /> },
];
