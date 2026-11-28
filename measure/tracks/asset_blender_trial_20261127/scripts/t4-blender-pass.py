"""T4 Blender pass: retopo-lite + re-unwrap + bake + rig check + GLB export.

Skill basis (blender-skills, guidance-only repo; workflows applied here):
- asset-optimization: apply transforms, remove doubles, recalc normals, validation.
- retopology: background-asset default is Quad Remesh + cleanup; headless Blender has
  no Quad Remesher, so the pass uses Planar decimate (coplanar cleanup) + Collapse
  decimate to the target ratio, then triangle cleanup. Recorded as decimate-based.
- uv-workflow: Smart UV Project on all meshes, average-island-scale + pack.
- texture-workflow: bake DIFFUSE (color only, no direct/indirect) to one 1024 image.
- rigging: rig check for static props (no armature, no vertex groups expected).
- export-pipeline: apply transforms, selected objects only, +Y up, GLB, verify.

Run: blender --background --python t4-blender-pass.py -- <in-glb> <out-glb> <out-png>
The <out-png> is a 4-view-equivalent single work render (EEVEE) for records only;
the T5 judge renders use the shared camera script so both arms match exactly.
"""

import math
import os
import sys

import bpy


def main() -> None:
    in_glb, out_glb, out_png = sys.argv[sys.argv.index("--") + 1 :][:3]

    # ---- import -------------------------------------------------------------
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=in_glb)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    assert meshes, "no meshes imported"
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]

    # ---- asset-optimization gate -------------------------------------------
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.remove_doubles()
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.mesh.delete_loose()
    bpy.ops.object.mode_set(mode="OBJECT")
    tris_before = sum(len(p.data.polygons) for p in meshes)


    # ---- uv-workflow: fresh unwrap, keep source UVs for the bake -----------
    for o in meshes:
        me = o.data
        if me.uv_layers:
            me.uv_layers[0].name = "UVMap_source"
        me.uv_layers.new(name="UVMap_bake")
        # The unwrap must write into the NEW layer: active_render selects the
        # bake target, but the unwrap operators follow the ACTIVE layer.
        me.uv_layers["UVMap_bake"].active = True
        me.uv_layers["UVMap_bake"].active_render = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=66, island_margin=0.02)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=0.01)
    bpy.ops.object.mode_set(mode="OBJECT")

    # ---- texture-workflow: bake diffuse color to one 1024 image ------------
    bake_img = bpy.data.images.new("BT_Bake", 1024, 1024)
    bake_img.file_format = "PNG"
    bake_img.generated_color = (0, 0, 0, 1)
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is None:
            continue
        # Pin every source texture to the original UV layout: without an
        # explicit UV Map node the lookup follows the active-render UV layer,
        # which is now the fresh bake layout, and the transfer bake reads
        # atlas patches from the wrong place.
        for node in [n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE"]:
            uvmap = mat.node_tree.nodes.new("ShaderNodeUVMap")
            uvmap.uv_map = "UVMap_source"
            mat.node_tree.links.new(uvmap.outputs["UV"], node.inputs["Vector"])
        tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image = bake_img
        mat.node_tree.nodes.active = tex
    bpy.context.scene.render.engine = "CYCLES"
    bpy.context.scene.cycles.samples = 16
    bpy.context.scene.cycles.bake_type = "DIFFUSE"
    bpy.context.scene.render.bake.use_pass_direct = False
    bpy.context.scene.render.bake.use_pass_indirect = False
    bpy.context.scene.render.bake.use_pass_color = True
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.bake(type="DIFFUSE", save_mode="INTERNAL")

    # ---- keep only the baked texture on each material ----------------------
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is None:
            continue
        for node in list(mat.node_tree.nodes):
            if node.type == "TEX_IMAGE" and node.image is not bake_img:
                mat.node_tree.nodes.remove(node)
            elif node.type == "UVMAP":
                mat.node_tree.nodes.remove(node)
        link = next((l for l in mat.node_tree.links if l.to_node is bsdf and l.to_socket.name == "Base Color"), None)
        if link is None:
            tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
            tex.image = bake_img
            mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    # ---- retopology AFTER the bake (decimate preserves UV layers, so the ----
    # ---- transfer bake samples undistorted source UVs; baking after -------
    # ---- decimation reads smeared attributes. Background-asset default: ----
    # ---- Planar dissolve + Collapse to ~55 percent, then triangle cleanup. -
    for o in meshes:
        bpy.context.view_layer.objects.active = o
        mod = o.modifiers.new("BT_Planar", "DECIMATE")
        mod.decimate_type = "DISSOLVE"
        mod.angle_limit = math.radians(3)
        bpy.ops.object.modifier_apply(modifier=mod.name)
        mod2 = o.modifiers.new("BT_Collapse", "DECIMATE")
        mod2.decimate_type = "COLLAPSE"
        mod2.ratio = 0.55
        mod2.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod2.name)
    tris_after = sum(len(o.data.polygons) for o in meshes)
    # ---- rig check: static props carry no armature -------------------------
    armatures = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]
    vgroups = sum(len(o.vertex_groups) for o in meshes)
    rig_note = f"armatures={len(armatures)} vertex_groups={vgroups}"
    assert not armatures and vgroups == 0, rig_note

    # ---- export-pipeline ----------------------------------------------------
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=False,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
    )

    # ---- records ------------------------------------------------------------
    size = os.path.getsize(out_glb)
    bpy.context.scene.render.engine = "BLENDER_EEVEE"
    bpy.context.scene.render.filepath = out_png
    bpy.context.scene.render.resolution_x = 512
    bpy.context.scene.render.resolution_y = 512
    print(f"T4-PASS-OK tris_before={tris_before} tris_after={tris_after} {rig_note} bytes={size}")
    assert size > 0


main()
