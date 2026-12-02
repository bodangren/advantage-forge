/**
 * The 2D stage of Paladin's Twin Soul: the baked chapel behind sprites of the paladin, the shades,
 * the bolt, and the free souls. It reads the same `SCENE_LAYOUT` slots as the 3D view
 * (../view/scene-layout.ts), so both renderers show the same scene.
 *
 * One 2D unit is one CSS px: the Phaser buffer has the size of the live canvas (see game.ts), so a
 * box in game px is a box in CSS px. Each actor is sized in px from the figure it draws: the box is
 * the part of the displayed frame that holds pixels. A sheet or a figure that does not load shows
 * the kit's neutral grey figure.
 */
import type * as Phaser from 'phaser';
import type { RuntimeEdition } from '../../../apk3d/contracts/index.js';
import {
  animationKeyOf,
  figureTexture,
  silhouetteCanvas,
  SPRITE_PPM,
  textureKeyOf,
  type FigureSource,
} from '../../../apk3d/view2d/index.js';

export { SCENE_LAYOUT } from '../view/scene-layout.js';

/** The side of the neutral figure texture, in px (it stands for any figure that does not load). */
const NEUTRAL_SIDE = 128;
const NEUTRAL_ORIGIN = { x: 0.5, y: 0.85 } as const;
/** A pixel counts as part of the figure above this alpha. */
const ALPHA_FLOOR = 24;

export interface Box2D {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

/** What a piece draws: a clip sheet of the pack, or the student's figure from the kit. */
export type PieceSpec =
  { kind: 'sheet'; model: string; clip: string; color: number } | { kind: 'figure'; figure: FigureSource };

/** Which source a piece shows now: its sheet, the student's figure, or the neutral figure. */
export type PieceSource = 'sheet' | 'figure' | 'neutral';

/** The neutral grey figure: the stand-in for any sheet or figure that does not load. */
function neutralTexture(scene: Phaser.Scene): string {
  const key = 'neutral-figure';
  if (!scene.textures.exists(key))
    scene.textures.addCanvas(key, silhouetteCanvas(NEUTRAL_SIDE, SPRITE_PPM, NEUTRAL_ORIGIN));
  return key;
}

/** The part of one frame that holds the figure, as fractions of the frame (x0, y0, x1, y1). */
function contentOf(sprite: Phaser.GameObjects.Sprite): { x0: number; y0: number; x1: number; y1: number } {
  const frame = sprite.frame;
  const whole = { x0: 0, y0: 0, x1: 1, y1: 1 };
  const image = frame.source.image as CanvasImageSource | undefined;
  if (!image) return whole;
  const w = Math.max(1, Math.round(frame.cutWidth));
  const h = Math.max(1, Math.round(frame.cutHeight));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return whole;
  try {
    g.drawImage(image, frame.cutX, frame.cutY, w, h, 0, 0, w, h);
    const data = g.getImageData(0, 0, w, h).data;
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < h; y += 1)
      for (let x = 0; x < w; x += 1)
        if ((data[(y * w + x) * 4 + 3] ?? 0) > ALPHA_FLOOR) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    if (x1 < x0 || y1 < y0) return whole;
    return { x0: x0 / w, y0: y0 / h, x1: (x1 + 1) / w, y1: (y1 + 1) / h };
  } catch {
    return whole;
  }
}

/**
 * One sprite on the stage, sized and placed by the box of its drawn figure: the box is the part of the
 * displayed frame that holds pixels (`displayWidth` and `displayHeight` times the measured content), so
 * the hook reports what is on screen.
 */
export class Piece2D {
  readonly object: Phaser.GameObjects.Sprite;
  source: PieceSource = 'sheet';
  /** The scale that sizes the figure; `grow` multiplies it for a pop-in. */
  scale = 1;
  private grow = 1;
  private cx = 0;
  private cy = 0;
  private content = { x0: 0, y0: 0, x1: 1, y1: 1 };
  private origin: { x: number; y: number } = { x: 0.5, y: 0.5 };
  private alpha = 1;

