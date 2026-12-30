import { useNetwork } from '../app/network.jsx';
import { Facts } from '../ui/index.jsx';

/** Stand-in panel that links to the original screens until a tool is rebuilt. */
export default function Overview({ title, screens }) {
  const { nodes, roads } = useNetwork();
  const km = roads.reduce((sum, road) => sum + road.distance_km, 0);
  return (
    <>
      <h1>{title}</h1>
      <Facts
        items={[
          ['Places', nodes.length],
          ['Roads', roads.length],
          ['Road length', `${km.toFixed(1)} km`],
        ]}
      />
      <h2>Open in the original site</h2>
      <ul>
        {screens.map((screen) => (
          <li key={screen}><a href={`?classic=${encodeURIComponent(screen)}`}>{screen}</a></li>
        ))}
      </ul>
    </>
  );
}
