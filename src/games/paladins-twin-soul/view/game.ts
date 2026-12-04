/**
 * Paladin's Twin Soul as a 3D cartridge game on its own chapel (./scene.ts, the picked look "c2"):
 * the core decides everything; the driver (./driver.ts) plays each event in order. The student's
 * avatar is the paladin at the bottom center. Six shades float above in two rows, each with its
 * English word on a native button (./overlay.ts). A bolt flies to the struck shade, a wrong shade
 * fades, a standing shade dives at the paladin and returns, and each free soul floats beside him.
 *
 * Every actor is placed from a slot of the layout (./layout.ts, ./scene-layout.ts): the slot is a
 * point of the scene rect in CSS px; the view unprojects it through the live camera onto a plane of
 * the chapel and sizes the actor in px. So the formation lands on the same CSS px at every size.
 */
import * as THREE from 'three';
import type { PracticeInput } from '../../../apk3d/contracts/index.js';
import type { Game3DContext, Game3DInstance } from '../../../apk3d/factory/index.js';
import { Actor, playerBody, type ActorBody } from '../../../apk3d/stage/index.js';
import { neutralHeroBody } from '../../../apk3d/stage/avatar.js';
import { createTwinSoul, type TwinSoulCommand, type TwinSoulInput } from '../core/index.js';
import { TwinSoulPlayer, type Presentation, type Sfx, type WaveShown } from './driver.js';
import { type Layout } from './layout.js';
import { ChapelOverlay } from './overlay.js';
import {
  buildScene,
  FLOOR_SURFACE_Y,
  formationOf,
  SCENE_LAYOUT,
  SCENE_MODELS,
  shadeActor,
  type ShadeActorDef,
} from './scene.js';

const SFX: Record<Sfx, string> = {
  reject: 'wrong',
  freed: 'correct',
  hit: 'hit',
  defeat: 'defeat',
  victory: 'victory',
  spawn: 'spawn',
};

/** The planes of the chapel the slots land on: the shades hang behind the paladin. */
const SHADE_PLANE_Z = -0.6;
/** Fastest the shade rows may take of the scene height, and the px bounds of the shade short side. */
const SHADE_MIN_PX = 46;
const SHADE_MAX_PX = 80;
const SOUL_PX = 26;
/** Soul slots: the pitch keeps a gap of at least 4 px between two boxes of the soul size. */
const SOUL_PITCH_PX = 31;
const SOUL_EDGE_PX = 12;
/** The feet stand this far above the bottom of the scene band, in CSS px. */
const FLOOR_MARGIN_PX = 4;
/** The whole figure, near side included, stands this far above the card, in CSS px. */
const CARD_CLEARANCE_PX = 4;

/** The input flow of the view as one machine: the player asks, the student answers, the events play. */
type Flow =
  | { kind: 'booting' }
  | { kind: 'asking'; resolve: (id: string) => void }
  | { kind: 'playing' }
  | { kind: 'done' };

interface Fit {
  /** Bounding box center, relative to the actor root, at scale 1 (meters). */
  offset: THREE.Vector3;
  width: number;
  height: number;
}

interface View {
  actor: Actor;
  /** True while the view flies to its slot: the layout leaves its place alone. */
  flying?: boolean;
  fit: Fit;
  /** The world position of the root when the actor stands at its place. */
  home: THREE.Vector3;
  scale: number;
}

interface ShadeView extends View {
  def: ShadeActorDef;
  state: 'standing' | 'faded' | 'diving';
  /** Extra offset in meters (a dive or a scatter), added to the home position. */
  lift: THREE.Vector3;
}

interface HookBox {
  cx: number;
  cy: number;
  cz: number;
  w: number;
  h: number;
}

const rowMajor = (m: THREE.Matrix4): number[] => {
  const e = m.elements;
  const out: number[] = [];
  for (let r = 0; r < 4; r += 1) for (let c = 0; c < 4; c += 1) out.push(e[c * 4 + r]!);
  return out;
};

