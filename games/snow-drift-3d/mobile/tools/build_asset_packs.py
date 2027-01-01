#!/usr/bin/env python3
"""SNOW DRIFT 3D V4.20 — asset pack manifest generator (core ↔ HD packs).

Reads the live game tables (src/config.js CARS, src/assets.js CAR_GLB / ASSET_FILES / TRAFFIC_CARS) and the real
file sizes on disk, then writes ../assets/asset_packs.json — the manifest src/asset_loader.js consumes at boot.

Pack layout follows tmp/v413_native_plan/ARCHITECTURE.md §4:
  core (install-time · ready)   the V4.20 web build exactly as shipped (1K) — the game runs 100 % without any HD pack
  city_seoul_hd (on-demand)     Seoul / city HD overrides (same relative paths as core, 2K/4K payloads: M1–M3)
  coast_alpine_hd (on-demand)   coast / alpine HD overrides
  cars_hd_sport|sedan|suv|classic|special|common   HD exterior GLB + interior sets per car class (items = real files)
  exhaust_lossless (on-demand)  lossless 24-bit exhaust loops overriding assets/audio/exhaust/*.ogg

Usage:  python3 mobile/tools/build_asset_packs.py [--check]
        --check  regenerate in memory and exit 1 if ../assets/asset_packs.json is stale (CI guard)
"""
import os, re, json, sys, hashlib

MOBILE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(MOBILE)                       # games/snow-drift-3d
OUT = os.path.join(ROOT, 'assets', 'asset_packs.json')


def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def game_version():
    m = re.search(r"export const GAME_VERSION = '([^']+)'", read(os.path.join(ROOT, 'src', 'config.js')))
    return m.group(1) if m else '0.0.0'


def parse_cars():
    """CARS entries → [(id, cat, source)]"""
    s = read(os.path.join(ROOT, 'src', 'config.js'))
    i = s.index('export const CARS = [')
    j = s.index('\n];', i)
    out = []
    for m in re.finditer(r"\{\s*id:\s*'([^']+)'[^}]*?cat:\s*'([^']+)'[^}]*?source:\s*'([^']+)'", s[i:j]):
        out.append((m.group(1), m.group(2), m.group(3)))
    return out


def parse_asset_tables():
    a = read(os.path.join(ROOT, 'src', 'assets.js'))
    i = a.index('export const CAR_GLB = {'); j = a.index('\n};', i)
    car_glb = dict(re.findall(r"(\w+):\s*'\./assets/([^']+)'", a[i:j]))
    i = a.index('export const ASSET_FILES = {'); j = a.index('\n};', i)
    asset_files = dict(re.findall(r"(\w+):\s*'\./assets/([^']+)'", a[i:j]))
    i = a.index('const TRAFFIC_CARS = {'); j = a.index('\n};', i)
    traffic = dict(re.findall(r"(\w+):\s*'\./assets/([^']+)'", a[i:j]))
    return car_glb, asset_files, traffic


CAT_PACK = {'sport': 'cars_hd_sport', 'sedan': 'cars_hd_sedan', 'suv': 'cars_hd_suv', 'classic': 'cars_hd_classic', 'special': 'cars_hd_special'}


def car_items():
    """{pack: [rel asset paths]} — rel is relative to assets/ (the loader's assetRelPath)."""
    cars = parse_cars(); car_glb, asset_files, traffic = parse_asset_tables()
    packs = {v: [] for v in CAT_PACK.values()}
    for cid, cat, source in cars:
        pack = CAT_PACK.get(cat)
        if not pack: continue
        if source == '911':
            rel = asset_files.get('playerCar', 'player_car.glb')
        elif source.startswith('traffic:'):
            rel = traffic.get(source[8:])
        elif source.startswith('car:'):
            rel = car_glb.get(source[4:])
        else:
            rel = None
        if rel and rel not in packs[pack]: packs[pack].append(rel)
    return packs


