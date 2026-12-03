/**
 * Paladin's Twin Soul in 2D (Phaser): the fallback for old phones and the renderer a player may
 * choose. The same core decides everything (../core) and the same driver plays the events
 * (../view/driver.ts); this view gives the driver a Phaser presentation on the same chapel as the 3D
 * view: the baked chapel, the paladin at the bottom center, six shades with their English words on
 * native buttons (../view/overlay.ts), the bolt, the dive, and the free souls beside the paladin.
 *
 * The Phaser buffer takes the size of the live layer, so one game px is one CSS px. The HUD band,
 * the prompt card, and the scene rect come from `computeLayout`, as in the 3D view.
 */
import type * as Phaser from 'phaser';
import { preloadAssetBindings, type PracticeInput } from '../../../apk3d/contracts/index.js';
import { AudioBus, installAudioUnlock, wireChibiSounds } from '../../../apk3d/audio/index.js';
import { SESSION_OPTIONS_DEFAULT, type Game2DContext } from '../../../apk3d/factory/index.js';
import { createI18n } from '../../../apk3d/i18n/catalog.js';
import { playerFigure } from '../../../apk3d/avatar/portrait-of.js';
import { banner, popup, readCanvasGeometry, registerSheetAnimations } from '../../../apk3d/view2d/index.js';
import { createTwinSoul, type TwinSoulCommand, type TwinSoulInput } from '../core/index.js';
import { FILES_2D } from '../manifest.js';
import strings from '../strings.en.js';
import { TwinSoulPlayer, type Presentation, type Sfx, type WaveShown } from '../view/driver.js';
import { type Layout } from '../view/layout.js';
import { ChapelOverlay } from '../view/overlay.js';
import { formationOf, SCENE_LAYOUT } from '../view/scene-layout.js';
import { BACKGROUND_FILE } from './projection.gen.js';
import { Backdrop2D, Piece2D } from './scene2d.js';

const SFX: Record<Sfx, string> = {
  reject: 'wrong',
  freed: 'correct',
  hit: 'hit',
  defeat: 'defeat',
  victory: 'victory',
  spawn: 'spawn',
};
const SHADE_COLORS: Record<string, number> = { specter: 0x9ad8ff, wraith: 0xc9a8ff, ghost: 0xe8f4ff };
const SHADE_MIN_PX = 46;
const SHADE_MAX_PX = 80;
const SOUL_PX = 26;
/** Soul slots: the pitch keeps a gap of at least 4 px between two boxes of the soul size. */
const SOUL_PITCH_PX = 31;
const SOUL_EDGE_PX = 12;
/** The feet stand above the bottom of the scene band by this share of its height (10 to 40 px): a strip of floor shows before the card. */
const floorMargin = (sceneHeight: number): number => Math.min(40, Math.max(10, sceneHeight * 0.06));

/** The input flow of the view as one machine: the player asks, the student answers, the events play. */
type Flow =
  | { kind: 'booting' }
  | { kind: 'asking'; resolve: (id: string) => void }
  | { kind: 'playing' }
  | { kind: 'done' };

interface ShadeView {
  id: string;
  term: string;
  kind: string;
  piece: Piece2D;
  state: 'standing' | 'faded' | 'diving';
  /** Extra offset in px (a dive or a scatter) added to the slot center. */
  lift: { x: number; y: number };
  slot: { x: number; y: number };
}

