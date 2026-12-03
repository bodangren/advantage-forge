# Scene additions: the Sprouts and Quest places the two reviews name

Status: done. All three phases are complete and merged at `601c1ab3`. The card moves to the archive.

Merged implementation commits on `scene-additions`: `6794fce` sky and weather, `fd25860` shared-viewer
before/after evidence, `fdba6c8` school gate and bus stop, `1b0c27a` health room, `bd85536` kindergarten,
`251edf8` hand-washing area, `147b36d` world map hub, `1a7c2a5` hero home, `174a57e` farmyard,
`3b29b76` healer clinic, `d03d127` village green, `5b4c647` one sign language, `e3f841e` oak key light,
and `555c902` vault and arena framing. Plan closes sit between the implementation commits.

The card follows `sprouts_classroom_thai_20261129` and `quest_phone_light_perf_20261129`.

Gates: light; every role model from ra-quota pick; renders and builds inside heavy-run.sh
Rules: no Thai text in scenes without Daniel's check; no student faces; no royal images

The [specification](./spec.md) owns the goal, the scope, and the acceptance list. This plan owns the
execution status.

## Phase 1: The Sprouts places

- [x] Task: Build the sky and weather set. The set holds the sun, the cloud, the rain, and the night
  with a moon and stars. (Fable, Chibi Sprouts top 5 addition 1.)
  - Commit: `6794fce` on `scene-additions`; board commit `db9d528` on `master`.
  - Render: `measure/runs/scene_additions_20261129/sky/sunny.png`,
    `measure/runs/scene_additions_20261129/sky/cloudy.png`,
    `measure/runs/scene_additions_20261129/sky/rainy.png`,
    `measure/runs/scene_additions_20261129/sky/night.png`, and `out/<asset>/render.png` plus
    `out/<asset>/sprites/preview.png` for each new asset.
  - Evidence: `measure/runs/scene_additions_20261129/sky-weather.log`; focused tests pass and the
    typecheck shows no new error against the baseline recorded there.
- [x] Task: Build the school gate and the bus stop. The set holds a gate, a footpath, a shelter, and
  the built `storytime-school-bus`. The bus scales to about 3 for a street shot. (Fable, Chibi Sprouts
  top 5 addition 3; Astra, Chibi Sprouts top 5 addition 1.)
  - Commit: `fdba6c8` on `scene-additions`.
  - Render: `measure/runs/scene_additions_20261129/school/street.png` and `out/<asset>/render.png`
    plus `out/<asset>/sprites/preview.png` for each new asset.
  - Evidence: `measure/runs/scene_additions_20261129/school-gate.log`; focused tests pass and the
    typecheck shows no new error against the baseline.
- [x] Task: Build the school health room. The room holds a bed, a wash basin, the built
  `storytime-nurse-cap`, and the built `storytime-first-aid-box`. (Fable, Chibi Sprouts top 5
  addition 4; Astra, Chibi Sprouts top 5 addition 2.)
  - Commit: `1b0c27a` on `scene-additions`.
  - Render: `measure/runs/scene_additions_20261129/health/health.png` and
    `out/<asset>/render.png` plus `out/<asset>/sprites/preview.png` for each new asset.
  - Evidence: `measure/runs/scene_additions_20261129/health-room.log`; focused tests pass and the
    typecheck shows no new error against the baseline.
- [x] Task: Build the kindergarten zones. The zones hold a lunch table and a dress-up corner with a
  mirror. (Fable, Chibi Sprouts top 5 addition 2.)
  - Commit: `bd85536` on `scene-additions`.
  - Render: `measure/runs/scene_additions_20261129/kindergarten/kind.png` and
    `out/storytime-dressup-corner/render.png` plus its 128 px sprite preview.
  - Evidence: `measure/runs/scene_additions_20261129/kindergarten.log`; focused tests pass and the
    typecheck shows no new error against the baseline.
- [x] Task: Build the hand-washing area. The area holds a child-height basin, a tap, soap, and a
  towel. (Astra, Chibi Sprouts top 5 addition 4.)
  - Commit: `251edf8` on `scene-additions`.
  - Render: `measure/runs/scene_additions_20261129/handwash/handwash.png` and `out/<asset>/render.png`
    plus 128 px sprite previews for the three new assets.
  - Evidence: `measure/runs/scene_additions_20261129/handwash.log`; focused tests pass and the
    typecheck shows no new error against the baseline.

## Phase 2: The Quest places

