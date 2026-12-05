import json
from pathlib import Path

p = Path("measure/runs/game_magic_defense_rebuild_20261029")
u = p / "ux"
d = json.loads((p / "ux-browser-review-0d670aad.json").read_text())
old = json.loads((p / "ux-browser-review-7ac41e9a.json").read_text())
d.update(
    status="pass",
    summary="The bounded smoke pass found no delta blocker. The 7ac41e9a UX verdict carries forward.",
    nonblocking_findings=old["nonblocking_findings"],
    evidence=[
        "HEAD remained 0d670aad51e62e1a7cb9098878183a6981636daa; the tracked worktree was clean. Phase base: 8e5e893dba276cd65b2294eaaeb61e96314bc506.",
        "The delta changes bookcase assets, pack manifests and versions, and plan records. No Magic Defense view source changed.",
        "At 390x844 both renderers showed the meaning rail. Each accepted a wrong and a correct answer. Casts advanced to 2 and mana reached 10.",
        "Each reader opened. Keyboard actions caused no cast or castle change. The 3D reader closed on Enter. The 2D reader remained open until Back.",
        "At 844x390 the 2D cover requested device rotation. All seven new screenshots were inspected with Read.",
        "All observed network responses were below 400. No request failed. The changed bookcase files were not requested in these Magic Defense flows.",
        "Each probe closed its browser and Vite server. A process check found no matching probe or server. Unrelated browser processes were left untouched.",
        "The previous full UX review covers desktop, small portrait and resize. Its known F8 and F9 issues remain tech debt.",
    ],
    commands=[
        "Three sequential heavy-run invocations with timeout -k 10 300 and ux-0d670aad-probe.mjs: three 390x844 normal; phaser 390x844 normal; phaser 844x390 cover. All exited 0.",
        "Network event scan: three event JSON files; no status >=400 or requestfailed.",
        "git rev-parse HEAD; git status --short --untracked-files=no; ps -eo pid,ppid,args",
        "PROJECT_DEV_URL=http://127.0.0.1:5395/ python3 -I /home/daniebo/.agents/skills/measure-orchestrator/scripts/measure_interphase_checks.py role-gate --repo /home/daniebo/Desktop/forge-worktrees/md-views --role ux-browser-review --track game_magic_defense_rebuild_20261029 --phase 'Phase 2: Views' --baseline 8e5e893dba276cd65b2294eaaeb61e96314bc506 --result-file measure/runs/game_magic_defense_rebuild_20261029/ux-browser-review-0d670aad.json --log-file measure/runs/game_magic_defense_rebuild_20261029/ux-browser-review-0d670aad.log",
    ],
    changed_files=[
        "demo/public/assets/apk/primary-chibi-2d/v1/pack.json",
        "demo/public/assets/apk/primary-chibi-2d/v1/props/bookcase.png",
        "demo/public/models/bookcase.glb",
        "demo/public/packs/library-furniture/1.0.1/bookcase.glb",
        "demo/public/packs/library-furniture/1.0.2/bookcase.glb",
        "demo/public/packs/library-furniture/1.0.2/pack.json",
        "src/apk3d/contracts/pack-versions.ts",
        "measure/tracks/game_magic_defense_rebuild_20261029/plan.md",
    ],
    retry_recommendation="none",
    confidence="medium",
    webbridge_status="healthy",
    webbridge_evidence={
        "screenshots": sorted(str(x) for x in u.glob("ux-0d670aad-*.png")),
        "accessibility_snapshots": sorted(str(x) for x in u.glob("ux-0d670aad-*.aria.txt")),
        "interactions": [str(u / "ux-0d670aad-probe.mjs")] + sorted(str(x) for x in u.glob("ux-0d670aad-*.json")),
    },
)
(p / "ux-browser-review-0d670aad.json").write_text(json.dumps(d, indent=2) + "\n")
(p / "ux-browser-review-0d670aad.log").write_text("""MEASURE_AGENT_RESULT
role: ux-browser-review
status: complete
track: game_magic_defense_rebuild_20261029
phase: Phase 2: Views
commits: none
tests_run: Three sequential browser smoke probes passed; role gate pending
files_changed: Result, log, and new 0d670aad UX evidence
plan_updates: none
known_failures: F8 reader focus and F9 status overlap remain tech debt
handoff: The previous full UX verdict carries forward. The changed bookcase files were not requested by the tested game.
END_MEASURE_AGENT_RESULT
""")
