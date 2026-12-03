/**
 * The 2D edition's look bindings. Color presets stay out of every manifest's `requiredAssetBindings`;
 * the host binds only the sheets of the chosen hero's chosen look, so a student loads one look, not all.
 */
import { spriteSheetId, type RuntimeEdition } from '../apk3d/contracts/index.js';
import { sheetBindings, type SemanticBinding } from '../apk3d/view2d/sheets.js';

/**
 * Extra bindings (key = file id) for the chosen hero's look: one `<hero>@<look>.<clip>` sheet for each
 * `<hero>.<clip>` in `required`, in the pack. The default look, a look the pack lacks, and a look of
 * another hero bind nothing (the view then draws the default sheets).
 */
export function presetBindings(
  pack: RuntimeEdition['pack'],
  required: readonly string[],
  hero: string,
  look: string,
): Record<string, SemanticBinding> {
  if (!look || look === 'default') return {};
  const prefix = `${hero}.`;
  const ids = required
    .filter((id) => id.startsWith(prefix))
    .map((id) => spriteSheetId(hero, id.slice(prefix.length), look));
  return sheetBindings(pack, ids);
}
