#!/usr/bin/env bash
# Install the Lumina SFX skill at project level, pinned to one commit.
#
# The skill folder and the Python venv stay gitignored on purpose. The Lumina Open
# Game Audio License 1.0 forbids redistributing the recipe bank or a collection of
# rendered sounds as a sound pack, a sample library, a training dataset or an agent
# skill. This repository is public, so the skill stays on this machine and the repo
# keeps only the setup script, the licence rule and the credits.
#
# The script installs nothing globally and runs no recipe. It fetches the pinned
# commit, checks the commit sha and the licence files, and prepares a repo-local
# Python venv for the optional Pygame adapter.
#
# Usage: bash scripts/lumina-setup.sh [--force]
set -euo pipefail
cd "$(dirname "$0")/.."

LUMINA_REPO="https://github.com/LuminaBench/lumina-sfx.git"
LUMINA_SHA="81939e56b880532b2cb094954a50c5aa7a2ea302"
SKILL_DIR=".claude/skills/lumina-sfx"
STAGE_DIR=".claude/skills/lumina-sfx.staging"
VENV_DIR=".venv-lumina"
PY_DEPS="pygame"

log() { printf 'lumina-setup: %s\n' "$*"; }
die() { printf 'lumina-setup: %s\n' "$*" >&2; exit 1; }

# The staging folder never survives the run, on success or on failure.
cleanup() { rm -rf "$STAGE_DIR"; }
trap cleanup EXIT

force=0
if [ "${1:-}" = "--force" ]; then
  force=1
fi

# The commit sha of an installed tree, or an empty string when there is none.
installed_sha() {
  if [ ! -d "$SKILL_DIR/.git" ]; then
    return 0
  fi
  git -C "$SKILL_DIR" rev-parse HEAD 2>/dev/null || true
}

# Fetch the pinned commit into the staging folder and check it.
# The network to GitHub drops often, so the fetch is retried.
fetch_skill() {
  rm -rf "$STAGE_DIR"
  local attempt=1
  while true; do
    mkdir -p "$STAGE_DIR"
    git -C "$STAGE_DIR" init -q
    git -C "$STAGE_DIR" remote add origin "$LUMINA_REPO"
    if git -C "$STAGE_DIR" fetch -q --depth 1 origin "$LUMINA_SHA"; then
      break
    fi
    rm -rf "$STAGE_DIR"
    if [ "$attempt" -ge 4 ]; then
      die "the fetch of $LUMINA_SHA failed after $attempt attempts"
    fi
    log "the fetch failed, attempt $attempt of 4"
    attempt=$((attempt + 1))
    sleep 3
  done
  git -C "$STAGE_DIR" checkout -q FETCH_HEAD
  local head
  head="$(git -C "$STAGE_DIR" rev-parse HEAD)"
  if [ "$head" != "$LUMINA_SHA" ]; then
    die "the fetched commit is $head, not the pinned $LUMINA_SHA"
  fi
  local file
  for file in LICENSE engine/hrtf/LICENSE.txt engine/hrtf/NOTICE.md SKILL.md; do
    if [ ! -f "$STAGE_DIR/$file" ]; then
      die "the fetched tree has no $file"
    fi
  done
  printf '%s\n' "$LUMINA_SHA" >"$STAGE_DIR/.lumina-install-sha"
}

# Move the staged tree into place. A working install is kept until the new one is
# in place, and it comes back if the move fails.
install_skill() {
  local previous=""
  if [ -e "$SKILL_DIR" ]; then
    previous="$SKILL_DIR.previous.$$"
    rm -rf "$previous"
    mv "$SKILL_DIR" "$previous"
  fi
  if mv "$STAGE_DIR" "$SKILL_DIR"; then
    rm -rf "$previous"
    return 0
  fi
  if [ -n "$previous" ]; then
    mv "$previous" "$SKILL_DIR"
  fi
  die "the new install could not move into place"
}

# The repo-local venv for the optional Pygame adapter. The host Python stays clean.
setup_venv() {
  local candidate python=""
  for candidate in "${PYTHON:-}" python3 python3.11 python3.12 python3.13 python3.14; do
    if [ -z "$candidate" ]; then
      continue
    fi
    if ! command -v "$candidate" >/dev/null 2>&1; then
      continue
    fi
    if [ ! -x "$VENV_DIR/bin/pip" ]; then
      rm -rf "$VENV_DIR"
      if ! "$candidate" -m venv "$VENV_DIR" >/dev/null 2>&1; then
        continue
      fi
    fi
    if [ -x "$VENV_DIR/bin/pip" ]; then
      python="$candidate"
      break
    fi
  done
  if [ -z "$python" ]; then
    log "no Python could create a venv with pip, the Pygame adapter stays unused"
    return 0
  fi
  if ! "$VENV_DIR/bin/pip" freeze 2>/dev/null | grep -qx "$PY_DEPS"; then
    if ! "$VENV_DIR/bin/pip" install --quiet --disable-pip-version-check "$PY_DEPS" >/dev/null 2>&1; then
      log "pip could not install $PY_DEPS, the Pygame adapter stays unused"
    fi
  fi
  "$VENV_DIR/bin/pip" freeze >"$VENV_DIR/pip-freeze.txt" 2>/dev/null || true
  log "the pip freeze is in $VENV_DIR/pip-freeze.txt"
}

current="$(installed_sha)"
if [ "$force" -eq 0 ] && [ "$current" = "$LUMINA_SHA" ] && [ -f "$SKILL_DIR/LICENSE" ]; then
  log "the skill is already installed at $LUMINA_SHA"
else
  log "fetching $LUMINA_SHA"
  fetch_skill
  install_skill
  log "the skill is installed at $LUMINA_SHA"
fi

setup_venv

log "the code licence is $SKILL_DIR/LICENSE, MIT"
log "the sound licence is the Lumina Open Game Audio License 1.0 in the same file"
log "the hrtf notice is $SKILL_DIR/engine/hrtf/NOTICE.md"
log "never put a Lumina sound into a pack we sell or give away"
