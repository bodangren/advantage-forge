/**
 * Magic Defense in 2D (Phaser): the fallback for old phones and the renderer a player may choose.
 * The same core decides everything (../core) and the same driver plays the events (../view/driver.ts);
 * this view gives the driver a Phaser presentation on the same scene as the 3D view (../view/scene.ts,
 * the picked look "c2"): the baked plain and ridge, the castles, the skeleton mages with their
 * fireballs, and the student's avatar, all from the `primary-chibi-2d` pack. A reserved DOM rail
 * holds each Thai meaning, and the paper card (`Card2D`) holds the meaning and the spell
 * buttons. Nothing is timed. On a phone the scene is above the card; on a wide screen, beside it.
 */
import type * as Phaser from 'phaser';
import { preloadAssetBindings, type PracticeInput } from '../../../apk3d/contracts/index.js';
import { AudioBus, installAudioUnlock, wireChibiSounds } from '../../../apk3d/audio/index.js';
import { SESSION_OPTIONS_DEFAULT, type Game2DContext } from '../../../apk3d/factory/index.js';
import { createI18n } from '../../../apk3d/i18n/catalog.js';
import { playerFigure } from '../../../apk3d/avatar/portrait-of.js';
import {
  banner,
  Card2D,
  fitGameSize,
  popup,
  readCanvasGeometry,
  registerSheetAnimations,
  StatusBar2D,
  textureKeyOf,
  type CanvasGeometry,
  type FigureSource,
  type Rect,
} from '../../../apk3d/view2d/index.js';
import {
  createMagicDefense,
  type MagicDefenseCommand,
  type MagicDefenseInput,
  type Round,
} from '../core/index.js';
import { AVATAR_CLIPS_2D, FILES_2D } from '../manifest.js';
import strings from '../strings.en.js';
import { MagicDefensePlayer, type Presentation, type Sfx } from '../view/driver.js';
import { SCENE_LAYOUT } from '../view/scene.js';
import { nextCommand } from '../qc/bot.js';
import { BACKGROUND_FILE, PROJECTION } from './projection.gen.js';
import { MissileStage2D } from './scene2d.js';
import { MeaningRail } from '../view/meaning-rail.js';
import { computeLayout, MIN_MAGE_PX } from '../view/layout.js';
import { layoutBadge, type Box } from '../view/tag-layout.js';
import { TurnCover2D, nextTurnCover, type TurnCoverState } from './turn-cover.js';
import '../view/magic-defense.css';
import './magic-defense-2d.css';

const SFX: Record<Sfx, string> = {
  pick: 'tap',
  correct: 'correct',
  wrong: 'wrong',
  hit: 'hit',
  defeat: 'defeat',
  victory: 'victory',
  storm: 'spawn',
};

export interface MagicDefense2DTest {
  state(): unknown;
  /** What the card waits for, and its tappable elements in game pixels (the QC driver taps them). */
  card(): { awaiting: 'round' | null; targets: unknown[] };
  size(): { width: number; height: number };
  busy(): boolean;
  dispatch(command: unknown): void;
  tick(): void;
  /** QC only: plays one correct move when the game waits for input; true when it moved. */
  auto(): boolean;
}

