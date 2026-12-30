"""Rebuild backend/data/map_geometry.json: map positions and street shapes.

The algorithms use the coursework dataset in cairo_data.py (coordinates rounded
to two decimals, distances as given). The map needs more precise positions and
lines that follow streets. This script produces those, for display only, and
nothing it writes feeds an algorithm.

Positions were looked up in OpenStreetMap. Street shapes come from the public
OSRM demo server, so run this by hand when nodes or routes change, not in CI:

    python -m scripts.build_map_geometry

Map data (c) OpenStreetMap contributors, ODbL.
"""

from __future__ import annotations

import json
import time
import urllib.request
from pathlib import Path

from backend.data.cairo_data import BUS_ROUTES, EXISTING_ROADS, NODES, normalize_road_id

OUTPUT = Path(__file__).resolve().parents[1] / "backend" / "data" / "map_geometry.json"
OSRM = "https://router.project-osrm.org/route/v1/driving"

# node id -> [longitude, latitude]
POSITIONS = {
    1: [31.2569, 29.9602],  # Maadi
    2: [31.3422, 30.0521],  # Nasr City
    3: [31.2385, 30.0476],  # Downtown Cairo, Talaat Harb
    4: [31.4757, 30.0278],  # New Cairo
    5: [31.3245, 30.0900],  # Heliopolis, Korba
    6: [31.2196, 30.0630],  # Zamalek
    7: [30.9409, 29.9723],  # 6th October City
    8: [31.2118, 29.9871],  # Giza
    9: [31.2000, 30.0540],  # Mohandessin
    10: [31.2126, 30.0389],  # Dokki
    11: [31.2450, 30.0933],  # Shubra
    12: [31.3333, 29.8500],  # Helwan
    13: [31.7549, 30.0238],  # New Administrative Capital
    14: [31.4890, 30.0636],  # Al Rehab
    15: [30.9798, 30.0453],  # Sheikh Zayed
    "F1": [31.4021, 30.1284],  # Cairo International Airport, Terminal 1
    "F2": [31.2461, 30.0630],  # Ramses Railway Station
    "F3": [31.2059, 30.0268],  # Cairo University
    "F4": [31.2648, 30.0451],  # Al-Azhar University
    "F5": [31.2336, 30.0480],  # Egyptian Museum
    "F6": [31.3122, 30.0690],  # Cairo International Stadium
    "F7": [31.0185, 30.0719],  # Smart Village
    "F8": [31.4077, 30.0281],  # Cairo Festival City
    "F9": [31.2282, 30.0302],  # Qasr El Aini Hospital
    "F10": [31.2441, 29.9686],  # Maadi Military Hospital
}


def _pairs():
    """Every node pair the map draws along streets, once each."""

    pairs = {}
    for road in EXISTING_ROADS:
        pairs.setdefault(normalize_road_id(road["from"], road["to"]), (road["from"], road["to"]))
    for route in BUS_ROUTES:
        for left, right in zip(route["stops"], route["stops"][1:]):
            pairs.setdefault(normalize_road_id(left, right), (left, right))
    return pairs


def _simplify(points, tolerance=0.0001):
    """Douglas-Peucker: drop points within about 10 m of the line."""

    if len(points) < 3:
        return points
    (x1, y1), (x2, y2) = points[0], points[-1]
    dx, dy = x2 - x1, y2 - y1
    length = (dx * dx + dy * dy) ** 0.5
    farthest, index = 0.0, 0
    for i, (x, y) in enumerate(points[1:-1], start=1):
        offset = abs(dy * (x - x1) - dx * (y - y1)) / length if length else ((x - x1) ** 2 + (y - y1) ** 2) ** 0.5
        if offset > farthest:
            farthest, index = offset, i
    if farthest <= tolerance:
        return [points[0], points[-1]]
    return _simplify(points[: index + 1], tolerance)[:-1] + _simplify(points[index:], tolerance)


def _street_shape(start, end):
    """Return (km, [[lng, lat], ...]) for the driving route between two nodes."""

    (a, b), (c, d) = POSITIONS[start], POSITIONS[end]
    url = f"{OSRM}/{a},{b};{c},{d}?overview=full&geometries=geojson"
    request = urllib.request.Request(url, headers={"User-Agent": "map-geometry-build/1.0"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                route = json.load(response)["routes"][0]
            break
        except OSError:
            if attempt == 3:
                raise
            time.sleep(3 * (attempt + 1))
    line = [[round(x, 5), round(y, 5)] for x, y in _simplify(route["geometry"]["coordinates"])]
    # Streets start near the node, not on it. Join the ends to the markers.
    return round(route["distance"] / 1000, 1), [POSITIONS[start], *line, POSITIONS[end]]


def main() -> None:
    missing = {node["id"] for node in NODES} - POSITIONS.keys()
    if missing:
        raise SystemExit(f"Add a position for: {sorted(map(str, missing))}")
    streets = {}
    for road_id, (start, end) in sorted(_pairs().items()):
        street_km, line = _street_shape(start, end)
        streets[road_id] = {"from": start, "to": end, "street_km": street_km, "line": line}
        time.sleep(1.1)  # the demo server allows one request per second
    payload = {"positions": {str(k): v for k, v in POSITIONS.items()}, "streets": streets}
    OUTPUT.write_text(json.dumps(payload, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(streets)} street shapes, {OUTPUT.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
