/**
 * The 2D scene of Magic Defense (the twin of ../view/game.ts): the baked background of the picked
 * look "c2" (the plain and the far ridge from the 3D set of ../view/scene.ts), the castles as prop
 * stills, the skeleton mages and their fireballs as forge sprites, and the student's avatar. It
 * knows no rules: the view tells it what happened and awaits the promises to keep the story in order.
 */
import type * as Phaser from 'phaser';
import type { RuntimeEdition } from '../../../apk3d/contracts/index.js';
import {
  Actor2D,
  project,
  textureKeyOf,
  type FigureSource,
  type Projection2D,
  type Rect,
} from '../../../apk3d/view2d/index.js';
import { AVATAR_CLIPS_2D, MAGE_CLIPS_2D } from '../manifest.js';
import { SCALES, SCENE_LAYOUT, placesOf } from '../view/scene.js';
import { PROJECTION } from './projection.gen.js';

/** The extent of the baked scene: the castle row with its margin, and the exact vertical range of the backdrop. */
const EXTENT = {
  width: 8.4,
  vTop: PROJECTION.vMax,
  vBottom: PROJECTION.vMax - PROJECTION.height / PROJECTION.ppm,
};
const FIREBALL = 0xff8a2a;
/** A warm tint puts the day-lit forge sprites in the sunset light. */
const SUNSET_TINT = 0xffe6c8;

interface Castle2D {
  image: Phaser.GameObjects.Image;
  x: number;
  z: number;
  ruined: boolean;
}

interface Missile2D {
  actor: Actor2D;
  home: { x: number; z: number; lift: number };
  phase: number;
  /** flight is owned by the glide; held bobs; impact is owned by the castle dive. */
  state: 'held' | 'impact';
}

