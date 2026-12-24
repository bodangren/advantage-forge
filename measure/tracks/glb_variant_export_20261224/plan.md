# Implementation plan: GLB color variant export

Status: planned (opened 2026-12-24). The plan records execution state. The lane is not set. One phase.

Track: `glb_variant_export_20261224`.

Source: the code of `src/gltf.ts`. A built GLB may hold no `KHR_materials_variants`. No GLB was inspected.

- `toGlb` creates `KHRMaterialsEmissiveStrength` and, for an asset with color presets, `KHRMaterialsVariants`.
- The `NodeIO` writer of `toGlb` (line 202) registers only `KHRMaterialsEmissiveStrength`.
- The writer of `@gltf-transform/core` 4.5.1 skips an extension that is not registered. It prints "Some extensions were not registered for I/O, and will not be written."
- `tests/variants.test.ts` checks the variant materials and textures. It does not check the variant mappings.
- `docs/color-variants.md` states that the GLB holds `KHR_materials_variants`.

## Phase 1: Variant export

- [ ] Task: Confirm on one built GLB whether the variants are missing.
- [ ] Task: Register `KHRMaterialsVariants` in the writer, and add a test that reads a built GLB.
- [ ] Task: Record which released files would change on their next build.
