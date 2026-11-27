/**
 * Magic Defense in 2D (Phaser): the fallback for old phones and the renderer a player may choose.
 * The same core decides everything (../core) and the same driver plays the events (../view/driver.ts);
 * this view gives the driver a Phaser presentation on the same scene as the 3D view (../view/scene.ts,
 * the picked look "c2"): the baked plain and ridge, the castles, the skeleton mages with their
 * fireballs, and the student's avatar, all from the `primary-chibi-2d` pack. Each held fireball has
 * a tag with its Thai meaning, and the paper card (`Card2D`) holds the meaning and the spell
 * buttons. Nothing is timed. On a phone the scene is above the card; on a wide screen, beside it.
 */
import type * as Phaser from 'phaser';
import { preloadAssetBindings, type PracticeInput } from '../../../apk3d/contracts/index.js';
import { AudioBus, installAudioUnlock, wireChibiSounds } from '../../../apk3d/audio/index.js';
import { SESSION_OPTIONS_DEFAULT, type Game2DContext } from '../../../apk3d/factory/index.js';
import { createI18n } from '../../../apk3d/i18n/catalog.js';
import { playerFigure } from '../../../apk3d/avatar/portrait-of.js';
import { banner, Card2D, COLORS, fitGameSize, popup, recolorTag, registerSheetAnimations, StatusBar2D, tag, textureKeyOf, type FigureSource, type Rect } from '../../../apk3d/view2d/index.js';
import { createMagicDefense, type MagicDefenseCommand, type MagicDefenseInput, type Round } from '../core/index.js';
import { AVATAR_CLIPS_2D, FILES_2D } from '../manifest.js';
import strings from '../strings.en.js';
import { MagicDefensePlayer, type Presentation, type Sfx } from '../view/driver.js';
import { SCENE_LAYOUT } from '../view/scene.js';
import { nextCommand } from '../qc/bot.js';
import { BACKGROUND_FILE, PROJECTION } from './projection.gen.js';
import { MissileStage2D } from './scene2d.js';
import './magic-defense-2d.css';

