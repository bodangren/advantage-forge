// Types of scripts/lib/seeded-map.mjs. The script is plain JavaScript; this file gives
// the test file and the callers the shape of the module.

import type { Footprint, GridCell, PlacedPiece, Sidecar } from './map-seed.mjs';

export const TILE_M: number;
export const FOOTPRINTS: Record<string, Footprint>;
export const snap: (v: number) => number;
export const pick: <T>(rng: () => number, list: readonly T[]) => T;
export const between: (rng: () => number, lo: number, hi: number) => number;
export const yawOf: (rng: () => number) => number;
export function shuffle<T>(rng: () => number, list: T[]): T[];

export interface PlaceOptions {
  yaw?: number;
  scale?: number;
  y?: number;
}

export class Layout {
  constructor(bounds: Sidecar['bounds']);
  bounds: Sidecar['bounds'];
  pieces: PlacedPiece[];
  reserved: [number, number][];
  veto: ((x: number, z: number, asset: string) => boolean) | null;
  fp(asset: string): Footprint;
  add(asset: string, x: number, z: number, options?: PlaceOptions): PlacedPiece;
  fits(asset: string, x: number, z: number, scale?: number): boolean;
  tryAdd(asset: string, x: number, z: number, options?: PlaceOptions): boolean;
  scatter(
    rng: () => number,
    asset: string,
    count: number,
    sample: (rng: () => number) => [number, number],
    options?: PlaceOptions & { tries?: number },
  ): number;
  countOf(assets: readonly string[]): number;
  reserveDisc(x: number, z: number, radius: number): void;
  reservePath(routes: readonly (readonly GridCell[])[]): void;
}

export function routeBy(
  open: (cell: GridCell) => GridCell[],
  from: GridCell,
  to: GridCell,
): GridCell[] | null;
export function unionCells(routes: readonly (readonly GridCell[])[]): GridCell[];
export function planPath(
  rng: () => number,
  layout: Layout,
  ends: {
    range: { minX: number; maxX: number; minZ: number; maxZ: number };
    entry: GridCell;
    exit: GridCell;
    focal: GridCell[];
  },
): GridCell[][] | null;
export function generateSeeded(
  seed: number,
  build: (rng: () => number, seed: number) => { map: PlacedPiece[]; sidecar: Sidecar } | null,
): { map: PlacedPiece[]; sidecar: Sidecar };
export function writeSeeded(slug: string, seed: number, data: { map: PlacedPiece[]; sidecar: Sidecar }): void;
export function runGeneratorCli(
  moduleUrl: string,
  slug: string,
  generate: (seed: number) => { map: PlacedPiece[]; sidecar: Sidecar },
  argv?: string[],
): void;
