#!/usr/bin/env python3
"""SNOW DRIFT 3D V4.20 — sync the web build (games/snow-drift-3d/) into mobile/www/ for Capacitor.

Copies only the runtime web payload the browser needs — index.html · src/ · vendor/ · emblems/ · assets/ — from the
game root (one level up) into mobile/www/. Node_modules, staging folders, docs, tools, shots and tmp are never copied.

• web/www is a GENERATED build input (mobile/.gitignore) — the single source of truth stays games/snow-drift-3d/.
• the Android Gradle `syncWebAssets` task (via `npx cap sync android`) copies www/ into android/app/src/main/assets/public.

Usage:  python3 mobile/tools/sync_www.py [--out DIR] [--quiet]
"""
import os, sys, shutil, time

MOBILE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(MOBILE)
INCLUDE = ['index.html', 'src', 'vendor', 'emblems', 'assets']
IGNORE_DIRS = {'tmp', 'node_modules', '__pycache__', '.git'}
IGNORE_SUFFIX = ('_staging',)


def ignore(dirpath, names):
    out = set()
    for n in names:
        if n in IGNORE_DIRS or n.endswith(IGNORE_SUFFIX) or n in ('.DS_Store',):
            out.add(n)
    return out


def main():
    argv = sys.argv[1:]
    out = os.path.join(MOBILE, 'www')
    if '--out' in argv:
        out = argv[argv.index('--out') + 1]
    quiet = '--quiet' in argv
    t0 = time.time()
    if os.path.isdir(out):
        shutil.rmtree(out)
    os.makedirs(out, exist_ok=True)
    files = 0; total = 0
    for item in INCLUDE:
        src = os.path.join(ROOT, item)
        if not os.path.exists(src):
            print('MISSING', src); sys.exit(1)
        if os.path.isfile(src):
            shutil.copy2(src, os.path.join(out, item)); files += 1; total += os.path.getsize(src)
        else:
            for dp, dn, fn in os.walk(src):
                dn[:] = [d for d in dn if not ignore(dp, [d])]
                rel = os.path.relpath(dp, ROOT)
                dst = os.path.join(out, rel)
                os.makedirs(dst, exist_ok=True)
                for f in fn:
                    if f in ('.DS_Store',): continue
                    shutil.copy2(os.path.join(dp, f), os.path.join(dst, f))
                    files += 1; total += os.path.getsize(os.path.join(dp, f))
    # sanity: the files the page boots from must exist in www
    need = ['index.html', 'src/main.js', 'src/asset_loader.js', 'assets/asset_packs.json', 'vendor/three.module.js']
    missing = [n for n in need if not os.path.exists(os.path.join(out, n))]
    if missing:
        print('SYNC FAILED — missing in www:', missing); sys.exit(2)
    if not quiet:
        print('sync_www: %d files · %.1f MB → %s (%.1fs)' % (files, total / 1048576.0, out, time.time() - t0))


if __name__ == '__main__':
    main()
