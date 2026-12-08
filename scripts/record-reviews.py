#!/usr/bin/env python3
"""Record the ratings of an independent reviewer in docs/character-reviews.json.

Usage: python3 scripts/record-reviews.py <reviews.json> [--group Wildlife] [--reviewer independent-agent] [--pack <id>]

--pack <id> records into the ratings file of a source pack (docs/pack-layout.md). The file path
comes from `./forge pack-paths`; FORGE_PACK reaches the resolver through the environment.

The input is the reviewer's JSON (see measure/tracks/asset_review_audit_20261005/reviewer-brief.md):
{name: {overall, scores[11], summary, strengths, issues, next}}. Each entry replaces the old one
for that name and records who rated it.
"""
import argparse
import datetime
import json
import os
import subprocess
import sys

KEYS = ['mockup', 'silhouette', 'proportion', 'shape', 'color', 'materials', 'detail', 'technical', 'gameReady', 'sprite', 'motion']
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def pack_paths(pack_id: str | None) -> dict:
    """The paths of the source pack, from `./forge pack-paths`. The option goes through only when it is given."""
    command = [os.path.join(ROOT, 'forge'), 'pack-paths'] + ([] if pack_id is None else [f'--pack={pack_id}'])
    run = subprocess.run(command, cwd=ROOT, capture_output=True, text=True)
    if run.returncode == 0:
        try:
            return json.loads(run.stdout)
        except ValueError:
            pass
    sys.stderr.write(run.stdout if run.returncode == 0 else run.stderr)
    sys.exit(1)


def assert_writable(paths: dict, target: str) -> None:
    """The guard of Forge for a file that the tool overwrites (the rule of assertContainedPath in
    src/pack.ts). Call it immediately before the write. The real path of the root (the repository for
    the default pack, the packs folder for another pack) sits inside the repository, and no component
    from the root down to the target is a link. A missing component passes."""
    root = ROOT if paths['isDefault'] else os.path.join(ROOT, 'packs')
    try:
        inside = os.path.commonpath([os.path.realpath(ROOT), os.path.realpath(root)]) == os.path.realpath(ROOT)
    except ValueError:
        inside = False
    if not inside:
        sys.exit(f'record-reviews: {os.path.relpath(root, ROOT)} is outside the repository')
    rel = os.path.relpath(target, root)
    if rel == '..' or rel.startswith('..' + os.sep) or os.path.isabs(rel):
        sys.exit(f'record-reviews: {target} is outside {root}')
    at = root
    for segment in rel.split(os.sep):
        at = os.path.join(at, segment)
        if not os.path.lexists(at):
            return
        if os.path.islink(at):
            sys.exit(f'record-reviews: {os.path.relpath(at, ROOT)} is a link, and the tool writes below it')


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('reviews')
    ap.add_argument('--group', default=None)
    ap.add_argument('--reviewer', default='independent-agent')
    ap.add_argument('--pack', default=None)
    a = ap.parse_args()
    paths = pack_paths(a.pack)
    PATH = os.path.join(ROOT, paths['reviewsFile'])
    assert_writable(paths, PATH)
    d = json.load(open(PATH))
    new = json.load(open(a.reviews))
    now = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
    for name, r in new.items():
        old = d.get(name, {})
        d[name] = {
            'overall': r['overall'],
            'group': a.group or old.get('group', 'Wildlife'),
            'scores': dict(zip(KEYS, r['scores'])),
            'summary': r['summary'],
            'strengths': r['strengths'],
            'issues': r['issues'],
            'next': r['next'],
            'reviewer': a.reviewer,
            'reviewedAt': now,
        }
    assert_writable(paths, PATH)
    with open(PATH, 'w') as f:
        json.dump(d, f, indent=2, ensure_ascii=False)
        f.write('\n')
    print('recorded', ', '.join(f"{k} {v['overall']}" for k, v in new.items()))


if __name__ == '__main__':
    main()
