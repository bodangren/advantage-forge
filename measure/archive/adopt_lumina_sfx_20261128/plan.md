# Implementation plan: adopt Lumina SFX v1.5 as the second sound source

Track: `adopt_lumina_sfx_20261128`. Lane: light. One phase.
The request comes from Daniel on 2026-11-28 (Google Task THFTNTRvZW5lZnEwT2Jycw, relayed by the PM).
No spec, no review, and no gate. The card adds no track in progress.

The source is `github.com/LuminaBench/lumina-sfx` at commit
`81939e56b880532b2cb094954a50c5aa7a2ea302` (v1.5). The code is MIT. The sounds are under the Lumina
Open Game Audio License 1.0.

The sound licence forbids redistributing the recipes or a collection of rendered sounds as a sound
pack, a sample library, a dataset or a skill. This repository is public, so the skill stays on this
machine: `scripts/lumina-setup.sh` fetches the pinned commit into `.claude/skills/lumina-sfx/`, which
is gitignored. The repo keeps the setup script, the ignore rules and the credits rule, and no Lumina
file.

## Phase 1: The adoption

- [x] Task: Adopt Lumina SFX v1.5 at the pinned commit 81939e56b880 with the licence rule and the credits. Evidence: `146bcba`

## Standing decisions

Magic Defense spell, impact and shield sounds after the current remediation round closes: use the
Lumina SFX skill at the pinned commit `81939e56b880532b2cb094954a50c5aa7a2ea302` together with the
`.claude/skills/threejs-aaa-vfx-builder` skill; keep the device floor, use the low-end fallback where
WebGL2 is missing, and check frame time with threejs-debug-profiler on the compact layout. The
earshot Chibi set stays the default where it fits, and no Lumina sound goes into a pack we sell or
give away. The orchestrator copies this into the next Magic Defense Red and Green briefs.

## What the install holds

- `scripts/lumina-setup.sh` fetches the pinned commit, checks the commit sha, keeps `LICENSE` and
  `engine/hrtf/NOTICE.md` in place, is idempotent, keeps a working install until the new one is in
  place, installs nothing globally, and prepares the repo-local `.venv-lumina` with the pip freeze
  at `.venv-lumina/pip-freeze.txt`.
- `.gitignore` holds `.claude/skills/lumina-sfx/`, `.claude/skills/lumina-sfx.staging/`,
  `.claude/skills/lumina-sfx.previous.*/` and `.venv-lumina/`.
- `sounds/README.md` holds the Lumina section: the source repo, the pinned sha, the two licences,
  the empty table of shipped Lumina sounds, the licence rule, and the use rule.

## The proof

The setup script ran here and the skill installed at the pinned sha. One recipe rendered to a WAV:
`energy-shield-block` through `node scripts/remix.mjs energy-shield-block --id
magic-defense-shield-block --format wav --dest /tmp/opencode/lumina-test`, exit 0, 47,672 bytes,
0.54 s, mono 44.1 kHz 16-bit, SHA-256
`b61e46dd4a34be22b4deff2a312d2c1046aef44e868f43d849d9ad49aa599ef0`. The file is a proof only and
stays out of the repo.

## The safety scan

The scan of the fetched tree found no paid service call, no API key, no secret, no install or
postinstall hook, no shell installer, no download-and-run script and no minified code. The three
`fetch` calls load local audio files and a local manifest. The only binary files are four preview
MP3 files under `.github/previews/`. The long lines in `recipes/_recordings/` are inline base64 PCM,
not minified code. The environment variables read are local paths: `FFMPEG_PATH`, `LUMINA_QA_OUTPUT`,
`CHROME`, `LUMINA_PLAYWRIGHT`, `LUMINA_CHROME` and `LUMINA_SCREEN_SEED`.
