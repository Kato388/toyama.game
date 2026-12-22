"""Resample GSI DEM tiles onto the Toyama map's metre grid."""
import argparse
from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import json
from math import asinh, cos, floor, pi, radians, sin, tan
from pathlib import Path
import struct
from urllib.error import HTTPError
from urllib.request import Request, urlopen

# Same origin and axes as prepare_map.py and the GTFS conversion.
LON, LAT = 137.213080, 36.701329
SIN, COS = sin(radians(26.85)), cos(radians(26.85))
ORIGIN, STEP, SIZE = -1350, 10, 271
SOURCES = [('dem5a', 15), ('dem', 14)]
BASE = 'https://cyberjapandata.gsi.go.jp/xyz'
ROOT = Path(__file__).resolve().parents[1]


def pixel(x, z, zoom):
    lon = LON + (x * COS - z * SIN) / 89356
    lat = LAT - (x * SIN + z * COS) / 110976
    size = 256 * 2**zoom
    # Grid locations denote pixel centres.
    return (lon + 180) * size / 360 - .5, (1 - asinh(tan(radians(lat))) / pi) * size / 2 - .5


def covered_tiles(layer, zoom):
    end = ORIGIN + STEP * (SIZE - 1)
    xs, ys = zip(*(pixel(x, z, zoom) for x in (ORIGIN, end) for z in (ORIGIN, end)))
    return [
        (layer, zoom, x, y)
        for x in range(floor(min(xs)) // 256, (floor(max(xs)) + 1) // 256 + 1)
        for y in range(floor(min(ys)) // 256, (floor(max(ys)) + 1) // 256 + 1)
    ]


def load_grid(cache):
    def fetch(tile):
        layer, zoom, x, y = tile
        path = cache / f'{layer}-{zoom}-{x}-{y}.txt'
        if path.is_file():
            raw = path.read_bytes()
        else:
            request = Request(f'{BASE}/{layer}/{zoom}/{x}/{y}.txt',
                              headers={'User-Agent': 'Toyama-city-walk/1.0 (github.com/Kato388/toyama.game)'})
            try:
                with urlopen(request, timeout=30) as response:
                    raw = response.read()
            except HTTPError as error:
                if error.code == 404:
                    return None
                raise
        rows = [row.split(b',') for row in raw.splitlines()]
        if len(rows) != 256 or any(len(row) != 256 for row in rows):
            raise ValueError(f'Expected a 256 × 256 DEM tile at {tile}')
        values = [[float(v) if v not in (b'e', b'') else None for v in row] for row in rows]
        if not path.is_file():
            path.write_bytes(raw)
        return values

    needed = [tile for source in SOURCES for tile in covered_tiles(*source)]
    with ThreadPoolExecutor(8) as pool:
        tiles = dict(zip(needed, pool.map(fetch, needed)))

    @lru_cache(maxsize=80000)
    def height(layer, zoom, x, y):
        tile = tiles[(layer, zoom, x // 256, y // 256)]
        return None if tile is None else tile[y % 256][x % 256]

    def sample(layer, zoom, x, z):
        px, py = pixel(x, z, zoom)
        ix, iy = floor(px), floor(py)
        dx, dy = px - ix, py - iy
        a, b, c, d = (height(layer, zoom, ix + i, iy + j) for j in (0, 1) for i in (0, 1))
        if None in (a, b, c, d):
            return None
        return (a + (b - a) * dx) * (1 - dy) + (c + (d - c) * dx) * dy

    sampled = []
    counts = {layer: 0 for layer, _ in SOURCES}
    for j in range(SIZE):
        for i in range(SIZE):
            x, z = ORIGIN + i * STEP, ORIGIN + j * STEP
            for layer, zoom in SOURCES:
                value = sample(layer, zoom, x, z)
                if value is not None:
                    sampled.append(round(value * 100))
                    counts[layer] += 1
                    break
            else:
                raise ValueError(f'No usable DEM value at x={x}, z={z}')

    station_index = -ORIGIN // STEP
    station_cm = sampled[station_index * SIZE + station_index]
    relative_cm = [value - station_cm for value in sampled]
    payload = {
        'origin': ORIGIN,
        'step': STEP,
        'size': SIZE,
        'stationElevation': station_cm / 100,
        'format': 'base64-i16le-centimetres',
        'relativeCm': b64encode(struct.pack(f'<{len(relative_cm)}h', *relative_cm)).decode('ascii')
    }
    print(f'{counts}; station {station_cm / 100:.2f} m; range {min(sampled)/100:.2f}–{max(sampled)/100:.2f} m')
    return payload


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path, help='Directory for downloaded GSI tiles')
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    grid = load_grid(args.cache)
    output = ROOT / 'src' / 'terrain.json'
    output.write_text(json.dumps(grid, separators=(',', ':')) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
