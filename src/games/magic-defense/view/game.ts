/**
 * Magic Defense as a 3D cartridge game on its own scene (./scene.ts, the picked look "c2"): the
 * core decides everything; the driver (./driver.ts) plays each event in order. Skeleton mages on a
 * far ridge throw fireballs that stop above the castles; a reserved HTML rail holds each Thai meaning;
 * the student's avatar answers with a counter spell. The HTML card holds the meaning and the spell
 * buttons, and the run is reported once to the host (results, outcome, evidence).
 */
import * as THREE from 'three';
import type { PracticeInput } from '../../../apk3d/contracts/index.js';
import { Actor, burst, isAvatarBody, playerBody, projectile } from '../../../apk3d/stage/index.js';
import type { Game3DContext, Game3DInstance } from '../../../apk3d/factory/index.js';
import {
  createMagicDefense,
  type HeldMissile,
  type MagicDefenseCommand,
  type MagicDefenseInput,
} from '../core/index.js';
import { nextCommand } from '../qc/bot.js';
import { MagicDefensePlayer, type EnemyShown, type Presentation, type Sfx } from './driver.js';
import { MagicHud } from './hud.js';
import { buildScene, placesOf, SCALES, SCENE_LAYOUT, SCENE_MODELS, SceneRig } from './scene.js';

const SFX: Record<Sfx, string> = {
  pick: 'tap',
  correct: 'correct',
  wrong: 'wrong',
  hit: 'hit',
  defeat: 'defeat',
  victory: 'victory',
  storm: 'spawn',
};
/** The part of the screen the card leaves free for the scene. */
const FREE_PORTRAIT: readonly [number, number, number, number] = [0, 0.22, 1, 0.55];
const FREE_WIDE: readonly [number, number, number, number] = [0, 0.17, 0.56, 1];
const FIREBALL = 0xff8a2a;
const MAGE_FIT_PX = 30;

interface CastleView {
  root: THREE.Group;
  materials: { material: THREE.MeshStandardMaterial; color: THREE.Color }[];
  top: THREE.Vector3;
  ruined: boolean;
}

interface MissileView {
  actor: Actor;
  home: THREE.Vector3;
  castle: number;
  phase: number;
  /** flight: on the throw arc; held: bobbing above the castle; impact: diving onto it. */
  state: 'flight' | 'held' | 'impact';
}