export interface TwinSoul2DTest {
  state(): unknown;
  size(): { width: number; height: number };
  busy(): boolean;
  dispatch(command: unknown): void;
  tick(): void;
  scene(): unknown;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function createGameConfig(ctx: Game2DContext): Readonly<Record<string, unknown>> {
  if (Array.isArray(ctx.input)) throw new Error('Paladin’s Twin Soul needs a practice input.');
  const story = ctx.input as PracticeInput;
  const i18n = ctx.i18n ?? createI18n([strings]).scope('paladinsTwinSoul');
  const t = i18n.scope('hud').t;
  const options = ctx.options ?? SESSION_OPTIONS_DEFAULT;
  const edition = ctx.edition;
  const seed = ctx.seed ?? Date.now() >>> 1;
  const needed = FILES_2D.filter((id) => edition.bindings[id]);
  const audio = ctx.audio ?? new AudioBus();
  wireChibiSounds(audio, ctx.soundBase, [
    'wrong',
    'correct',
    'hit',
    'defeat',
    'victory',
    'spawn',
    'tap',
    'whoosh',
  ]);
  const unlock = ctx.audio ? null : installAudioUnlock(audio);
  let frame: ((time: number) => void) | null = null;

  function preload(this: Phaser.Scene): void {
    preloadAssetBindings(this.load, edition, needed, ctx.resolveUrl);
  }

  function create(this: Phaser.Scene): void {
    const scene = this;
    const canvasParent = scene.game.canvas.parentElement ?? document.body;
    if (getComputedStyle(canvasParent).position === 'static') canvasParent.style.position = 'relative';
    for (const id of needed) registerSheetAnimations(scene.anims, edition, id);

    /** The buffer takes the size of the live layer, so one game px is one CSS px. */
    const resizeCanvas = (): void => {
      const rect = canvasParent.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width || scene.scale.width));
      const height = Math.max(1, Math.round(rect.height || scene.scale.height));
      if (scene.scale.width !== width || scene.scale.height !== height) scene.scale.resize(width, height);
      const style = scene.game.canvas.style;
      style.position = 'absolute';
      style.left = '0';
      style.top = '0';
      style.width = `${width}px`;
      style.height = `${height}px`;
      style.margin = '0';
      style.display = 'block';
    };
    resizeCanvas();

    const sim = createTwinSoul(story as TwinSoulInput, { seed, helper: options.helper });
    const backdrop = new Backdrop2D(scene, edition, BACKGROUND_FILE);

    // ---------------------------------------------------------------- the DOM layer and the machine
    let flow: Flow = { kind: 'booting' };
    let blocked = false;
    let player: TwinSoulPlayer | null = null;
    const pick = (id: string): void => {
      if (blocked || flow.kind !== 'asking') return;
      const { resolve } = flow;
      flow = { kind: 'playing' };
      resolve(id);
    };
    const overlay = new ChapelOverlay(canvasParent, { i18n, host: ctx.host, onPick: pick });

    // ---------------------------------------------------------------- actors
    // The student's launch avatar is the paladin (the kit's portrait figure); a session without one
    // shows the `avatar-base` sheet. A missing sheet or figure shows the kit's neutral figure.
    const launchFigure = playerFigure(ctx);
    const paladin = new Piece2D(
      scene,
      edition,
      launchFigure
        ? { kind: 'figure', figure: launchFigure }
        : { kind: 'sheet', model: 'avatar-base', clip: 'idle', color: 0xb8c4d6 },
      50,
      () => refresh(),
    );
    if (!launchFigure && paladin.source === 'neutral')
      ctx.diagnostic({
        level: 'warning',
        code: 'apk3d/avatar-fallback',
        message: 'The hero base did not load; the game shows a neutral figure in its place.',
        details: { hero: 'avatar-base' },
      });
    const paladinModel = (): string =>
      paladin.source === 'sheet'
        ? 'avatar-base'
        : paladin.source === 'figure'
          ? `figure:${options.avatar?.classId ?? 'avatar'}`
          : 'neutral-figure';
    let shades: ShadeView[] = [];
    const souls: Piece2D[] = [];
    let bolt: Piece2D | null = null;
    let boltAt: { x: number; y: number } | null = null;
    let diver: ShadeView | null = null;
    let sceneRect = { x: 0, y: 0, width: 1, height: 1 };

    const tween = (ms: number, step: (u: number) => void): Promise<void> =>
      new Promise((resolve) => {
        let done = false;
        const finish = (): void => {
          if (done) return;
          done = true;
          resolve();
        };
        scene.tweens.addCounter({
          from: 0,
          to: 1,
          duration: ms,
          onUpdate: (counter: Phaser.Tweens.Tween) => step(counter.getValue() ?? 0),
          onComplete: () => {
            step(1);
            finish();
          },
        });
      });

