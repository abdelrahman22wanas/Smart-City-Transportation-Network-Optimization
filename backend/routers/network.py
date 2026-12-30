"""FastAPI router serving the whole network: the frontend's only data source."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List

from fastapi import APIRouter

from backend.data.cairo_data import (
    BUS_ROUTES,
    EXISTING_ROAD_INDEX,
    METRO_LINES,
    NODES,
    POTENTIAL_ROAD_INDEX,
    TIME_OF_DAY_ORDER,
    TOTAL_BUS_FLEET,
    TRAFFIC_PATTERNS,
    normalize_road_id,
)

router = APIRouter(prefix="/api", tags=["network"])

GEOMETRY_PATH = Path(__file__).resolve().parents[1] / "data" / "map_geometry.json"

ARABIC_NAMES = {
    1: "المعادي",
    2: "مدينة نصر",
    3: "وسط البلد",
    4: "القاهرة الجديدة",
    5: "مصر الجديدة",
    6: "الزمالك",
    7: "مدينة 6 أكتوبر",
    8: "الجيزة",
    9: "المهندسين",
    10: "الدقي",
    11: "شبرا",
    12: "حلوان",
    13: "العاصمة الإدارية الجديدة",
    14: "الرحاب",
    15: "الشيخ زايد",
    "F1": "مطار القاهرة الدولي",
    "F2": "محطة رمسيس",
    "F3": "جامعة القاهرة",
    "F4": "جامعة الأزهر",
    "F5": "المتحف المصري",
    "F6": "استاد القاهرة الدولي",
    "F7": "القرية الذكية",
    "F8": "كايرو فستيفال سيتي",
    "F9": "مستشفى قصر العيني",
    "F10": "مستشفى المعادي العسكري",
}


@lru_cache(maxsize=1)
def build_network() -> Dict[str, Any]:
    """Join the dataset with its map geometry.

    `distance_km` is the dataset value every algorithm uses. `street_km` is the
    real driving distance and is only for display.
    """

    geometry = json.loads(GEOMETRY_PATH.read_text(encoding="utf-8"))
    positions, streets = geometry["positions"], geometry["streets"]

    nodes = []
    for node in NODES:
        lng, lat = positions[str(node["id"])]
        nodes.append(
            {
                "id": node["id"],
                "name": node["name"],
                "name_ar": ARABIC_NAMES[node["id"]],
                "type": node["type"],
                "kind": "facility" if str(node["id"]).startswith("F") else "district",
                "population": node.get("population"),
                "lng": lng,
                "lat": lat,
            }
        )

    def line_between(start: Any, end: Any) -> List[List[float]]:
        """Street shape running from start to end, or a straight line."""

        street = streets.get(normalize_road_id(start, end))
        if street is None:
            return [positions[str(start)], positions[str(end)]]
        return street["line"] if street["from"] == start else street["line"][::-1]

    roads = [
        {
            "id": road_id,
            "from": road["from"],
            "to": road["to"],
            "distance_km": road["distance_km"],
            "street_km": streets[road_id]["street_km"],
            "capacity": road["capacity_veh_h"],
            "condition": road["condition"],
            "traffic": TRAFFIC_PATTERNS.get(road_id),
            "line": line_between(road["from"], road["to"]),
        }
        for road_id, road in EXISTING_ROAD_INDEX.items()
    ]
    proposed = [
        {
            "id": road_id,
            "from": road["from"],
            "to": road["to"],
            "distance_km": road["distance_km"],
            "capacity": road["capacity"],
            "cost_million_egp": road["cost_million_egp"],
            "line": [positions[str(road["from"])], positions[str(road["to"])]],
        }
        for road_id, road in POTENTIAL_ROAD_INDEX.items()
    ]
    bus_routes = []
    for route in BUS_ROUTES:
        line: List[List[float]] = []
        for start, end in zip(route["stops"], route["stops"][1:]):
            line.extend(line_between(start, end))
        bus_routes.append({**route, "line": line})

    return {
        "nodes": nodes,
        "roads": roads,
        "proposed_roads": proposed,
        "bus_routes": bus_routes,
        "metro_lines": [
            {**line, "line": [positions[str(stop)] for stop in line["stations"]]} for line in METRO_LINES
        ],
        "bus_fleet": TOTAL_BUS_FLEET,
        "times_of_day": list(TIME_OF_DAY_ORDER),
    }


@router.get("/network")
def get_network() -> Dict[str, Any]:
    """Return nodes, roads, transit lines and their map geometry."""

    return build_network()
