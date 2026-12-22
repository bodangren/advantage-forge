import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { facts, freshnessErrors, localMarkdownLinkErrors, readScopeMap, validateMetadata, writeFacts } from '../tools/common.mjs';

const repository = process.cwd();

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'measure-tools-'));
  for (const path of ['measure/generated', 'measure/tracks/asset_quality_20260928', 'assets', 'scenes', 'src/host', 'docs']) {
    mkdirSync(join(root, path), { recursive: true });
  }
  writeFileSync(join(root, 'assets/torch.ts'), 'export default {};\n');
  writeFileSync(join(root, 'scenes/camp.ts'), 'export default {};\n');
  writeFileSync(join(root, 'src/host/main.ts'), 'export {};\n');
  writeFileSync(join(root, 'docs/fantasy-world-asset-catalog.tsv'), 'id\tfamily\tgroup\tpriority\tkind\nprops/torch\tprops\tlight\tP1\tmodel\n');
  writeFileSync(join(root, 'docs/fantasy-world-scene-blueprints.tsv'), 'scene_id\tgroup\tpriority\tstatus\nlocations/camp\toutside\tP1\tplanned\n');
  for (const name of ['index.md', 'product.md', 'product-guidelines.md', 'tech-stack.md', 'workflow.md', 'status.md']) {
    writeFileSync(join(root, 'measure', name), '# Measure\n');
  }
  writeFileSync(join(root, 'measure/config.json'), '{}\n');
  writeFileSync(join(root, 'measure/lessons-learned.md'), 'One lesson.\n');
  writeFileSync(join(root, 'measure/tech-debt.md'), 'No debt.\n');
  writeFileSync(
    join(root, 'measure/tracks/asset_quality_20260928/metadata.json'),
    `${JSON.stringify({
      track_id: 'asset_quality_20260928',
      type: 'chore',
      status: 'in_progress',
      created_at: '2026-09-28',
      updated_at: '2026-09-28',
      description: 'Check asset source coverage.',
      estimated_tasks: null,
      actual_tasks: null,
      deviation_notes: 'None.',
      workstream: 'assets',
      retrospective: false,
      evidence: [],
      dependencies: [],
    }, null, 2)}\n`,
  );
  writeFileSync(join(root, 'measure/tracks/asset_quality_20260928/spec.md'), '# Spec\n');
  writeFileSync(join(root, 'measure/tracks/asset_quality_20260928/plan.md'), '- [~] Check coverage.\n');
  writeFileSync(join(root, 'measure/tracks/asset_quality_20260928/index.md'), '# Track\n');
  writeFileSync(
    join(root, 'measure/tracks.md'),
    '- [~] **Track: Asset quality**\n  *Link: [./tracks/asset_quality_20260928/](./tracks/asset_quality_20260928/)*\n',
  );
  writeFacts(root);
  return root;
}

function run(root, arguments_) {
  return spawnSync(process.execPath, [join(repository, 'measure/tools/doctor.mjs'), '--root', root, ...arguments_], {
    encoding: 'utf8',
  });
}

const SCOPE_HEADER_5 = 'kind\tsource_id\tsource_path\tpack\ttrack_id\n';

function writeScopeMap(root, content) {
  writeFileSync(join(root, 'measure/scope-map.tsv'), content);
  writeFacts(root);
}

function writePackManifest(root, id) {
  mkdirSync(join(root, 'packs', id), { recursive: true });
  writeFileSync(join(root, 'packs', id, 'pack.json'), 'not json\n');
}

