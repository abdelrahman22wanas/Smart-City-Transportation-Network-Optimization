"""Checks on the network payload. Run with: python -m unittest"""

import unittest

from backend.data.cairo_data import EXISTING_ROADS, NODES, normalize_road_id
from backend.routers.network import build_network


class NetworkPayloadTest(unittest.TestCase):
    def setUp(self):
        self.network = build_network()
        self.position = {n["id"]: [n["lng"], n["lat"]] for n in self.network["nodes"]}

    def test_covers_the_dataset_once(self):
        ids = [road["id"] for road in self.network["roads"]]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(set(ids), {normalize_road_id(r["from"], r["to"]) for r in EXISTING_ROADS})
        self.assertEqual(len(self.network["nodes"]), len(NODES))

    def test_every_node_is_in_greater_cairo(self):
        for lng, lat in self.position.values():
            self.assertTrue(30.8 < lng < 31.9 and 29.7 < lat < 30.3)

    def test_lines_join_their_nodes_in_order(self):
        for road in self.network["roads"] + self.network["proposed_roads"]:
            self.assertEqual(road["line"][0], self.position[road["from"]])
            self.assertEqual(road["line"][-1], self.position[road["to"]])
        for route in self.network["bus_routes"]:
            self.assertEqual(route["line"][0], self.position[route["stops"][0]])
            self.assertEqual(route["line"][-1], self.position[route["stops"][-1]])

    def test_every_road_has_traffic(self):
        for road in self.network["roads"]:
            self.assertEqual(set(road["traffic"]), set(self.network["times_of_day"]))


if __name__ == "__main__":
    unittest.main()