def core_bytes():
    total = 0
    for name in ('index.html',):
        total += os.path.getsize(os.path.join(ROOT, name))
    for d in ('src', 'vendor', 'emblems', 'assets'):
        base = os.path.join(ROOT, d)
        for dp, dn, fn in os.walk(base):
            dn[:] = [x for x in dn if not x.endswith('_staging') and x not in ('tmp', 'node_modules')]
            for f in fn:
                if d == 'assets' and dp == base and f == 'asset_packs.json': continue
                total += os.path.getsize(os.path.join(dp, f))
    return total


def build():
    ver = game_version()
    cars = car_items()
    core = core_bytes()
    MB = 1024 * 1024
    packs = [
        {'name': 'core', 'order': 0, 'delivery': 'install-time', 'version': ver, 'state': 'ready', 'minTier': 'B', 'fallback': True,
         'title': '코어 (웹 경량판 1K)', 'ko': '코어 · 웹 경량판 그대로', 'bytes': core, 'bytesLabel': '%.1fMB' % (core / MB),
         'prefixes': [], 'items': [],
         'contents': ['index.html', 'src/*.js', 'vendor/*', 'emblems/*', 'assets/* (V4.21 1K 에셋 전체)', 'assets/geo_kr/jamsil/* (V4.21 서울 잠실 1:1 실제 지도 — OSM ODbL · DEM z15 · 0.36MB 경량 런타임 팩)'],
         'desc': '설치 시 base(www/)에 포함. HD 팩이 하나도 없어도 게임 100% 동작 — 모든 HD 팩은 이 코어 경로의 1K 폴백을 가진다.'},
        {'name': 'city_seoul_hd', 'order': 1, 'delivery': 'on-demand', 'version': '1', 'state': 'planned', 'minTier': 'A', 'fallback': True,
         'title': '서울·도심 HD', 'ko': '서울·도심 HD', 'bytes': 260 * MB, 'bytesLabel': '≈260MB',
         'prefixes': ['gfx_v411/', 'hdri/', 'hero_seoul/'], 'items': [],
         'contents': ['4K 아스팔트', '도시 2K PBR 8세트', 'HDRI 2K 3종', '한국형 커튼월 빌딩 12동', '점포·간판·네온 사인', '도심 프롭 10종', '건물 실내 2K'],
         'desc': '도심 진입 300m 전 미리받기 / 사용자가 수동 다운로드. 같은 상대경로의 2K·4K 파일로 코어 1K를 덮어쓴다.'},
        {'name': 'coast_alpine_hd', 'order': 2, 'delivery': 'on-demand', 'version': '1', 'state': 'planned', 'minTier': 'A', 'fallback': True,
         'title': '해안·알파인 HD', 'ko': '해안·알파인 HD', 'bytes': 210 * MB, 'bytesLabel': '≈210MB',
         'prefixes': ['gfx_v412/', 'v417/'], 'items': [],
         'contents': ['4K 바위·절벽 4세트', '4K 도로 1세트', '2K 콘크리트 3세트', '노을 HDRI 2K 2종', '4K 식생 아틀라스 10장', '야자·소나무 GLB + 프롭', '건물 2K'],
         'desc': '해안 / 알파인 진입 전 또는 수동 다운로드.'},
    ]
    car_meta = {
        'cars_hd_sport': ('스포츠 HD (15종)', 117), 'cars_hd_sedan': ('세단 HD (9종)', 72), 'cars_hd_suv': ('SUV·오프로드 HD (8종)', 72),
        'cars_hd_classic': ('클래식·해치 HD (6종)', 45), 'cars_hd_special': ('상용·특수 HD (14종)', 126),
    }
    order = 3
    for name in ('cars_hd_sport', 'cars_hd_sedan', 'cars_hd_suv', 'cars_hd_classic', 'cars_hd_special'):
        title, mb = car_meta[name]
        items = cars.get(name, [])
        packs.append({'name': name, 'order': order, 'delivery': 'fast-follow' if name == 'cars_hd_sport' else 'on-demand', 'version': '1',
                      'state': 'planned', 'minTier': 'A', 'fallback': True, 'title': title, 'ko': title, 'bytes': mb * MB, 'bytesLabel': '≈%dMB' % mb,
                      'prefixes': [], 'items': items,
                      'contents': ['HD 외관 GLB %d종 (평균 6MB)' % len(items), '실내 2K 텍스처·메시'],
                      'desc': '해당 차급 차고 진입/시시승 시. 한 번 받으면 계속 사용. items = 코어 1K GLB와 같은 상대경로를 덮어쓰는 파일 목록.'})
        order += 1
    packs.append({'name': 'cars_hd_common', 'order': order, 'delivery': 'on-demand', 'version': '1', 'state': 'planned', 'minTier': 'A', 'fallback': True,
                  'title': '공용 실내 PBR 아틀라스', 'ko': '공용 실내 PBR 아틀라스', 'bytes': 22 * MB, 'bytesLabel': '≈22MB',
                  'prefixes': ['cars_hd_common/'], 'items': [],
                  'contents': ['가죽/알칸타라/카본 아틀라스 8세트'],
                  'desc': '모든 차종이 공유하는 실내 PBR 아틀라스. cars_hd_* 팩과 함께 사용.'})
    order += 1
    packs.append({'name': 'exhaust_lossless', 'order': order, 'delivery': 'on-demand', 'version': '1', 'state': 'planned', 'minTier': 'A', 'fallback': True,
                  'title': '무손실 배기음 (FLAC 24bit/48kHz)', 'ko': '무손실 배기음', 'bytes': 150 * MB, 'bytesLabel': '≈150MB',
                  'prefixes': ['audio/exhaust/'], 'items': [],
                  'contents': ['6개 배기 프로파일 FLAC 루프·레브·시동·감속', '타이어·빗소리·문 폴리'],
                  'desc': '오디오 설정에서 무손실 배기음 켤 때. 같은 상대경로 audio/exhaust/*.ogg 를 무손실 버전으로 덮어쓴다.'})
    manifest = {
        'schema': 1, 'game': 'snow-drift-3d', 'appVersion': ver, 'packVersion': 1, 'generated': '2027-01-02',
        'design': 'tmp/v413_native_plan/ARCHITECTURE.md §4 (M1–M3 에서 HD 페이로드 실제 생성)',
        'assetBase': './assets/',
        'native': {
            'padLibrary': 'com.google.android.play:asset-delivery:2.3.0',
            'padPackPathTemplate': '/packs/{pack}/{path}',
            'cdnBaseUrl': '',
            'cdnPackPathTemplate': '/packs/{pack}@{version}/{path}',
            'cdnFlagPrefix': 'sd3d.pack.',
            'fallback': 'core',
            'tierPolicy': {
                'S': ['city_seoul_hd', 'coast_alpine_hd', 'cars_hd_*', 'exhaust_lossless'],
                'A': ['city_seoul_hd', 'cars_hd_sport', 'cars_hd_sedan', 'cars_hd_suv'],
                'B': [],
            },
        },
        'packs': packs,
    }
    return manifest


def main():
    m = build()
    txt = json.dumps(m, ensure_ascii=False, indent=1) + '\n'
    if '--check' in sys.argv:
        cur = read(OUT) if os.path.exists(OUT) else ''
        if cur != txt:
            print('STALE:', OUT); sys.exit(1)
        print('OK: asset_packs.json up to date (' + hashlib.md5(txt.encode()).hexdigest() + ')'); return
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(txt)
    print('wrote', OUT, len(txt), 'bytes · packs', len(m['packs']), '· md5', hashlib.md5(txt.encode()).hexdigest())
    for p in m['packs']:
        print('  %-18s %-11s %-7s %-5s %s' % (p['name'], p['delivery'], p['bytesLabel'], p['state'], ('items=%d prefixes=%d' % (len(p['items']), len(p['prefixes'])))))


if __name__ == '__main__':
    main()
