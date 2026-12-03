"""
T7 driver: run the Scenario Blender expert mesh-audit and review loop on one Forge asset.

Runs inside Blender 5.3 headless:

  blender --background --factory-startup --python-exit-code 1 \
      --python measure/tracks/asset_blender_trial_20261127/scripts/t7-scenario-loop.py -- \
      --glb out/bt-wash-basin/bt-wash-basin.glb --out out/blender-trial-t7

The script only reads the GLB and the two vendored skill modules
(bx_audit.py for the mesh audit, bx_review.py for the review sheet). It writes
the audit JSON and the review sheets under --out. It makes no network call and
needs no Scenario account.
"""
import json
import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.abspath(os.path.join(HERE, "..", "..", "..", "..", ".claude", "skills",
                                      "scenario-blender-expert", "scripts"))
sys.path.insert(0, SKILL)

import bx_audit  # noqa: E402
import bx_review  # noqa: E402


def args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = {}
    for i in range(0, len(argv) - 1, 2):
        out[argv[i].lstrip("-")] = argv[i + 1]
    return out


def main():
    opt = args()
    glb = os.path.abspath(opt["glb"])
    out_dir = os.path.abspath(opt["out"])
    os.makedirs(out_dir, exist_ok=True)

    started = time.time()
    bx_audit._import(glb)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.visible_get()]
    names = [o.name for o in meshes]
    imported = time.time() - started

    # The delivery gate: the whole asset as one group, standing on the ground plane.
    gate_started = time.time()
    gate = bx_audit.deliverable(meshes, profile="game", ground=0.0)
    gate_seconds = time.time() - gate_started

    # The topology audit, one object at a time. A static prop is not a deforming mesh.
    audit_started = time.time()
    per_object = {}
    for obj in meshes:
        report = bx_audit.audit(obj)
        report["problems"] = bx_audit.verdict(report, deforming=False)
        per_object[obj.name] = report
    audit_seconds = time.time() - audit_started

    # The review loop: the contact sheet an expert reads instead of orbiting a viewport.
    review_started = time.time()
    sheet = bx_review.review(meshes, os.path.join(out_dir, "review"), culling=True)
    sheet_plain = bx_review.review(meshes, os.path.join(out_dir, "review-noculling"))
    # A smaller copy of both, small enough to keep in git as the committed evidence:
    # the matcap and wire rows of the front and three-quarter views.
    small = {"views": ("front", "threequarter"), "modes": ("matcap", "wire"), "res": 500}
    sheet_small = bx_review.review(meshes, os.path.join(out_dir, "review-small"),
                                   views=small["views"], modes=small["modes"],
                                   res=small["res"], culling=True)
    sheet_small_plain = bx_review.review(meshes, os.path.join(out_dir, "review-small-noculling"),
                                         views=small["views"], modes=small["modes"], res=small["res"])
    review_seconds = time.time() - review_started

    result = {
        "glb": glb,
        "glb_bytes": os.path.getsize(glb),
        "objects": names,
        "object_count": len(names),
        "import_seconds": round(imported, 3),
        "gate_seconds": round(gate_seconds, 3),
        "audit_seconds": round(audit_seconds, 3),
        "review_seconds": round(review_seconds, 3),
        "gate": gate,
        "per_object_audit": per_object,
        "review_sheet": sheet,
        "review_sheet_noculling": sheet_plain,
        "review_sheet_small": sheet_small,
        "review_sheet_small_noculling": sheet_small_plain,
        "total_seconds": round(time.time() - started, 3),
    }
    path = os.path.join(out_dir, "t7-scenario-loop.json")
    with open(path, "w") as handle:
        json.dump(result, handle, indent=1)

    print("GATE", "PASS" if gate["pass"] else "FAIL")
    print("GATE_ERRORS", json.dumps(gate["errors"]))
    print("GATE_WARNINGS", json.dumps(gate["warnings"]))
    for name in names:
        audit = per_object[name]
        print("OBJECT", name, json.dumps({
            "tris": audit.get("tris"),
            "faces": audit.get("faces"),
            "quads_pct": audit.get("quads_pct"),
            "ngons": audit.get("ngons"),
            "poles_e3": audit.get("poles_e3"),
            "poles_e5plus": audit.get("poles_e5plus"),
            "valence_6plus": audit.get("valence_6plus"),
            "non_manifold_edges": audit.get("non_manifold_edges"),
            "loose_verts": audit.get("loose_verts"),
            "boundary_loops": len(audit.get("boundary_loops") or []),
            "flipped_faces": audit.get("flipped_faces"),
            "self_intersections": audit.get("self_intersections"),
            "edge_len_cv": audit.get("edge_len_cv"),
            "problems": audit["problems"],
        }))
    print("SHEET", sheet)
    print("SECONDS", result["total_seconds"])
    print("T7_RESULT", json.dumps({
        "pass": gate["pass"],
        "errors": len(gate["errors"]),
        "warnings": len(gate["warnings"]),
        "objects": len(names),
        "seconds": result["total_seconds"],
    }))


main()