export async function createGame(ctx: Game3DContext): Promise<Game3DInstance> {
  if (Array.isArray(ctx.input)) throw new Error('Magic Defense needs a practice input.');
  const story: PracticeInput = ctx.input;
  const stage = ctx.stage;
  const audio = ctx.audio;
  const touchPx = 'minimumTouchTargetPx' in ctx.composition ? ctx.composition.minimumTouchTargetPx : 44;
  const hud = new MagicHud(ctx.hud, stage, ctx.i18n, ctx.audio, ctx.host, touchPx);
  // The student's avatar stands in the foreground; the base model stands in when the session has none.
  const avatarId = 'avatar-base';
  const [, avatarBody] = await Promise.all([
    stage.loader.preload(
      SCENE_MODELS.filter((m) => ctx.options.avatar === undefined || m !== avatarId).map((m) =>
        stage.loader.modelPath(m),
      ),
    ),
    playerBody(stage.loader, ctx.options.avatar, avatarId, ctx.diagnostic),
  ]);
  const portrait = (): boolean => ctx.composition.profile === 'compact';
  let free = portrait() ? FREE_PORTRAIT : FREE_WIDE;
  /**
   * The strip at the bottom of the free scene that the meaning rail uses (px). The scene
   * camera and mages stay above it, so no mage stands in the reserved strip.
   */
  let railStrip = 0;
  let railBottom: number | null = null;
  const mages = new Map<string, Actor>();
  let mageFit = 1;
  let mageFrame: number | null = null;
  let mageRectsReady = false;
  const resetMageFit = (): void => {
    if (mageFrame !== null) cancelAnimationFrame(mageFrame);
    mageFrame = null;
    mageFit = 1;
    mageRectsReady = false;
    for (const mage of mages.values()) mage.model.scale.setScalar(SCALES.mage);
    if (mages.size > 0 && typeof requestAnimationFrame === 'function')
      mageFrame = requestAnimationFrame(fitMages);
  };
  const sceneFree = (): readonly [number, number, number, number] => {
    const height = Math.max(1, stage.size.height);
    const bottom = Math.max(free[1] + 32 / height, (railBottom ?? free[3]) - railStrip / height);
    return [free[0], free[1], free[2], bottom];
  };
  const placeScene = (): void => {
    stage.setFreeArea(sceneFree());
    resetMageFit();
  };

  const sim = createMagicDefense(story as MagicDefenseInput, { seed: ctx.seed, helper: ctx.options.helper });
  const places = placesOf(sim.state.castles.length);
  buildScene(stage);

  // ---------------------------------------------------------------- camera: the row of castles, side-on
  const rig = new SceneRig(() => {
    const { width, height } = stage.size;
    const scene = sceneFree();
    return (width * (scene[2] - scene[0])) / Math.max(1, height * (scene[3] - scene[1]));
  });
  stage.setRig(rig);
  placeScene();
  const cam = SCENE_LAYOUT.camera;
  stage.pose.pos.set(cam.position[0], cam.position[1], cam.position[2] + 8);
  stage.pose.look.set(...cam.target);
  stage.pose.fov = cam.fov;

  // ---------------------------------------------------------------- the castles
  const rampart = stage.loader.get(stage.loader.modelPath('rampart'))!;
  const castles: CastleView[] = places.castles.map(([x, y, z]) => {
    const root = new THREE.Group();
    const model = rampart.scene.clone();
    const materials: CastleView['materials'] = [];
    model.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = true;
      node.receiveShadow = true;
      const own = (Array.isArray(node.material) ? node.material : [node.material]).map(
        (m: THREE.Material) => {
          const copy = m.clone() as THREE.MeshStandardMaterial;
          materials.push({ material: copy, color: copy.color.clone() });
          return copy;
        },
      );
      node.material = Array.isArray(node.material) ? own : own[0]!;
    });
    model.scale.setScalar(SCALES.castle);
    root.add(model);
    root.position.set(x, y, z);
    stage.scene.add(root);
    return { root, materials, top: new THREE.Vector3(x, y + 3.67 * SCALES.castle, z), ruined: false };
  });

  /** A castle in ruins sinks and darkens; a standing castle stands full and bright. */
  function setCastles(hearts: readonly number[]): void {
    hearts.forEach((h, i) => {
      const castle = castles[i];
      if (!castle) return;
      const ruined = h <= 0;
      if (ruined === castle.ruined) return;
      castle.ruined = ruined;
      castle.root.scale.set(1, ruined ? 0.4 : 1, 1);
      for (const { material, color } of castle.materials)
        material.color.copy(color).multiplyScalar(ruined ? 0.4 : 1);
    });
  }

  function flashCastle(i: number, seconds = 0.5): Promise<void> {
    const castle = castles[i];
    if (!castle) return Promise.resolve();
    return stage.timeline
      .tween(seconds, (u) => {
        for (const { material } of castle.materials) {
          material.emissive.setRGB(1 - u, 0.25 * (1 - u), 0);
          material.emissiveIntensity = 0.8;
        }
      })
      .then(() => {
        for (const { material } of castle.materials) material.emissive.setRGB(0, 0, 0);
      });
  }

  // ---------------------------------------------------------------- the avatar
  const [ax, ay, az] = places.avatar;
  const avatar = stage.addActor(new Actor(avatarId, avatarBody, stage.timeline, { scale: SCALES.avatar }));
  avatar.placeAt(ax, ay, az, 0);
  const look = isAvatarBody(avatarBody) ? undefined : ctx.options.looks[avatarId];
  if (look && look !== 'default')
    void stage.loader
      .texture(stage.loader.presetPath(avatarId, look))
      .then((tex) => avatar.setMap(tex))
      .catch(() => undefined);
  const avatarHand = (): THREE.Vector3 => new THREE.Vector3(ax, ay + 0.62, az + 0.1);

  // ---------------------------------------------------------------- the mages and the missiles
  const mageGltf = stage.loader.get(stage.loader.modelPath('skeleton-mage'))!;
  const fireGltf = stage.loader.get(stage.loader.modelPath('fireball'))!;
  const missiles = new Map<string, MissileView>();
  const vec = (v: readonly [number, number, number]): THREE.Vector3 => new THREE.Vector3(v[0], v[1], v[2]);
  const mageHand = (lane: number): THREE.Vector3 =>
    vec(places.mages[lane]!).add(new THREE.Vector3(0, 0.9 * SCALES.mage * mageFit, 0.3));
  /** Screen rectangle of a projected actor, from its real model bounds. */
  const actorRect = (actor: Actor): { left: number; top: number; right: number; bottom: number } => {
    const box = new THREE.Box3().setFromObject(actor.root, true);
    const points: { x: number; y: number }[] = [];
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z]) points.push(stage.screenOfPoint(new THREE.Vector3(x, y, z)));
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
  };
  /** The screen rectangles of the mages, measured once for every held badge. */
  let mageRects: { left: number; top: number; right: number; bottom: number }[] = [];
  /** Fits mages after the camera renders, so the measurement cannot refit itself. */
  function fitMages(): void {
    mageFrame = null;
    if (mages.size === 0 || [...mages.values()].some((mage) => mage.root.scale.x < 0.999)) return;
    const heights = [...mages.values()].map((mage) => {
      const rect = actorRect(mage);
      return rect.bottom - rect.top;
    });
    const smallest = Math.min(...heights);
    if (!(smallest > 0)) return;
    mageFit = Math.max(1, MAGE_FIT_PX / smallest);
    for (const mage of mages.values()) mage.model.scale.setScalar(SCALES.mage * mageFit);
    mageRectsReady = false;
  }
  stage.onFrame((_dt, time) => {
    for (const m of missiles.values()) {
      // Only a held missile bobs. A throw or an impact owns its height until the tween ends.
      if (m.state !== 'held') continue;
      m.actor.root.position.y = m.home.y + Math.sin(time * 2.2 + m.phase) * 0.07;
    }
  });

  /** Grows an actor from nothing to its size (the root scale is a factor on the model scale). */
  const grow = (actor: Actor, seconds: number): Promise<void> =>
    stage.timeline.tween(seconds, (u) => actor.root.scale.setScalar(Math.max(0.001, u)));

  const dropMissile = (enemyId: string): void => {
    const m = missiles.get(enemyId);
    if (!m) return;
    missiles.delete(enemyId);
    hud.removeMissile(enemyId);
    stage.removeActor(m.actor);
  };

  const clearMissiles = (): void => {
    for (const id of [...missiles.keys()]) dropMissile(id);
    hud.clearMissiles();
  };

  /** Screen point and actor rectangles the numbered badge must avoid. */
  const tagPoint = (m: MissileView) => () => {
    const at = stage.screenOfPoint(new THREE.Vector3(m.home.x, m.home.y + 0.55, m.home.z));
    // The HUD calls freeArea once per frame. The first badge then measures every mage once.
    if (!mageRectsReady) {
      mageRects = missiles.size > 0 ? [...mages.values()].map((mage) => actorRect(mage)) : [];
      mageRectsReady = true;
    }
    return { ...at, keepOut: mageRects };
  };

  let pending: Promise<void> = Promise.resolve();
  let player: MagicDefensePlayer | null = null;
  /** Paused also covers the host reader: no hidden spell may reach the core. */
  let paused = false;

  const presentation: Presentation = {
    setCastles: (c, max) => {
      hud.setCastles(c, max);
      setCastles(c);
    },
    setMana: (v, max) => hud.setMana(v, max),
    setProgress: (wave, count, done, size) => hud.setProgress(wave, count, done, size),
    async spawnWave(_wave, _count, enemies) {
      clearMissiles();
      for (const mage of mages.values()) stage.removeActor(mage);
      mages.clear();
      audio.music('battle');
      audio.play('spawn');
      const entrances = enemies.map(async (e, i) => {
        const mage = stage.addActor(
          new Actor('skeleton-mage', mageGltf, stage.timeline, { scale: SCALES.mage, phase: i * 0.4 }),
        );
        const at = places.mages[e.lane]!;
        mage.placeAt(at[0], at[1], at[2], 0);
        mage.root.scale.setScalar(0.001);
        mages.set(e.id, mage);
        await stage.timeline.wait(i * 0.3);
        await grow(mage, 0.45);
      });
      await Promise.all([hud.banner(null, hud.label('intro'), '', 2.2), ...entrances]);
      resetMageFit();
    },
    async throwMissile(missile: HeldMissile, enemy: EnemyShown) {
      const mage = mages.get(enemy.id);
      const throwing = mage?.play('attack', 0.5, 1.4);
      await throwing?.hit;
      audio.play('whoosh');
      const [cx, , cz] = places.castles[missile.castle]!;
      const home = new THREE.Vector3(cx, SCENE_LAYOUT.missileHeight, cz);
      const actor = stage.addActor(
        new Actor('fireball', fireGltf, stage.timeline, {
          idle: 'fly',
          scale: SCALES.fireball,
          phase: missile.castle * 0.3,
        }),
      );
      const from = mageHand(missile.castle);
      actor.placeAt(from.x, from.y, from.z, 0);
      const view: MissileView = {
        actor,
        home,
        castle: missile.castle,
        phase: missile.castle * 1.7,
        state: 'flight',
      };
      // A replacement belongs to the same enemy: remove the old actor and its tag first.
      dropMissile(enemy.id);
      missiles.set(enemy.id, view);
      await stage.timeline.tween(0.8, (u) => {
        actor.root.position.lerpVectors(from, home, u);
        actor.root.position.y += Math.sin(u * Math.PI) * 1;
        actor.root.scale.setScalar(0.6 + 0.4 * u);
      });
      actor.root.scale.setScalar(1);
      actor.root.position.copy(home);
      view.state = 'held';
      hud.addMissile(
        enemy.id,
        missile.prompt,
        tagPoint(view),
        () => {
          mageRectsReady = false;
          return free;
        },
        missile.id,
      );
    },
    showRound(r, cast) {
      hud.showRound(r, cast);
    },
    hideRound: () => hud.hideCard(),
    markCast: (choice, correct) => hud.markCast(choice, correct),
    async castSpell(enemy, correct) {
      audio.play('whoosh');
      const target = missiles.get(enemy.id);
      const at = target
        ? target.home.clone()
        : vec(places.castles[0]!).add(new THREE.Vector3(0, SCENE_LAYOUT.missileHeight, 0));
      avatar.yaw = THREE.MathUtils.clamp((at.x - ax) * 14, -55, 55);
      const cast = avatar.play('cast', 0.55, 1.2);
      await cast.hit;
      if (!correct) {
        // The spell goes wide and fizzles beside the missile.
        await projectile(
          stage,
          avatarHand(),
          at.clone().add(new THREE.Vector3(1.0, 0.5, 0)),
          0x9ac8ff,
          0.42,
          0.5,
        );
        await cast.done;
        avatar.yaw = 0;
        return;
      }
      await projectile(stage, avatarHand(), at, 0x7ad0ff, 0.42, 0.5);
      audio.play('hit');
      void burst(stage, at, FIREBALL, 24, 1.4);
      dropMissile(enemy.id);
      const mage = mages.get(enemy.id);
      pending = Promise.all([cast.done, mage?.play('hit', 0.5, 1.2).done]).then(() => {
        avatar.yaw = 0;
      });
      void mage?.flash(0xffffff, 0.25);
    },
    async castleHit(enemy, _hero, castle, health) {
      const view = missiles.get(enemy.id);
      const castleTop = castles[castle]?.top ?? view?.home ?? new THREE.Vector3();
      if (view) {
        const from = view.home.clone();
        view.phase = 0;
        view.state = 'impact';
        await stage.timeline.tween(0.35, (u) => view.actor.root.position.lerpVectors(from, castleTop, u * u));
        audio.play('hit');
        void burst(stage, castleTop, FIREBALL, 20, 1.2);
      }
      stage.shake(0.16, 0.3);
      void flashCastle(castle);
      hud.popup(
        stage.screenOfPoint(castleTop.clone().add(new THREE.Vector3(0, 0.6, 0))),
        hud.label('castleHit'),
        '',
      );
      if (health <= 0) {
        dropMissile(enemy.id);
      } else if (view) {
        // The meaning stays in play: a new fireball forms above the castle, then bobs again.
        view.actor.root.position.copy(view.home);
        await grow(view.actor, 0.4);
        view.state = 'held';
      }
    },
    rest: () => hud.banner('rest', '', '', 2.4),
    async storm() {
      for (const castle of castles) void burst(stage, castle.top, 0xffe27a, 18, 1.4);
      await hud.banner('storm', '', '', 1.8);
    },
    async clearWave(enemies) {
      clearMissiles();
      const falls = enemies.map(async (e) => {
        const mage = mages.get(e.id);
        if (!mage) return;
        await mage.play('death', 1, 1).done;
        await stage.timeline.tween(0.4, (u) => mage.root.scale.setScalar(Math.max(0.001, 1 - u)));
      });
      await Promise.all(falls);
    },
    cardPopup: (text) => hud.popupOver(text),
    sfx: (name) => audio.play(SFX[name]),
    async victory() {
      audio.music('calm');
      void avatar.play('victory', 0.8, 1).done;
      await hud.banner('victory', '', '', 2.2);
    },
    settle: () => pending,
  };

  player = new MagicDefensePlayer({
    sim,
    story,
    seed: ctx.seed,
    presentation,
    complete: (r, o, e) => ctx.complete(r, o, e),
  });
  hud.onStorm = () => void player?.storm();
  hud.onReserve = (px, bottom) => {
    railStrip = px;
    railBottom = bottom ?? null;
    placeScene();
  };
  (window as unknown as { __apk3dGame?: unknown }).__apk3dGame = { sim, story };

  return {
    start: () => void player?.start(),
    pause: () => {
      paused = true;
      hud.setPaused(true);
    },
    resume: () => {
      paused = false;
      hud.setPaused(false);
    },
    resize: () => undefined,
    recompose: (c) => {
      free = c.profile === 'compact' ? FREE_PORTRAIT : FREE_WIDE;
      placeScene();
    },
    captureResponsiveState: () => null,
    restoreResponsiveState: () => undefined,
    setMuted: () => undefined,
    destroy: async () => {
      if (mageFrame !== null) cancelAnimationFrame(mageFrame);
      mageFrame = null;
      player?.destroy();
      clearMissiles();
      hud.dispose();
      delete (window as unknown as { __apk3dGame?: unknown }).__apk3dGame;
    },
    test: {
      state: () => sim.state,
      dispatch: (command) => {
        if (paused || !command || typeof command !== 'object' || !player || player.isBusy) return;
        void player.play(sim.dispatch(command as MagicDefenseCommand));
      },
      tick: () => undefined,
      auto: () => {
        if (paused || !player || player.isBusy || player.finished) return false;
        const command = nextCommand(sim.state);
        if (!command) return false;
        void player.play(sim.dispatch(command));
        return true;
      },
    },
  };
}
