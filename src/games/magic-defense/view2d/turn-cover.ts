/**
 * The 2D turn cover: in every landscape viewport under 480 CSS px high the 2D view shows the
 * kit turn cover and takes the answer input off. The 3D view keeps its own landscape contract
 * (the cartridge threshold of 380 CSS px), so this rule lives in the 2D view and not in the
 * cartridge: a cartridge-wide threshold would cover the 3D view at 844x390 as well.
 *
 * The cover element is the one the kit factory made for the cartridge (`apk3d-turn`): it carries
 * the accessible instruction and the cover look. The kit shows it below 380 CSS px; the 2D view
 * shows it up to 480 CSS px and gives the input back when the viewport leaves that range.
 */

/** Landscape under this CSS px height is out of play in the 2D view. */
export const NARROW_LANDSCAPE_HEIGHT = 480;

/** The cover state of the 2D view: hidden, or shown for a narrow landscape. */
export type TurnCoverState = { kind: 'hidden' } | { kind: 'shown'; reason: 'narrow-landscape' };

/** What changes the cover state: the live viewport size in CSS px. */
export interface TurnCoverEvent {
  kind: 'viewport';
  width: number;
  height: number;
}

/**
 * The one transition: a landscape viewport under 480 CSS px high is out of play and shows the
 * cover; every other size hides it and leaves the round as it was.
 */
export function nextTurnCover(_state: TurnCoverState, event: TurnCoverEvent): TurnCoverState {
  if (event.width > event.height && event.height < NARROW_LANDSCAPE_HEIGHT)
    return { kind: 'shown', reason: 'narrow-landscape' };
  return { kind: 'hidden' };
}

/** Shows and hides the kit cover element that sits in the game container. */
export class TurnCover2D {
  private cover: HTMLElement | null = null;
  private applied: TurnCoverState['kind'] | null = null;

  constructor(private readonly container: HTMLElement) {}

  /**
   * Writes the state to the kit cover. The kit adds the element after the mount, so the lookup
   * repeats until it finds it. The writes happen only when the value moves.
   */
  apply(state: TurnCoverState): void {
    if (!this.cover || !this.cover.isConnected)
      this.cover = this.container.querySelector<HTMLElement>('.apk3d-turn');
    const cover = this.cover;
    if (!cover) return;
    const shown = state.kind === 'shown';
    const display = shown ? 'flex' : 'none';
    if (cover.style.display !== display) cover.style.display = display;
    const hidden = String(!shown);
    if (cover.getAttribute('aria-hidden') !== hidden) cover.setAttribute('aria-hidden', hidden);
    const changed = this.applied !== state.kind;
    this.applied = state.kind;
    // The keyboard user lands on the instruction when the cover shows.
    if (changed && shown && document.activeElement instanceof HTMLElement) {
      if (this.container.contains(document.activeElement)) cover.focus();
    }
  }

  dispose(): void {
    this.cover = null;
    this.applied = null;
  }
}
