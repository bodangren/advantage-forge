# Implementation plan: a separate Vite cache for forge and each worktree

Status: planned. The plan records execution state. Lane: light. One phase.

Track: `forge_vite_cache_20261222`.

## Fault

A `forge` render overwrites the Vite dependency cache (`node_modules/.vite/deps`) that a running test suite uses. A render from a worktree that shares `node_modules` by symlink does the same.

## Present state

- `src/cli/forge.ts` and `vite.config.ts` use `FORGE_VITE_CACHE` only when it is set.
- `vite.demo.config.ts` sets no `cacheDir`.

## Workaround

Export this value before a forge run:

```bash
export FORGE_VITE_CACHE="$HOME/.cache/forge-vite"
```

## Phase 1: Separate caches

- [ ] Task: Give `src/cli/forge.ts` its own `cacheDir` when `FORGE_VITE_CACHE` is not set.
- [ ] Task: Give `vite.demo.config.ts` one `cacheDir` for each worktree.
