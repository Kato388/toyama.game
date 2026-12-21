"""Clip Toyama's OSM green space, paths and surface car parks to the walkable districts."""
import argparse
import json
import math
import random
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from shapely import LineString, Point, Polygon, box, prepare
from shapely.affinity import rotate, translate
from shapely.ops import unary_union

from prepare_map import BBOX, EXTENT, USER_AGENT, parts, project

QUERY = (
    f'[out:json][timeout:70][bbox:{BBOX[1:-1]}];('
    'way["landuse"];way["leisure"];way["natural"];way["amenity"="parking"];'
    'way["landcover"];way["highway"~"^(footway|path|cycleway)$"];'
    'node["natural"="tree"];);out geom;'
)
ROOT = Path(__file__).resolve().parents[1]
# Station, shop interiors and castle court have dedicated models.
MASK = EXTENT.difference(unary_union([
    box(-170, -100, 170, 115), box(-76, 124, 31, 146),
]))
# The keep and the forecourt share a local origin.
COURT = translate(rotate(box(-38, -43, 38, 13), -math.degrees(.606),
                         origin=(0, 0)), 302, 911)


def coords(ring):
    return [[round(x, 2), round(z, 2)] for x, z in list(ring.coords)[:-1]]


def rings(p):
    return [coords(p.exterior)] + [coords(hole) for hole in p.interiors if Polygon(hole).area > .05]


def surface(tags):
    if tags.get('amenity') == 'parking' and tags.get('parking', 'surface') == 'surface':
        if 'building' not in tags:
            return 'parking'
    if tags.get('leisure') in ('pitch', 'track'):
        return 'field'
    if tags.get('landuse') == 'forest' or tags.get('natural') == 'wood':
        return 'wood'
    if tags.get('landuse') in ('grass', 'flowerbed', 'recreation_ground') or tags.get('natural') == 'heath':
        return 'lawn'
    if tags.get('leisure') in ('park', 'garden', 'playground'):
        return 'park'


def bay_rows(polygon):
    """Fit two rows of 2.5 x 5 metre bays per 16 m, keeping a 6 m access lane."""
    hull = list(polygon.minimum_rotated_rectangle.exterior.coords)
    (a, b), (c, d) = max(zip(hull, hull[1:]), key=lambda edge: math.dist(*edge))
    angle = math.atan2(d - b, c - a) % math.pi
    flat = rotate(polygon, -angle, origin=(0, 0), use_radians=True).buffer(-.18)
    if flat.is_empty:
        return
    x0, y0, x1, y1 = flat.bounds
    if y1 - y0 < 9:
        return
    prepare(flat)
    for row in range(math.ceil((y1-y0)/16)*2):
        y = y0 + 2.6 + (row // 2) * 16 + (row % 2) * 11
        if y + (2.5 if row % 2 else 5.7) > y1:
            break
        first, count = 0, 0
        for i in range(int((x1 - x0) / 2.5) + 1):
            x = x0 + i * 2.5 + .05
            if flat.contains(box(x, y-2.5, x+2.5, y+2.5)):
                if not count:
                    first = x
                count += 1
            else:
                if count > 1:
                    center = first + count * 1.25
                    u = center * math.cos(angle) - y * math.sin(angle)
                    v = center * math.sin(angle) + y * math.cos(angle)
                    yield [round(u, 2), round(v, 2), round(-angle, 5), count]
                count = 0


def convert(data, city):
    for patch in city['water']:
        # Same shoreline selection as prepareKansui() in src/kansui.js.
        if [-376, -776.3] in patch['p']:
            patch['p'] = json.loads((ROOT / 'src/kansui-water.json').read_text())
    clip = MASK.difference(COURT)
    # Clip paths to their public surface and remove overlap with water and streets.
    exclude = unary_union([Polygon(o['p']) for o in city['water']] + [
        LineString(o['p']).buffer(o['w'] / 2 + .1, quad_segs=2)
        for o in city['roads']])
    clip = clip.difference(exclude)
    prepare(clip)
    layers = {key: [] for key in ('path', 'parking', 'field', 'wood', 'lawn', 'park')}
    trees = []
    for item in data['elements']:
        tags = item.get('tags', {})
        if item['type'] == 'node':
            trees.append(next(project([item])))
            continue
        points = list(project(item['geometry']))
        if len(points) < 2:
            continue
        if tags.get('natural') == 'tree_row':
            line = LineString(points)
            for k in range(4, int(line.length), 10):
                trees.append(line.interpolate(k).coords[0])
        if tags.get('highway'):
            if (tags.get('footway') == 'crossing' or 'tunnel' in tags or
                    'bridge' in tags or tags.get('layer', '0') != '0' or 'indoor' in tags):
                continue
            radius = 1.35 if tags['highway'] == 'cycleway' else .94
            shape = LineString(points).buffer(radius, quad_segs=2)
            key = 'path'
        elif len(points) >= 4 and points[0] == points[-1] and (key := surface(tags)):
            shape = Polygon(points).buffer(0)
        else:
            continue
        if clip.intersects(shape):
            layers[key].append(shape)
    result = {}
    bays = []
    mapped = len(trees)
    rng = random.Random(16201)
    for key, patches in layers.items():
        combined = unary_union(patches).intersection(clip).buffer(0)
        polygons = [p for p in parts(combined) if p.area > 1.2]
        result[key] = [rings(p.simplify(.12)) for p in polygons]
        for p in polygons:
            if key == 'parking':
                bays.extend(bay_rows(p))
            elif key in ('park', 'wood', 'lawn'):
                # Sparse extra planting on mapped parkland, never on paths or pitches.
                x0, z0, x1, z1 = p.bounds
                for _ in range(min(45, int(p.area / 380))):
                    point = Point(rng.uniform(x0,x1),rng.uniform(z0,z1))
                    if p.contains(point):
                        trees.append(point.coords[0])
        clip = clip.difference(combined)
    # Keep the bridge and cafe approaches clear.
    forbidden = unary_union([
        exclude.buffer(1), unary_union(layers['path']).buffer(.6),
        LineString([(-481,-720),(-432,-815)]).buffer(10),
        box(-376,-809,-345,-778), Point(-380,-783).buffer(3),
    ])
    prepare(forbidden)
    chosen = []
    observed = 0
    for i, (x, z) in enumerate(trees):
        point = Point(x, z)
        if MASK.contains(point) and not COURT.contains(point) and not forbidden.contains(point):
            if all(math.hypot(x-u, z-v) > 5.5 for u, v in chosen):
                if i < mapped:
                    observed += 1
                chosen.append([round(x,1), round(z,1)])
    print('Trees from mapped nodes and rows:', observed)
    print('Generated bays:', sum(row[3] for row in bays))
    result['trees'] = chosen
    result['bays'] = bays
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--endpoint', default='https://overpass-api.de/api/interpreter')
    args = parser.parse_args()
    if not args.cache.exists():
        url = args.endpoint + '?' + urlencode({'data': QUERY})
        with urlopen(Request(url, headers={'User-Agent': USER_AGENT}), timeout=90) as response:
            data = json.load(response)
        if not data.get('elements') or data.get('remark'):
            raise RuntimeError(data.get('remark', 'No elements'))
        args.cache.write_text(json.dumps(data))
    raw = json.loads(args.cache.read_text())
    city = json.loads((ROOT / 'public/toyama.json').read_text())
    out = convert(raw, city)
    print(raw['osm3s']['timestamp_osm_base'], {k:len(v) for k,v in out.items()})
    (ROOT / 'src/landuse.json').write_text(json.dumps(out, separators=(',', ':'))+'\n')
