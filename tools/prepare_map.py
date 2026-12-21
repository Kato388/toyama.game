"""Build the Toyama walking map from OpenStreetMap ways via Overpass API."""
import argparse
import json
import math
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from shapely import LineString, Polygon, box, get_parts
from shapely.ops import polygonize, unary_union

BBOX = '(36.6874,137.1961,36.7152,137.23)'
QUERY = (
    '[out:json][timeout:70];('
    f'way["building"]{BBOX};way["highway"]{BBOX};'
    f'way["natural"="water"]{BBOX};relation["natural"="water"]{BBOX};'
    ');out geom;'
)
USER_AGENT = 'Toyama-city-walk/1.0 (github.com/Kato388/toyama.game)'
EXTENT = box(-1100, -1100, 1100, 1100)
# Approximate local tangent plane. Positive z points from the station into the plaza.
LON, LAT = 137.213080, 36.701329
ANGLE = math.radians(26.85)
SIN, COS = math.sin(ANGLE), math.cos(ANGLE)
ROAD_WIDTH = {
    'trunk': 13, 'primary': 11, 'primary_link': 6,
    'secondary': 9, 'tertiary': 8, 'unclassified': 5,
    'residential': 4.5, 'service': 3.5, 'pedestrian': 4,
}


def project(nodes):
    for node in nodes:
        east = (node['lon'] - LON) * 89356
        south = (LAT - node['lat']) * 110976
        yield east * COS + south * SIN, south * COS - east * SIN


def number(value):
    try:
        n = float(value.strip().rstrip('m'))
        return n if math.isfinite(n) and n > 0 else 0
    except (AttributeError, ValueError):
        return 0


def parts(geom):
    if geom.geom_type.startswith('Multi') or geom.geom_type == 'GeometryCollection':
        for part in get_parts(geom):
            yield from parts(part)
    elif not geom.is_empty:
        yield geom


def paths(geom):
    is_line = geom.geom_type == 'LineString'
    if not geom.is_valid:
        geom = geom.buffer(0)
    if not geom.intersects(EXTENT):
        return
    for part in parts(geom.intersection(EXTENT).simplify(0.25)):
        if part.geom_type == 'Polygon' and part.area >= 6:
            ring = list(part.exterior.coords)[:-1]
            coords = [(round(x, 1), round(z, 1)) for x, z in ring]
            if Polygon(coords).is_valid:
                yield coords
        elif is_line and part.geom_type == 'LineString' and part.length >= 0.3:
            yield [(round(x, 1), round(z, 1)) for x, z in part.coords]


def convert(data):
    buildings, roads, water = [], [], []
    ponds = []
    for element in data['elements']:
        tags = element.get('tags', {})
        if element['type'] == 'relation':
            edges = [LineString(project(m['geometry'])) for m in element['members']
                     if m.get('geometry') and m['role'] == 'outer']
            ponds.extend(polygonize(edges))
            continue
        pts = list(project(element['geometry']))
        closed = len(pts) >= 4 and pts[0] == pts[-1]
        if closed and tags.get('natural') == 'water':
            ponds.append(Polygon(pts).buffer(0))
        if closed and tags.get('building') not in (None, 'roof', 'carport', 'no'):
            h = number(tags.get('height')) or 3.4 * number(tags.get('building:levels'))
            for p in paths(Polygon(pts)):
                entry = dict(p=p, h=round(h, 1))
                if tags.get('name'):
                    entry['n'] = tags['name']
                buildings.append(entry)
        k = tags.get('highway')
        if k in ROAD_WIDTH and 'tunnel' not in tags and tags.get('area') != 'yes':
            lanes = number(tags.get('lanes'))
            width = number(tags.get('width')) or (3 * lanes + 0.5 if lanes else ROAD_WIDTH[k])
            for p in paths(LineString(pts)):
                roads.append(dict(p=p, w=width, k=k))
    for p in paths(unary_union(ponds)):
        water.append(dict(p=p))
    return dict(buildings=buildings, roads=roads, water=water)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path, help='Local path to store or read the Overpass response')
    parser.add_argument('--endpoint', default='https://overpass-api.de/api/interpreter')
    args = parser.parse_args()
    if not args.cache.exists():
        url = args.endpoint + '?' + urlencode({'data': QUERY})
        with urlopen(Request(url, headers={'User-Agent': USER_AGENT}), timeout=120) as response:
            raw = response.read()
    else:
        raw = args.cache.read_bytes()
    data = json.loads(raw)
    if 'remark' in data or not data.get('elements'):
        raise RuntimeError(data.get('remark', 'Empty Overpass response'))
    if not args.cache.exists():
        args.cache.write_bytes(raw)
    result = convert(data)
    print(data['osm3s']['timestamp_osm_base'])
    print({key: len(value) for key, value in result.items()})
    output = Path(__file__).resolve().parents[1] / 'public' / 'toyama.json'
    output.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
