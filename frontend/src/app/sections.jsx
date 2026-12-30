import Overview from '../sections/Overview.jsx';
import Route from '../sections/Route.jsx';

const classic = (title, screens) => () => <Overview title={title} screens={screens} />;

/** Navigation order. Each Panel fills the tool column beside the map. */
export const SECTIONS = [
  { id: 'route', label: 'Route', Panel: Route },
  {
    id: 'network',
    label: 'Network',
    Panel: classic('Connect the city', ['MST Designer', 'Network Map', 'Infrastructure', 'Performance Dashboard']),
  },
  { id: 'transit', label: 'Transit', Panel: classic('Plan transit', ['Public Transit']) },
  { id: 'signals', label: 'Signals', Panel: classic('Set the signals', ['Traffic Signals']) },
  { id: 'forecast', label: 'Forecast', Panel: classic('Forecast traffic', ['ML Prediction']) },
];