    /** The paladin stands at the bottom center of the scene band, feet on the floor line. */
    const placePaladin = (): void => {
      const [fx] = SCENE_LAYOUT.paladin;
      const targetH = clamp(sceneRect.height * 0.3, 64, 150);
      paladin.fit(0, 0, targetH, 'height');
      const h = paladin.box().h;
      paladin.moveTo(
        sceneRect.x + sceneRect.width * fx,
        sceneRect.y + sceneRect.height - floorMargin(sceneRect.height) - h / 2,
      );
    };
    const shadeMinPx = (): number =>
      clamp(Math.min(sceneRect.width * 0.2, sceneRect.height * 0.2), SHADE_MIN_PX, SHADE_MAX_PX);
    const placeShade = (view: ShadeView, slot: readonly [number, number]): void => {
      view.slot = { x: sceneRect.x + sceneRect.width * slot[0], y: sceneRect.y + sceneRect.height * slot[1] };
      view.piece.fit(view.slot.x + view.lift.x, view.slot.y + view.lift.y, shadeMinPx());
    };
    /** The center of soul slot `i`: three columns and three rows on each side of the paladin. */
    const soulCenter = (i: number): { x: number; y: number } => {
      const p = paladin.box();
      const side = i % 2 === 0 ? -1 : 1;
      const j = Math.floor(i / 2);
      const column = j % 3;
      const row = Math.floor(j / 3);
      return {
        x: p.cx + side * (p.w / 2 + SOUL_EDGE_PX + SOUL_PX / 2 + column * SOUL_PITCH_PX),
        y: Math.min(
          p.cy - p.h / 2 + p.h * 0.675 + (row - 1.5) * SOUL_PITCH_PX,
          sceneRect.y + sceneRect.height - SOUL_PX / 2 - 2,
        ),
      };
    };
    const flying = new Set<Piece2D>();
    const placeSouls = (): void => {
      souls.forEach((soul, i) => {
        if (flying.has(soul)) return;
        const c = soulCenter(i);
        soul.fit(c.x, c.y, SOUL_PX, 'max');
      });
    };
    const geometry = () => readCanvasGeometry(scene);
    const placeButtons = (): void => {
      const g = geometry();
      for (const view of shades) {
        const b = view.piece.box();
        const css = g.toCss(b.cx, b.cy);
        overlay.moveShade(view.id, css.x, css.y);
      }
    };

    const refresh = (): Layout => {
      resizeCanvas();
      const layout = overlay.relayout();
      if (layout.kind !== 'play') return layout;
      sceneRect = layout.scene;
      backdrop.cover(scene.scale.width, scene.scale.height);
      placePaladin();
      const slots = formationOf(shades.length);
      shades.forEach((view, i) => placeShade(view, slots[i] ?? slots[slots.length - 1]!));
      placeSouls();
      placeButtons();
      return layout;
    };

    // ---------------------------------------------------------------- the shades of a wave
    const clearShades = (): void => {
      for (const view of shades) view.piece.destroy();
      shades = [];
      overlay.clearShades();
    };
    const showWave = (): void => {
      const st = sim.state;
      clearShades();
      if (!st.target) return;
      shades = st.shades.map((s) => ({
        id: s.id,
        term: s.term,
        kind: s.kind,
        piece: new Piece2D(
          scene,
          edition,
          { kind: 'sheet', model: s.kind, clip: 'idle', color: SHADE_COLORS[s.kind] ?? 0xffffff },
          20,
        ),
        state: 'standing',
        lift: { x: 0, y: 0 },
        slot: { x: 0, y: 0 },
      }));
      overlay.setShades(st.shades.map((s) => ({ id: s.id, term: s.term })));
      overlay.setPrompt(st.target.translation, false);
      refresh();
    };
    const viewOf = (id: string): ShadeView | undefined => shades.find((v) => v.id === id);

