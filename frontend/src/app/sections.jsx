import Forecast from '../sections/Forecast.jsx';
import Network from '../sections/Network.jsx';
import Route from '../sections/Route.jsx';
import Signals from '../sections/Signals.jsx';
import Transit from '../sections/Transit.jsx';

/** Navigation order. Each Panel fills the tool column beside the map. */
export const SECTIONS = [
  { id: 'route', label: 'Route', Panel: Route },
  { id: 'network', label: 'Network', Panel: Network },
  { id: 'transit', label: 'Transit', Panel: Transit },
  { id: 'signals', label: 'Signals', Panel: Signals },
  { id: 'forecast', label: 'Forecast', Panel: Forecast },
];