const SFX: Record<Sfx, string> = { pick: 'tap', correct: 'correct', wrong: 'wrong', hit: 'hit', defeat: 'defeat', victory: 'victory', storm: 'spawn' };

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
  wireChibiSounds(audio, ctx.soundBase, ['tap', 'correct', 'wrong', 'hit', 'defeat', 'victory', 'spawn', 'whoosh']);
  const unlock = ctx.audio ? null : installAudioUnlock(audio);
  let frame: ((time: number) => void) | null = null;

  function preload(this: Phaser.Scene): void {
    preloadAssetBindings(this.load, edition, needed, ctx.resolveUrl);
  }

  function create(this: Phaser.Scene): void {
    const scene = this;
    const { width: W, height: H } = scene.scale;
    const portrait = H > W;
    for (const id of needed) registerSheetAnimations(scene.anims, edition, id);

    // ---------------------------------------------------------------- layout: the battle and the card
    const top = 66;
    const battle: Rect = portrait ? { x: 0, y: top, width: W, height: H * 0.6 - top } : { x: 0, y: top, width: W * 0.56, height: H - top };
    const cardArea = (): Rect => {
      const { width, height } = scene.scale;
      return height > width
        ? { x: 10, y: height * 0.5, width: width - 20, height: height * 0.5 - 10 }
        : { x: width * 0.56 + 6, y: 66, width: width * 0.44 - 16, height: height - 74 };
    };
    scene.cameras.main.setBackgroundColor(SCENE_LAYOUT.sunset.skyHorizon);
    // A missing avatar sheet selects a neutral silhouette; healthy sheets keep the real texture.
    const avatarReady = AVATAR_CLIPS_2D.every((clip) => {
      const file = edition.pack.files[`avatar-base.${clip}`];
      return Boolean(file) && scene.textures.exists(textureKeyOf(edition, file!.id)) === true;
    });
    const figure: FigureSource | null = launchFigure ?? (avatarReady ? null : {
      image: null,
      ready: Promise.resolve(false),
      size: 64,
      ppm: 64,
      origin: { x: 0.5, y: 0.85 },
      facing: 1,
    });
    const sim = createMagicDefense(story as MagicDefenseInput, { seed, helper: options.helper });
    const stage = new MissileStage2D(scene, edition, PROJECTION, BACKGROUND_FILE, battle, sim.state.castles.length, figure);

    // ---------------------------------------------------------------- HUD
    const status = new StatusBar2D(scene, t('place'));
    // Native DOM buttons over the canvas: keyboard-focusable, named from the game catalog,
    // and sized in CSS pixels so the FIT scale cannot shrink them on a phone.
    const canvasParent = scene.game.canvas.parentElement ?? document.body;
    if (getComputedStyle(canvasParent).position === 'static') canvasParent.style.position = 'relative';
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
    const stormButton = control(
      t('stormButton'),
      '⚡0/100',
      () => {
        if (stormReady) void player?.storm();
      },
    );
    const storyButton = ctx.host?.openStory ? control(t('story'), '📖', () => ctx.host?.openStory?.()) : null;
    const controlButtons = [muteButton, stormButton, storyButton].filter((b): b is HTMLButtonElement => Boolean(b));
    let scenePaused = false;
    let gamePaused = false;
    let controlsBlocked = false;
    let cardRef: Card2D | null = null;
    /** The reader, a paused scene, or a paused game suppress pointer and keyboard input. */
    const syncControls = (): void => {
      controlsBlocked = scenePaused || gamePaused || Boolean(document.querySelector('.reader.over-game'));
      controls.inert = controlsBlocked;
      cardRef?.setAnswersPaused(controlsBlocked);
      for (const button of controlButtons) {
        button.disabled = controlsBlocked || (button === stormButton && !stormReady); // pause/reader-open suppress; resume/close restore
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
    readerObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    let place = '';
    let hearts = '';
    const drawStatus = (): void => status.set(`${place} ${hearts}`, '');
    const card = new Card2D(scene, cardArea, () => audio.play('tap'), portrait ? 'bottom' : 'top', 18_000, { nativeAnswers: true });
    cardRef = card;
    card.setAnswersPaused(controlsBlocked);
    let awaiting: 'round' | null = null;
    audio.defineSfx('whoosh', (s) => s.noise(0.2, 0.12, 1800));

    // The Thai meaning of each held missile, kept over its fireball every frame.
    const labels = new Map<string, Phaser.GameObjects.Container>();
    const clearLabels = (): void => {
      for (const s of labels.values()) s.destroy();
      labels.clear();
    };
    let round: Round | null = null;
    const markActive = (): void => {
      for (const [id, label] of labels) {
        const active = Boolean(round && id === round.enemyId);
        // A dark fill, a contrasting frame, and a named badge: the active cue is not color alone.
        recolorTag(label, active ? 0x2b1d3a : COLORS.tagFill, active ? 0xffd84a : 0xb88cff);
        const badge = label.list.find((o) => o.name === 'md-active') as Phaser.GameObjects.Text | undefined;
        if (active && !badge) {
          const made = scene.add
            .text(0, -label.height / 2 - 8, t('missile'), {
              fontFamily: 'Fredoka, Mitr, system-ui, sans-serif',
              fontSize: '13px',
              color: '#2b1d3a',
              backgroundColor: '#ffd84a',
              padding: { x: 6, y: 2 },
            })
            .setOrigin(0.5)
            .setName('md-active');
          label.add(made);
        } else if (active) {
          badge!.setText(t('missile'));
        } else if (badge) {
          badge.destroy();
        }
      }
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
        stormButton.disabled = !stormReady || controlsBlocked; // pause or the open reader keeps the storm disabled
        stormButton.setAttribute('aria-disabled', String(stormButton.disabled));
        stormButton.classList.toggle('ready', stormReady);
        stormButton.setAttribute('aria-label', `${t('stormButton')}, ${stormReady ? t('stormReady') : t('stormCharging')}`);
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
        labels.get(enemy.id)?.destroy();
        labels.delete(enemy.id);
        await stage.throwMissile(enemy.id, missile.castle);
        labels.set(enemy.id, tag(scene, missile.prompt, 18, COLORS.tagFill, 0xb88cff, true, battle.width - 24).setDepth(17_000));
        markActive();
      },
      showRound(r, cast) {
        round = r;
        markActive();
        card.begin();
        card.line(t('castThe'), 16, '#6a5a8a', { bold: false });
        card.line(r.prompt, 30);
        awaiting = 'round';
        void card.choose(r.choices.map((c) => ({ id: String(c.index), text: c.term, disabled: c.blocked }))).then((id) => {
          awaiting = null;
          cast(Number(id));
        });
      },
      hideRound: () => card.hide(),
      async markCast(choice, correct) {
        const active = round;
        const rightTerm = active ? active.choices.find((c) => c.wordId === active.wordId)?.term ?? '' : '';
        card.markChoice(String(choice), correct, rightTerm);
        const label = round ? labels.get(round.enemyId) : undefined;
        if (label) recolorTag(label, correct ? COLORS.green : 0x5a2a2a, correct ? 0xffffff : COLORS.red);
        if (correct) await card.feedback(true, `<b>${t('right')}</b>`);
        else await card.feedback(false, t('blocked'));
        await stage.wait(correct ? 0.5 : 0.8);
        if (!correct && label) recolorTag(label, COLORS.tagFill, 0xb88cff);
      },
      async castSpell(enemy, correct) {
        audio.play('whoosh');
        await stage.castSpell(enemy.id, correct);
        if (correct) {
          audio.play('hit');
          labels.get(enemy.id)?.destroy();
          labels.delete(enemy.id);
        }
      },
      async castleHit(enemy, _hero, castle, health) {
        await stage.hitCastle(enemy.id, castle, health);
        audio.play('hit');
        const at = stage.castlePoint(castle, 1.9);
        popup(scene, at.x, at.y, t('castleHit'), '', 17_800);
        if (health <= 0) {
          labels.get(enemy.id)?.destroy();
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
    player = new MagicDefensePlayer({ sim, story, seed, presentation, complete: (r, o, e) => ctx.complete(r, o, e) });

    // ---------------------------------------------------------------- frames and the QC hook
    let last = 0;
    frame = (time: number) => {
      const dt = Math.min(0.1, last ? (time - last) / 1000 : 0);
      last = time;
      stage.update(dt);
      for (const [id, label] of labels) {
        const at = stage.missilePoint(id);
        if (at) {
          // Keep a long Thai tag inside the battle rect, clear of the card and the screen edge.
          const half = (label.width * label.scaleX) / 2;
          const minX = battle.x + half + 2;
          const maxX = battle.x + battle.width - half - 2;
          const x = minX <= maxX ? Math.max(minX, Math.min(maxX, at.x)) : battle.x + battle.width / 2;
          label.setPosition(x, at.y);
        }
      }
    };
    const hook: MagicDefense2DTest = {
      state: () => sim.state,
      card: () => ({ awaiting, targets: card.targets }),
      size: () => ({ width: W, height: H }),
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
      card.hide();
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
