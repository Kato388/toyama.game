"""Estimate missing visual building heights using GSI building classes and GHSL."""
import argparse
from collections import Counter
import json
import math
from pathlib import Path
from statistics import mean, median
from urllib.request import Request, urlopen
from zipfile import ZipFile

import mapbox_vector_tile
import rasterio
from shapely import Polygon, STRtree, box
from shapely.affinity import affine_transform
from shapely.geometry import shape

from prepare_map import COS, SIN, LAT, LON, USER_AGENT

ROOT = Path(__file__).resolve().parents[1]
GSI = 'https://cyberjapandata.gsi.go.jp/xyz/experimental_bvmap/15/{}/{}.pbf'
PREFIX = 'GHS_BUILT_H_ANBH_E2018_GLOBE_R2023A_4326_3ss'
GHSL = ('https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_BUILT_H_GLOBE_R2023A/'
        f'{PREFIX}/V1-0/tiles/{PREFIX}_V1_0_R6_C32.zip')


def fetch(cache, name, url):
    file = cache / name
    if not file.exists():
        print(f'Fetching {url}')
        with urlopen(Request(url, headers={'User-Agent': USER_AGENT}), timeout=240) as response:
            file.write_bytes(response.read())
    return file


def to_lonlat(x, z):
    return LON + (COS*x - SIN*z)/89356, LAT - (SIN*x + COS*z)/110976


def to_tile(lon, lat):
    return ((lon/360 + .5) * 32768,
            (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) * 16384)


def building_classes(cache, polygons):
    # Project once. Only intersect the unbuffered tile areas to avoid duplicates.
    targets = [Polygon(to_tile(*to_lonlat(x, z)) for x, z in p.exterior.coords) for p in polygons]
    tree = STRtree(targets)
    bounds = [to_tile(*to_lonlat(x, z)) for x in (-1100, 1100) for z in (-1100, 1100)]
    xs, ys = zip(*bounds)
    totals = [Counter() for _ in polygons]
    for tx in range(int(min(xs)), int(max(xs)) + 1):
        for ty in range(int(min(ys)), int(max(ys)) + 1):
            path = fetch(cache, f'{tx}_{ty}.pbf', GSI.format(tx, ty))
            tile = mapbox_vector_tile.decode(path.read_bytes(), default_options={'y_coord_down': True})
            layer = tile.get('building')
            if not layer:
                continue
            size = layer['extent']
            clip = box(tx, ty, tx + 1, ty + 1)
            matrix = [1/size, 0, 0, 1/size, tx, ty]
            for row in layer['features']:
                code = row['properties']['ftCode']
                if code not in (3101, 3102, 3103) or not row['geometry']['type'].endswith('Polygon'):
                    continue
                polygon = shape(row['geometry'])
                if not polygon.is_valid:
                    polygon = polygon.buffer(0)
                tile_part = clip.intersection(affine_transform(polygon, matrix))
                for i in tree.query(tile_part):
                    footprint = targets[i]
                    totals[i][code] += tile_part.intersection(footprint).area / footprint.area
    for classes in totals:
        yield max(classes, key=classes.get) if classes and max(classes.values()) >= .4 else 0


def samples(cache, buildings):
    polygons = [Polygon(b['p']) for b in buildings]
    classes = list(building_classes(cache, polygons))
    archive = fetch(cache, 'ANBH.zip', GHSL)
    with ZipFile(archive) as bundle:
        tif = next(n for n in bundle.namelist() if n.endswith('.tif'))
    points = [to_lonlat(*p.centroid.coords[0]) for p in polygons]
    with rasterio.open(f'zip://{archive.resolve()}!{tif}') as raster:
        means = [float(px[0]) for px in raster.sample(points)]
    return [(p.area, kind, mean) for p, kind, mean in zip(polygons, classes, means)]


def estimate(attributes, references):
    area, kind, local_height = attributes
    # Distances use relative footprint area and differences in neighbourhood height.
    # Exclude towers when no reliable class match is available.
    candidates = [(math.log(a/area)**2 + ((h-local_height)/6)**2, height)
                  for (a, k, h), height in references if (k == kind if kind else k != 3103)]
    if not candidates:
        raise ValueError(f'No reference buildings for class {kind}')
    heights = [height for _, height in sorted(candidates)[:20]]
    return round(.65 * median(heights) + .35 * mean(heights), 1)


def checksum(buildings):
    # FNV-style 32-bit sequence checksum on signed coordinates in decimetres.
    value = 2166136261
    for building in buildings:
        for point in building['p']:
            for coordinate in point:
                value = ((value ^ round(coordinate*10)) * 16777619) & 0xffffffff
    return value


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path, help='Directory in which to save or reuse the source tiles')
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    buildings = json.loads((ROOT/'public/toyama.json').read_text(encoding='utf-8'))['buildings']
    rows = list(zip(samples(args.cache, buildings), (b['h'] for b in buildings)))
    known = [(s, h) for s, h in rows if h]
    result = [0 if h else estimate(s, known) for s, h in rows]
    print('Inferred by class:', Counter(k for (_, k, _), h in rows if not h))
    # Leave-one-out check against known heights. Exclude the sparse tower class.
    for code in (3101, 3102, 0):
        errors = [abs(estimate(s, known[:i]+known[i+1:]) - h)
                  for i, (s, h) in enumerate(known) if s[1] == code]
        if errors:
            print(f'{code} ({len(errors)}): MAE {mean(errors):.2f} m')
    data = dict(checksum=checksum(buildings), heights=result)
    (ROOT/'src/heights.json').write_text(json.dumps(data, separators=(',', ':')) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