export function createGameConfig(ctx: Game2DContext): Readonly<Record<string, unknown>> {
  if (Array.isArray(ctx.input)) throw new Error('Magic Defense needs a practice input.');
  const story = ctx.input as PracticeInput;
  const i18n = ctx.i18n ?? createI18n([strings]).scope('magicDefense');
  const t = i18n.scope('hud').t;
  const options = ctx.options ?? SESSION_OPTIONS_DEFAULT;
  // CSS px, not FIT-scaled game px: 44 game px renders at about 36 CSS px on a portrait phone.
  const touchPx = ctx.composition?.minimumTouchTargetPx ?? 44;
  const launchFigure = playerFigure(ctx);
  const edition = ctx.edition;
  const seed = ctx.seed ?? Date.now() >>> 1;
  const needed = FILES_2D.filter((id) => edition.bindings[id]);
  const [width, height] = fitGameSize();
  const audio = ctx.audio ?? new AudioBus();
  wireChibiSounds(audio, ctx.soundBase, [
    'tap',
    'correct',
    'wrong',
    'hit',
    'defeat',
    'victory',
    'spawn',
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
    /**
     * The Phaser scene fills its live layer. Resize the rendering buffer to that
     * CSS rect instead of stretching a fixed buffer over it.
     */
    const resizeCanvas = (): CanvasGeometry => {
      const parentRect =
        typeof canvasParent.getBoundingClientRect === 'function'
          ? canvasParent.getBoundingClientRect()
          : null;
      const width = Math.max(1, Math.round(parentRect?.width || scene.scale.width));
      const height = Math.max(1, Math.round(parentRect?.height || scene.scale.height));
      if (
        typeof scene.scale.resize === 'function' &&
        (scene.scale.width !== width || scene.scale.height !== height)
      )
        scene.scale.resize(width, height);
      const style = (scene.game.canvas as { style?: CSSStyleDeclaration }).style;
      if (style) {
        style.position = 'absolute';
        style.left = '0';
        style.top = '0';
        style.width = `${width}px`;
        style.height = `${height}px`;
        style.margin = '0';
        style.marginLeft = '0';
        style.marginTop = '0';
        style.display = 'block';
      }
      return readCanvasGeometry(scene);
    };
    resizeCanvas();
    const { width: W, height: H } = scene.scale;
    const portrait = H > W;
    for (const id of needed) registerSheetAnimations(scene.anims, edition, id);

    // ---------------------------------------------------------------- layout: the battle and the card
    const top = 66;
    const battle: Rect = portrait
      ? { x: 0, y: top, width: W, height: Math.max(1, H - top - 6) }
      : { x: 0, y: top, width: W * 0.5, height: H - top };
    const cardArea = (): Rect => {
      const { width, height } = scene.scale;
      // The live canvas aspect decides where the paper sits. The same mapping
      // reads the drawn chips, native buttons, stage, and missile badges.
      const geometry = readCanvasGeometry(scene);
      const cssW = geometry.width;
      const cssH = geometry.height;
      if (cssH >= cssW) return { x: 10, y: height * 0.5, width: width - 20, height: height * 0.5 - 10 };
      /*
       * Landscape: the rail is the right column of the displayed viewport. Keep
       * the paper inside the left half of the buffer so its rendered box and its
       * native answers clear the column at every landscape width.
       */
      return { x: 6, y: height * 0.5, width: Math.min(width * 0.52, 250), height: height * 0.5 - 10 };
    };
    scene.cameras.main.setBackgroundColor(SCENE_LAYOUT.sunset.skyHorizon);
    // A missing avatar sheet selects a neutral silhouette; healthy sheets keep the real texture.
    const avatarReady = AVATAR_CLIPS_2D.every((clip) => {
      const file = edition.pack.files[`avatar-base.${clip}`];
      return Boolean(file) && scene.textures.exists(textureKeyOf(edition, file!.id)) === true;
    });
    const figure: FigureSource | null =
      launchFigure ??
      (avatarReady
        ? null
        : {
            image: null,
            ready: Promise.resolve(false),
            size: 64,
            ppm: 64,
            origin: { x: 0.5, y: 0.85 },
            facing: 1,
          });
    const sim = createMagicDefense(story as MagicDefenseInput, { seed, helper: options.helper });
    const stage = new MissileStage2D(
      scene,
      edition,
      PROJECTION,
      BACKGROUND_FILE,
      battle,
      sim.state.castles.length,
      figure,
    );

    // ---------------------------------------------------------------- HUD
    const status = new StatusBar2D(scene, t('place'));
    // Native DOM buttons overlay the live canvas: keyboard-focusable, named from
    // the game catalog, and sized in CSS pixels.
    const rail = new MeaningRail(canvasParent, canvasParent, t('missile'));
    const controls = document.createElement('div');
    controls.className = 'md2d-controls';
    canvasParent.append(controls);
    const control = (label: string, glyph: string, onTap: () => void): HTMLButtonElement => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'md2d-control';
      button.textContent = glyph;
      button.setAttribute('aria-label', label);
      button.style.minWidth = `${touchPx}px`;
      button.style.minHeight = `${touchPx}px`;
      button.addEventListener('click', onTap);
      controls.append(button);
      return button;
    };
    let muted = false;
    const muteButton = ctx.host?.toggleMute
      ? control(t('mute'), '🔊', () => {
          muted = ctx.host?.toggleMute?.() ?? false;
          muteButton!.textContent = muted ? '🔇' : '🔊';
          muteButton!.setAttribute('aria-label', `${t('mute')}, ${muted ? t('muted') : t('unmuted')}`);
          muteButton!.setAttribute('aria-pressed', String(muted));
        })
      : null;
    if (muteButton) muteButton.setAttribute('aria-pressed', String(muted));
    const stormButton = control(t('stormButton'), '⚡0/100', () => {
      if (stormReady) void player?.storm();
    });
    const storyButton = ctx.host?.openStory ? control(t('story'), '📖', () => ctx.host?.openStory?.()) : null;
    const controlButtons = [muteButton, stormButton, storyButton].filter((b): b is HTMLButtonElement =>
      Boolean(b),
    );
    let scenePaused = false;
    let gamePaused = false;
    let cardRef: Card2D | null = null;
    // The turn cover of the 2D view: every landscape viewport under 480 CSS px high is out
    // of play. The 3D view keeps its own landscape contract, so the rule lives here.
    const turnCover = new TurnCover2D(canvasParent);
    let coverState: TurnCoverState = { kind: 'hidden' };
    /** The reader, a paused scene, a paused game, or the turn cover suppress pointer and keyboard input. */
    const controlsBlocked = (): boolean =>
      scenePaused ||
      gamePaused ||
      coverState.kind === 'shown' ||
      Boolean(document.querySelector('.reader.over-game'));
    const syncControls = (): void => {
      const blocked = controlsBlocked();
      controls.inert = blocked;
      rail.el.style.pointerEvents = blocked ? 'none' : '';
      cardRef?.setAnswersPaused(blocked);
      for (const button of controlButtons) {
        button.disabled = blocked || (button === stormButton && !stormReady); // pause/reader-open/cover suppress; resume/close restore
        button.setAttribute('aria-disabled', String(button.disabled));
      }
    };
    const onPause = (): void => {
      scenePaused = true;
      syncControls(); // pause suppresses pointer and keyboard input
    };
    const onResume = (): void => {
      scenePaused = false;
      syncControls(); // resume restores pointer and keyboard input
    };
    scene.events.on('pause', onPause);
    scene.events.on('resume', onResume);
    // The factory pauses the whole game first; the scene event can be queued until resume.
    const onGamePause = (): void => {
      gamePaused = true;
      syncControls(); // game pause suppresses pointer and keyboard input before the scene event fires
    };
    const onGameResume = (): void => {
      gamePaused = false;
      scenePaused = false;
      syncControls(); // game resume restores pointer and keyboard input with its scenes
    };
    scene.game.events.on('pause', onGamePause);
    scene.game.events.on('resume', onGameResume);
    const readerObserver = new MutationObserver(() => syncControls()); // reader open suppresses, reader close restores
    readerObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class'],
    });
    let place = '';
    let hearts = '';
    const drawStatus = (): void => status.set(`${place} ${hearts}`, '');
    const card = new Card2D(scene, cardArea, () => audio.play('tap'), 'bottom', 18_000, {
      nativeAnswers: true,
    });
    cardRef = card;
    card.setAnswersPaused(controlsBlocked());
    let awaiting: 'round' | null = null;
    audio.defineSfx('whoosh', (s) => s.noise(0.2, 0.12, 1800));

    // Numbered badges stay on their missiles; meanings stay in the reserved rail.
    const labels = new Map<string, HTMLElement>();
    const clearLabels = (): void => {
      rail.clear();
      labels.clear();
    };
    let round: Round | null = null;
    const markActive = (): void => {
      rail.setActive(round?.enemyId ?? null);
      for (const [id, badge] of labels)
        badge.classList.toggle('active', Boolean(round && id === round.enemyId));
    };

    // ---------------------------------------------------------------- the game
    let player: MagicDefensePlayer | null = null;
    let stormReady = false;
    let pending: Promise<void> = Promise.resolve();

    const presentation: Presentation = {
      setCastles: (castles, max) => {
        hearts = castles.map((h) => `${'❤'.repeat(h)}${'♡'.repeat(Math.max(0, max - h))}`).join('  ');
        stage.setCastles(castles);
        drawStatus();
      },
      setMana: (v, max) => {
        stormReady = v >= max;
        stormButton.textContent = `⚡${v}/${max}`;
        stormButton.disabled = !stormReady || controlsBlocked(); // pause, the open reader, or the turn cover keeps the storm disabled
        stormButton.setAttribute('aria-disabled', String(stormButton.disabled));
        stormButton.classList.toggle('ready', stormReady);
        stormButton.setAttribute(
          'aria-label',
          `${t('stormButton')}, ${stormReady ? t('stormReady') : t('stormCharging')}`,
        );
        drawStatus();
      },
      setProgress: (wave, count, done, size) => {
        place = t('progress', { wave, count, done, size });
        drawStatus();
      },
      async spawnWave(_wave, _count, enemies) {
        clearLabels();
        audio.music('battle');
        audio.play('spawn');
        await Promise.all([banner(scene, t('intro'), '', 2.2), stage.spawn(enemies)]);
      },
      async throwMissile(missile, enemy) {
        audio.play('whoosh');
        // Remove the old meaning at the replacement boundary, before the new missile flies.
        rail.remove(enemy.id);
        labels.delete(enemy.id);
        await stage.throwMissile(enemy.id, missile.castle);
        labels.set(enemy.id, rail.add(enemy.id, missile.prompt, missile.id));
        markActive();
      },
      showRound(r, cast) {
        round = r;
        markActive();
        card.begin();
        card.line(t('castThe'), 16, '#6a5a8a', { bold: false });
        card.line(r.prompt, 30);
        awaiting = 'round';
        void card
          .choose(r.choices.map((c) => ({ id: String(c.index), text: c.term, disabled: c.blocked })))
          .then((id) => {
            awaiting = null;
            cast(Number(id));
          });
      },
      hideRound: () => card.hide(),
      async markCast(choice, correct) {
        const active = round;
        const rightTerm = active ? (active.choices.find((c) => c.wordId === active.wordId)?.term ?? '') : '';
        card.markChoice(String(choice), correct, rightTerm);
        const label = round ? labels.get(round.enemyId) : undefined;
        label?.classList.add(correct ? 'right' : 'failed');
        if (correct) await card.feedback(true, `<b>${t('right')}</b>`);
        else await card.feedback(false, t('blocked'));
        await stage.wait(correct ? 0.5 : 0.8);
        if (!correct) label?.classList.remove('failed');
      },
      async castSpell(enemy, correct) {
        audio.play('whoosh');
        await stage.castSpell(enemy.id, correct);
        if (correct) {
          audio.play('hit');
          rail.remove(enemy.id);
          labels.delete(enemy.id);
        }
      },
      async castleHit(enemy, _hero, castle, health) {
        await stage.hitCastle(enemy.id, castle, health);
        audio.play('hit');
        const at = stage.castlePoint(castle, 1.9);
        popup(scene, at.x, at.y, t('castleHit'), '', 17_800);
        if (health <= 0) {
          rail.remove(enemy.id);
          labels.delete(enemy.id);
        }
      },
      rest: () => banner(scene, t('rest.title'), t('rest.text'), 2.4),
      async storm() {
        stage.storm();
        await banner(scene, t('storm.title'), t('storm.text'), 1.8);
      },
      async clearWave(enemies) {
        clearLabels();
        await stage.clearWave(enemies.map((e) => e.id));
      },
      cardPopup: (value) => {
        const area = cardArea();
        popup(scene, area.x + area.width / 2, area.y + 40, value, 'good', 19_500);
      },
      sfx: (name) => audio.play(SFX[name]),
      async victory() {
        audio.music('calm');
        await Promise.all([stage.victory(), banner(scene, t('victory.title'), t('victory.text'), 2.2)]);
      },
      settle: () => pending,
    };
    player = new MagicDefensePlayer({
      sim,
      story,
      seed,
      presentation,
      complete: (r, o, e) => ctx.complete(r, o, e),
    });

    // ---------------------------------------------------------------- frames and the QC hook
    let last = 0;
    frame = (time: number) => {
      const dt = Math.min(0.1, last ? (time - last) / 1000 : 0);
      last = time;
      stage.update(dt);
      // The turn cover follows the live viewport: a narrow landscape is out of play.
      const nextCover = nextTurnCover(coverState, {
        kind: 'viewport',
        width: window.innerWidth,
        height: window.innerHeight,
      });
      if (nextCover.kind !== coverState.kind) {
        coverState = nextCover;
        syncControls(); // the cover takes the answer input off and gives it back
      }
      turnCover.apply(coverState);
      // Resize the buffer to the live layer, then use one mapping for the stage,
      // drawn answer chips, native buttons, rail, and missile badges.
      const geometry = resizeCanvas();
      const canvasRect = geometry.rect;
      if (!canvasRect) return;
      const parentRect = geometry.parentRect ?? canvasParent.getBoundingClientRect();
      const { offsetX, offsetY, scaleX, scaleY } = geometry;
      const cssRect = (area: Rect): Rect => {
        const at = geometry.toCss(area.x, area.y);
        return {
          ...area,
          x: at.x,
          y: at.y,
          width: area.width * scaleX,
          height: area.height * scaleY,
        };
      };
      const boxOf = (rect: DOMRect): Box => ({
        left: rect.left - parentRect.left,
        top: rect.top - parentRect.top,
        right: rect.right - parentRect.left,
        bottom: rect.bottom - parentRect.top,
      });
      const controlBoxes = [...document.querySelectorAll('.md2d-controls, .apk2d-answer')]
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        })
        .map((element) => boxOf(element.getBoundingClientRect()));

      // Inputs to the one layout function. All rectangles are canvas-relative CSS px.
      const controlsRect = document.querySelector('.md2d-controls')?.getBoundingClientRect();
      const hudBottom = controlsRect ? Math.max(0, controlsRect.bottom - canvasRect.top) : top;
      // The paper is drawn on the canvas. Card2D.fit() moves its container to the
      // actual top and draws it `y` (content height) tall. Read that rendered box,
      // never the nominal half-screen area.
      const paper = card as unknown as { box: { x: number; y: number } | null; y: number };
      const nominal = cardArea();
      const paperHeight = typeof paper.y === 'number' && paper.y > 0 ? paper.y : nominal.height;
      const cardBox: Box | null = paper.box
        ? {
            left: paper.box.x * scaleX,
            top: paper.box.y * scaleY,
            right: (paper.box.x + nominal.width) * scaleX,
            bottom: (paper.box.y + paperHeight) * scaleY,
          }
        : null;
      // The native answers are part of the rendered paper keep-out. Use their
      // real box when the shared layout places the side rail column.
      const answerNodes =
        typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
          ? document.querySelectorAll<HTMLElement>('.apk2d-answer')
          : [];
      const answerRights = [...answerNodes]
        .filter((button) => {
          const r = button.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(button).display !== 'none';
        })
        .map((button) => button.getBoundingClientRect().right - canvasRect.left);
      const keepOut: Box | null = cardBox
        ? { ...cardBox, right: Math.max(cardBox.right, ...answerRights) }
        : null;
      const fonts = [...document.querySelectorAll<HTMLElement>('.md-rail-item .md-meaning')]
        .map((el) => Number.parseFloat(getComputedStyle(el).fontSize) || 0)
        .filter((px) => px > 0);
      const textScale = fonts.length > 0 ? Math.max(1, Math.min(2, fonts[0]! / 18)) : 1;
      const layout = computeLayout({
        viewport: { width: canvasRect.width, height: canvasRect.height },
        hud: { left: 0, top: 0, right: canvasRect.width, bottom: hudBottom },
        card: keepOut,
        content: rail.contentHeights(),
        textScale,
      });
      rail.place(layout, { left: parentRect.left, top: parentRect.top });
      const sceneGame: Rect = {
        x: layout.scene.left / Math.max(0.0001, scaleX),
        y: layout.scene.top / Math.max(0.0001, scaleY),
        width: (layout.scene.right - layout.scene.left) / Math.max(0.0001, scaleX),
        height: (layout.scene.bottom - layout.scene.top) / Math.max(0.0001, scaleY),
      };
      stage.setArea(sceneGame);
      stage.fitMages(MIN_MAGE_PX / Math.max(0.0001, scaleY));
      const sceneRect = cssRect(sceneGame);
      const sceneBox: Box = {
        left: sceneRect.x,
        top: sceneRect.y,
        right: sceneRect.x + sceneRect.width,
        bottom: sceneRect.y + sceneRect.height,
      };
      const anchors = new Map<string, { x: number; y: number }>();
      for (const [id, label] of labels) {
        const at = stage.missilePoint(id);
        if (at) {
          const css = geometry.toCss(at.x, at.y);
          const x = Math.max(sceneBox.left + 14, Math.min(sceneBox.right - 14, css.x));
          const y = Math.max(sceneBox.top + 14, Math.min(sceneBox.bottom - 14, css.y));
          anchors.set(id, { x, y });
        }
      }
      const mageBoxes = stage.mageRects().map((rect) => {
        const css = cssRect(rect);
        return { left: css.x, top: css.y, right: css.x + css.width, bottom: css.y + css.height };
      });
      const placements = new Map<string, { x: number; y: number }>();
      const placed: Box[] = [];
      for (const [id, at] of anchors) {
        const label = labels.get(id)!;
        const width = label.offsetWidth || 24;
        const height = label.offsetHeight || 24;
        const placement = layoutBadge(
          {
            key: id,
            ...at,
            width,
            height,
            keepOut: mageBoxes,
            rivals: [...anchors].filter(([other]) => other !== id).map(([, point]) => point),
          },
          sceneBox,
          [...controlBoxes, ...placed],
        );
        placements.set(id, placement);
        placed.push({
          left: placement.x - width / 2,
          top: placement.y - height,
          right: placement.x + width / 2,
          bottom: placement.y,
        });
      }
      for (const [id, label] of labels) {
        const at = stage.missilePoint(id);
        const placement = placements.get(id);
        if (placement) {
          label.style.left = `${placement.x}px`;
          label.style.top = `${placement.y - label.offsetHeight / 2}px`;
          label.style.visibility = '';
        } else if (at) {
          // Keep each numbered badge inside the battle rect, clear of the card and screen edge.
          const half = 12;
          const minX = sceneRect.x + half + 2;
          const maxX = sceneRect.x + sceneRect.width - half - 2;
          const minY = sceneRect.y + half + 2;
          const maxY = sceneRect.y + sceneRect.height - half - 2;
          const css = geometry.toCss(at.x, at.y);
          const x = minX <= maxX ? Math.max(minX, Math.min(maxX, css.x)) : sceneRect.x + sceneRect.width / 2;
          const y = minY <= maxY ? Math.max(minY, Math.min(maxY, css.y)) : sceneRect.y + sceneRect.height / 2;
          label.style.left = `${x}px`;
          label.style.top = `${y}px`;
          label.style.visibility = '';
        } else label.style.visibility = 'hidden';
      }
    };
    const hook: MagicDefense2DTest = {
      state: () => sim.state,
      card: () => ({ awaiting, targets: card.targets }),
      size: () => ({ width: scene.scale.width, height: scene.scale.height }),
      busy: () => player?.isBusy ?? false,
      dispatch: (command) => {
        if (!command || typeof command !== 'object' || !player || player.isBusy) return;
        void player.play(sim.dispatch(command as MagicDefenseCommand));
      },
      tick: () => undefined,
      auto: () => {
        if (!player || player.isBusy || player.finished) return false;
        const command = nextCommand(sim.state);
        if (!command) return false;
        void player.play(sim.dispatch(command));
        return true;
      },
    };
    const qc = window as unknown as { __apk3dView2d?: MagicDefense2DTest };
    qc.__apk3dView2d = hook;
    const cleanup = (): void => {
      player?.destroy();
      frame = null;
      clearLabels();
      rail.dispose();
      card.hide();
      turnCover.dispose();
      readerObserver.disconnect();
      scene.events.off('pause', onPause);
      scene.events.off('resume', onResume);
      scene.game.events.off('pause', onGamePause);
      scene.game.events.off('resume', onGameResume);
      controls.remove();
      if (qc.__apk3dView2d === hook) delete qc.__apk3dView2d;
      unlock?.();
    };
    scene.events.once('shutdown', cleanup);
    scene.events.once('destroy', cleanup);

    drawStatus();
    void player.start();
  }

  function update(this: Phaser.Scene, time: number): void {
    frame?.(time);
  }

  return {
    width,
    height,
    backgroundColor: '#0c1118',
    render: { antialias: true, roundPixels: false },
    scene: { key: 'magic-defense', preload, create, update },
  };
}