    const dropBolt = (): void => {
      bolt?.destroy();
      bolt = null;
      boltAt = null;
    };
    const popupOver = (text: string, kind: '' | 'good' | 'miss'): void => {
      const p = paladin.box();
      const css = geometry().toCss(p.cx, p.cy - p.h / 2);
      popup(scene, css.x, css.y, text, kind, 17_800);
    };
    const newSoul = (): Piece2D =>
      new Piece2D(scene, edition, { kind: 'sheet', model: 'soul', clip: 'float', color: 0xbff0ff }, 40);
    const setSouls = (count: number): void => {
      while (souls.length < count) {
        const soul = newSoul();
        souls.push(soul);
        placeSouls();
        void tween(350, (u) => soul.setGrow(u));
      }
      while (souls.length > count) souls.pop()!.destroy();
      placeSouls();
    };
    /** The freed soul pops out at its captor, holds a moment, then flies to its slot beside the paladin. */
    const flySoul = async (from: { x: number; y: number }): Promise<void> => {
      const soul = newSoul();
      souls.push(soul);
      const index = souls.length - 1;
      flying.add(soul);
      const slot = soulCenter(index);
      soul.fit(from.x, from.y, SOUL_PX, 'max');
      await tween(200, (u) => soul.setGrow(u));
      await tween(350, () => undefined);
      await tween(400, (u) => {
        const k = u * u * (3 - 2 * u);
        const to = soulCenter(index);
        soul.moveTo(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k);
      });
      void slot;
      flying.delete(soul);
      placeSouls();
    };

    const presentation: Presentation = {
      ask: (wave: WaveShown) => {
        overlay.setPrompt(wave.translation, wave.retry);
        refresh();
        return new Promise<string>((resolve) => {
          flow = { kind: 'asking', resolve };
        });
      },
      setCourage: (value, max) => overlay.setCourage(value, max),
      setTwins: (freed, count) => {
        overlay.setTwins(freed, count);
        setSouls(freed);
      },
      setPlace: (index, count) => {
        overlay.setPlace(t('progress', { index, count }));
        showWave();
      },
      captured: () => popupOver(t('captured'), ''),
      async bolt(id) {
        dropBolt();
        const made = new Piece2D(
          scene,
          edition,
          { kind: 'sheet', model: 'bolt', clip: 'fly', color: 0xbfe9ff },
          60,
        );
        bolt = made;
        boltAt = { ...paladin.center };
        audio.play('whoosh');
        await tween(350, (u) => {
          const target = viewOf(id);
          const from = paladin.center;
          const to = target ? target.piece.center : from;
          const x = from.x + (to.x - from.x) * u;
          const y = from.y + (to.y - from.y) * u;
          made.fit(x, y, 28, 'max');
          boltAt = { x, y };
        });
        const target = viewOf(id);
        if (target) target.piece.object.setAlpha(1);
      },
      async shadeFaded(id) {
        const view = viewOf(id);
        if (!view) return;
        view.state = 'faded';
        overlay.setShadeState(id, 'faded');
        await tween(350, (u) => view.piece.setAlpha(1 - 0.65 * u));
      },
      async shadeDived(id) {
        const view = viewOf(id);
        if (view) {
          diver = view;
          view.state = 'diving';
          overlay.setShadeState(id, 'diving');
          await tween(500, (u) => {
            const k = Math.sin(u * Math.PI) * 0.8;
            const to = paladin.center;
            view.lift = { x: (to.x - view.slot.x) * k, y: (to.y - view.slot.y) * k };
            view.piece.moveTo(view.slot.x + view.lift.x, view.slot.y + view.lift.y);
          });
          view.lift = { x: 0, y: 0 };
          view.piece.moveTo(view.slot.x, view.slot.y);
          view.state = 'standing';
          overlay.setShadeState(id, 'standing');
          diver = null;
        }
        popupOver(t('courageLost'), 'miss');
      },
      async soulFreed(id, _points, firstTry) {
        const view = viewOf(id);
        popupOver(t(firstTry ? 'freedFirst' : 'freed'), 'good');
        // The soul starts at its captor and flies to its slot; the play stays busy until it lands.
        const flight = flySoul(view ? view.piece.center : paladin.center);
        if (view) await tween(500, (u) => view.piece.setAlpha(1 - u));
        await flight;
      },
      async scatter() {
        const rest = shades.filter((v) => v.state !== 'faded');
        await tween(350, (u) => {
          for (const v of rest) {
            v.lift = { x: 0, y: -u * 40 };
            v.piece.moveTo(v.slot.x, v.slot.y + v.lift.y);
            v.piece.setAlpha(1 - u);
          }
        });
        clearShades();
      },
      rest: () => banner(scene, t('rest.title'), t('rest.text'), 1.4),
      sfx: (name) => audio.play(SFX[name]),
      async victory() {
        audio.music('calm');
        await banner(scene, t('victory.title'), t('victory.text'), 1.6);
      },
      // The bolt record stays until the strike's whole event play ends.
      settle: async () => {
        dropBolt();
      },
    };
    player = new TwinSoulPlayer({
      sim,
      story,
      seed,
      presentation,
      complete: (r, o, e) => ctx.complete(r, o, e),
    });