test('doctor rejects missing registry links', () => {
  const root = fixture();
  try {
    writeFileSync(join(root, 'measure/tracks.md'), '');
    const result = run(root, ['--structural-only']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /missing registry link/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('doctor accepts a parked card with completed tasks and rejects a task in progress', () => {
  const root = fixture();
  try {
    const base = join(root, 'measure/tracks/asset_quality_20260928');
    const metadata = JSON.parse(readFileSync(join(base, 'metadata.json'), 'utf8'));
    writeFileSync(join(base, 'metadata.json'), `${JSON.stringify({ ...metadata, status: 'new' })}\n`);
    writeFileSync(join(root, 'measure/tracks.md'), '- [ ] **Track: Asset quality**\n  *Link: [./tracks/asset_quality_20260928/](./tracks/asset_quality_20260928/)*\n');
    writeFileSync(join(base, 'plan.md'), '- [x] Check coverage.\n- [ ] Report coverage.\n');
    writeFacts(root);
    const parked = run(root, ['--structural-only']);
    assert.equal(parked.status, 0, parked.stderr);
    writeFileSync(join(base, 'plan.md'), '- [x] Check coverage.\n- [~] Report coverage.\n');
    writeFacts(root);
    const started = run(root, ['--structural-only']);
    assert.equal(started.status, 1);
    assert.match(started.stderr, /new track has a task in progress/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('metadata rejects an unfinished dependency for a completed track', () => {
  const root = fixture();
  try {
    const metadata = JSON.parse(readFileSync(join(root, 'measure/tracks/asset_quality_20260928/metadata.json'), 'utf8'));
    metadata.status = 'completed';
    metadata.dependencies = ['foundation_20260928'];
    assert.equal(validateMetadata({ base: 'track', metadata }).length, 0);
    writeFileSync(join(root, 'measure/tracks/asset_quality_20260928/metadata.json'), `${JSON.stringify(metadata)}\n`);
    writeFileSync(join(root, 'measure/tracks/asset_quality_20260928/plan.md'), '- [x] Check coverage.\n');
    mkdirSync(join(root, 'measure/tracks/foundation_20260928'));
    writeFileSync(
      join(root, 'measure/tracks/foundation_20260928/metadata.json'),
      `${JSON.stringify({ ...metadata, track_id: 'foundation_20260928', status: 'in_progress', dependencies: [], workstream: 'foundation' })}\n`,
    );
    writeFileSync(join(root, 'measure/tracks/foundation_20260928/spec.md'), '# Spec\n');
    writeFileSync(join(root, 'measure/tracks/foundation_20260928/plan.md'), '- [~] Keep working.\n');
    writeFileSync(join(root, 'measure/tracks/foundation_20260928/index.md'), '# Track\n');
    writeFileSync(
      join(root, 'measure/tracks.md'),
      '- [x] **Track: Asset quality**\n  *Link: [./tracks/asset_quality_20260928/](./tracks/asset_quality_20260928/)*\n\n---\n\n- [~] **Track: Foundation**\n  *Link: [./tracks/foundation_20260928/](./tracks/foundation_20260928/)*\n',
    );
    const result = run(root, ['--structural-only']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /depends on unfinished/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('freshness comparison reports a stale generated fact', () => {
  const root = fixture();
  try {
    writeFileSync(join(root, 'measure/generated/status.md'), 'stale\n');
    assert.deepEqual(freshnessErrors(root), ['measure/generated/status.md: stale generated fact']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('context budget uses the final line without a newline', () => {
  const root = fixture();
  try {
    writeFileSync(join(root, 'measure/lessons-learned.md'), Array.from({ length: 51 }, (_, i) => `Line ${i + 1}.`).join('\n'));
    const result = spawnSync(join(repository, 'scripts/measure/check_context_budget.sh'), [], {
      encoding: 'utf8',
      env: { ...process.env, MEASURE_ROOT: root },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /51 lines/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('local links reject a missing target', () => {
  const root = fixture();
  try {
    writeFileSync(join(root, 'measure/lessons-learned.md'), '[Missing](./no-file.md)\n');
    assert.deepEqual(localMarkdownLinkErrors(root), ['measure/lessons-learned.md: broken local link ./no-file.md']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('MT-00 scope coverage accepts a planned catalog item without a source file', () => {
  const root = fixture();
  try {
    writeFileSync(
      join(root, 'measure/scope-map.tsv'),
      'kind\tsource_id\tsource_path\tpack\ttrack_id\nasset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\tchibi-quest\tasset_quality_20260928\nscene\tlocations/camp\tdocs/fantasy-world-scene-blueprints.tsv\tchibi-quest\tasset_quality_20260928\n',
    );
    unlinkSync(join(root, 'assets/torch.ts'));
    writeFacts(root);
    const result = run(root, ['--structural-only']);
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('metadata accepts a future track date and rejects an impossible date', () => {
  const metadata = {
    track_id: 'future_work_20270228',
    type: 'chore',
    status: 'new',
    created_at: '2026-09-28',
    updated_at: '2026-09-28',
    description: 'Prepare future work.',
    estimated_tasks: null,
    actual_tasks: null,
    deviation_notes: 'None.',
    workstream: 'foundation',
    retrospective: false,
    evidence: [],
    dependencies: [],
  };
  assert.deepEqual(validateMetadata({ base: 'track', metadata }), []);
  metadata.track_id = 'future_work_20270230';
  assert.match(validateMetadata({ base: 'track', metadata }).join('\n'), /real date/);
});

test('shell wrappers pass their repository root outside the repository', () => {
  const root = mkdtempSync(join(tmpdir(), 'measure-wrapper-'));
  try {
    const bin = join(root, 'bin');
    const captured = join(root, 'arguments.txt');
    mkdirSync(bin);
    writeFileSync(join(bin, 'node'), '#!/usr/bin/env bash\nprintf "%s\\n" "$@" > "$MEASURE_CAPTURE"\n');
    chmodSync(join(bin, 'node'), 0o755);
    const result = spawnSync(join(repository, 'measure/generate.sh'), [], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, MEASURE_CAPTURE: captured },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(readFileSync(captured, 'utf8'), new RegExp(`--root\\n${repository.replaceAll('/', '\\/')}`));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('MT-01 readScopeMap parses a five-column header and carries the pack value', () => {
  const root = fixture();
  try {
    writeScopeMap(
      root,
      `${SCOPE_HEADER_5}asset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\tchibi-quest\tasset_quality_20260928\nscene\tlocations/camp\tdocs/fantasy-world-scene-blueprints.tsv\tchibi-quest\tasset_quality_20260928\nasset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\triven-lands\tasset_quality_20260928\n`,
    );
    const scope = readScopeMap(root);
    assert.deepEqual(scope.errors, []);
    assert.deepEqual(
      scope.rows.map((row) => row.pack),
      ['chibi-quest', 'chibi-quest', 'riven-lands'],
    );
    assert.deepEqual(Object.keys(scope.rows[0]).sort(), ['kind', 'pack', 'source_id', 'source_path', 'track_id']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('MT-02 a four-column header gives the five-column header error', () => {
  const root = fixture();
  try {
    writeScopeMap(
      root,
      'kind\tsource_id\tsource_path\ttrack_id\nasset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\tasset_quality_20260928\n',
    );
    const scope = readScopeMap(root);
    assert.deepEqual(scope.rows, []);
    assert.deepEqual(scope.errors, [
      'measure/scope-map.tsv: header must be kind, source_id, source_path, pack, track_id',
    ]);
    const result = run(root, ['--structural-only']);
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes('measure/scope-map.tsv: header must be kind, source_id, source_path, pack, track_id'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('MT-03 malformed rows give the five-values error and no rows', () => {
  const root = fixture();
  try {
    const variants = [
      `${SCOPE_HEADER_5}asset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\t\tasset_quality_20260928\n`,
      `${SCOPE_HEADER_5}asset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\tasset_quality_20260928\n`,
      `${SCOPE_HEADER_5}asset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\tchibi-quest\tasset_quality_20260928\textra\n`,
    ];
    for (const content of variants) {
      writeFileSync(join(root, 'measure/scope-map.tsv'), content);
      writeFacts(root);
      const scope = readScopeMap(root);
      assert.deepEqual(scope.errors, ['measure/scope-map.tsv:2: each row needs five tab-separated values']);
      assert.deepEqual(scope.rows, []);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('MT-04a the doctor rejects a duplicate kind, source id and pack row', () => {
  const root = fixture();
  try {
    writeScopeMap(
      root,
      `${SCOPE_HEADER_5}asset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\tchibi-quest\tasset_quality_20260928\nasset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\tchibi-quest\tasset_quality_20260928\nscene\tlocations/camp\tdocs/fantasy-world-scene-blueprints.tsv\tchibi-quest\tasset_quality_20260928\n`,
    );
    const result = run(root, ['--structural-only']);
    assert.equal(result.status, 1);
    assert.ok(
      result.stderr
        .split('\n')
        .some((line) => line.includes('duplicate asset source_id props/torch') && line.includes('chibi-quest')),
      result.stderr,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('MT-04b the doctor accepts the same source id in a second known pack', () => {
  const root = fixture();
  try {
    writePackManifest(root, 'riven-lands');
    writeScopeMap(
      root,
      `${SCOPE_HEADER_5}asset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\tchibi-quest\tasset_quality_20260928\nscene\tlocations/camp\tdocs/fantasy-world-scene-blueprints.tsv\tchibi-quest\tasset_quality_20260928\nasset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\triven-lands\tasset_quality_20260928\n`,
    );
    const result = run(root, ['--structural-only']);
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('MT-04c the doctor rejects an unknown source pack and a folder without a manifest', () => {
  for (const id of ['ghost-pack', 'halfway']) {
    const root = fixture();
    try {
      if (id === 'halfway') mkdirSync(join(root, 'packs', 'halfway'), { recursive: true });
      writeScopeMap(
        root,
        `${SCOPE_HEADER_5}asset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\tchibi-quest\tasset_quality_20260928\nscene\tlocations/camp\tdocs/fantasy-world-scene-blueprints.tsv\tchibi-quest\tasset_quality_20260928\nasset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\t${id}\tasset_quality_20260928\n`,
      );
      const result = run(root, ['--structural-only']);
      assert.equal(result.status, 1);
      assert.ok(result.stderr.includes(`measure/scope-map.tsv: unknown source pack ${id}`), result.stderr);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test('MT-04d a non-default row does not fill the default coverage', () => {
  const root = fixture();
  try {
    writePackManifest(root, 'riven-lands');
    writeScopeMap(
      root,
      `${SCOPE_HEADER_5}asset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\triven-lands\tasset_quality_20260928\nscene\tlocations/camp\tdocs/fantasy-world-scene-blueprints.tsv\tchibi-quest\tasset_quality_20260928\n`,
    );
    const scope = readScopeMap(root);
    assert.deepEqual(scope.errors, []);
    assert.deepEqual(
      scope.rows.map((row) => row.pack),
      ['riven-lands', 'chibi-quest'],
    );
    const result = run(root, ['--structural-only']);
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes('missing asset row for props/torch'), result.stderr);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('MT-05 the inventory counts source packs, maps tracks by pack and excludes parts, drafts and ghost packs', () => {
  {
    const root = fixture();
    try {
      writeFileSync(join(root, 'assets/_scratch.ts'), 'export default {};\n');
      mkdirSync(join(root, 'assets/parts'), { recursive: true });
      writeFileSync(join(root, 'assets/parts/helm.ts'), 'export default {};\n');
      writePackManifest(root, 'riven-lands');
      mkdirSync(join(root, 'packs/riven-lands/assets/parts'), { recursive: true });
      writeFileSync(join(root, 'packs/riven-lands/assets/pack-smoke.ts'), 'export default {};\n');
      writeFileSync(join(root, 'packs/riven-lands/assets/parts/helmet.ts'), 'export default {};\n');
      writeFileSync(join(root, 'packs/riven-lands/assets/_draft.ts'), 'export default {};\n');
      mkdirSync(join(root, 'packs/ghost/assets'), { recursive: true });
      writeFileSync(join(root, 'packs/ghost/assets/orphan.ts'), 'export default {};\n');
      mkdirSync(join(root, 'demo/public/packs/model/1'), { recursive: true });
      writeFileSync(join(root, 'demo/public/packs/model/1/pack.json'), 'not json\n');
      const inventory = JSON.parse(facts(root).get('asset-inventory.json'));
      assert.ok(inventory.source_pack_counts, 'source_pack_counts is missing');
      assert.deepEqual(Object.keys(inventory.source_pack_counts), ['chibi-quest', 'riven-lands']);
      assert.deepEqual(inventory.source_pack_counts['riven-lands'], { asset_sources: 1, scene_sources: 0, by_family: {} });
      assert.deepEqual(inventory.source_pack_counts['chibi-quest'], {
        asset_sources: 1,
        scene_sources: 1,
        by_family: { props: 1 },
      });
      const packSmoke = inventory.asset_sources.find((entry) => entry.id === 'pack-smoke');
      assert.ok(packSmoke, 'pack-smoke asset entry is missing');
      assert.equal(packSmoke.pack, 'riven-lands');
      assert.equal(packSmoke.family, null);
      assert.deepEqual(packSmoke.catalog_source_ids, []);
      const torch = inventory.asset_sources.find((entry) => entry.id === 'torch');
      assert.ok(torch, 'torch asset entry is missing');
      assert.equal(torch.pack, 'chibi-quest');
      assert.equal(torch.family, 'props');
      assert.deepEqual(Object.keys(torch).sort(), ['catalog_source_ids', 'family', 'id', 'pack', 'source_path']);
      const camp = inventory.scene_sources.find((entry) => entry.id === 'camp');
      assert.ok(camp, 'camp scene entry is missing');
      assert.equal(camp.pack, 'chibi-quest');
      assert.ok('catalog' in inventory);
      assert.ok('blueprints' in inventory);
      assert.ok('pack_files' in inventory);
      assert.ok(inventory.pack_files.some((entry) => entry.source_path === 'demo/public/packs/model/1/pack.json'));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
  {
    const root = fixture();
    try {
      writePackManifest(root, 'riven-lands');
      mkdirSync(join(root, 'packs/riven-lands/assets'), { recursive: true });
      writeFileSync(join(root, 'packs/riven-lands/assets/torch.ts'), 'export default {};\n');
      writeFileSync(join(root, 'packs/riven-lands/assets/pack-smoke.ts'), 'export default {};\n');
      mkdirSync(join(root, 'packs/riven-lands/scenes'), { recursive: true });
      writeFileSync(join(root, 'packs/riven-lands/scenes/camp.ts'), 'export default {};\n');
      writeScopeMap(
        root,
        `${SCOPE_HEADER_5}asset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\tchibi-quest\tasset_quality_20260928\nscene\tlocations/camp\tdocs/fantasy-world-scene-blueprints.tsv\tchibi-quest\tasset_quality_20260928\nasset\tprops/torch\tdocs/fantasy-world-asset-catalog.tsv\triven-lands\triven_pack_layout_20261009\nscene\tlocations/camp\tdocs/fantasy-world-scene-blueprints.tsv\triven-lands\triven_pack_layout_20261009\n`,
      );
      const inventory = JSON.parse(facts(root).get('asset-inventory.json'));
      assert.ok(inventory.source_pack_counts, 'source_pack_counts is missing');
      assert.deepEqual(Object.keys(inventory.source_pack_counts), ['chibi-quest', 'riven-lands']);
      assert.deepEqual(inventory.source_pack_counts['chibi-quest'], {
        asset_sources: 1,
        scene_sources: 1,
        by_family: { props: 1 },
      });
      assert.deepEqual(inventory.source_pack_counts['riven-lands'], {
        asset_sources: 2,
        scene_sources: 1,
        by_family: { props: 1 },
      });
      const catalogEntry = inventory.catalog.find((entry) => entry.source_id === 'props/torch');
      assert.ok(catalogEntry, 'props/torch catalog entry is missing');
      assert.equal(catalogEntry.track_id, 'asset_quality_20260928');
      const blueprintEntry = inventory.blueprints.find((entry) => entry.source_id === 'locations/camp');
      assert.ok(blueprintEntry, 'locations/camp blueprint entry is missing');
      assert.equal(blueprintEntry.track_id, 'asset_quality_20260928');
      const defaultTorch = inventory.asset_sources.find((entry) => entry.id === 'torch' && entry.pack === 'chibi-quest');
      assert.ok(defaultTorch, 'default torch asset entry is missing');
      assert.equal(defaultTorch.family, 'props');
      assert.deepEqual(defaultTorch.catalog_source_ids, ['props/torch']);
      const rivenTorch = inventory.asset_sources.find((entry) => entry.id === 'torch' && entry.pack === 'riven-lands');
      assert.ok(rivenTorch, 'riven torch asset entry is missing');
      assert.equal(rivenTorch.source_path, 'packs/riven-lands/assets/torch.ts');
      assert.equal(rivenTorch.family, 'props');
      assert.deepEqual(rivenTorch.catalog_source_ids, ['props/torch']);
      const rivenScene = inventory.scene_sources.find(
        (entry) => entry.source_path === 'packs/riven-lands/scenes/camp.ts',
      );
      assert.ok(rivenScene, 'riven camp scene entry is missing');
      assert.equal(rivenScene.id, 'camp');
      assert.equal(rivenScene.pack, 'riven-lands');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});
