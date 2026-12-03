# Complete 2D look and lobby parity

## Purpose

Resolve the documented 2D fallback limits for unlocked looks and the WebGL2-only 3D lobby.

2026-10-06: the 2D pack holds the six heroes and every 3D color preset of each (`<hero>@<preset>.<clip>`, track `apk_pack_release_20261006`). This track makes the 2D views offer them; today the 2D manifests list three heroes (`HEROES_2D`) and the default look.

## Acceptance criteria

- The 2D fallback follows the agreed behavior for unlocked hero looks.
- A device without WebGL2 receives a deliberate selector presentation.
- The fallback has visual review evidence on small and narrow screens.
- The renderer setting remains stable across both presentations.

## Open decisions

1. The Primary Advantage app has its own game list, so the Forge lobby (the selector) is a demo
   only, and the hero looks will give way to the student's avatar (`avatar_system_20261001`).
   Proposal: limit this track to the Forge demo. The 2D look of the student in the app comes
   from the avatar portrait layers (`src/apk3d/avatar/portrait.ts`) in the monorepo avatar track,
   not from hero sprite presets.

   Decided 2026-12-03 by the orchestrator under the PM board rule (decide and continue): the
   proposal. The track covers the Forge demo selector and the 2D views of the hero games. The
   student look in the Primary Advantage app comes from the avatar portrait layers in the
   monorepo avatar track. Magic Defense and Paladin's Twin Soul already show the student avatar
   through playerFigure. They stay out of scope.

2. How do preset sheets reach the 2D view?

   Decided 2026-12-03: presets stay out of `FILES_2D`. `Actor2D` gains one option, `preset`,
   that builds keys with the existing `spriteSheetId` and falls back to the default sheet. The
   host binds only the chosen hero's chosen preset files on top of `requiredAssetBindings`. Red
   tests target the new fallback, not the existing key form.

3. Which games list six heroes in 2D?

   Decided 2026-12-03: only the 20 games whose 2D view calls `shownHero`. The battle stage party
   stays at three heroes, and the three party heroes keep the default looks. The nine manifests without
   `HEROES_2D` keep their current behavior.

4. How does the browser test run?

   Decided 2026-12-03: a node-environment vitest file starts vite with `vite.demo.config.ts` and
   drives Chromium with playwright, as `scripts/apk3d-shot.ts` does. The file ends in
   `.browser.test.ts` and stays out of the default vitest run. The `vitest.config.ts` exclude is
   Red's harness work, as the first Phase 2 task.

5. How does the browser gate collect the browser file?

   Decided 2026-12-03: Red's harness adds `vitest.browser.config.ts` (node environment, includes
   only `**/*.browser.test.ts`, long test timeout) and keeps the default config's exclude of
   `**/*.browser.test.ts`. The Browser gate runs the browser file through that config.

6. Where does the preset-binding logic live?

   Decided 2026-12-03: a new module `src/host/edition-2d.ts` exports `presetBindings(pack,
   required, hero, look)`. `edition2dOf` calls it, and the load-rule unit test imports it.


## Evidence

- [apk-2d3d-program.md](../../../docs/apk-2d3d-program.md)
- [color-variants.md](../../../docs/color-variants.md)

## Path policy

Existing design, code, script, source, and output paths remain stable. This track adds Measure records.
