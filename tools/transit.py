"""Rebuild the local tram lines and stops from pinned CC0 GTFS-JP archives."""
import argparse
import csv
import gzip
import io
import json
import math
from pathlib import Path
from urllib.request import Request, urlopen
from zipfile import ZipFile

BASE = 'https://api.gtfs-data.jp/v2/organizations/'
FEEDS = {
    'tram': 'chitetsu/feeds/chitetsushinaidensha/files/feed.zip?uid=0abf15c1-4fed-4f52-817a-79ca7a70cf20',
    'bus': 'chitetsu/feeds/chitetsubus/files/feed.zip?uid=9bd95860-00c5-447c-bec9-c5a542006021',
    'maido': 'toyamacity/feeds/maidohayabus/files/feed.zip?uid=78db53e0-74f9-4b1b-90bd-94062a7336a9',
}
# Same metre-based frame as prepare_map.py. Only the standard library is needed.
ANGLE = math.radians(26.85)
SIN, COS = math.sin(ANGLE), math.cos(ANGLE)
LIMIT = 1100


def project(lat, lon):
    east = (float(lon) - 137.213080) * 89356
    south = (36.701329 - float(lat)) * 110976
    return round(east * COS + south * SIN, 1), round(south * COS - east * SIN, 1)


def archive(cache, key):
    path = cache / (key + 'gtfs.zip')
    if not path.exists():
        req = Request(BASE + FEEDS[key], headers={'User-Agent': 'Toyama-city-walk/1.0'})
        with urlopen(req, timeout=60) as response:
            content = response.read()
        if content[:2] == b'\x1f\x8b':
            content = gzip.decompress(content)
        with ZipFile(io.BytesIO(content)) as data:
            data.getinfo('stops.txt')
        path.write_bytes(content)
    return ZipFile(path)


def rows(source, name):
    with source.open(name + '.txt') as raw:
        yield from csv.DictReader(io.TextIOWrapper(raw, encoding='utf-8-sig'))


def to_edge(points):
    """Clip each branch starting at an interior junction to its first exit."""
    line = []
    for x, z in points:
        if max(abs(x), abs(z)) > LIMIT:
            a, b = line[-1]
            t = min(((math.copysign(LIMIT, end) - start) / (end - start)
                     for start, end in ((a, x), (b, z)) if abs(end) > LIMIT))
            line.append((round(a + t * (x - a), 1), round(b + t * (z - b), 1)))
            break
        if not line or (x, z) != line[-1]:
            line.append((x, z))
    return line


def branches(source):
    # The feed describes services, not individual rails. Use one representative
    # shape per shared segment. Retain a common junction south of the station.
    paths = {key: {} for key in ('3004-1', '3008-1', '3003-1')}
    for r in rows(source, 'shapes'):
        if (shape := r['shape_id']) in paths:
            paths[shape][int(r['shape_pt_sequence'])] = project(r['shape_pt_lat'], r['shape_pt_lon'])
    through, south, loop = [list(dict(sorted(rows.items())).values()) for rows in paths.values()]
    if through[21] != south[0] or south[:9] != loop[:9]:
        raise ValueError('GTFS shape version changed. Review station and branch junctions.')
    return [
        {'id': 'south', 'p': to_edge([south[0], through[20], *south[1:]])},
        {'id': 'east', 'p': to_edge(through[20::-1])},
        {'id': 'north', 'p': to_edge(through[21:])},
        {'id': 'marunouchi', 'p': to_edge([south[9], *loop[10:]])},
    ]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path, help='Directory for the three GTFS-JP zip files')
    cache = parser.parse_args().cache
    cache.mkdir(parents=True, exist_ok=True)
    stops = {}
    for key in FEEDS:
        kind = 'tram' if key == 'tram' else 'bus'
        with archive(cache, key) as source:
            if key == 'tram':
                tracks = branches(source)
            for row in rows(source, 'stops'):
                if row.get('location_type') not in ('', '0', None):
                    continue
                x, z = project(row['stop_lat'], row['stop_lon'])
                if max(abs(x), abs(z)) > LIMIT:
                    continue
                name = row['stop_name'].strip()
                stop = stops.setdefault((x, z, kind), {
                    'x': x, 'z': z, 'n': name, 'kind': kind, 'id': row['stop_id'], 'feed': key,
                })
                if name not in stop['n'].split('／'):
                    stop['n'] += '／' + name
    result = {'tracks': tracks, 'stops': list(stops.values())}
    output = Path(__file__).resolve().parents[1] / 'src' / 'transit.json'
    output.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(len(tracks), 'branches,', len(stops), 'stop positions')


if __name__ == '__main__':
    main()