    // ---------------------------------------------------------------- frames and the QC hook
    frame = () => {
      if (overlay.changed()) refresh();
      else resizeCanvas();
    };
    const onResize = (): void => {
      if (overlay.changed()) refresh();
    };
    window.addEventListener('resize', onResize);
    const onPause = (): void => {
      blocked = true;
    };
    const onResume = (): void => {
      blocked = false;
      refresh();
    };
    scene.game.events.on('pause', onPause);
    scene.game.events.on('resume', onResume);

    const boxOf = (piece: Piece2D) => {
      const b = piece.box();
      return { cx: b.cx, cy: b.cy, cz: 0, w: b.w, h: b.h };
    };
    const hook: TwinSoul2DTest = {
      state: () => sim.state,
      size: () => ({ width: scene.scale.width, height: scene.scale.height }),
      busy: () => flow.kind !== 'asking',
      dispatch: (command) => {
        if (blocked || !command || typeof command !== 'object') return;
        const c = command as Partial<TwinSoulCommand>;
        if (c.type === 'strike' && typeof c.shade === 'string') pick(c.shade);
      },
      tick: () => undefined,
      scene: () => ({
        shades: shades.map((v) => ({ id: v.id, term: v.term, state: v.state, box: boxOf(v.piece) })),
        paladin: {
          box: boxOf(paladin),
          fallback: paladin.source === 'neutral',
          model: paladinModel(),
        },
        souls: souls.map((s) => ({ box: boxOf(s) })),
        bolt: bolt && boltAt ? { cx: boltAt.x, cy: boltAt.y, cz: 0 } : null,
        diver: diver ? { id: diver.id, ...(({ cx, cy }) => ({ cx, cy, cz: 0 }))(boxOf(diver.piece)) } : null,
        viewProjection: null,
        rendering: { width: scene.scale.width, height: scene.scale.height },
      }),
    };
    // The window hook is a QC opt-in: only the URL flag `qc=1` installs it.
    const qc = window as unknown as { __apk3dView2d?: TwinSoul2DTest };
    const qcEnabled = new URLSearchParams(window.location.search).get('qc') === '1';
    if (qcEnabled) qc.__apk3dView2d = hook;
    let cleaned = false;
    const cleanup = (): void => {
      if (cleaned) return;
      cleaned = true;
      player?.destroy();
      if (flow.kind === 'asking') flow.resolve('');
      flow = { kind: 'done' };
      frame = null;
      window.removeEventListener('resize', onResize);
      scene.game.events.off('pause', onPause);
      scene.game.events.off('resume', onResume);
      overlay.dispose();
      if (qc.__apk3dView2d === hook) delete qc.__apk3dView2d;
      unlock?.();
    };
    scene.events.once('shutdown', cleanup);
    scene.events.once('destroy', cleanup);

    refresh();
    void player.start().then(() => {
      flow = { kind: 'done' };
    });
  }

  function update(this: Phaser.Scene, time: number): void {
    frame?.(time);
  }

  const width = typeof innerWidth === 'number' ? innerWidth : 390;
  const height = typeof innerHeight === 'number' ? innerHeight : 844;
  return {
    width,
    height,
    backgroundColor: '#0f1a24',
    render: { antialias: true, roundPixels: false },
    scene: { key: 'paladins-twin-soul', preload, create, update },
  };
}