  constructor(
    private readonly scene: Phaser.Scene,
    edition: RuntimeEdition,
    spec: PieceSpec,
    depth: number,
    /** Called when the figure image changes after the first draw (the student's figure finished loading). */
    private readonly onReload: () => void = () => undefined,
  ) {
    if (spec.kind === 'figure') {
      const figure = spec.figure;
      this.source = 'figure';
      this.object = scene.add.sprite(0, 0, figureTexture(scene, figure, SPRITE_PPM));
      this.origin = { x: figure.origin.x, y: figure.origin.y };
      void figure.ready.then((ok) => {
        if (!this.object.scene) return;
        if (ok) this.object.setTexture(figureTexture(scene, figure, SPRITE_PPM));
        else {
          this.source = 'neutral';
          this.object.setTexture(neutralTexture(scene));
          this.origin = { ...NEUTRAL_ORIGIN };
        }
        this.object.setOrigin(this.origin.x, this.origin.y);
        this.remeasure();
        this.onReload();
      });
    } else {
      const file = edition.pack.files[`${spec.model}.${spec.clip}`];
      const key = file ? textureKeyOf(edition, file.id) : '';
      if (file && scene.textures.exists(key)) {
        this.object = scene.add.sprite(0, 0, key);
        this.origin = file.origin ? { x: file.origin.x, y: file.origin.y } : { x: 0.5, y: 0.5 };
        const names = Object.keys(file.animations ?? {});
        const name = names.find((n) => n.startsWith(`${spec.clip}.s`)) ?? names[0];
        const anim = name ? animationKeyOf(edition, file.id, name) : '';
        if (anim && scene.anims.exists(anim)) this.object.play(anim);
      } else {
        this.source = 'neutral';
        this.object = scene.add.sprite(0, 0, neutralTexture(scene));
        this.origin = { ...NEUTRAL_ORIGIN };
        this.object.setTint(spec.color);
      }
    }
    this.object.setOrigin(this.origin.x, this.origin.y);
    this.object.setDepth(depth);
    this.remeasure();
  }

  private remeasure(): void {
    this.content = contentOf(this.object);
  }

  /** Scales so the short side, the long side, or the height of the drawn figure is `px`, and centers it on (cx, cy). */
  fit(cx: number, cy: number, px: number, by: 'min' | 'max' | 'height' = 'min'): void {
    const c = this.content;
    const w = (c.x1 - c.x0) * this.object.width;
    const h = (c.y1 - c.y0) * this.object.height;
    const side = by === 'min' ? Math.min(w, h) : by === 'max' ? Math.max(w, h) : h;
    this.scale = px / Math.max(1, side);
    this.applyScale();
    this.moveTo(cx, cy);
  }

  private applyScale(): void {
    this.object.setScale(this.scale * this.grow);
  }

  /** Pop-in factor on the fitted scale (0 to 1). */
  setGrow(k: number): void {
    this.grow = Math.max(0.001, k);
    this.applyScale();
    this.moveTo(this.cx, this.cy);
  }

  /** Centers the drawn figure on (cx, cy): the sprite origin lies where its pivot says. */
  moveTo(cx: number, cy: number): void {
    this.cx = cx;
    this.cy = cy;
    const c = this.content;
    this.object.setPosition(
      cx - ((c.x0 + c.x1) / 2 - this.origin.x) * this.object.displayWidth,
      cy - ((c.y0 + c.y1) / 2 - this.origin.y) * this.object.displayHeight,
    );
  }

  /** The box of the drawn figure, from the displayed frame. */
  box(): Box2D {
    const c = this.content;
    return {
      cx: this.cx,
      cy: this.cy,
      w: (c.x1 - c.x0) * this.object.displayWidth,
      h: (c.y1 - c.y0) * this.object.displayHeight,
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
