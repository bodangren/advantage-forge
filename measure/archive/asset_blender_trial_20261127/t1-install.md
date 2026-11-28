# T1 evidence: headless Blender install

- Blender: 5.3.0 (build hash 02f0899d78e3, 2026-11-10), official linux-x64 tarball.
- Tarball SHA-256 verified against blender.org: `dacb8264197a3f7fda6001285a5a506fc97ee943881261c2c3bd63c882f22e05
  blender-5.3.0-linux-x64.tar.xz` — `sha256sum -c` prints OK.
- Install path: `~/opt/blender-5.3.0-linux-x64` (no sudo, no apt). `blender --background
  --version` prints 5.3.0. Download dir `~/blender-dl` holds only the tarball + .sha256.
- blender-mcp: isolated venv `~/opt/blender-mcp-venv` (built with `uv venv`, no system
  packages touched). pip package `blender-mcp` 2.0.0 (`mcp-for-blender` 2.3.3,
  module `blender_mcp` imports OK). Not wired into any OpenCode/opencode config.
- blender-skills: cloned to `~/blender-skills-src`, commit `904095f`, v1.3.0, MIT,
  94 skills. The repo ships guidance only (SKILL.md + references, no .py files):
  trial scripts follow the skill workflows and run via `blender --background --python`.
  Skills read for this trial: `export-pipeline`, `retopology`, `uv-workflow`,
  `asset-optimization`, `prop-artist`, `chibi-style`.
- Skill headless export: `scripts/t1-export-test.py` (export-pipeline workflow:
  apply transforms, cleanup, selected-object GLB, +Y up, verify) prints
  `T1-EXPORT-OK bytes=1828`, output `out/blender-trial/t1/t1-cube.glb`.