export class MissileStage2D {
  private readonly world: Phaser.GameObjects.Container;
  scale: number;
  private area: Rect;
  private readonly places: ReturnType<typeof placesOf>;
  private readonly castles: Castle2D[] = [];
  private readonly mages = new Map<string, Actor2D>();
  private readonly missiles = new Map<string, Missile2D>();
  private readonly avatar: Actor2D;
  private time = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly edition: RuntimeEdition,
    private readonly projection: Projection2D,
    background: string,
    area: Rect,
    castleCount: number,
    player: FigureSource | null,
  ) {
    const ppm = projection.ppm;
    this.area = { ...area };
    this.scale = Math.min(area.width / EXTENT.width, area.height / (EXTENT.vTop - EXTENT.vBottom)) / ppm;
    const vMid = (EXTENT.vTop + EXTENT.vBottom) / 2;
    this.world = scene.add
      .container(
        area.x + area.width / 2 + projection.uMin * ppm * this.scale,
        area.y + area.height / 2 - (projection.vMax - vMid) * ppm * this.scale,
      )
      .setScale(this.scale);
    this.world.add(scene.add.image(0, 0, textureKeyOf(edition, background)).setOrigin(0, 0).setDepth(-1e9));
    this.places = placesOf(castleCount);

    const file = edition.pack.files['prop.rampart'];
    for (const [x, y, z] of this.places.castles) {
      const at = project(projection, x, y, z);
      const image = scene.add
        .image(at.x, at.y, textureKeyOf(edition, 'prop.rampart'), 0)
        .setScale(SCALES.castle)
        .setDepth(z * 1000 + y);
      if (file?.origin) image.setOrigin(file.origin.x, file.origin.y);
      image.setTint(SUNSET_TINT);
      this.world.add(image);
      this.castles.push({ image, x, z, ruined: false });
    }

    const [ax, , az] = this.places.avatar;
    this.avatar = new Actor2D(
      scene,
      edition,
      'avatar-base',
      projection,
      { dirs: 4, clips: this.clips('avatar-base', AVATAR_CLIPS_2D), figure: player, stiffness: 20 },
      this.world,
    );
    this.avatar.placeAt(ax, az);
    this.avatar.face(0, 1);
    this.avatar.tint(SUNSET_TINT);
  }

  /** Reframes the same world after the meaning rail changes the scene height. */
  setArea(area: Rect): void {
    if (
      Math.abs(this.area.x - area.x) < 0.01 &&
      Math.abs(this.area.y - area.y) < 0.01 &&
      Math.abs(this.area.width - area.width) < 0.01 &&
      Math.abs(this.area.height - area.height) < 0.01
    )
      return;
    this.area = { ...area };
    const ppm = this.projection.ppm;
    this.scale = Math.min(area.width / EXTENT.width, area.height / (EXTENT.vTop - EXTENT.vBottom)) / ppm;
    const vMid = (EXTENT.vTop + EXTENT.vBottom) / 2;
    this.world.setPosition(
      area.x + area.width / 2 + this.projection.uMin * ppm * this.scale,
      area.y + area.height / 2 - (this.projection.vMax - vMid) * ppm * this.scale,
    );
    this.world.setScale(this.scale);
    for (const mage of this.mages.values()) mage.sprite.setScale(SCALES.mage);
  }

  /** Mage rectangles in game pixels, from the displayed sprite bounds. */
  mageRects(): Rect[] {
    const rects: Rect[] = [];
    for (const mage of this.mages.values()) {
      const sprite = mage.sprite;
      const width = sprite.displayWidth;
      const height = sprite.displayHeight;
      if (!(width > 0 && height > 0)) continue;
      const left = this.world.x + (sprite.x - width * sprite.originX) * this.scale;
      const top = this.world.y + (sprite.y - height * sprite.originY) * this.scale;
      rects.push({ x: left, y: top, width: width * this.scale, height: height * this.scale });
    }
    return rects;
  }

  /** Grows only undersized mages; the scene keeps its shared camera frame. */
  fitMages(minHeight: number): void {
    const heights = this.mageRects().map((rect) => rect.height);
    const smallest = Math.min(...heights);
    if (!(smallest > 0) || smallest >= minHeight) return;
    const fit = (minHeight + 1) / smallest;
    for (const mage of this.mages.values()) mage.sprite.setScale(SCALES.mage * fit);
  }

  private clips(model: string, list: readonly string[]): string[] {
    return list.filter((c) => this.edition.bindings[`${model}.${c}`]);
  }

  /** Screen pixels of a world point. */
  screenOf(x: number, y: number, z: number): { x: number; y: number } {
    const p = project(this.projection, x, y, z);
    return { x: this.world.x + p.x * this.scale, y: this.world.y + p.y * this.scale };
  }

  /** Screen pixels over the held missile of an enemy (its tag hangs there). */
  missilePoint(enemyId: string): { x: number; y: number } | null {
    const m = this.missiles.get(enemyId);
    return m ? this.screenOf(m.home.x, m.home.lift + 0.75, m.home.z) : null;
  }

  /** Screen pixels over a castle. */
  castlePoint(castle: number, lift = 1.6): { x: number; y: number } {
    const c = this.places.castles[castle]!;
    return this.screenOf(c[0], lift, c[2]);
  }

  wait(seconds: number): Promise<void> {
    return new Promise((resolve) => this.scene.time.delayedCall(seconds * 1000, () => resolve()));
  }

  private tween(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return new Promise((resolve) => this.scene.tweens.add({ ...config, onComplete: () => resolve() }));
  }

  /** Moves an actor in a straight line, with an arc over the flight (a thrown fireball). */
  private glide(a: Actor2D, to: { x: number; z: number; lift: number }, ms: number, arc = 0): Promise<void> {
    const from = { x: a.x, z: a.z, lift: a.lift };
    const u = { v: 0 };
    return this.tween({
      targets: u,
      v: 1,
      duration: ms,
      onUpdate: () => {
        const k = u.v * u.v * (3 - 2 * u.v);
        a.lift = from.lift + (to.lift - from.lift) * k + Math.sin(u.v * Math.PI) * arc;
        a.placeAt(from.x + (to.x - from.x) * k, from.z + (to.z - from.z) * k);
      },
    });
  }

  /** Little bursts of light at a screen point. */
  burst(x: number, y: number, color: number, n = 14): void {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.5;
      const d = 20 + Math.random() * 26;
      const dot = this.scene.add.circle(x, y, 3 + Math.random() * 3, color).setDepth(17_000);
      this.scene.tweens.add({
        targets: dot,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d * 0.7 - 12,
        alpha: 0,
        scale: 0.3,
        duration: 550,
        ease: 'Cubic.Out',
        onComplete: () => dot.destroy(),
      });
    }
  }

  /** A glowing bolt from one screen point to another; resolves on impact. */
  private bolt(from: { x: number; y: number }, to: { x: number; y: number }, color: number): Promise<void> {
    const ball = this.scene.add
      .circle(from.x, from.y, 9, color)
      .setStrokeStyle(4, 0xffffff, 0.6)
      .setDepth(17_500);
    return this.tween({ targets: ball, x: to.x, y: to.y, duration: 340, ease: 'Quad.In' }).then(() => {
      ball.destroy();
      this.burst(to.x, to.y, color, 10);
    });
  }

  // ---------------------------------------------------------------- the castles

  /** A castle in ruins sinks and darkens; a standing castle stands full and bright. */
  setCastles(hearts: readonly number[]): void {
    hearts.forEach((h, i) => {
      const castle = this.castles[i];
      if (!castle) return;
      const ruined = h <= 0;
      if (ruined === castle.ruined) return;
      castle.ruined = ruined;
      castle.image.setScale(SCALES.castle, ruined ? SCALES.castle * 0.4 : SCALES.castle);
      castle.image.setTint(ruined ? 0x6a5a52 : SUNSET_TINT);
    });
  }

  private flashCastle(i: number): void {
    const castle = this.castles[i];
    if (!castle || castle.ruined) return;
    castle.image.setTint(0xff5a3a);
    this.scene.time.delayedCall(220, () => castle.image.setTint(castle.ruined ? 0x6a5a52 : SUNSET_TINT));
  }

  // ---------------------------------------------------------------- the mages and the missiles

  /** The mages stand up on the ridge, one behind each castle. */
  async spawn(enemies: readonly { id: string; lane: number }[]): Promise<void> {
    this.clearMissiles();
    for (const a of this.mages.values()) a.destroy();
    this.mages.clear();
    await Promise.all(
      enemies.map(async (e, i) => {
        const at = this.places.mages[e.lane]!;
        const a = new Actor2D(
          this.scene,
          this.edition,
          'skeleton-mage',
          this.projection,
          { dirs: 4, clips: this.clips('skeleton-mage', MAGE_CLIPS_2D), stiffness: 20 },
          this.world,
        );
        a.sprite.setScale(SCALES.mage);
        a.tint(SUNSET_TINT);
        a.lift = at[1];
        a.placeAt(at[0], at[2]);
        a.face(0, 1);
        a.sprite.setAlpha(0);
        this.mages.set(e.id, a);
        await this.wait(i * 0.3);
        await this.tween({ targets: a.sprite, alpha: 1, duration: 450 });
      }),
    );
  }

  /** A mage throws a fireball that flies over the plain and stops above its castle. */
  async throwMissile(enemyId: string, castle: number): Promise<void> {
    const mage = this.mages.get(enemyId);
    void mage?.play('attack', 1.4);
    if (mage) await this.wait(mage.clipSeconds('attack', 1.4) * 0.5);
    const [cx, , cz] = this.places.castles[castle]!;
    const home = { x: cx, z: cz, lift: SCENE_LAYOUT.missileHeight };
    const from = this.places.mages[castle]!;
    // A replacement belongs to the same enemy: destroy the old actor before the new one lands.
    this.dropMissile(enemyId);
    const ball = new Actor2D(
      this.scene,
      this.edition,
      'fireball',
      this.projection,
      { dirs: 4, clips: this.clips('fireball', ['fly']), idle: 'fly', stiffness: 20 },
      this.world,
    );
    ball.sprite.setScale(SCALES.fireball);
    ball.lift = from[1] + 1.6;
    ball.placeAt(from[0], from[2] + 0.3);
    // The glide owns the height. The missile joins the held bob only after it lands.
    await this.glide(ball, home, 800, 1.4);
    this.missiles.set(enemyId, { actor: ball, home, phase: castle * 1.7, state: 'held' });
  }

  private dropMissile(enemyId: string): void {
    const m = this.missiles.get(enemyId);
    if (!m) return;
    this.missiles.delete(enemyId);
    m.actor.destroy();
  }

  clearMissiles(): void {
    for (const id of [...this.missiles.keys()]) this.dropMissile(id);
  }

  /** The avatar casts the counter spell: a right word breaks the missile, a wrong word fizzles beside it. */
  async castSpell(enemyId: string, correct: boolean): Promise<void> {
    const m = this.missiles.get(enemyId);
    const at = m
      ? this.screenOf(m.home.x, m.home.lift, m.home.z)
      : this.screenOf(0, SCENE_LAYOUT.missileHeight, 0);
    if (m) this.avatar.face(m.home.x - this.avatar.x, 1);
    const cast = this.avatar.play('cast');
    await this.wait(this.avatar.clipSeconds('cast') * 0.5);
    const from = this.screenOf(this.avatar.x, 0.8, this.avatar.z);
    if (!correct) {
      await this.bolt(from, { x: at.x + 46, y: at.y + 20 }, 0x9ac8ff);
      await cast;
      this.avatar.face(0, 1);
      return;
    }
    await this.bolt(from, at, 0x7ad0ff);
    this.burst(at.x, at.y, FIREBALL, 22);
    this.dropMissile(enemyId);
    const mage = this.mages.get(enemyId);
    mage?.flash(0xffffff, 140);
    void Promise.all([cast, mage?.play('hit')]).then(() => this.avatar.face(0, 1));
  }

  /** The missile of a wrong word dives on its castle; it re-forms above a standing castle. */
  async hitCastle(enemyId: string, castle: number, health: number): Promise<void> {
    const m = this.missiles.get(enemyId);
    const c = this.places.castles[castle]!;
    if (m) {
      const home = { ...m.home };
      m.phase = 0;
      m.state = 'impact';
      await this.glide(m.actor, { x: c[0], z: c[2], lift: 1.2 }, 350);
      const at = this.castlePoint(castle, 1.2);
      this.burst(at.x, at.y, FIREBALL, 18);
      this.scene.cameras.main.shake(250, 0.005);
      this.flashCastle(castle);
      if (health <= 0) {
        this.dropMissile(enemyId);
        return;
      }
      m.actor.sprite.setAlpha(0);
      m.actor.lift = home.lift;
      m.actor.placeAt(home.x, home.z);
      await this.tween({ targets: m.actor.sprite, alpha: 1, duration: 400 });
      m.phase = castle * 1.7 + 0.5;
      m.state = 'held';
    }
  }

  async clearWave(ids: readonly string[]): Promise<void> {
    this.clearMissiles();
    await Promise.all(
      ids.map(async (id) => {
        const a = this.mages.get(id);
        if (!a) return;
        await a.play('death', 1, true);
        await this.tween({ targets: a.sprite, alpha: 0, duration: 450 });
        a.sprite.setVisible(false);
      }),
    );
  }

  storm(): void {
    for (let i = 0; i < this.castles.length; i++) {
      const at = this.castlePoint(i, 1.2);
      this.burst(at.x, at.y, 0xffe27a, 16);
    }
  }

  async victory(): Promise<void> {
    await this.avatar.play('cast', 0.8);
  }

  /** Once per frame: actors, the held missiles' bob, and the depth order. */
  update(dt: number): void {
    this.time += dt;
    for (const m of this.missiles.values()) {
      // A glide or an impact dive owns its height; only a held missile bobs.
      if (m.state !== 'held') continue;
      m.actor.lift = m.home.lift + Math.sin(this.time * 2.2 + m.phase) * 0.07;
    }
    this.avatar.update(dt);
    for (const a of this.mages.values()) a.update(dt);
    for (const m of this.missiles.values()) m.actor.update(dt);
    this.world.sort('depth');
  }
}
