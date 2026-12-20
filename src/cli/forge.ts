import { lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, type Browser, type Page } from 'playwright';
import { createServer } from 'vite';
import * as THREE from 'three';
import type {
  AnimationRequest,
  ClipInfo,
  CutoutsRequest,
  InspectRequest,
  SpritesRequest,
  ViewSpec,
  ViewsRequest,
} from '../render/page.js';
import type * as Pipeline from '../pipeline.js';
import type * as ClipCheck from '../clip-check.js';
import type * as Equip from '../equip.js';
import type * as EquipCheck from '../equip-check.js';
import { ROOT, assetPath, checkAssetName, listAssets } from '../pipeline.js';
import {
  ContainedPathError,
  assertContainedPath,
  removeFlatFolder,
  resolveSourcePack,
  sourcePackOutDir,
  type ResolvedSourcePack,
} from '../pack.js';
import { encodePngRgba } from '../png.js';
import { REDUCED_ERROR_SCALE, REDUCED_TEXTURE_SIZE } from '../asset.js';

const HELP = `forge — build and look at 3D assets

  pnpm forge list
  pnpm forge pack-paths                 print the paths of a source pack as JSON (no build, no browser)
  pnpm forge build   <asset>            mesh + export GLB, print stats (no browser)
  pnpm forge render  <asset> [options]  GLB + turnaround sheet to look at
  pnpm forge sprites <asset> [options]  GLB + pixel-art sprite frames (add --clip for animated sheets)
  pnpm forge animate <asset> [options]  GLB + animation review strips and GIFs
  pnpm forge cutout  <asset> --out <dir> [options]
                                        transparent cut-out PNGs for a 2D compositor (see cutout options)
  pnpm forge all     <asset>            render + sprites + every animation (strips and sprite sheets)
  pnpm forge inspect <asset>            numbers instead of pictures: visibility per part, silhouette,
                                        values, colors, ground contact, floating parts
  pnpm forge check   <asset>            clip clearance: does a held weapon, shield, or staff pass
                                        through the head (fails) or the body (reported) in any clip?
                                        Does any clip sink below the ground (fails)?
                                        --clip attack,victory  --fps 60 (no browser)
                                        An equipment piece (an equip block) is checked worn on
                                        avatar-base instead: show-through, gap, and clip clearance

render options
  --views front,three-quarter,side,back,top,back-three-quarter  (default: first four)
  --views front-level,side-level   level views (no tilt): the camera looks straight at the asset
  --size 512           pixels per view
  --ref / --no-ref     show the asset's reference image above the views (default: on if set)
  --focus x,y,z,r      zoom every view on a sphere (world meters), e.g. the face
  --az 30 --el 10      add one custom view
  --bg '#aeb3ba'       background color; none = transparent views (the ground shadow stays, semi-transparent)
  --ortho              level orthographic frame: one scale (pixels per meter) for every view
  --flat               the flat pass: every mesh unlit in its own colour, no ground, no tone
                       mapping; writes out/<name>/flat/<view>.png and leaves views/ alone
                       (needs --fast and --bg none)

sprite options
  --size 128  --dirs 8|4|1  --elevation 30  --colors 0 (palette size, 0 = full color)
  --outline none|dark|black  --ss 4 (supersample)  --margin 0.06
  --clip walk|all      animated sprite sheet (rows = directions, columns = frames) and GIF;
                       a comma list (idle,walk,run) renders the clips the asset has
  --ppm 64             fixed pixels per meter (a game sprite set at one scale; the cell fits the asset)
  --cell               one cell for the listed clips: every frame of every --clip fits the --size
                       cell, at one scale and one pivot (a game that swaps clips in one frame box);
                       with --dirs 1 the cell fits the S view only, so the sprite is larger
  --into dir           write the sprites to dir/ instead of out/<asset>/sprites/

cutout options
  --out dir            delivery folder: <dir>/<asset>/<view>.png and <dir>/manifest.json (required)
  --views front,three-quarter,side   named views (default: those three)
  --ppm 900            pixels per meter at the standing plane x = 0, z = 0 (one scale for every asset)
  --canvas 1024x1200   canvas size; the ground origin lands at column width / 2, row height - margin
  --el 0               camera elevation in degrees (default 0: feet stay on the foot row; a
                       look-down view drops the near edge below it, and the folder records the
                       elevation in its manifest)
  --margin 16          pixels between the ground origin and the bottom edge (and the top limit)
  --clip walk --at 0.3 pose of a clip at a time in seconds; --stem walk-03 names the file
  --hide-sing          hide the singing-face bodies (eyelids, open mouth): the gesture
                       clips never pose their bones, and the lid discs poke through
                       the hair in back views (the song page keeps them)
  --ss 3               supersample factor (straight alpha, soft edges, no shadow, no background)

animation options
  --clip walk          one clip (default: all clips)
  --frames 8           poses in the review strip and in animated sprite sheets
  --views three-quarter,side   rows of the review strip

common
  --pack id            source pack: chibi-quest (default), or packs/<id>/ with outputs in out/<id>/<asset>/
  --preset name|all    a color preset of the asset (its presets): render.<name>.png, or
                       sprites/presets/<name>/ (forge all bakes every preset's sprites);
                       render --preset all writes the default and every preset in one build
  --fast               skip UV unwrap and texture baking (vertex colors; about 3x faster)
  --texture 2048       atlas size (default: the asset's texture.size, else 1024; 0 = off)
  --watch              keep running; rebuild and re-render when a file changes
  --wear a,b           dress a base (avatar-base) in equipment pieces (assets with an equip block);
                       the outputs go to out/<base>+<a>+<b>/
  --reduced            the reduced output pass of the avatar pack: a 512 px atlas and 4x the
                       reduction error; the outputs go to out/<name>+reduced/
  --capped             build the capped hair (a hair style or the base under a head piece that
                       keeps the hair); the outputs go to out/<name>+capped/
  --tucked             build the tucked hair (the cap only, under a head piece that covers the
                       nape or the cheeks); the outputs go to out/<name>+tucked/
`;

