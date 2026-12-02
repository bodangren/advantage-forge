/**
 * The 2D stage of Paladin's Twin Soul: the baked chapel behind sprites of the paladin, the shades,
 * the bolt, and the free souls. It reads the same `SCENE_LAYOUT` slots as the 3D view
 * (../view/scene-layout.ts), so both renderers show the same scene.
 *
 * One 2D unit is one CSS px: the Phaser buffer has the size of the live canvas (see game.ts), so a
 * box in game px is a box in CSS px. Each actor is sized in px from its model size in meters, with
 * the 64 px per meter of the 2D sprite pack, and stands on its ground point.
 */
import type * as Phaser from 'phaser';
import type { RuntimeEdition } from '../../../apk3d/contracts/index.js';
import { animationKeyOf, textureKeyOf } from '../../../apk3d/view2d/index.js';

export { SCENE_LAYOUT } from '../view/scene-layout.js';

/** Pixels per meter of the 2D sprites (scripts/apk2d-sprites.ts). */
const SPRITE_PPM = 64;
/** A standing figure is drawn a little shorter than tall: the sprite camera looks down at 45 degrees. */
const FORESHORTEN = 0.85;

/** The size of each model in meters (width, height), from its Forge build. */
export const MODEL_SIZE_M: Readonly<Record<string, readonly [number, number]>> = {
  'avatar-base': [0.5, 0.9],
  specter: [0.73, 1.12],
  wraith: [0.88, 0.99],
  ghost: [0.66, 0.8],
  bolt: [0.4, 0.3],
  soul: [0.29, 0.35],
};

export interface Box2D {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

type Shape = Phaser.GameObjects.Sprite | Phaser.GameObjects.Ellipse;

/** One sprite on the stage: sized in px, placed by the center of its box. */
export class Piece2D {
  readonly object: Shape;
  /** The scale that makes the short side of the box `minPx` (set by `fit`). */
  scale = 1;
  private cx = 0;
  private cy = 0;
  readonly sizeM: readonly [number, number];
  /** The `Phaser.GameObjects.Sprite` when the pack has its sheet; an ellipse stands in otherwise. */
  readonly sheet: boolean;
  private alpha = 1;

  constructor(
    scene: Phaser.Scene,
    private readonly edition: RuntimeEdition,
    readonly model: string,
    clip: string,
    color: number,
    depth: number,
  ) {
    this.sizeM = MODEL_SIZE_M[model] ?? [0.6, 0.8];
    const file = edition.pack.files[`${model}.${clip}`];
    const key = file ? textureKeyOf(edition, file.id) : '';
    if (file && scene.textures.exists(key)) {
      const sprite = scene.add.sprite(0, 0, key);
      if (file.origin) sprite.setOrigin(file.origin.x, file.origin.y);
      const names = Object.keys(file.animations ?? {});
      const name = names.find((n) => n.startsWith(`${clip}.s`)) ?? names[0];
      const anim = name ? animationKeyOf(edition, file.id, name) : '';
      if (anim && scene.anims.exists(anim)) sprite.play(anim);
      this.object = sprite;
      this.sheet = true;
    } else {
      const ellipse = scene.add.ellipse(
        0,
        0,
        SPRITE_PPM * this.sizeM[0],
        SPRITE_PPM * this.sizeM[1] * FORESHORTEN,
        color,
        0.85,
      );
      ellipse.setOrigin(0.5, 1);
      this.object = ellipse;
      this.sheet = false;
    }
    this.object.setDepth(depth);
  }

  /** Scales so the short side of the box is `minPx` and centers the box on (cx, cy). */
  fit(cx: number, cy: number, minPx: number): void {
    this.scale = minPx / (Math.min(this.sizeM[0], this.sizeM[1] * FORESHORTEN) * SPRITE_PPM);
    this.object.setScale(this.scale);
    this.moveTo(cx, cy);
  }

  /** Centers the box on (cx, cy): the sprite stands on the ground point under the box. */
  moveTo(cx: number, cy: number): void {
    this.cx = cx;
    this.cy = cy;
    this.object.setPosition(cx, cy + this.box().h / 2);
  }

  box(): Box2D {
    return {
      cx: this.cx,
      cy: this.cy,
      w: this.sizeM[0] * SPRITE_PPM * this.scale,
      h: this.sizeM[1] * SPRITE_PPM * FORESHORTEN * this.scale,
    };
  }

  get center(): { x: number; y: number } {
    return { x: this.cx, y: this.cy };
  }

  setAlpha(value: number): void {
    this.alpha = value;
    this.object.setAlpha(value);
  }

  get opacity(): number {
    return this.alpha;
  }

  setScaleFactor(k: number): void {
    this.object.setScale(this.scale * k);
  }

  destroy(): void {
    this.object.destroy();
  }
}

/** The baked chapel: one image that covers the whole canvas, behind everything. */
export class Backdrop2D {
  private readonly image: Phaser.GameObjects.Image | null;

  constructor(scene: Phaser.Scene, edition: RuntimeEdition, file: string) {
    const key = edition.pack.files[file] ? textureKeyOf(edition, file) : '';
    this.image = key && scene.textures.exists(key) ? scene.add.image(0, 0, key).setDepth(-10) : null;
    scene.cameras.main.setBackgroundColor('#0f1a24');
  }

  /** Scales the image to cover the canvas (a crop at the edges) and centers it. */
  cover(width: number, height: number): void {
    if (!this.image) return;
    const k = Math.max(width / this.image.width, height / this.image.height);
    this.image.setScale(k).setPosition(width / 2, height / 2);
  }
}
