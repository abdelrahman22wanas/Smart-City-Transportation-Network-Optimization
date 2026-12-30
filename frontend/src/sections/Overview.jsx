import { useNetwork } from '../app/network.jsx';
import { Facts } from '../ui/index.jsx';

/** Stand-in panel until a section's own tool is built. */
export default function Overview({ title }) {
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
    </>
  );
}