- [x] Task: Build the world map hub. The hub holds 8 to 10 landmark nodes and the paths between them.
  (Fable, Chibi Quest top 5 addition 1.)
  - Commit: `147b36d` on `scene-additions`. No new asset was needed; every component was built.
  - Render: `measure/runs/scene_additions_20261129/hub/hub.png`.
  - Evidence: `measure/runs/scene_additions_20261129/world-hub.log`; focused tests pass and the
    typecheck shows no new error against the baseline.
- [x] Task: Build the hero's home. The home holds a bedroom, a kitchen corner, and a sitting corner.
  It is the start area and the avatar room. (Fable, Chibi Quest top 5 addition 2.)
  - Commit: `1a7c2a5` on `scene-additions`. No new asset was needed.
  - Render: `measure/runs/scene_additions_20261129/home/home.png`.
  - Evidence: `measure/runs/scene_additions_20261129/hero-home.log`; focused tests pass and the
    typecheck shows no new error against the baseline.
- [x] Task: Build the farmyard. The yard holds pens, a vegetable garden, and a pond. It holds the
  built farm animals. (Fable, Chibi Quest top 5 addition 3.)
  - Commit: `174a57e` on `scene-additions`. No new asset was needed.
  - Render: `measure/runs/scene_additions_20261129/farm/farm.png`.
  - Evidence: `measure/runs/scene_additions_20261129/farmyard.log`; focused tests pass and the
    typecheck shows no new error against the baseline.
- [x] Task: Build the healer's clinic. The clinic holds beds, a wash basin, and the `healer`
  character. (Fable, Chibi Quest top 5 addition 4.)
  - Commit: `3b29b76` on `scene-additions`. No new asset was needed.
  - Render: `measure/runs/scene_additions_20261129/clinic/clinic.png`.
  - Evidence: `measure/runs/scene_additions_20261129/healer-clinic.log`; focused tests pass and the
    typecheck shows no new error against the baseline.
- [x] Task: Build the village green. The green holds a bandstand, benches, a kite field, a ball game
  corner, and festival stalls. (Fable, Chibi Quest top 5 addition 5.)
  - Commit: `d03d127` on `scene-additions`.
  - Render: `measure/runs/scene_additions_20261129/green/green.png` and
    `out/quest-bandstand/render.png` plus its 128 px sprite preview.
  - Evidence: `measure/runs/scene_additions_20261129/village-green.log`; focused tests pass and the
    typecheck shows no new error against the baseline.

## Phase 3: The navigation fixes

- [x] Task: Use one sign language in every map. A signpost marks a road exit. A lit arch or a door
  marks a room exit. Each map holds one tall landmark. 34 maps now hold no signpost, and 11 room and
  cave maps hold no door. (Fable, Chibi Quest item 7.)
  - Commit: `5b4c647` on `scene-additions`. No new asset was needed.
  - Render: `measure/runs/scene_additions_20261129/sign-language/abandoned-fort.png`,
    `alchemy-lab.png`, and `beach.png`.
  - Evidence: `measure/runs/scene_additions_20261129/sign-language.log`; the map sources stay
    untouched and the transform runs in `src/scene/main.ts`. Focused tests pass and the typecheck
    shows no new error against the baseline.
- [x] Task: Rotate the key light at the oak clearing in `scenes/old-oak-clearing.ts`. The tree shadow
  falls beside the trail, not on it. (Astra, Chibi Quest item 6.)
  - Commit: `e3f841e` on `scene-additions`. No new asset was needed.
  - Render: `measure/runs/scene_additions_20261129/oak/oak-before.png` and `oak-after.png`.
  - Evidence: `measure/runs/scene_additions_20261129/oak-turn.log`; the map source stays untouched
    and the key position comes from `src/scene/key-light.ts`. Focused tests pass and the typecheck
    shows no new error against the baseline.
- [x] Task: Frame the vault entrance and the arena floor. The vault entrance frames on entry. The
  arena rubble and traps move to the perimeter. (Astra, Chibi Quest items 4 and 5.)
  - Commit: `555c902` on `scene-additions`. No new asset was needed.
  - Render: `measure/runs/scene_additions_20261129/framing/vault-before-default.png`, `vault-after.png`,
    `arena-before.png`, and `arena-after.png`.
  - Evidence: `measure/runs/scene_additions_20261129/framing.log`; only the vault arrival changes and
    the arena generator is the source of the floor layout. Focused tests pass and the typecheck
    shows no new error against the baseline.
