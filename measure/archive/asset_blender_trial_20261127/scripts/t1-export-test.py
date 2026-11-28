"""T1 skill-runner: minimal export-pipeline skill workflow, headless.

Follows blender-skills `export-pipeline` (verify → settings → export → verify)
and `asset-optimization` (apply transforms, no unapplied scale) for a static prop:
  1. new scene, one mesh object (stands in for a trial prop);
  2. apply transforms (location/rotation/scale);
  3. recalc normals, remove doubles (mesh cleanup);
  4. export selected to GLB, +Y up, materials exported;
  5. verify: file exists and is non-empty.

Run: blender --background --python <this-script> -- <out-glb>
Read the skill first: blender-skills/export-pipeline/SKILL.md.
"""

import os
import sys

import bpy


def main() -> None:
    out_glb = sys.argv[sys.argv.index("--") + 1]
    assert out_glb.endswith(".glb"), out_glb

    # 1. new scene, one mesh object
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.mesh.primitive_cube_add(size=0.1, location=(0, 0.05, 0))
    obj = bpy.context.active_object
    obj.name = "SM_TrialProp"

    # 2. asset-optimization gate: apply transforms (no unapplied scale)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # 3. mesh cleanup
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.remove_doubles()
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")

    # 4. export-pipeline GLTF settings: selected, +Y up, materials on
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )

    # 5. verify
    size = os.path.getsize(out_glb)
    print(f"T1-EXPORT-OK bytes={size} path={out_glb}")
    assert size > 0


main()
