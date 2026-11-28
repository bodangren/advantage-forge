# T5 blind look judge: brief

You are the independent judge for a trial of 2 asset-finishing routes. Another
agent made the models. You do not see the maker of a model, and you do not see a
route name. Your ratings are the recorded ratings.

## The models

3 static props (no face, no rig, no motion): a stack of 3 folded towels, a
staved wash basin with a dipper, and a wooden towel stand with towels. Chibi
picture-book style, clay-toy look, warm palette. They must read at 128 px.

## Inputs

- 6 cards: `out/blender-trial/t5/judge-card-<CODE>.png`. Row 1: the mockup
  (target image, top left) and the front, three-quarter, side, back views of the
  built model. Row 2: the same 4 views at 128 px (small-size read check).
- The 3 briefs: `measure/archive/asset_blender_trial_20261127/briefs/*.md`.
  The brief is the design contract. The mockup is a style idea, not a trace.

## Files you do not read

- `out/blender-trial/t5/arm-key.json` (the random-label key);
- the track plan, the maker log, the git history;
- any trial source file.

## Method

For each card, rate 1 to 10 against the brief and the mockup (10 = the brief,
fully; 5 = recognizable but with clear differences; 1 = wrong object). Score
the whole card: silhouette and proportions first, then colors and parts, then
small-size read. List every visible defect as a finding. Judge what you see.
Do not judge the route. Do not compare cards with each other.

## Output

One JSON file with exactly 6 entries, one per card code:

```json
{
  "cards": [
    {"code": "<CODE>", "asset": "<towel-stack|wash-basin|towel-rack>",
     "rating": <1-10>, "findings": ["..."]}
  ]
}
```

Name the asset by what the card shows (all 3 objects differ). Write the file
path you are told. Nothing else.