export async function createGame(ctx: Game3DContext): Promise<Game3DInstance> {
  if (Array.isArray(ctx.input)) throw new Error('Paladin’s Twin Soul needs a practice input.');
  const story: PracticeInput = ctx.input;
  const stage = ctx.stage;
  const audio = ctx.audio;
  const t = ctx.i18n.scope('hud').t;
  const loader = stage.loader;

  // ---------------------------------------------------------------- models
  const [, paladinBody] = await Promise.all([
    loader.preload(SCENE_MODELS.filter((m) => m !== 'avatar-base').map((m) => loader.modelPath(m))),
    // The student's avatar is the paladin; the base model stands in when the session has none, and a
    // neutral grey silhouette when that does not load either (the `apk3d/avatar-fallback` diagnostic).
    playerBody(loader, ctx.options.avatar, 'avatar-base', ctx.diagnostic),
  ]);
  const paladinFallback =
    (paladinBody as { fallback?: boolean; neutral?: boolean }).fallback === true ||
    (paladinBody as { neutral?: boolean }).neutral === true;
  const bodyOf = (name: string): ActorBody => {
    const gltf = loader.get(loader.modelPath(name));
    return gltf ?? neutralHeroBody();
  };

  // ---------------------------------------------------------------- the chapel and the camera
  buildScene(stage);
  const camera = stage.camera;
  const cam = SCENE_LAYOUT.camera;
  stage.setRig(null);
  stage.pose.pos.set(...cam.position);
  stage.pose.look.set(...cam.target);
  stage.pose.fov = cam.fov;
  const syncCamera = (): void => {
    camera.position.copy(stage.pose.pos);
    camera.fov = stage.pose.fov;
    camera.lookAt(stage.pose.look);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  };
  syncCamera();

  const sim = createTwinSoul(story as TwinSoulInput, { seed: ctx.seed, helper: ctx.options.helper });

  // ---------------------------------------------------------------- the DOM layer and the machine
  let flow: Flow = { kind: 'booting' };
  let blocked = false;
  const pick = (id: string): void => {
    if (blocked || flow.kind !== 'asking') return;
    const { resolve } = flow;
    flow = { kind: 'playing' };
    resolve(id);
  };
  const overlay = new ChapelOverlay(ctx.hud.el, { i18n: ctx.i18n, host: ctx.host, onPick: pick });

  // ---------------------------------------------------------------- projection helpers
  let sceneRect = { x: 0, y: 0, width: 1, height: 1 };
  const tmp = new THREE.Vector3();
  const forward = new THREE.Vector3();
  /** The live canvas box in CSS px (the page canvas, not a cached stage size). */
  const canvasSize = (): { width: number; height: number } => {
    const rect = stage.renderer.domElement.getBoundingClientRect();
    return { width: Math.max(1, rect.width), height: Math.max(1, rect.height) };
  };
  /** The world point on the plane `z` that projects to the CSS px point (x, y) of the canvas. */
  const unproject = (x: number, y: number, z: number): THREE.Vector3 => {
    const { width, height } = canvasSize();
    tmp.set((x / width) * 2 - 1, -((y / height) * 2 - 1), 0.5).unproject(camera);
    const dir = tmp.sub(camera.position).normalize();
    const k = (z - camera.position.z) / dir.z;
    return new THREE.Vector3().copy(camera.position).addScaledVector(dir, k);
  };
  /** The world point on the floor surface (y = FLOOR_SURFACE_Y) that projects to the CSS px point (x, y) of the canvas. */
  const unprojectSurface = (x: number, y: number): THREE.Vector3 => {
    const { width, height } = canvasSize();
    tmp.set((x / width) * 2 - 1, -((y / height) * 2 - 1), 0.5).unproject(camera);
    const dir = tmp.sub(camera.position).normalize();
    const k = (FLOOR_SURFACE_Y - camera.position.y) / dir.y;
    return new THREE.Vector3().copy(camera.position).addScaledVector(dir, k);
  };
  /** CSS px per meter, up the screen, at the depth of a world point. */
  const pxPerMeter = (p: THREE.Vector3): number => {
    forward.set(0, 0, -1).transformDirection(camera.matrixWorld);
    const depth = Math.max(0.1, tmp.copy(p).sub(camera.position).dot(forward));
    return sceneRect.height / (2 * depth * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  };
  const toCss = (p: THREE.Vector3): { x: number; y: number } => {
    const { width, height } = canvasSize();
    tmp.copy(p).project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * width, y: (-tmp.y * 0.5 + 0.5) * height };
  };
  /** The CSS px bounds of a hook box: the corners at the box depth, as the test projects them. */
  const cssBounds = (box: HookBox): { x: number; y: number; width: number; height: number } => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const sx of [-0.5, 0.5])
      for (const sy of [-0.5, 0.5]) {
        const p = toCss(new THREE.Vector3(box.cx + sx * box.w, box.cy + sy * box.h, box.cz));
        xs.push(p.x);
        ys.push(p.y);
      }
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
  };
  const cssCenter = (box: HookBox): { x: number; y: number } => {
    const b = cssBounds(box);
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };

  const measure = (actor: Actor): Fit => {
    actor.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(actor.root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3()).sub(actor.root.position);
    return { offset: center, width: Math.max(0.05, size.x), height: Math.max(0.05, size.y) };
  };
  const liveBox = new THREE.Box3();
  const liveSize = new THREE.Vector3();
  const liveCenter = new THREE.Vector3();
  /** The live world box of an actor, measured from the actor meshes and the live root transform at every call (no cached fit size). */
  const boxOf = (view: View): HookBox => {
    view.actor.root.updateMatrixWorld(true);
    liveBox.setFromObject(view.actor.root);
    liveBox.getSize(liveSize);
    liveBox.getCenter(liveCenter);
    return { cx: liveCenter.x, cy: liveCenter.y, cz: liveCenter.z, w: liveSize.x, h: liveSize.y };
  };
  /** Moves the root so the box center is at `center`, at the current scale. */
  const placeCenter = (view: View, center: THREE.Vector3): void => {
    view.home.set(
      center.x - view.fit.offset.x * view.scale,
      center.y - view.fit.offset.y * view.scale,
      center.z - view.fit.offset.z * view.scale,
    );
    view.actor.root.position.copy(view.home);
  };
  /** Puts the box center at `center` and scales so the short (or long) side is `px` on screen. */
  const fitAt = (view: View, center: THREE.Vector3, px: number, by: 'min' | 'max' = 'min'): void => {
    const ppm = pxPerMeter(center);
    const side =
      by === 'min' ? Math.min(view.fit.width, view.fit.height) : Math.max(view.fit.width, view.fit.height);
    view.scale = px / (side * ppm);
    view.actor.root.scale.setScalar(view.scale);
    placeCenter(view, center);
  };

  // ---------------------------------------------------------------- actors
  const newView = (name: string, body: ActorBody, options: { idle?: string } = {}): View => {
    const actor = stage.addActor(new Actor(name, body, stage.timeline, { scale: 1, ...options }));
    actor.root.position.set(0, 0, 0);
    return { actor, fit: measure(actor), home: new THREE.Vector3(), scale: 1 };
  };

  const paladin = newView('avatar-base', paladinBody, { idle: 'idle' });
  paladin.actor.yaw = 0;
  let shades: ShadeView[] = [];
  const souls: View[] = [];
  let bolt: { view: View; box: HookBox } | null = null;
  let diver: { id: string; view: ShadeView } | null = null;

  /**
   * The paladin stands on the rendered floor surface: the feet are on the point of that plane under a
   * screen target, and the root is placed so the world box bottom is on the plane. The near side of the
   * figure is deeper than its center, so its bottom corners project lower; the target moves up until the
   * whole figure clears the card (the band bottom) by `CARD_CLEARANCE_PX`.
   */
  const placePaladin = (): void => {
    const [fx] = SCENE_LAYOUT.paladin;
    const targetH = THREE.MathUtils.clamp(sceneRect.height * 0.3, 64, 150);
    const bandBottom = sceneRect.y + sceneRect.height;
    // The feet stand on the rendered surface plane, the same plane the screen point is unprojected onto.
    const floorY = FLOOR_SURFACE_Y;
    const place = (targetY: number): void => {
      const feet = unprojectSurface(sceneRect.x + sceneRect.width * fx, targetY);
      const ppm = pxPerMeter(feet);
      paladin.scale = targetH / (paladin.fit.height * ppm);
      paladin.actor.root.scale.setScalar(paladin.scale);
      paladin.home.set(
        feet.x - paladin.fit.offset.x * paladin.scale,
        floorY - (paladin.fit.offset.y - paladin.fit.height / 2) * paladin.scale,
        feet.z - paladin.fit.offset.z * paladin.scale,
      );
      paladin.actor.root.position.copy(paladin.home);
    };
    /** The lowest screen y of the figure: its near-side bottom corners, half a width in front of the center. */
    const nearBottom = (): number => {
      const b = boxOf(paladin);
      const y = b.cy - b.h / 2;
      return Math.max(
        toCss(new THREE.Vector3(b.cx - b.w / 2, y, b.cz + b.w / 2)).y,
        toCss(new THREE.Vector3(b.cx + b.w / 2, y, b.cz + b.w / 2)).y,
      );
    };
    const limit = bandBottom - CARD_CLEARANCE_PX - 1;
    let targetY = bandBottom - FLOOR_MARGIN_PX;
    for (let pass = 0; pass < 4; pass += 1) {
      place(targetY);
      const over = nearBottom() - limit;
      if (over <= 0) break;
      targetY -= over + 0.5;
    }
  };

  const shadeMinPx = (): number =>
    THREE.MathUtils.clamp(
      Math.min(sceneRect.width * 0.2, sceneRect.height * 0.2),
      SHADE_MIN_PX,
      SHADE_MAX_PX,
    );

  const applyShade = (view: ShadeView, slot: readonly [number, number]): void => {
    const center = unproject(
      sceneRect.x + sceneRect.width * slot[0],
      sceneRect.y + sceneRect.height * slot[1],
      SHADE_PLANE_Z,
    );
    fitAt(view, center, shadeMinPx());
    view.actor.root.position.copy(view.home).add(view.lift);
  };

  /** The world center of soul slot `i`: three columns and three rows on each side of the paladin. */
  const soulCenter = (i: number): THREE.Vector3 => {
    const bounds = cssBounds(boxOf(paladin));
    const side = i % 2 === 0 ? -1 : 1;
    const j = Math.floor(i / 2);
    const column = j % 3;
    const row = Math.floor(j / 3);
    const x =
      bounds.x +
      bounds.width / 2 +
      side * (bounds.width / 2 + SOUL_EDGE_PX + SOUL_PX / 2 + column * SOUL_PITCH_PX);
    const y = bounds.y + bounds.height * 0.675 + (row - 1.5) * SOUL_PITCH_PX;
    const bottom = sceneRect.y + sceneRect.height - SOUL_PX / 2 - 2;
    return unproject(x, Math.min(y, bottom), paladinZ());
  };
  const paladinZ = (): number => boxOf(paladin).cz;
  const placeSouls = (): void => {
    souls.forEach((soul, i) => {
      if (soul.flying) return;
      fitAt(soul, soulCenter(i), SOUL_PX, 'max');
    });
  };

  const placeButtons = (): void => {
    for (const view of shades) {
      const c = cssCenter(boxOf(view));
      overlay.moveShade(view.def.id, c.x, c.y);
    }
  };

  /** Relayout: reads the viewport, frames the camera on the scene rect, and places every actor. */
  const refresh = (): Layout => {
    const layout = overlay.relayout();
    if (layout.kind !== 'play') return layout;
    sceneRect = layout.scene;
    const { width, height } = canvasSize();
    stage.setFreeArea([
      layout.scene.x / width,
      layout.scene.y / height,
      (layout.scene.x + layout.scene.width) / width,
      (layout.scene.y + layout.scene.height) / height,
    ]);
    syncCamera();
    placePaladin();
    const slots = formationOf(shades.length);
    shades.forEach((view, i) => applyShade(view, slots[i] ?? slots[slots.length - 1]!));
    placeSouls();
    placeButtons();
    return layout;
  };

  // ---------------------------------------------------------------- the shades of a wave
  const clearShades = (): void => {
    for (const view of shades) stage.removeActor(view.actor);
    shades = [];
    overlay.clearShades();
  };

  const showWave = (): void => {
    const st = sim.state;
    clearShades();
    if (!st.target) return;
    for (const s of st.shades) {
      const def = shadeActor({ id: s.id, term: s.term, kind: s.kind });
      const base = newView(def.model, bodyOf(def.model), { idle: 'idle' });
      shades.push({ ...base, def, state: 'standing', lift: new THREE.Vector3() });
    }
    overlay.setShades(st.shades.map((s) => ({ id: s.id, term: s.term })));
    overlay.setPrompt(st.target.translation, false);
    refresh();
  };

  const viewOf = (id: string): ShadeView | undefined => shades.find((v) => v.def.id === id);
  const shadeCenter = (view: ShadeView): THREE.Vector3 => {
    const b = boxOf(view);
    return new THREE.Vector3(b.cx, b.cy, b.cz);
  };
  const paladinHand = (): THREE.Vector3 => {
    const b = boxOf(paladin);
    return new THREE.Vector3(b.cx, b.cy + b.h * 0.15, b.cz + 0.1);
  };
  const setOpacity = (view: View, opacity: number): void => {
    for (const m of view.actor.materials) {
      m.transparent = opacity < 1;
      m.opacity = opacity;
    }
  };

  // ---------------------------------------------------------------- effects
  const makeBolt = (): { view: View; box: HookBox } => {
    const view = newView('bolt', bodyOf('bolt'), { idle: 'fly' });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xbfe9ff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), glowMat);
    glow.position.copy(view.fit.offset);
    view.actor.root.add(glow);
    return { view, box: { cx: 0, cy: 0, cz: 0, w: 0.3, h: 0.3 } };
  };

  const dropBolt = (): void => {
    if (!bolt) return;
    stage.removeActor(bolt.view.actor);
    bolt = null;
  };

  /** Flies a bolt from the paladin to the center of a shade; the record stays until `settle()`. */
  async function fireBolt(id: string): Promise<void> {
    dropBolt();
    const made = makeBolt();
    bolt = made;
    const flight = (p: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3): void => {
      const dir = to.clone().sub(from).normalize();
      made.view.actor.root.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      const ppm = pxPerMeter(p);
      made.view.scale = 56 / (0.4 * ppm);
      made.view.actor.root.scale.setScalar(made.view.scale);
      made.view.actor.root.position
        .copy(p)
        .addScaledVector(dir, 0)
        .sub(
          made.view.fit.offset
            .clone()
            .applyQuaternion(made.view.actor.root.quaternion)
            .multiplyScalar(made.view.scale),
        );
      made.box = { cx: p.x, cy: p.y, cz: p.z, w: 0.3, h: 0.3 };
    };
    audio.play('whoosh');
    await stage.timeline.tween(0.35, (u) => {
      const target = viewOf(id);
      const from = paladinHand();
      const to = target ? shadeCenter(target) : from;
      flight(from.clone().lerp(to, u), from, to);
    });
    const target = viewOf(id);
    if (target) void target.actor.flash(0xbfe9ff, 0.3, 1);
    // The bolt glows at the shade until the whole play settles, then `settle()` removes it.
    void stage.timeline.tween(0.3, (u) =>
      made.view.actor.root.scale.setScalar(made.view.scale * (1 - 0.7 * u)),
    );
  }

  // ---------------------------------------------------------------- the presentation
  const growSoul = (): void => {
    const view = newView('soul', bodyOf('soul'), { idle: 'float' });
    souls.push(view);
    placeSouls();
    const finalScale = view.scale;
    void stage.timeline.tween(0.35, (u) => view.actor.root.scale.setScalar(Math.max(0.001, finalScale * u)));
  };
  const setSouls = (count: number): void => {
    while (souls.length < count) growSoul();
    while (souls.length > count) stage.removeActor(souls.pop()!.actor);
    placeSouls();
  };

  /** The freed soul pops out at its captor, holds a moment, then flies to its slot beside the paladin. */
  async function flySoul(from: THREE.Vector3): Promise<void> {
    const soul = newView('soul', bodyOf('soul'), { idle: 'float' });
    souls.push(soul);
    const index = souls.length - 1;
    soul.flying = true;
    fitAt(soul, soulCenter(index), SOUL_PX, 'max');
    const finalScale = soul.scale;
    placeCenter(soul, from);
    await stage.timeline.tween(0.2, (u) => soul.actor.root.scale.setScalar(Math.max(0.001, finalScale * u)));
    await stage.timeline.wait(0.35);
    const start = from.clone();
    await stage.timeline.tween(0.4, (u) => {
      const k = u * u * (3 - 2 * u);
      placeCenter(soul, start.clone().lerp(soulCenter(index), k));
    });
    soul.flying = false;
    placeSouls();
  }

  const presentation: Presentation = {
    ask: (wave: WaveShown) => {
      overlay.setPrompt(wave.translation, wave.retry);
      refresh();
      return new Promise<string>((resolve) => {
        flow = { kind: 'asking', resolve };
      });
    },
    setCourage: (value, max) => {
      overlay.setCourage(value, max);
    },
    setTwins: (freed, count) => {
      overlay.setTwins(freed, count);
      setSouls(freed);
    },
    setPlace: (index, count) => {
      overlay.setPlace(t('progress', { index, count }));
      showWave();
    },
    captured: () => popupOver(t('captured'), ''),
    bolt: (shade) => fireBolt(shade),
    async shadeFaded(id) {
      const view = viewOf(id);
      if (!view) return;
      view.state = 'faded';
      overlay.setShadeState(id, 'faded');
      void view.actor.play('hit', 0.5, 1.2);
      await stage.timeline.tween(0.35, (u) => setOpacity(view, 1 - 0.65 * u));
    },
    async shadeDived(id) {
      const view = viewOf(id);
      if (view) {
        diver = { id, view };
        view.state = 'diving';
        overlay.setShadeState(id, 'diving');
        await stage.timeline.tween(0.5, (u) => {
          const k = Math.sin(u * Math.PI);
          const to = paladinHand();
          const from = view.home
            .clone()
            .add(
              new THREE.Vector3(view.fit.offset.x, view.fit.offset.y, view.fit.offset.z).multiplyScalar(
                view.scale,
              ),
            );
          view.lift.copy(to.sub(from).multiplyScalar(0.8 * k));
          view.actor.root.position.copy(view.home).add(view.lift);
        });
        view.lift.set(0, 0, 0);
        view.actor.root.position.copy(view.home);
        view.state = 'standing';
        overlay.setShadeState(id, 'standing');
        diver = null;
        void paladin.actor.play('hit', 0.5, 1.2);
      }
      popupOver(t('courageLost'), 'miss');
      stage.shake(0.06, 0.2);
    },
    async soulFreed(id, _points, firstTry) {
      const view = viewOf(id);
      popupOver(t(firstTry ? 'freedFirst' : 'freed'), 'good');
      void paladin.actor.play('cheer', 0.5, 1.2);
      // The soul starts at its captor and flies to its slot; the play stays busy until it lands.
      const from = view ? shadeCenter(view) : paladinHand();
      const flight = flySoul(from);
      if (view) {
        void view.actor.play('death', 0.5, 1.4);
        await stage.timeline.tween(0.4, (u) => setOpacity(view, 1 - u));
      }
      await flight;
    },
    async scatter() {
      const rest = shades.filter((v) => v.state !== 'faded');
      await stage.timeline.tween(0.35, (u) => {
        for (const v of rest) {
          v.lift.set(0, u * 0.8, 0);
          v.actor.root.position.copy(v.home).add(v.lift);
          setOpacity(v, 1 - u);
        }
      });
      clearShades();
    },
    rest: () => ctx.hud.banner.show(t('rest.title'), t('rest.text'), 1.4),
    sfx: (name) => audio.play(SFX[name]),
    async victory() {
      audio.music('calm');
      void paladin.actor.play('cheer', 0.5, 1);
      await ctx.hud.banner.show(t('victory.title'), t('victory.text'), 1.6);
    },
    // The bolt record stays until the strike's whole event play ends, so a poll of `scene()` that
    // sees no bolt and no diver sees a settled game.
    settle: async () => {
      dropBolt();
    },
  };

  /** A floating text above the paladin's head. */
  function popupOver(text: string, kind: 'miss' | 'good' | ''): void {
    const b = boxOf(paladin);
    ctx.hud.popup({ ...toCss(new THREE.Vector3(b.cx, b.cy + b.h / 2, b.cz)), visible: true }, text, kind);
  }

  const player = new TwinSoulPlayer({
    sim,
    story,
    seed: ctx.seed,
    presentation,
    complete: (r, o, e) => ctx.complete(r, o, e),
  });

  // ---------------------------------------------------------------- hooks and lifecycle
  const onResize = (): void => {
    if (overlay.changed()) refresh();
  };
  window.addEventListener('resize', onResize);
  const stopFrame = stage.onFrame(onResize);
  const finish = player.start().then(() => {
    flow = { kind: 'done' };
  });
  void finish;

  const hookScene = () => ({
    shades: shades.map((v) => ({ id: v.def.id, term: v.def.term, state: v.state, box: boxOf(v) })),
    paladin: {
      box: boxOf(paladin),
      fallback: paladinFallback,
      model: paladinFallback ? 'neutral' : 'avatar-base',
    },
    souls: souls.map((v) => ({ box: boxOf(v) })),
    bolt: bolt ? { cx: bolt.box.cx, cy: bolt.box.cy, cz: bolt.box.cz } : null,
    diver: diver
      ? {
          id: diver.id,
          ...(() => {
            const b = boxOf(diver.view);
            return { cx: b.cx, cy: b.cy, cz: b.cz };
          })(),
        }
      : null,
    viewProjection: rowMajor(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    ),
    rendering: null,
  });

  const test = {
    state: () => sim.state,
    dispatch: (command: unknown) => {
      if (blocked || !command || typeof command !== 'object') return;
      const c = command as Partial<TwinSoulCommand>;
      if (c.type === 'strike' && typeof c.shade === 'string') pick(c.shade);
    },
    tick: () => undefined,
    busy: () => flow.kind !== 'asking',
    scene: hookScene,
  } as Game3DInstance['test'];
  // The test files and the QC player read the hook on `window.__apk3dGame.test`.
  // The window hook is a QC opt-in: only the URL flag `qc=1` installs it.
  const qcEnabled = new URLSearchParams(window.location.search).get('qc') === '1';
  if (qcEnabled) (window as unknown as { __apk3dGame?: unknown }).__apk3dGame = { sim, story, test };

  return {
    start: () => undefined,
    pause: () => {
      blocked = true;
    },
    resume: () => {
      blocked = false;
      refresh();
    },
    resize: () => {
      if (overlay.changed()) refresh();
    },
    recompose: () => {
      if (overlay.changed()) refresh();
    },
    captureResponsiveState: () => null,
    restoreResponsiveState: () => undefined,
    setMuted: () => undefined,
    destroy: async () => {
      player.destroy();
      if (flow.kind === 'asking') flow.resolve('');
      flow = { kind: 'done' };
      window.removeEventListener('resize', onResize);
      stopFrame();
      dropBolt();
      overlay.dispose();
      stage.setFreeArea(null);
      delete (window as unknown as { __apk3dGame?: unknown }).__apk3dGame;
    },
    test,
  };
}