const NAMED_VIEWS: Record<string, Omit<ViewSpec, 'name' | 'focus'>> = {
  front: { azimuth: 0, elevation: 8 },
  'three-quarter': { azimuth: 35, elevation: 12 },
  side: { azimuth: 90, elevation: 6 },
  back: { azimuth: 180, elevation: 8 },
  'back-three-quarter': { azimuth: 215, elevation: 12 },
  top: { azimuth: 25, elevation: 55 },
  // Level views: no tilt, for a measured comparison between the front and the side.
  'front-level': { azimuth: 0, elevation: 0 },
  'side-level': { azimuth: 90, elevation: 0 },
};

/** Every command of the CLI. The list command and pack-paths read no asset. */
const COMMANDS = [
  'list',
  'pack-paths',
  'build',
  'render',
  'sprites',
  'animate',
  'all',
  'inspect',
  'check',
  'cutout',
];

/** The commands that render named views, so their view names can be checked before the build. */
const VIEW_COMMANDS = ['render', 'all', 'animate', 'inspect', 'cutout'];

const T0 = performance.now();
const phase = (label: string) => {
  if (process.env.FORGE_DEBUG) console.log(`[${Math.round(performance.now() - T0)} ms] ${label}`);
};

async function main(): Promise<void> {
  phase('cli start');
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      views: { type: 'string' },
      size: { type: 'string' },
      ref: { type: 'boolean' },
      'no-ref': { type: 'boolean' },
      focus: { type: 'string' },
      az: { type: 'string' },
      el: { type: 'string' },
      bg: { type: 'string' },
      ortho: { type: 'boolean' },
      flat: { type: 'boolean' },
      dirs: { type: 'string' },
      elevation: { type: 'string' },
      colors: { type: 'string' },
      outline: { type: 'string' },
      ss: { type: 'string' },
      margin: { type: 'string' },
      watch: { type: 'boolean' },
      fast: { type: 'boolean' },
      texture: { type: 'string' },
      clip: { type: 'string' },
      fps: { type: 'string' },
      frames: { type: 'string' },
      preset: { type: 'string' },
      ppm: { type: 'string' },
      out: { type: 'string' },
      canvas: { type: 'string' },
      stem: { type: 'string' },
      at: { type: 'string' },
      'hide-sing': { type: 'boolean' },
      cell: { type: 'boolean' },
      into: { type: 'string' },
      pack: { type: 'string' },
      wear: { type: 'string' },
      capped: { type: 'boolean' },
      tucked: { type: 'boolean' },
      reduced: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [command, name] = positionals;
  if (!command || values.help) {
    console.log(HELP);
    return;
  }
  if (!COMMANDS.includes(command)) throw new Error(`Unknown command '${command}'.\n${HELP}`);
  // The pack is resolved before any command reads an asset and before the server starts, so a
  // pack error costs no build and wins over an asset name error.
  const pack = resolveSourcePack(values.pack);
  // The output root of the pack is an implicit root: a real folder inside the repository.
  const outputRoot: GuardRoot = { dir: pack.outDir, repoRoot: pack.rootDir };
  if (command === 'list') {
    for (const a of listAssets(pack)) console.log(a);
    return;
  }
  if (command === 'pack-paths') {
    // The count of the positionals decides: an empty string is still an extra positional.
    if (positionals.length > 1) throw new Error('pack-paths takes no asset name.');
    console.log(JSON.stringify(packPaths(pack), null, 2));
    return;
  }
  if (!name) throw new Error(`Usage: pnpm forge ${command} <asset>`);
  if (command === 'cutout' && !values.out)
    throw new Error('Usage: ./forge cutout <asset> --out <dir> [options]');
  // The flat pass measures colours: it needs the vertex colours of a fast build and a
  // transparent background, so both are required before the build starts.
  if (values.flat && (values.fast !== true || values.bg !== 'none'))
    throw new Error('--flat needs --fast and --bg none');
  const file = assetPath(name, pack);
  const wear = values.wear
    ? values.wear
        .split(',')
        .map((w) => w.trim())
        .filter(Boolean)
    : [];
  // The worn pieces join the output name, so their names are checked before it is built.
  for (const w of wear) checkAssetName(w);
  if (wear.length > 0 && command === 'check')
    throw new Error('check takes no --wear: run `forge check <piece>` for each piece.');
  // The view names are checked before the build: an unknown view costs no build and prints one line.
  if (VIEW_COMMANDS.includes(command)) checkViewNames(viewNamesOf(command, values), command === 'cutout');
  // A base in equipment (or the capped hair) writes beside the base, never over its outputs.
  const outName = [
    name,
    ...wear,
    ...(values.capped ? ['capped'] : []),
    ...(values.tucked ? ['tucked'] : []),
    ...(values.reduced ? ['reduced'] : []),
  ].join('+');
  // A linked output folder is never written through: the check runs before the build. A pack other
  // than the default pack always runs it; the default pack runs it for the flat pass, as before.
  if (values.flat || !pack.isDefault) checkOutputFolder(pack, sourcePackOutDir(pack, outName));

  const server = await createServer({
    root: ROOT,
    // No config file: the CLI only serves the render page, and loading vite.config.ts would write
    // a bundled copy into node_modules (read-only in benchmark containers).
    configFile: false,
    ...(process.env.FORGE_VITE_CACHE ? { cacheDir: process.env.FORGE_VITE_CACHE } : {}),
    logLevel: 'error',
    // Scan only the render page for dependencies. The default scans every *.html under the root,
    // including the trial workspaces under bench/runs (a symlink to thousands of repo copies).
    optimizeDeps: { entries: ['render.html'] },
    server: {
      port: 5400 + Math.floor(Math.random() * 400),
      strictPort: false,
      hmr: false,
      // One-shot commands need no file watcher. Several forge runs at once (and the thousands of
      // files under bench/) otherwise use up the system's inotify watches (ENOSPC).
      watch: values.watch
        ? { ignored: ['**/bench/**', '**/out/**', '**/node_modules/**', '**/.git/**'] }
        : null,
    },
  });
  phase('vite server created');
  let browser: Browser | null = null;
  let page: Page | null = null;
  const needsBrowser = command !== 'build' && command !== 'check';
  try {
    if (needsBrowser) {
      await server.listen();
      phase('vite listening');
      const url = server.resolvedUrls?.local[0];
      if (!url) throw new Error('Could not start the render server.');
      // Use the real GPU when there is one; FORGE_GL=software forces the SwiftShader fallback.
      const gpuArgs =
        process.env.FORGE_GL === 'software'
          ? ['--enable-unsafe-swiftshader']
          : ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
      browser = await chromium.launch({ args: gpuArgs });
      phase('chromium launched');
      page = await browser.newPage();
      page.on('pageerror', (e) => console.error(`[page] ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error') console.error(`[page] ${m.text()}`);
      });
      // Generous limits: under heavy load (several builds at once) the first page transform
      // took longer than Playwright's default 30 s, and the whole build failed.
      await page.goto(`${url}render.html`, { timeout: 180_000 });
      await page.waitForFunction(() => window.forge?.ready === true, undefined, { timeout: 180_000 });
      phase('render page ready');
    }

    // The socket table of a non-default pack, loaded once per run: only for an asset with an equip
    // block, a check of a piece, or --wear. The pack id and the path are checked inside socketTableOf.
    let socketTable: Awaited<ReturnType<typeof Equip.socketTableOf>> | undefined;
    const loadSocketTable = async () => {
      if (pack.isDefault) return undefined;
      const equipModule = (await server.ssrLoadModule('/src/equip.ts')) as typeof Equip;
      socketTable ??= await equipModule.socketTableOf(pack, (path) => server.ssrLoadModule(path));
      return socketTable;
    };
    const run = async () => {
      const t0 = performance.now();
      const pipeline = (await server.ssrLoadModule('/src/pipeline.ts')) as typeof Pipeline;
      phase('pipeline loaded');
      if (command === 'check') {
        const checker = (await server.ssrLoadModule('/src/clip-check.ts')) as typeof ClipCheck;
        const def = pipeline.checkDefinition(await server.ssrLoadModule(file), name, pack);
        if (def.equip) {
          // An equipment piece: the fit check, worn on the avatar base.
          const fit = (await server.ssrLoadModule('/src/equip-check.ts')) as typeof EquipCheck;
          const table = await loadSocketTable();
          const base = pipeline.checkDefinition(
            await server.ssrLoadModule(assetPath('avatar-base', pack)),
            'avatar-base',
            pack,
          );
          const report = await fit.checkEquip({ name, def }, base, {
            ...(table ? { sockets: table } : {}),
            ...(values.fps !== undefined ? { fps: num(values.fps, 60) } : {}),
            ...(values.clip !== undefined && values.clip !== 'all'
              ? { clips: String(values.clip).split(',') }
              : {}),
          });
          console.log(fit.formatEquipCheck(name, report));
          if (!report.ok) process.exitCode = 1;
          return;
        }
        const report = await checker.checkClips(def, {
          ...(values.fps !== undefined ? { fps: num(values.fps, 60) } : {}),
          ...(values.clip !== undefined && values.clip !== 'all'
            ? { clips: String(values.clip).split(',') }
            : {}),
        });
        console.log(checker.formatClipCheck(name, report));
        // The ground check needs the skinned mesh: a quick build without textures.
        const { result } = await pipeline.buildToGlb(def, file, 0);
        const ground = checker.checkGround(result.root, {
          ...(values.clip !== undefined && values.clip !== 'all'
            ? { clips: String(values.clip).split(',') }
            : {}),
        });
        console.log(checker.formatGround(ground));
        if (!report.ok || !ground.ok) process.exitCode = 1;
        return;
      }
      let built;
      try {
        const mod = await server.ssrLoadModule(file);
        const textureSize = values.fast
          ? 0
          : values.texture !== undefined
            ? num(values.texture, 1024)
            : values.reduced
              ? REDUCED_TEXTURE_SIZE
              : undefined;
        let def = pipeline.checkDefinition(mod, name, pack);
        const worn: { name: string; source: string; def: typeof def }[] = [];
        for (const w of wear) {
          const source = assetPath(w, pack);
          worn.push({
            name: w,
            source,
            def: pipeline.checkDefinition(await server.ssrLoadModule(source), w, pack),
          });
        }
        const table = def.equip || worn.length > 0 ? await loadSocketTable() : undefined;
        if (worn.length > 0)
          def = ((await server.ssrLoadModule('/src/equip.ts')) as typeof Equip).wearAsset(def, worn, table);
        built = await pipeline.buildToGlb(
          def,
          file,
          textureSize,
          worn.map(({ name: n, source }) => ({ name: n, source })),
          values.tucked ? { capHair: true, tuckHair: true } : values.capped ? { capHair: true } : undefined,
          values.reduced ? REDUCED_ERROR_SCALE : undefined,
          table,
        );
      } catch (error) {
        server.ssrFixStacktrace(error as Error);
        throw error;
      }
      const { result, glb } = built;
      const out = sourcePackOutDir(pack, outName);
      mkdirGuarded(outputRoot, out);
      const glbPath = join(out, `${name}.glb`);
      writeGuarded(outputRoot, glbPath, glb);
      writeGuarded(outputRoot, join(out, 'stats.json'), JSON.stringify(result.stats, null, 2));
      const atlas = result.root.userData.forgeTextures as
        | {
            baseColor: Uint8Array;
            normal: Uint8Array;
            orm: Uint8Array;
            tintMask?: Uint8Array;
            presets?: Record<string, Uint8Array>;
          }
        | undefined;
      rmGuarded(outputRoot, join(out, 'textures'), { recursive: true, force: true });
      if (atlas) {
        mkdirGuarded(outputRoot, join(out, 'textures'));
        writeGuarded(outputRoot, join(out, 'textures', 'baseColor.png'), atlas.baseColor);
        writeGuarded(outputRoot, join(out, 'textures', 'normal.png'), atlas.normal);
        writeGuarded(outputRoot, join(out, 'textures', 'orm.png'), atlas.orm);
        // Color variants: the tint mask (R, G, B, A = the asset's slots in order) and one
        // recolored base color atlas per preset.
        if (atlas.tintMask) writeGuarded(outputRoot, join(out, 'textures', 'tint-mask.png'), atlas.tintMask);
        for (const [preset, image] of Object.entries(atlas.presets ?? {}))
          writeGuarded(outputRoot, join(out, 'textures', `baseColor.${preset}.png`), image);
      }
      if (values.preset && values.preset !== 'all' && !atlas?.presets?.[values.preset])
        throw new Error(
          atlas?.presets
            ? `No preset '${values.preset}'. Presets: ${Object.keys(atlas.presets).join(', ') || '(none)'}.`
            : `--preset needs a textured build with color variants (drop --fast; add variants and presets to the asset).`,
        );
      const buildMs = Math.round(performance.now() - t0);
      printStats(result.stats, buildMs, glbPath, glb.length);

      if (!page) return;
      const pg = page;
      await pg.unrouteAll();
      await page.route(
        (u) => u.pathname === '/__forge/asset.glb',
        (r) => r.fulfill({ body: Buffer.from(glb), contentType: 'model/gltf-binary' }),
      );
      await page.route(
        (u) => u.pathname.startsWith('/__forge/preset/'),
        (r) => {
          const preset = decodeURIComponent(
            new URL(r.request().url()).pathname.slice('/__forge/preset/'.length).replace(/\.png$/, ''),
          );
          const image = atlas?.presets?.[preset];
          return image
            ? r.fulfill({ body: Buffer.from(image), contentType: 'image/png' })
            : r.fulfill({ status: 404, body: 'no such preset' });
        },
      );
      const def = (await server.ssrLoadModule(file)).default as { reference?: string };
      const useRef = values['no-ref'] !== true && def.reference !== undefined && wear.length === 0;
      if (useRef) {
        const refFile = join(ROOT, def.reference!);
        await page.route(
          (u) => u.pathname === '/__forge/reference',
          (r) =>
            r.fulfill({
              body: readFileSync(refFile),
              contentType: extname(refFile) === '.png' ? 'image/png' : 'image/jpeg',
            }),
        );
      }

      if (command === 'render' || command === 'all') {
        // --preset all (and forge all): the default turnaround and one per preset, from one build.
        const looks: (string | undefined)[] =
          values.preset === 'all' || command === 'all'
            ? [undefined, ...Object.keys(atlas?.presets ?? {})]
            : [values.preset];
        for (const preset of looks) {
          const t1 = performance.now();
          const req: ViewsRequest = {
            glbUrl: `/__forge/asset.glb?t=${Date.now()}`,
            views: viewList(values),
            size: num(values.size, 512),
            background: values.bg ?? '#aeb3ba',
            title: preset ? `${outName} · ${preset}` : outName,
            ...(useRef ? { referenceUrl: `/__forge/reference?t=${Date.now()}` } : {}),
            ...(preset ? { preset } : {}),
            ...(values.ortho ? { ortho: true } : {}),
            ...(values.flat ? { flat: true } : {}),
          };
          const res = await page.evaluate((r) => window.forge.renderViews(r), req);
          if (values.flat) {
            // The flat pass writes its own folder and leaves the lit views alone.
            const flatDir = preset ? join(out, 'flat', 'presets', preset) : join(out, 'flat');
            if (!preset) removeFlatFolder(join(out, 'flat'), pack.outDir, pack.rootDir);
            mkdirGuarded(outputRoot, flatDir);
            for (const [view, data] of Object.entries(res.views))
              writePng(outputRoot, join(flatDir, `${view}.png`), data);
            console.log(
              `flat     ${rel(flatDir)}/  (${Object.keys(res.views).length} views, ${Math.round(performance.now() - t1)} ms)`,
            );
            continue;
          }
          // A color preset's turnaround goes beside the default one: render.<preset>.png, and its
          // views in views/presets/<preset>/.
          const sheetFile = preset ? `render.${preset}.png` : 'render.png';
          const viewDir = preset ? join(out, 'views', 'presets', preset) : join(out, 'views');
          if (!preset) rmGuarded(outputRoot, join(out, 'views'), { recursive: true, force: true });
          mkdirGuarded(outputRoot, viewDir);
          for (const [view, data] of Object.entries(res.views))
            writePng(outputRoot, join(viewDir, `${view}.png`), data);
          writePng(outputRoot, join(out, sheetFile), res.sheet);
          console.log(`render   ${rel(join(out, sheetFile))}  (${Math.round(performance.now() - t1)} ms)`);
        }
      }
      const clipInfoOf = (clip: string): ClipInfo | undefined => {
        const c = result.root.animations.find((a) => a.name === clip);
        const u = c?.userData as { loop?: boolean; dig?: number } | undefined;
        return u ? { loop: u.loop ?? true, dig: u.dig ?? 0 } : undefined;
      };
      if (command === 'cutout') {
        const t1 = performance.now();
        const [cw, ch] = (values.canvas ?? '1024x1200').split('x').map((v) => Math.round(Number(v)));
        if (!cw || !ch || cw < 16 || ch < 16)
          throw new Error(`--canvas needs WIDTHxHEIGHT, got '${values.canvas}'.`);
        const ppm = num(values.ppm, 900);
        const margin = num(values.margin, 16);
        const clipName = values.clip && values.clip !== 'all' ? values.clip : undefined;
        if (values.clip === 'all' || values.clip?.includes(','))
          throw new Error('--clip takes one clip name for a cut-out.');
        const at = num(values.at, 0);
        const stem = values.stem ?? (clipName ? `${clipName}-${at}` : undefined);
        const viewNames = parseViewList(
          String(values.views ?? (stem ? 'front' : 'front,three-quarter,side')),
        );
        // Elevation 0 (or --el): the feet stay on the foot row; a look-down shifts the near edge
        // below it, so the folder records its elevation for the compositor and for the checker.
        const elevation = values.el !== undefined ? num(values.el, 0) : 0;
        const views = viewNames.map((v) => {
          const spec = isNamedView(v) ? NAMED_VIEWS[v] : undefined;
          if (!spec) throw new Error(`Unknown view '${v}'. Views: ${Object.keys(NAMED_VIEWS).join(', ')}.`);
          return { name: v, azimuth: spec.azimuth, elevation };
        });
        const root = resolve(values.out!);
        const manifestPath = join(root, 'manifest.json');
        let manifest: {
          ppm?: number;
          canvas?: number[];
          elevation?: number;
          footPoint?: unknown;
          files?: Record<string, boolean>;
          [k: string]: unknown;
        } = {};
        try {
          manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
        } catch {
          /* no manifest yet */
        }
        if (
          manifest.ppm !== undefined &&
          (manifest.ppm !== ppm || manifest.canvas?.[0] !== cw || manifest.canvas?.[1] !== ch)
        )
          throw new Error(
            `${rel(manifestPath)} has ppm ${manifest.ppm} and canvas ${manifest.canvas?.join('x')}: one folder keeps one scale. Use the same options or a new folder.`,
          );
        if (manifest.elevation !== undefined && manifest.elevation !== elevation)
          throw new Error(
            `${rel(manifestPath)} has camera elevation ${manifest.elevation}: one folder keeps one elevation. Use the same options or a new folder.`,
          );
        const req: CutoutsRequest = {
          glbUrl: `/__forge/asset.glb?t=${Date.now()}`,
          views,
          ppm,
          width: cw,
          height: ch,
          margin,
          supersample: num(values.ss, 3),
          ...(clipName
            ? { clip: clipName, at, ...(clipInfoOf(clipName) ? { clipInfo: clipInfoOf(clipName)! } : {}) }
            : {}),
          ...(values.preset && values.preset !== 'all' ? { preset: values.preset } : {}),
          ...(values['hide-sing'] === true ? { hideSing: true } : {}),
        };
        const res = await page.evaluate((r) => window.forge.renderCutouts(r), req);
        const dir = join(root, outName);
        mkdirGuarded({ dir: root }, dir);
        const files = manifest.files ?? {};
        for (const [view, b64] of Object.entries(res.views)) {
          const fileStem = stem ? (views.length > 1 ? `${stem}-${view}` : stem) : view;
          writeGuarded(
            { dir: root },
            join(dir, `${fileStem}.png`),
            encodePngRgba(cw, ch, Buffer.from(b64, 'base64')),
          );
          files[`${outName}/${fileStem}`] = true;
          console.log(`cutout   ${rel(join(dir, `${fileStem}.png`))}`);
        }
        manifest = {
          ...manifest,
          ppm,
          canvas: [cw, ch],
          elevation,
          footPoint: { col: cw / 2, row: ch - margin },
          files,
        };
        writeGuarded({ dir: root }, manifestPath, JSON.stringify(manifest, null, 2) + '\n');
        console.log(
          `cutout   ${rel(manifestPath)}  (${ppm} px/m, ${cw}x${ch}, ss ${res.supersample}, ${Math.round(performance.now() - t1)} ms)`,
        );
        return;
      }
      const clips = await page.evaluate(
        (u) => window.forge.listClips(u),
        `/__forge/asset.glb?t=${Date.now()}`,
      );
      const wanted = (all: boolean): string[] => {
        if (values.clip === undefined || values.clip === 'all') return all ? clips.map((c) => c.name) : [];
        // A comma list: the clips this asset has (a game sprite set asks every model for one list).
        if (values.clip.includes(',')) {
          const asked = values.clip
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean);
          const missing = asked.filter((c) => !clips.some((x) => x.name === c));
          if (missing.length) console.log(`clips    ${name} has no ${missing.join(', ')} (skipped)`);
          return asked.filter((c) => !missing.includes(c));
        }
        if (!clips.some((c) => c.name === values.clip))
          throw new Error(
            `No animation '${values.clip}'. Clips: ${clips.map((c) => c.name).join(', ') || '(none)'}.`,
          );
        return [values.clip];
      };
      const frameCount = num(values.frames, 8);
      // The clip options a GLB loses (a one-shot clip's last frame; a clip that digs into the floor).
      const clipInfo = (clip: string): ClipInfo | undefined => {
        const c = result.root.animations.find((a) => a.name === clip);
        const u = c?.userData as { loop?: boolean; dig?: number } | undefined;
        return u ? { loop: u.loop ?? true, dig: u.dig ?? 0 } : undefined;
      };

      const sprites = async (
        clip: string | null,
        preset: string | undefined = values.preset === 'all' ? undefined : values.preset,
      ) => {
        const t2 = performance.now();
        const size = command === 'all' ? 128 : num(values.size, 128);
        const req: SpritesRequest = {
          glbUrl: `/__forge/asset.glb?t=${Date.now()}`,
          size,
          directions: num(values.dirs, 8) as 1 | 4 | 8,
          elevation: num(values.elevation, 30),
          supersample: num(values.ss, 4),
          colors: num(values.colors, 0),
          outline: (values.outline ?? 'dark') as SpritesRequest['outline'],
          margin: num(values.margin, 0.06),
          ...(values.ppm ? { ppm: num(values.ppm, 64) } : {}),
          ...(clip
            ? { clip, frames: frameCount, ...(clipInfo(clip) ? { clipInfo: clipInfo(clip)! } : {}) }
            : {}),
          ...(preset ? { preset } : {}),
          ...(values.cell && clip
            ? { fit: wanted(true).map((c) => ({ clip: c, ...(clipInfo(c) ? { info: clipInfo(c)! } : {}) })) }
            : {}),
        };
        const res = await pg.evaluate((r) => window.forge.renderSprites(r), req);
        // A color preset's sprites go to sprites/presets/<preset>/, in the same layout.
        const root = values.into ? resolve(values.into) : join(out, 'sprites');
        // The guard starts at the explicit --into folder, or at the output root: sprites/ itself is checked.
        const guardRoot = values.into ? { dir: root } : outputRoot;
        const base = preset ? join(root, 'presets', preset) : root;
        const dir = clip ? join(base, clip) : base;
        if (clip) rmGuarded(guardRoot, dir, { recursive: true, force: true });
        else
          for (const f of ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE', 'sheet', 'preview'])
            rmGuarded(guardRoot, join(dir, `${f}.png`), { force: true });
        mkdirGuarded(guardRoot, dir);
        for (const [d, data] of Object.entries(res.frames)) writePng(guardRoot, join(dir, `${d}.png`), data);
        writePng(guardRoot, join(dir, 'sheet.png'), res.sheet);
        writePng(guardRoot, join(dir, 'preview.png'), res.preview);
        if (res.gif) writeGuarded(guardRoot, join(dir, `${clip}.gif`), Buffer.from(res.gif, 'base64'));
        writeGuarded(
          guardRoot,
          join(dir, 'metrics.json'),
          JSON.stringify(
            {
              size: res.cell,
              clip,
              pivot: res.pivot,
              ...(values.ppm ? { ppm: num(values.ppm, 64) } : {}),
              elevation: num(values.elevation, 30),
              directions: num(values.dirs, 8),
              frames: clip ? frameCount : 1,
              metrics: res.metrics,
              palette: res.palette,
            },
            null,
            2,
          ),
        );
        console.log(`sprites  ${rel(join(dir, 'preview.png'))}  (${Math.round(performance.now() - t2)} ms)`);
        if (!clip) {
          const sizes = Object.entries(res.metrics)
            .map(([d, m]) => `${d} ${m ? `${m.width}x${m.height}` : 'EMPTY'}`)
            .join('  ');
          console.log(`         occupied: ${sizes}`);
        }
      };

      const animate = async (clip: string) => {
        const t3 = performance.now();
        const req: AnimationRequest = {
          glbUrl: `/__forge/asset.glb?t=${Date.now()}`,
          clip,
          frames: frameCount,
          views: viewList(values.views ? values : { ...values, views: 'three-quarter,side' }),
          size: 320,
          background: values.bg ?? '#aeb3ba',
          gifSize: 400,
          ...(clipInfo(clip) ? { clipInfo: clipInfo(clip)! } : {}),
        };
        const res = await pg.evaluate((r) => window.forge.renderAnimation(r), req);
        const dir = join(out, 'anim');
        mkdirGuarded(outputRoot, dir);
        writePng(outputRoot, join(dir, `${clip}.png`), res.strip);
        if (res.gif) writeGuarded(outputRoot, join(dir, `${clip}.gif`), Buffer.from(res.gif, 'base64'));
        console.log(
          `animate  ${rel(join(dir, `${clip}.png`))}  + .gif  (${res.duration.toFixed(2)} s clip, ${Math.round(performance.now() - t3)} ms)`,
        );
      };

      if (command === 'inspect') {
        const req: InspectRequest = {
          glbUrl: `/__forge/asset.glb?t=${Date.now()}`,
          views: viewList(values.views ? values : { ...values, views: 'front,three-quarter,side,back,top' }),
          size: 256,
        };
        const res = await pg.evaluate((r) => window.forge.inspectAsset(r), req);
        const text = inspectionReport(name, result, res);
        writeGuarded(outputRoot, join(out, 'inspect.md'), text);
        writeGuarded(outputRoot, join(out, 'inspect.json'), JSON.stringify(res, null, 2));
        console.log(text);
      }
      if (command === 'sprites') {
        const list = values.clip === undefined ? [null] : wanted(true);
        const looks =
          values.preset === 'all' ? [undefined, ...Object.keys(atlas?.presets ?? {})] : [undefined];
        for (const look of looks) for (const c of list) await (look ? sprites(c, look) : sprites(c));
      }
      if (command === 'animate') {
        const list = wanted(true);
        if (list.length === 0)
          throw new Error(`'${name}' has no animations. Add k.skeleton() and k.animation().`);
        for (const c of list) await animate(c);
      }
      if (command === 'all') {
        await sprites(null);
        for (const c of wanted(true)) {
          await animate(c);
          await sprites(c);
        }
        // Every color preset gets its own sprite set (static and every clip).
        for (const preset of Object.keys(atlas?.presets ?? {})) {
          await sprites(null, preset);
          for (const c of wanted(true)) await sprites(c, preset);
        }
      }
    };

    await runSafely(run);
    if (values.watch) {
      console.log(`watching ${relative(pack.rootDir, pack.assetsDir)}/ and src/ … (Ctrl+C to stop)`);
      let timer: NodeJS.Timeout | null = null;
      let busy = false;
      server.watcher.add(pack.assetsDir);
      server.watcher.on('change', (f) => {
        if (!f.endsWith('.ts')) return;
        if (timer) clearTimeout(timer);
        timer = setTimeout(async () => {
          if (busy) return;
          busy = true;
          console.log(`\nchanged ${rel(f)}`);
          await runSafely(run);
          busy = false;
        }, 150);
      });
      await new Promise(() => {});
    }
  } finally {
    if (!values.watch) {
      await browser?.close();
      phase('browser closed');
      await server.close();
      phase('server closed');
    }
  }
}

async function runSafely(run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (error) {
    const e = error as Error;
    // A refusal of the output guard is one line, with no stack trace.
    if (e instanceof OutputRefusal) {
      console.error(e.message);
      process.exitCode = 1;
      return;
    }
    console.error(`\nBUILD FAILED: ${e.message}`);
    if (e.stack)
      console.error(
        e.stack
          .split('\n')
          .filter((l) => !l.includes('node_modules'))
          .slice(1, 8)
          .join('\n'),
      );
    process.exitCode = 1;
  }
}

/**
 * The members of a --views list: split on the comma, each member trimmed, and the empty members
 * dropped. A trailing or doubled comma names the same views as the list without it.
 */
function parseViewList(list: string): string[] {
  return list
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

/**
 * The view list of a command: the --views list, or the command default. Every command reads its
 * list from here, so the preflight and the render agree.
 */
function viewListSource(command: string, values: Record<string, unknown>): string {
  if (command === 'animate') return values.views ? String(values.views) : 'three-quarter,side';
  if (command === 'inspect') return values.views ? String(values.views) : 'front,three-quarter,side,back,top';
  if (command === 'cutout') {
    const clipName = values.clip && values.clip !== 'all' ? String(values.clip) : undefined;
    const stem = values.stem ?? (clipName ? 'cutout' : undefined);
    return String(values.views ?? (stem ? 'front' : 'front,three-quarter,side'));
  }
  return typeof values.views === 'string' ? values.views : 'front,three-quarter,side,back';
}

/** The named views of a command, with the empty members dropped. */
function viewNamesOf(command: string, values: Record<string, unknown>): string[] {
  return parseViewList(viewListSource(command, values));
}

/** A view of the table itself: an inherited member such as `constructor` is no view. */
function isNamedView(name: string): boolean {
  return Object.prototype.hasOwnProperty.call(NAMED_VIEWS, name);
}

/**
 * The known view names, or one error line that names the unknown view and the known list. A
 * command that accepts an empty list (the cut-out) keeps it; the others refuse it.
 */
function checkViewNames(names: readonly string[], allowEmpty: boolean): void {
  for (const name of names) {
    if (!isNamedView(name))
      throw new Error(`Unknown view '${name}'. Known: ${Object.keys(NAMED_VIEWS).join(', ')}`);
  }
  if (names.length === 0 && !allowEmpty)
    throw new Error(`Unknown view ''. Known: ${Object.keys(NAMED_VIEWS).join(', ')}`);
}

/**
 * A linked output folder is never written through. The check runs before the build, and it never
 * follows a link. It is the guard of Forge (`assertContainedPath`) over the complete path from the
 * repository root to the flat folder: out/, the output root of the pack, the folder of the asset run,
 * and its flat folder. A link, or a file in the place of a folder, ends the run with one error line.
 */
function checkOutputFolder(pack: ResolvedSourcePack, out: string): void {
  try {
    assertContainedPath(join(out, 'flat'), pack.rootDir, {
      kind: 'directory',
      missing: 'allow',
      repoRoot: pack.rootDir,
      rootLink: 'allow',
    });
  } catch (error) {
    if (!(error instanceof ContainedPathError)) throw error;
    if (error.reason === 'link') throw new Error(`output folder is a link: ${rel(error.path)}`);
    if (error.reason === 'type') throw new Error(`output path is not a folder: ${rel(error.path)}`);
    throw new Error(`output folder is outside the repository: ${rel(error.path)}`);
  }
}

/** The resolved paths of a pack as repository-relative POSIX paths, in the order of the contract. */
function packPaths(pack: ResolvedSourcePack): Record<string, string | boolean | null> {
  const posix = (path: string) => relative(pack.rootDir, path).split(sep).join('/');
  return {
    id: pack.id,
    isDefault: pack.isDefault,
    assetsDir: posix(pack.assetsDir),
    partsDir: posix(pack.partsDir),
    scenesDir: posix(pack.scenesDir),
    outDir: posix(pack.outDir),
    reviewsFile: posix(pack.reviewsFile),
    avatarCatalogFile: posix(pack.avatarCatalogFile),
    manifestFile: pack.manifestFile === null ? null : posix(pack.manifestFile),
  };
}

function viewList(values: Record<string, unknown>): ViewSpec[] {
  const names = parseViewList(viewListSource('render', values));
  let focus: ViewSpec['focus'];
  if (typeof values.focus === 'string') {
    const f = values.focus.split(',').map(Number);
    if (f.length !== 4 || f.some((v) => !Number.isFinite(v))) throw new Error('--focus needs x,y,z,radius');
    focus = { center: [f[0]!, f[1]!, f[2]!], radius: f[3]! };
  }
  const views: ViewSpec[] = names.map((n) => {
    const v = isNamedView(n) ? NAMED_VIEWS[n] : undefined;
    if (!v) throw new Error(`Unknown view '${n}'. Known: ${Object.keys(NAMED_VIEWS).join(', ')}`);
    return { name: n, ...v, ...(focus ? { focus } : {}) };
  });
  if (typeof values.az === 'string' || typeof values.el === 'string') {
    const azimuth = num(values.az as string | undefined, 0);
    const elevation = num(values.el as string | undefined, 10);
    views.push({ name: `az${azimuth} el${elevation}`, azimuth, elevation, ...(focus ? { focus } : {}) });
  }
  return views;
}

function printStats(stats: Pipeline.BuildStats, ms: number, glbPath: string, bytes: number): void {
  const s = stats.bounds.size;
  console.log(
    `${stats.name}: ${stats.triangles.toLocaleString()} triangles, ${s[0]} x ${s[1]} x ${s[2]} m, built in ${ms} ms`,
  );
  for (const b of stats.bodies)
    console.log(`  ${b.name.padEnd(22)} ${String(b.triangles).padStart(7)} tris  (${b.milliseconds} ms)`);
  if (stats.texture)
    console.log(
      `texture  ${stats.texture.size}x${stats.texture.size} atlas: base color, normal, occlusion/roughness/metal (${stats.texture.milliseconds} ms)`,
    );
  else console.log('texture  none (vertex colors)');
  console.log(`glb      ${rel(glbPath)}  (${Math.round(bytes / 1024)} KB)`);
}

/** The root of a guarded write. An implicit root has a repository root; an explicit root does not. */
interface GuardRoot {
  dir: string;
  repoRoot?: string;
}

/** A refusal of the output guard. The CLI prints its message as one line and exits with 1. */
class OutputRefusal extends Error {}

/**
 * The guard for a path that the CLI creates, overwrites, or deletes: `assertContainedPath`,
 * immediately before the operation. An existing link at the path or at any folder below the root is
 * refused with one error line, and nothing is written. An IMPLICIT root (the output root of the pack)
 * must be a real folder inside the repository: the check runs from the repository root, so a link at
 * `out/` or at `out/<pack>/`, or a real path outside the repository, is refused too. The destination
 * must also stay inside the output folder of the pack (`root.dir`), lexically and with no link below
 * it, so a path that leaves it for another folder of the repository is refused. An EXPLICIT root (the
 * folder of --out or --into, named by the user) may be anywhere, and may be a link: only the second
 * check applies, below it. A root that does not exist yet holds nothing to check.
 */
function guardPath(path: string, root: GuardRoot): void {
  // Two boundaries for an implicit root: the repository (no link from the repository root down, real
  // path inside it) and the output folder of the pack (the destination stays inside `root.dir`, with
  // no link below it). An explicit root has the second boundary only.
  const boundaries: { root: string; repoRoot?: string; outside: string }[] = [];
  if (root.repoRoot !== undefined)
    boundaries.push({
      root: root.repoRoot,
      repoRoot: root.repoRoot,
      outside: 'output folder is outside the repository',
    });
  boundaries.push({ root: root.dir, outside: 'output path is outside the output folder' });
  for (const boundary of boundaries) {
    try {
      assertContainedPath(path, boundary.root, {
        kind: 'any',
        missing: 'allow',
        rootLink: 'allow',
        ...(boundary.repoRoot !== undefined ? { repoRoot: boundary.repoRoot } : {}),
      });
    } catch (error) {
      if (!(error instanceof ContainedPathError)) throw error;
      if (error.reason === 'missing' && error.path === boundary.root) continue;
      if (error.reason === 'type') throw new OutputRefusal(`output path is not a folder: ${rel(error.path)}`);
      if (error.reason === 'escape') throw new OutputRefusal(`${boundary.outside}: ${rel(error.path)}`);
      throw new OutputRefusal(`output folder is a link: ${rel(error.path)}`);
    }
  }
}

function writeGuarded(root: GuardRoot, path: string, data: string | Uint8Array): void {
  guardPath(path, root);
  writeFileSync(path, data);
}

function mkdirGuarded(root: GuardRoot, dir: string): void {
  guardPath(dir, root);
  mkdirSync(dir, { recursive: true });
}

function rmGuarded(root: GuardRoot, path: string, options: { recursive?: boolean; force?: boolean }): void {
  guardPath(path, root);
  rmSync(path, options);
}

function writePng(root: GuardRoot, path: string, dataUrl: string): void {
  writeGuarded(root, path, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
}

function num(v: string | undefined, fallback: number): number {
  if (v === undefined) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`Expected a number, got '${v}'.`);
  return n;
}

const rel = (p: string) => relative(process.cwd(), p);

main().catch((error: unknown) => {
  console.error((error as Error).message);
  process.exit(1);
});

/** Readable text for `forge inspect`: what a picture would show, as numbers and warnings. */
function inspectionReport(
  name: string,
  result: { root: THREE.Object3D; stats: Pipeline.BuildStats },
  res: Awaited<ReturnType<typeof window.forge.inspectAsset>>,
): string {
  const lines: string[] = [];
  const warn: string[] = [];
  const s = result.stats;
  lines.push(`# Inspection: ${name}`, '');
  lines.push(
    `Size ${s.bounds.size.join(' x ')} m (x y z); ${s.triangles.toLocaleString()} triangles; lowest point y = ${s.bounds.min[1]} m.`,
  );
  if (Math.abs(s.bounds.min[1]) > 0.02)
    warn.push(
      `The asset does not stand on the ground: lowest point is y = ${s.bounds.min[1]} m (expected 0).`,
    );

  // Floating parts: a body whose box is more than 1 cm from every other body and above the ground.
  const boxes: { name: string; box: THREE.Box3 }[] = [];
  result.root.updateMatrixWorld(true);
  result.root.traverse((o) => {
    if (o instanceof THREE.Mesh) boxes.push({ name: o.name, box: new THREE.Box3().setFromObject(o) });
  });
  for (const a of boxes) {
    const grown = a.box.clone().expandByScalar(0.01);
    const touches = boxes.some((b) => b !== a && grown.intersectsBox(b.box)) || a.box.min.y < 0.02;
    if (!touches) warn.push(`Part '${a.name}' floats: it touches no other part and not the ground.`);
  }

  lines.push('', '## Silhouette per view (fractions of the frame)', '');
  lines.push('| view | width | height | coverage |', '|---|---|---|---|');
  for (const v of res.views)
    lines.push(`| ${v.view} | ${v.silhouette.width} | ${v.silhouette.height} | ${v.silhouette.coverage} |`);

  lines.push('', '## Visible share of the silhouette per part', '');
  lines.push(
    `| part | ${res.views.map((v) => v.view).join(' | ')} |`,
    `|---|${res.views.map(() => '---').join('|')}|`,
  );
  for (const b of res.bodies) {
    const shares = res.views.map((v) => v.bodies[b] ?? 0);
    lines.push(
      `| ${b} | ${shares.map((x) => (x === 0 ? '0 (hidden)' : `${Math.round(x * 1000) / 10}%`)).join(' | ')} |`,
    );
    if (shares.every((x) => x === 0))
      warn.push(`Part '${b}' is not visible from any view: it is buried inside another part.`);
    else if (Math.max(...shares) < 0.003)
      warn.push(`Part '${b}' is barely visible (under 0.3% of the silhouette in every view).`);
  }

  lines.push('', '## Values and colors (shaded render)', '');
  for (const v of res.views.slice(0, 1)) {
    lines.push(
      `Values: dark ${Math.round(v.values.dark * 100)}%, mid ${Math.round(v.values.mid * 100)}%, light ${Math.round(v.values.light * 100)}%.`,
    );
    lines.push(
      `Dominant colors: ${v.palette.map((p) => `${p.hex} ${Math.round(p.share * 100)}%`).join(', ')}.`,
    );
    if (v.values.mid > 0.85)
      warn.push('Almost everything is mid-value: the asset will look flat. Add darker and lighter areas.');
  }

  const front = res.views[0];
  const side = res.views.find((v) => v.view === 'side');
  if (front && side && side.silhouette.coverage < front.silhouette.coverage * 0.25)
    warn.push(
      'The side silhouette is very thin compared with the front: check that the side view still reads.',
    );

  lines.push('', '## Warnings', '');
  lines.push(...(warn.length ? warn.map((w) => `- ${w}`) : ['- none']));
  return lines.join('\n');
}
